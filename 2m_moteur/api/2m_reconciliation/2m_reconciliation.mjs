// MOTEUR 2IAM (2M7) — Réconciliation Code runtime (Partie II · Orientée 2IAM minimale).
// Porte STRICTEMENT les seules intrusions extérieures touchant le code hôte (`code hôte ↔ tables 2M6`) :
//   - Parseur d'attributs configurable (`2M_EXT_R_parseurAttributs`) ;
//   - Shadow Workspace (`1..N → id_2iam → 1..N`) + verrou SHA-256 + réglage de gel `reconciliation.auto_allouer` ;
//   - Garde preuve aller-retour bit-à-bit (`2M_EXT_G_preuveAllerRetour`) ;
//   - Export / restauration déterministe du lockfile `2iam-mapping.lock.json`.
// Zéro table SQL supplémentaire, zéro mélange avec la Cartographie 3D (`2M8`) ou le Protocole Amont (`2M9`).
import { _2m_buildLockfile, _2m_parseLockfile, _2m_writeLockfile } from './2m_lockfile.mjs';
import { _2m_parseAttributes } from './2m_parseur_attributs.mjs';
import { _2m_hydrateWorkspace, _2m_replicateFromShadow, _2m_verifyRoundTrip } from './2m_shadow_workspace.mjs';

const _2M_RECONCILER_SOCKETS = Object.freeze([
  '2M_EXT_R_parseurAttributs',
]);

