// MOTEUR 2IAM (2M7) — Shadow Workspace atomique : Hydratation (`1..N → id_2iam`), Réplication (`id_2iam → 1..N`),
// verrou anti-édition humaine concurrente (SHA-256) et preuve d'aller-retour bit-à-bit (`dehydrater(hydrater(f)) === f`).
// Fonctionne indifféremment sur un vrai répertoire disque (`sourceDir` / `shadowDir`) OU sur un dictionnaire de fichiers
// en mémoire (`fichiers: { [cheminRelatif]: contenu }`).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, sep } from 'node:path';
import { _2m_checksumSeq } from '../../shared/2m_codec.mjs';
import { _2m_parseAttributes, _2m_rewriteAttributes } from './2m_parseur_attributs.mjs';

export const _2M_SHADOW_MANIFEST_FILE = '.2iam-shadow-manifest.json';
const _2M_DEFAULT_EXTS = new Set(['.html', '.htm', '.js', '.mjs', '.cjs', '.ts', '.mts', '.tsx', '.jsx', '.vue', '.svelte', '.sql']);
const _2M_SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.cache']);

export const _2m_sha256Text = (text) => createHash('sha256').update(String(text), 'utf8').digest('hex');

function _2m_collectDiskFiles(rootDir, { files = null, extensions = _2M_DEFAULT_EXTS } = {}) {
  const out = {};
  if (Array.isArray(files)) {
    for (const rel of files) {
      const normalized = String(rel).split(sep).join('/');
      out[normalized] = readFileSync(join(rootDir, normalized), 'utf8');
    }
    return out;
  }
  const walk = (dir) => {
    for (const entry of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []) {
      if (_2M_SKIP_DIRS.has(entry.name) || entry.name === _2M_SHADOW_MANIFEST_FILE) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (extensions.has(extname(entry.name))) {
        const rel = relative(rootDir, full).split(sep).join('/');
        out[rel] = readFileSync(full, 'utf8');
      }
    }
  };
  walk(rootDir);
  return out;
}

function _2m_writeDiskFiles(rootDir, fileMap) {
  mkdirSync(rootDir, { recursive: true });
  for (const [rel, content] of Object.entries(fileMap)) {
    const dest = join(rootDir, rel);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, content, 'utf8');
  }
}

function _2m_resolveCustomTokens(content, parseurOptions, customParser) {
  if (typeof customParser === 'function') {
    const result = customParser(content, parseurOptions);
    if (Array.isArray(result) && result.every((t) => t && typeof t === 'object' && typeof t.start === 'number' && typeof t.end === 'number')) {
      return result;
    }
  }
  return _2m_parseAttributes(content, parseurOptions);
}

/**
 * Hydrate un jeu de fichiers (`1..N → id_2iam`) sans jamais modifier les fichiers sources.
 * Produit un manifeste SHA-256 qui verrouille chaque fichier source contre toute édition humaine concurrente.
 */
export async function _2m_hydrateWorkspace({
  idProjet,
  sequences,
  checksumBase,
  sourceDir = null,
  shadowDir = null,
  fichiers = null,
  files = null,
  parseurOptions = {},
  customParser = null,
  ignorerArchives = false,
  fail,
  clock,
}) {
  const sourceMap = fichiers
    ? Object.fromEntries(Object.entries(fichiers).map(([k, v]) => [String(k), String(v)]))
    : sourceDir
      ? _2m_collectDiskFiles(sourceDir, { files })
      : fail('VALIDATION', 'reconciliation.sourceRequired');

  const bySeq = new Map();
  for (const row of sequences) bySeq.set(Number(row.seqCode), row);

  const fichiersHydrates = {};
  const manifestFiles = {};
  let nbRemplacements = 0;
  let nbInchanges = 0;

  for (const rel of Object.keys(sourceMap).sort()) {
    const original = sourceMap[rel];
    const tokens = _2m_resolveCustomTokens(original, parseurOptions, customParser);
    const seqsTrouvees = [];

    for (const tok of tokens) {
      if (tok.kind === 'sentinel_interdite') {
        fail('VALIDATION', 'reconciliation.sentinelInCode', { fichier: rel, ligne: tok.line });
      }
      if (tok.kind === 'invalide') {
        fail('VALIDATION', 'reconciliation.invalidToken', { fichier: rel, ligne: tok.line, valeur: tok.value });
      }
      if (tok.kind === 'sequence') {
        const entry = bySeq.get(tok.seqCode);
        if (!entry) {
          fail('NOT_FOUND', 'reconciliation.unknownSeq', { fichier: rel, ligne: tok.line, seqCode: tok.seqCode });
        }
        if (entry.statut === 'archive' && !ignorerArchives) {
          fail('FORBIDDEN_BY_RULE', 'reconciliation.archivedSeqInCode', { fichier: rel, ligne: tok.line, seqCode: tok.seqCode, id2iam: entry.id2iam });
        }
        seqsTrouvees.push(tok.seqCode);
      }
    }

    const { content: hydrated, replacements } = _2m_rewriteAttributes(original, tokens, (tok) => {
      if (tok.kind !== 'sequence') return null;
      return bySeq.get(tok.seqCode)?.id2iam ?? null;
    });

    fichiersHydrates[rel] = hydrated;
    if (replacements > 0) nbRemplacements += replacements;
    else nbInchanges += 1;

    manifestFiles[rel] = {
      sha256Source: _2m_sha256Text(original),
      sha256Hydrate: _2m_sha256Text(hydrated),
      nbOccurrences: tokens.length,
      nbRemplacements: replacements,
      seqsTrouvees: [...new Set(seqsTrouvees)].sort((a, b) => a - b),
    };
  }

  const manifest = Object.freeze({
    schema: '2iam-shadow-manifest-v1',
    idProjet,
    genereLe: clock(),
    parseurOptions,
    checksumSeq: checksumBase,
    fichiers: manifestFiles,
  });

  if (shadowDir) {
    _2m_writeDiskFiles(shadowDir, fichiersHydrates);
    writeFileSync(join(shadowDir, _2M_SHADOW_MANIFEST_FILE), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  }

  return Object.freeze({
    idProjet,
    manifest,
    fichiersHydrates,
    checksumSeq: checksumBase,
    stats: Object.freeze({
      nbFichiers: Object.keys(sourceMap).length,
      nbRemplacements,
      nbInchanges,
    }),
  });
}

/**
 * Réplique un Shadow Workspace hydraté vers le code source (`id_2iam → 1..N`) de façon atomique :
 *   1) Contrôle le verrou SHA-256 contre toute modification humaine concurrente sur les sources (`409 STALE_VERSION`) ;
 *   2) Alloue automatiquement (`2M_FUNC_allouer_seq`) tout nouvel `id_2iam` valide ajouté dans le Shadow Workspace ;
 *   3) Déshydrate en mémoire et vérifie la cohérence aller-retour avant d'écrire le moindre octet sur disque.
 */
export async function _2m_replicateFromShadow({
  idProjet,
  sequences,
  allocateSeq,
  readChecksum,
  sourceDir = null,
  shadowDir = null,
  manifest: explicitManifest = null,
  fichiersSourceActuels = null,
  fichiersShadow = null,
  parseurOptions = null,
  customParser = null,
  autoAllouer = true,
  forcerEcrasement = false,
  fail,
}) {
  let manifest = explicitManifest;
  if (!manifest && shadowDir && existsSync(join(shadowDir, _2M_SHADOW_MANIFEST_FILE))) {
    manifest = JSON.parse(readFileSync(join(shadowDir, _2M_SHADOW_MANIFEST_FILE), 'utf8'));
  }
  if (!manifest) fail('VALIDATION', 'reconciliation.manifestRequired');
  if (manifest.idProjet !== idProjet) {
    fail('VALIDATION', 'reconciliation.projectMismatch', { attendu: idProjet, recu: manifest.idProjet });
  }

  const effectiveParseOpts = parseurOptions ?? manifest.parseurOptions ?? {};

  const shadowMap = fichiersShadow
    ? Object.fromEntries(Object.entries(fichiersShadow).map(([k, v]) => [String(k), String(v)]))
    : shadowDir
      ? _2m_collectDiskFiles(shadowDir)
      : fail('VALIDATION', 'reconciliation.shadowRequired');

  const currentSourceMap = fichiersSourceActuels
    ? Object.fromEntries(Object.entries(fichiersSourceActuels).map(([k, v]) => [String(k), String(v)]))
    : sourceDir
      ? _2m_collectDiskFiles(sourceDir, { files: Object.keys(manifest.fichiers).filter((rel) => existsSync(join(sourceDir, rel))) })
      : {};

  // 1. Verrou SHA-256 anti-modification humaine concurrente (vérifié sur TOUS les fichiers avant toute écriture).
  if (!forcerEcrasement) {
    for (const [rel, meta] of Object.entries(manifest.fichiers ?? {})) {
      if (Object.hasOwn(currentSourceMap, rel)) {
        const actuel = _2m_sha256Text(currentSourceMap[rel]);
        if (actuel !== meta.sha256Source) {
          fail('STALE_VERSION', 'reconciliation.concurrentEdit', {
            fichier: rel,
            attendu: meta.sha256Source,
            actuel,
          });
        }
      }
    }
  }

  // 2. Indexation de la table existante + validation préalable de tous les tokens du Shadow Workspace.
  const byId = new Map();
  const bySeq = new Map();
  for (const row of sequences) {
    byId.set(row.id2iam, row);
    bySeq.set(Number(row.seqCode), row);
  }

  const parsedByFile = new Map();
  const nouveauxIds = new Map(); // id2iam -> premier fichier source

  for (const rel of Object.keys(shadowMap).sort()) {
    const content = shadowMap[rel];
    const tokens = _2m_resolveCustomTokens(content, effectiveParseOpts, customParser);
    for (const tok of tokens) {
      if (tok.kind === 'sentinel_interdite') {
        fail('VALIDATION', 'reconciliation.sentinelInCode', { fichier: rel, ligne: tok.line });
      }
      if (tok.kind === 'invalide') {
        fail('VALIDATION', 'reconciliation.invalidToken', { fichier: rel, ligne: tok.line, valeur: tok.value });
      }
      if (tok.kind === 'sequence') {
        const found = bySeq.get(tok.seqCode);
        if (!found) fail('NOT_FOUND', 'reconciliation.unknownSeq', { fichier: rel, ligne: tok.line, seqCode: tok.seqCode });
        if (found.statut === 'archive') {
          fail('FORBIDDEN_BY_RULE', 'reconciliation.archivedSeqInCode', { fichier: rel, ligne: tok.line, seqCode: tok.seqCode, id2iam: found.id2iam });
        }
      } else if (tok.kind === 'id_2iam') {
        const existing = byId.get(tok.id2iam);
        if (existing) {
          if (existing.statut === 'archive') {
            fail('FORBIDDEN_BY_RULE', 'reconciliation.archivedSeqInCode', { fichier: rel, ligne: tok.line, seqCode: existing.seqCode, id2iam: existing.id2iam });
          }
        } else {
          if (!autoAllouer) {
            fail('NOT_FOUND', 'reconciliation.unknownId', { fichier: rel, ligne: tok.line, id2iam: tok.id2iam });
          }
          if (!nouveauxIds.has(tok.id2iam)) nouveauxIds.set(tok.id2iam, rel);
        }
      }
    }
    parsedByFile.set(rel, tokens);
  }

  // 3. Auto-allocation atomique en base de tout nouvel `id_2iam` découvert dans le Shadow Workspace.
  const nouvellesAllocations = [];
  for (const [id2iam, fichierSource] of nouveauxIds) {
    const allocated = await allocateSeq(id2iam, fichierSource);
    nouvellesAllocations.push(allocated);
    byId.set(allocated.id2iam, allocated);
    bySeq.set(Number(allocated.seqCode), allocated);
  }

  // 4. Déshydratation en mémoire (`id_2iam → 1..N`) + vérification aller-retour sur chaque fichier.
  const fichiersRepliques = {};
  let nbRemplacements = 0;

  for (const rel of Object.keys(shadowMap).sort()) {
    const shadowContent = shadowMap[rel];
    const tokens = parsedByFile.get(rel);
    const { content: dehydrated, replacements } = _2m_rewriteAttributes(shadowContent, tokens, (tok) => {
      if (tok.kind !== 'id_2iam') return null;
      return byId.get(tok.id2iam)?.seqCode ?? null;
    });

    // Vérification immédiate : si le fichier shadow n'avait pas été modifié, la sortie doit être bit-à-bit égale à la source !
    const meta = manifest.fichiers?.[rel];
    if (meta && _2m_sha256Text(shadowContent) === meta.sha256Hydrate && _2m_sha256Text(dehydrated) !== meta.sha256Source) {
      fail('FORBIDDEN_BY_RULE', 'reconciliation.roundTripFailed', { fichier: rel });
    }

    // Et réhydrater `dehydrated` doit redonner exactement le contenu normalisé (tous les IDs présents retrouvés).
    const reTokens = _2m_resolveCustomTokens(dehydrated, effectiveParseOpts, customParser);
    const { content: rehydrated } = _2m_rewriteAttributes(dehydrated, reTokens, (tok) => {
      if (tok.kind !== 'sequence') return null;
      return bySeq.get(tok.seqCode)?.id2iam ?? null;
    });
    const { content: shadowNormalized } = _2m_rewriteAttributes(shadowContent, tokens, (tok) => {
      if (tok.kind !== 'sequence') return null;
      return bySeq.get(tok.seqCode)?.id2iam ?? null;
    });
    if (rehydrated !== shadowNormalized) {
      fail('FORBIDDEN_BY_RULE', 'reconciliation.roundTripFailed', { fichier: rel });
    }

    fichiersRepliques[rel] = dehydrated;
    nbRemplacements += replacements;
  }

  // 5. Écriture disque atomique uniquement une fois toutes les preuves passées.
  if (sourceDir) {
    _2m_writeDiskFiles(sourceDir, fichiersRepliques);
  }

  const checksumApres = await readChecksum();
  return Object.freeze({
    idProjet,
    fichiersRepliques,
    nouvellesAllocations,
    checksumAvant: manifest.checksumSeq ?? null,
    checksumApres,
    preuveOk: true,
    stats: Object.freeze({
      nbFichiers: Object.keys(fichiersRepliques).length,
      nbRemplacements,
      nbNouvellesAllocations: nouvellesAllocations.length,
    }),
  });
}

/**
 * Garde pur de preuve d'aller-retour bit-à-bit (`dehydrater(hydrater(f)) === f`) + invariance `Σ(seq)`.
 */
export function _2m_verifyRoundTrip({
  fichiers,
  sequences,
  checksumBase = null,
  parseurOptions = {},
  customParser = null,
}) {
  const bySeq = new Map();
  const byId = new Map();
  for (const row of sequences) {
    bySeq.set(Number(row.seqCode), row);
    byId.set(row.id2iam, row);
  }

  const seqsAvant = new Set();
  const seqsApres = new Set();
  const differences = [];
  let nbOccurrences = 0;

  for (const rel of Object.keys(fichiers).sort()) {
    const original = String(fichiers[rel]);
    const tokens1 = _2m_resolveCustomTokens(original, parseurOptions, customParser);
    nbOccurrences += tokens1.length;

    for (const tok of tokens1) {
      if (tok.kind === 'sequence') seqsAvant.add(tok.seqCode);
      if (tok.kind === 'sentinel_interdite' || tok.kind === 'invalide') {
        differences.push({ fichier: rel, ligne: tok.line, raison: `jeton ${tok.kind} : ${tok.value}` });
      } else if (tok.kind === 'sequence' && !bySeq.has(tok.seqCode)) {
        differences.push({ fichier: rel, ligne: tok.line, raison: `séquence inconnue : ${tok.seqCode}` });
      }
    }

    const { content: hydrated } = _2m_rewriteAttributes(original, tokens1, (tok) => (
      tok.kind === 'sequence' ? (bySeq.get(tok.seqCode)?.id2iam ?? null) : null
    ));
    const tokens2 = _2m_resolveCustomTokens(hydrated, parseurOptions, customParser);
    const { content: roundTripped } = _2m_rewriteAttributes(hydrated, tokens2, (tok) => (
      tok.kind === 'id_2iam' ? (byId.get(tok.id2iam)?.seqCode ?? null) : null
    ));

    const tokens3 = _2m_resolveCustomTokens(roundTripped, parseurOptions, customParser);
    for (const tok of tokens3) {
      if (tok.kind === 'sequence') seqsApres.add(tok.seqCode);
    }

    if (roundTripped !== original) {
      differences.push({
        fichier: rel,
        raison: 'divergence bit-à-bit après aller-retour dehydrater(hydrater(f))',
        sha256Avant: _2m_sha256Text(original),
        sha256Apres: _2m_sha256Text(roundTripped),
      });
    }
  }

  const checksumAvant = _2m_checksumSeq(seqsAvant);
  const checksumApres = _2m_checksumSeq(seqsApres);
  const invarianceSeq = checksumAvant.checksumSha256 === checksumApres.checksumSha256;

  return Object.freeze({
    ok: differences.length === 0 && invarianceSeq,
    nbFichiers: Object.keys(fichiers).length,
    nbOccurrences,
    invarianceSeq,
    checksumAvant,
    checksumApres,
    checksumBase,
    differences: Object.freeze(differences),
  });
}