export function _2m_mount({ registry, storage, calculations, mapping }, { assembly }) {
  const { fail, checks, clock } = registry;
  const { database } = storage;

  const byName = new Map();
  for (const name of _2M_RECONCILER_SOCKETS) {
    if (assembly.plugs[name] !== undefined) byName.set(name, assembly.plugs[name]);
  }
  for (const extra of assembly.reconcilers) {
    if (_2M_RECONCILER_SOCKETS.includes(extra.name)) byName.set(extra.name, extra.value);
  }
  const customParser = byName.get('2M_EXT_R_parseurAttributs') ?? null;

  async function isAutoAllocateEnabled(client, scopeId = '*') {
    return Boolean(await calculations.getSetting(client, 'reconciliation.auto_allouer', scopeId));
  }

  function parseAttributes(content, options = {}) {
    return _2m_parseAttributes(content, options);
  }

  /** 2M_EXT_L_hydraterEspace — Hydrate le code hôte (`1..N → id_2iam`) vers un Shadow Workspace verrouillé SHA-256. */
  async function hydraterEspace(ctx = {}, idProjet, options = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const [sequences, checksumBase] = await Promise.all([
      mapping.listerSequences(ctx, proj, { inclureSentinelle: false, inclureArchives: true }),
      mapping.checksumSeq(ctx, proj),
    ]);
    return _2m_hydrateWorkspace({
      idProjet: proj,
      sequences,
      checksumBase,
      sourceDir: options.sourceDir ?? null,
      shadowDir: options.shadowDir ?? null,
      fichiers: options.fichiers ?? null,
      files: options.files ?? null,
      parseurOptions: options.parseurOptions ?? {},
      customParser,
      ignorerArchives: Boolean(options.ignorerArchives),
      fail,
      clock,
    });
  }

  /** 2M_EXT_L_repliquerVersCode — Réplique le Shadow Workspace vers le code hôte (`id_2iam → 1..N`) en respectant `reconciliation.auto_allouer`. */
  async function repliquerVersCode(ctx = {}, idProjet, options = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const [sequences, defaultAutoAlloc] = await Promise.all([
      mapping.listerSequences(ctx, proj, { inclureSentinelle: false, inclureArchives: true }),
      options.autoAllouer === undefined
        ? database.transaction((client) => isAutoAllocateEnabled(client, proj))
        : Promise.resolve(Boolean(options.autoAllouer)),
    ]);

    const result = await _2m_replicateFromShadow({
      idProjet: proj,
      sequences,
      allocateSeq: (id2iam, fichierSource) => mapping.allouerSeq(ctx, proj, { id2iam, fichierSource }),
      readChecksum: () => mapping.checksumSeq(ctx, proj),
      sourceDir: options.sourceDir ?? null,
      shadowDir: options.shadowDir ?? null,
      manifest: options.manifest ?? null,
      fichiersSourceActuels: options.fichiersSourceActuels ?? null,
      fichiersShadow: options.fichiersShadow ?? null,
      parseurOptions: options.parseurOptions ?? null,
      customParser,
      autoAllouer: defaultAutoAlloc,
      forcerEcrasement: Boolean(options.forcerEcrasement),
      fail,
    });
    if (result.nouvellesAllocations.length > 0) mapping.invaliderProjection(proj);
    return result;
  }

  /** 2M_EXT_L_prouverAllerRetour — Prouve bit-à-bit `dehydrater(hydrater(f)) === f` + invariance `Σ(seq)`. */
  async function prouverAllerRetour(ctx = {}, idProjet, options = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const [sequences, checksumBase] = await Promise.all([
      mapping.listerSequences(ctx, proj, { inclureSentinelle: false, inclureArchives: true }),
      mapping.checksumSeq(ctx, proj),
    ]);
    let fichiers = options.fichiers ?? null;
    if (!fichiers && options.sourceDir) {
      const hydrated = await _2m_hydrateWorkspace({
        idProjet: proj,
        sequences,
        checksumBase,
        sourceDir: options.sourceDir,
        files: options.files ?? null,
        parseurOptions: options.parseurOptions ?? {},
        customParser,
        ignorerArchives: Boolean(options.ignorerArchives),
        fail,
        clock,
      });
      const { readFileSync } = await import('node:fs');
      const { join } = await import('node:path');
      fichiers = Object.fromEntries(Object.keys(hydrated.manifest.fichiers).map((rel) => [rel, readFileSync(join(options.sourceDir, rel), 'utf8')]));
    }
    if (!fichiers) fail('VALIDATION', 'reconciliation.sourceRequired');
    return _2m_verifyRoundTrip({
      fichiers,
      sequences,
      checksumBase,
      parseurOptions: options.parseurOptions ?? {},
      customParser,
    });
  }

  /** 2M_EXT_L_exporterLockfile — Exporte un `2iam-mapping.lock.json` déterministe protégé par `Σ(seq)`. */
  async function exporterLockfile(ctx = {}, idProjet, options = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const [projet, sequences, checksumBase] = await Promise.all([
      mapping.getProjet(ctx, proj),
      mapping.listerSequences(ctx, proj, { inclureSentinelle: true, inclureArchives: true }),
      mapping.checksumSeq(ctx, proj),
    ]);
    const built = _2m_buildLockfile({ projet, sequences, checksumBase });
    const cheminFichier = options?.cheminFichier ?? null;
    if (cheminFichier) _2m_writeLockfile(cheminFichier, built.json);
    return {
      ...built,
      cheminFichier,
    };
  }

  /** 2M_EXT_L_restaurerLockfile — Valide et reconstruit intégralement `"2M_seq_mapping"` depuis un `2iam-mapping.lock.json`. */
  async function restaurerLockfile(ctx = {}, input = {}) {
    const source = input?.lockfile ?? input?.cheminFichier ?? input?.json ?? input;
    const lock = _2m_parseLockfile(source, fail);

    await mapping.creerProjet(ctx, {
      idProjet: lock.idProjet,
      nomProjet: lock.nomProjet,
      modeAttribut: lock.modeAttribut ?? 'sequence',
    });

    let nbCrees = 0;
    let nbExistants = 0;
    let nbArchives = 0;

    for (const entry of lock.entries) {
      if (entry.seqCode === 0) continue;
      const alloc = await mapping.allouerSeq(ctx, lock.idProjet, {
        id2iam: entry.id2iam,
        fichierSource: entry.fichierSource ?? null,
        seqImpose: entry.seqCode,
      });
      if (alloc.cree) nbCrees += 1;
      else nbExistants += 1;
      if (entry.statut === 'archive') {
        await mapping.archiverSeq(ctx, lock.idProjet, entry.seqCode);
        nbArchives += 1;
      }
    }

    mapping.invaliderProjection(lock.idProjet);
    const checksumBase = await mapping.checksumSeq(ctx, lock.idProjet);
    if (checksumBase.checksumSha256 !== lock.checksum.checksumSha256) {
      fail('FORBIDDEN_BY_RULE', 'reconciliation.lockfileInvalid', {
        reason: `checksum post-restauration divergent (${checksumBase.checksumSha256} != ${lock.checksum.checksumSha256})`,
      });
    }

    return {
      idProjet: lock.idProjet,
      nbCrees,
      nbExistants,
      nbArchives,
      checksum: checksumBase,
      conforme: true,
    };
  }

  /** Garde pur `2M_EXT_G_preuveAllerRetour` activable sur les mutations `kind: 'reconciliation_lot'`. */
  const guards = Object.freeze({
    '2M_EXT_G_preuveAllerRetour': (_tx, fields, _object, _about) => {
      if (!fields?.fichiers || !fields?.sequences) return;
      const preuve = _2m_verifyRoundTrip({
        fichiers: fields.fichiers,
        sequences: fields.sequences,
        parseurOptions: fields.parseurOptions ?? {},
        customParser,
      });
      if (!preuve.ok) {
        fail('FORBIDDEN_BY_RULE', 'reconciliation.roundTripFailed', {
          fichier: preuve.differences[0]?.fichier ?? '*',
          differences: preuve.differences,
        });
      }
    },
  });

  return {
    settingKey: 'reconciliation.auto_allouer',
    isAutoAllocateEnabled,
    declaredSockets: _2M_RECONCILER_SOCKETS,
    hasReconciler: (name) => byName.has(name),
    getReconciler: (name) => byName.get(name) ?? null,
    listReconcilers: () => [...byName.keys()].sort(),
    guards,
    parseAttributes,
    hydraterEspace,
    repliquerVersCode,
    prouverAllerRetour,
    exporterLockfile,
    restaurerLockfile,
  };
}
