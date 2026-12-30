// MOTEUR 2IAM (2M6) — Mapping & Indirection runtime (Partie II · Orientée 2IAM minimale).
// Pilote le socle normatif dans `"2IAM"` : projets hôtes, sentinelle 0 + séquences 1..N non recyclables (tombstone),
// contrats stricts de facto & Codage par Exception, pivots 3D, résolution directe par `id_2iam` OU `numSeq`,
// lecture 2-RTT `elementsComplets` avec empreintes automatiques et checksum d'invariance `Σ(seq)`.
import { _2m_parseId2iam } from '../../shared/2m_codec.mjs';
import { _2m_projectionFromLockfile } from '../2m_reconciliation/2m_lockfile.mjs';
import { _2m_createProjection } from './2m_projection.mjs';

const _2M_FORBIDDEN_TAG = /^2M_(?:DERIVE|EXCEPTION_SANS_MOTIF|EXCEPTION_INTERDITE|TOMBSTONE|SENTINELLE|IMMUABLE|ESPACE_INTERDIT|CONTRAT_INCOMPATIBLE)\b/;
const _2M_VALIDATION_TAG = /^2M_(?:ID_INVALIDE|SEQ_INVALIDE|ATTRIBUT_INCOHERENT)\b/;
const _2M_NOT_FOUND_TAG = /^2M_(?:PROJET_INCONNU|SEQ_INCONNUE|TYPE_INCONNU|CONTRAT_INCONNU)\b/;

function _2m_translatePgError(cause, fail) {
  const msg = String(cause?.message ?? '');
  if (_2M_FORBIDDEN_TAG.test(msg)) fail('FORBIDDEN_BY_RULE', 'mapping.ruleViolation', { reason: msg });
  if (_2M_VALIDATION_TAG.test(msg) || cause?.code === '23514') fail('VALIDATION', 'mapping.ruleViolation', { reason: msg });
  if (_2M_NOT_FOUND_TAG.test(msg)) fail('NOT_FOUND', 'mapping.ruleViolation', { reason: msg });
  if (cause?.code === '23505') fail('UNIQUENESS_VIOLATION', 'mapping.conflict', { reason: msg });
  if (cause?.code === '23503') fail('REFERENCE_NOT_FOUND', 'mapping.referenceMissing', { reason: msg });
  throw cause;
}

export function _2m_mount({ registry, storage, objects, calculations }, { assembly }) {
  const { fail, checks } = registry;
  const { database, names, query } = storage;
  const sql = names.sql;
  const projectionPlug = assembly.plugs['2M_EXT_P_projection'] ?? null;
  const projectionCache = new Map();

  async function runTx(work) {
    try {
      return await database.transaction(work);
    } catch (cause) {
      _2m_translatePgError(cause, fail);
    }
  }

  // ---------- Projets hôtes & indirection 0..N ----------

  /** 2M_EXT_L_creerProjet — Crée ou met à jour un projet hôte et pose idempotemment sa sentinelle `0`. */
  async function creerProjet(_ctx = {}, input = {}) {
    const idProjet = checks.requiredId('idProjet', input.idProjet ?? input.id_projet);
    const nomProjet = checks.nonEmptyText('nomProjet', input.nomProjet ?? input.nom_projet);
    const description = checks.text('description', input.description ?? '');
    const modeAttribut = checks.choice('modeAttribut', input.modeAttribut ?? input.mode_attribut, ['sequence', 'id_complet'], 'sequence');

    return runTx(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql('SELECT * FROM "2M_FUNC_creer_projet"($1::text, $2::text, $3::text, $4::text)'),
        [idProjet, nomProjet, description, modeAttribut],
      );
      return {
        idProjet: row.id_projet,
        nomProjet: row.nom_projet,
        modeAttribut: row.mode_attribut,
        prochainSeq: Number(row.prochain_seq),
        statut: row.statut,
        cree: Boolean(row.cree),
      };
    });
  }

  async function getProjet(_ctx = {}, idProjet) {
    const id = checks.requiredId('idProjet', idProjet);
    return runTx(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql('SELECT id_projet, nom_projet, description, mode_attribut, prochain_seq, statut, cree_le, modifie_le FROM "2M_projets_hotes" WHERE id_projet = $1::text'),
        [id],
      );
      if (!row) fail('NOT_FOUND', 'mapping.projectNotFound', { idProjet: id });
      return {
        idProjet: row.id_projet,
        nomProjet: row.nom_projet,
        description: row.description,
        modeAttribut: row.mode_attribut,
        prochainSeq: Number(row.prochain_seq),
        statut: row.statut,
        creeLe: row.cree_le,
        modifieLe: row.modifie_le,
      };
    });
  }

  /** 2M_EXT_L_allouerSeq — Alloue atomiquement la séquence `1..N` (ou retourne l'existante idempotemment). */
  async function allouerSeq(_ctx = {}, idProjet, input = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const id2iam = checks.requiredId('id2iam', input.id2iam ?? input.id_2iam);
    if (!_2m_parseId2iam(id2iam)) fail('VALIDATION', 'mapping.idInvalid', { id2iam });
    const fichierSource = input.fichierSource ?? input.fichier_source ?? null;
    const seqImposeRaw = input.seqImpose ?? input.seq_impose ?? null;
    const seqImpose = seqImposeRaw === null ? null : checks.integer('seqImpose', seqImposeRaw, { min: 1, max: 999_999_999 });

    return runTx(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql('SELECT * FROM "2M_FUNC_allouer_seq"($1::text, $2::text, $3::text, $4::integer)'),
        [proj, id2iam, fichierSource, seqImpose],
      );
      return {
        idProjet: row.id_projet,
        seqCode: Number(row.seq_code),
        id2iam: row.id_2iam,
        coupleLisible: `${row.id_2iam} / ${row.seq_code}`,
        fichierSource: row.fichier_source,
        statut: row.statut,
        cree: Boolean(row.cree),
      };
    });
  }

  /** 2M_EXT_L_archiverSeq — Archive une séquence en tombstone non recyclable (refuse la sentinelle 0). */
  async function archiverSeq(_ctx = {}, idProjet, seqCodeRaw) {
    const proj = checks.requiredId('idProjet', idProjet);
    const seqCode = checks.integer('seqCode', seqCodeRaw, { min: 0, max: 999_999_999 });
    return runTx(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql('SELECT * FROM "2M_FUNC_archiver_seq"($1::text, $2::integer)'),
        [proj, seqCode],
      );
      return {
        idProjet: row.id_projet,
        seqCode: Number(row.seq_code),
        id2iam: row.id_2iam,
        statut: row.statut,
        archiveLe: row.archive_le,
      };
    });
  }

  async function listerSequences(_ctx = {}, idProjet, { inclureSentinelle = true, inclureArchives = true } = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    return runTx(async (client) => {
      const { rows } = await query(
        client,
        sql(`SELECT id_projet, seq_code, id_2iam, couple_lisible, est_sentinelle, est_actif, fichier_source, statut
FROM "2M_EXT_1_table_transcodage"
WHERE id_projet = $1::text
  AND ($2::boolean OR NOT est_sentinelle)
  AND ($3::boolean OR statut <> 'archive')
ORDER BY seq_code ASC`),
        [proj, Boolean(inclureSentinelle), Boolean(inclureArchives)],
      );
      return rows.map((r) => ({
        idProjet: r.id_projet,
        seqCode: Number(r.seq_code),
        id2iam: r.id_2iam,
        coupleLisible: r.couple_lisible,
        estSentinelle: Boolean(r.est_sentinelle),
        estActif: Boolean(r.est_actif),
        fichierSource: r.fichier_source,
        statut: r.statut,
      }));
    });
  }

  // ---------- Contrats de facto, Pivots 3D & Détails typés (Codage par Exception) ----------

  async function listerTypesElements() {
    return runTx(async (client) => {
      const { rows } = await query(
        client,
        sql('SELECT type_element, famille_type, espaces_autorises, libelle, description, porte_attribut_code, incidence_back_defaut, statut FROM "2M_types_elements" ORDER BY type_element'),
      );
      return rows;
    });
  }

  async function creerContrat(_ctx = {}, input = {}) {
    const idContrat = checks.requiredId('idContrat', input.idContrat ?? input.id_contrat);
    const typeElement = checks.requiredId('typeElement', input.typeElement ?? input.type_element);
    const localisationArchi = checks.nonEmptyText('localisationArchi', input.localisationArchi ?? input.localisation_archi ?? 'GLOBAL');
    const versionContrat = checks.nonEmptyText('versionContrat', input.versionContrat ?? input.version_contrat ?? '1.0');
    const proprietesDefacto = input.proprietesDefacto ?? input.proprietes_defacto ?? {};
    const clesObligatoires = input.clesObligatoires ?? input.cles_obligatoires ?? [];
    const clesSurchargeables = input.clesSurchargeables ?? input.cles_surchargeables ?? [];
    const description = checks.text('description', input.description ?? '');
    const actif = checks.yesNo('actif', input.actif, { fallback: true });

    return runTx(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql(`INSERT INTO "2M_contrats_proprietes"
  (id_contrat, type_element, localisation_archi, version_contrat, proprietes_defacto, cles_obligatoires, cles_surchargeables, description, actif)
VALUES ($1::text, $2::text, $3::text, $4::text, $5::jsonb, $6::text[], $7::text[], $8::text, $9::boolean)
ON CONFLICT (id_contrat) DO UPDATE
  SET proprietes_defacto = EXCLUDED.proprietes_defacto,
      cles_obligatoires = EXCLUDED.cles_obligatoires,
      cles_surchargeables = EXCLUDED.cles_surchargeables,
      description = EXCLUDED.description,
      actif = EXCLUDED.actif,
      modifie_le = now()
RETURNING id_contrat, type_element, localisation_archi, version_contrat, proprietes_defacto, cles_obligatoires, cles_surchargeables, actif`),
        [idContrat, typeElement, localisationArchi, versionContrat, JSON.stringify(proprietesDefacto), clesObligatoires, clesSurchargeables, description, actif],
      );
      return row;
    });
  }

  async function enregistrerPivot(_ctx = {}, idProjet, input = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const clePivot = checks.requiredId('clePivot', input.clePivot ?? input.cle_pivot);
    const codeElement = checks.requiredId('codeElement', input.codeElement ?? input.code_element);
    const ongletXlsx = checks.nonEmptyText('ongletXlsx', input.ongletXlsx ?? input.onglet_xlsx);
    const nature = checks.nonEmptyText('nature', input.nature);
    const nomObjet = checks.nonEmptyText('nomObjet', input.nomObjet ?? input.nom_objet);
    const fichierSource = checks.nonEmptyText('fichierSource', input.fichierSource ?? input.fichier_source);
    const docArchiRef = checks.text('docArchiRef', input.docArchiRef ?? input.doc_archi_ref ?? '');
    const statut = checks.choice('statut', input.statut, ['actif', 'archive'], 'actif');

    return runTx(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql(`INSERT INTO "2M_pivots_registre"
  (id_projet, cle_pivot, code_element, onglet_xlsx, nature, nom_objet, fichier_source, doc_archi_ref, statut)
VALUES ($1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text, $9::text)
ON CONFLICT (id_projet, cle_pivot) DO UPDATE
  SET doc_archi_ref = EXCLUDED.doc_archi_ref,
      statut = EXCLUDED.statut,
      modifie_le = now()
RETURNING id_projet, cle_pivot, code_element, onglet_xlsx, nature, nom_objet, fichier_source, doc_archi_ref, statut`),
        [proj, clePivot, codeElement, ongletXlsx, nature, nomObjet, fichierSource, docArchiRef, statut],
      );
      return row;
    });
  }

  async function enregistrerElement(_ctx = {}, idProjet, input = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const id2iam = checks.requiredId('id2iam', input.id2iam ?? input.id_2iam);
    const parsed = _2m_parseId2iam(id2iam);
    if (!parsed) fail('VALIDATION', 'mapping.idInvalid', { id2iam });

    const typeElement = checks.requiredId('typeElement', input.typeElement ?? input.type_element);
    const localisationArchi = checks.nonEmptyText('localisationArchi', input.localisationArchi ?? input.localisation_archi ?? 'GLOBAL');
    const attributAttache = checks.text('attributAttache', input.attributAttache ?? input.attribut_attache ?? (parsed.attribut ?? ''));
    const idContrat = checks.optionalId('idContrat', input.idContrat ?? input.id_contrat);
    const proprietesElement = input.proprietesElement ?? input.proprietes_element ?? {};
    const exceptionsAcceptees = input.exceptionsAcceptees ?? input.exceptions_acceptees ?? {};
    const motifExceptions = checks.text('motifExceptions', input.motifExceptions ?? input.motif_exceptions ?? '');
    const statutElement = checks.choice('statutElement', input.statutElement ?? input.statut_element, ['actif', 'deprecie', 'archive'], 'actif');
    const avecSeq = checks.yesNo('allouerSeq', input.allouerSeq, { fallback: false });
    const fichierSource = input.fichierSource ?? input.fichier_source ?? null;

    return runTx(async (client) => {
      let seqCode = null;
      if (avecSeq) {
        const { rows: [seqRow] } = await query(
          client,
          sql('SELECT seq_code FROM "2M_FUNC_allouer_seq"($1::text, $2::text, $3::text, NULL)'),
          [proj, id2iam, fichierSource],
        );
        seqCode = Number(seqRow.seq_code);
      }

      const { rows: [row] } = await query(
        client,
        sql(`INSERT INTO "2M_elements_detail"
  (id_projet, id_2iam, espace_2iam, trigramme, type_element, localisation_archi, attribut_attache, id_contrat,
   proprietes_element, exceptions_acceptees, motif_exceptions, statut_element)
VALUES ($1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text, $9::jsonb, $10::jsonb, $11::text, $12::text)
ON CONFLICT (id_projet, id_2iam) DO UPDATE
  SET type_element = EXCLUDED.type_element,
      localisation_archi = EXCLUDED.localisation_archi,
      attribut_attache = EXCLUDED.attribut_attache,
      id_contrat = EXCLUDED.id_contrat,
      proprietes_element = EXCLUDED.proprietes_element,
      exceptions_acceptees = EXCLUDED.exceptions_acceptees,
      motif_exceptions = EXCLUDED.motif_exceptions,
      statut_element = EXCLUDED.statut_element,
      modifie_le = now()
RETURNING id_projet, id_2iam, espace_2iam, trigramme, type_element, localisation_archi, attribut_attache, id_contrat,
          proprietes_element, exceptions_acceptees, motif_exceptions, schema_proprietes_ver, statut_element`),
        [
          proj, id2iam, parsed.espace, parsed.trigramme, typeElement, localisationArchi, attributAttache, idContrat,
          JSON.stringify(proprietesElement), JSON.stringify(exceptionsAcceptees), motifExceptions, statutElement,
        ],
      );
      return { ...row, seq_code: seqCode };
    });
  }

  async function lierPivotElement(_ctx = {}, idProjet, input = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const clePivot = checks.requiredId('clePivot', input.clePivot ?? input.cle_pivot);
    const id2iam = checks.requiredId('id2iam', input.id2iam ?? input.id_2iam);
    const relationType = checks.choice(
      'relationType',
      input.relationType ?? input.relation_type,
      ['contient_element', 'pilote_action', 'expose_route', 'stocke_table', 'reference_doc'],
      'contient_element',
    );
    const ongletXlsx = checks.nonEmptyText('ongletXlsx', input.ongletXlsx ?? input.onglet_xlsx);
    const fichierSource = checks.nonEmptyText('fichierSource', input.fichierSource ?? input.fichier_source);
    const docArchiRef = checks.text('docArchiRef', input.docArchiRef ?? input.doc_archi_ref ?? '');
    const statutSync = checks.choice('statutSync', input.statutSync ?? input.statut_sync, ['valide', 'a_verifier', 'archive'], 'valide');

    return runTx(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql(`INSERT INTO "2M_mapping_pivots"
  (id_projet, cle_pivot, id_2iam, relation_type, onglet_xlsx, fichier_source, doc_archi_ref, statut_sync)
VALUES ($1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text)
ON CONFLICT (id_projet, cle_pivot, id_2iam) DO UPDATE
  SET relation_type = EXCLUDED.relation_type,
      onglet_xlsx = EXCLUDED.onglet_xlsx,
      fichier_source = EXCLUDED.fichier_source,
      doc_archi_ref = EXCLUDED.doc_archi_ref,
      statut_sync = EXCLUDED.statut_sync,
      modifie_le = now()
RETURNING id_projet, cle_pivot, id_2iam, relation_type, onglet_xlsx, fichier_source, doc_archi_ref, statut_sync`),
        [proj, clePivot, id2iam, relationType, ongletXlsx, fichierSource, docArchiRef, statutSync],
      );
      return row;
    });
  }

  // ---------- Résolution directe (`id_2iam` OU `numSeq`), Lecture 2-RTT & Checksum `Σ(seq)` ----------

  /** 2M_EXT_L_resoudreElement — Lookup direct indifféremment par `numSeq` (entier) OU par `id_2iam` complet. */
  async function resoudreElement(_ctx = {}, idProjet, cleRaw) {
    const proj = checks.requiredId('idProjet', idProjet);
    const cle = String(cleRaw ?? '').trim();
    if (!cle) fail('VALIDATION', 'field.required', { field: 'cle' });
    const estSeq = /^\d+$/.test(cle);

    return runTx(async (client) => {
      const whereClause = estSeq
        ? 't.id_projet = $1::text AND t.seq_code = $2::integer'
        : 't.id_projet = $1::text AND t.id_2iam = $2::text';
      const param = estSeq ? Number(cle) : cle;

      const { rows: [trans] } = await query(
        client,
        sql(`SELECT t.id_projet, t.seq_code, t.id_2iam, t.couple_lisible, t.est_sentinelle, t.est_actif, t.fichier_source, t.statut,
  c.espace_2iam, c.trigramme, c.type_element, c.localisation_archi, c.attribut_attache, c.id_contrat,
  c.version_contrat, c.proprietes_effectives, c.exceptions_acceptees, c.est_exception, c.motif_exceptions,
  c.cles_obligatoires_manquantes, c.est_conforme_contrat, c.statut_element
FROM "2M_EXT_1_table_transcodage" t
LEFT JOIN "2M_EXT_1_contrats_resolus" c
  ON c.id_projet = t.id_projet AND c.id_2iam = t.id_2iam
WHERE ${whereClause}`),
        [proj, param],
      );

      if (trans) {
        return {
          modeRecherche: estSeq ? 'seq_code' : 'id_2iam',
          idProjet: trans.id_projet,
          seqCode: Number(trans.seq_code),
          id2iam: trans.id_2iam,
          coupleLisible: trans.couple_lisible,
          estSentinelle: Boolean(trans.est_sentinelle),
          estActif: Boolean(trans.est_actif),
          fichierSource: trans.fichier_source,
          statutSeq: trans.statut,
          detail: trans.type_element ? {
            espace2iam: trans.espace_2iam,
            trigramme: trans.trigramme,
            typeElement: trans.type_element,
            localisationArchi: trans.localisation_archi,
            attributAttache: trans.attribut_attache,
            idContrat: trans.id_contrat,
            versionContrat: trans.version_contrat,
            proprietesEffectives: trans.proprietes_effectives,
            exceptionsAcceptees: trans.exceptions_acceptees,
            estException: Boolean(trans.est_exception),
            motifExceptions: trans.motif_exceptions,
            clesObligatoiresManquantes: trans.cles_obligatoires_manquantes,
            estConformeContrat: Boolean(trans.est_conforme_contrat),
            statutElement: trans.statut_element,
          } : null,
        };
      }

      // Si recherche par `id_2iam` sur un élément enregistré sans séquence encore allouée, consulter `2M_EXT_1_contrats_resolus`.
      if (!estSeq) {
        const { rows: [el] } = await query(
          client,
          sql(`SELECT id_projet, id_2iam, seq_code, espace_2iam, trigramme, type_element, localisation_archi, attribut_attache,
  id_contrat, version_contrat, proprietes_effectives, exceptions_acceptees, est_exception, motif_exceptions,
  cles_obligatoires_manquantes, est_conforme_contrat, statut_element
FROM "2M_EXT_1_contrats_resolus"
WHERE id_projet = $1::text AND id_2iam = $2::text`),
          [proj, cle],
        );
        if (el) {
          return {
            modeRecherche: 'id_2iam',
            idProjet: el.id_projet,
            seqCode: el.seq_code === null ? null : Number(el.seq_code),
            id2iam: el.id_2iam,
            coupleLisible: el.seq_code === null ? null : `${el.id_2iam} / ${el.seq_code}`,
            estSentinelle: false,
            estActif: false,
            fichierSource: null,
            statutSeq: 'non_alloue',
            detail: {
              espace2iam: el.espace_2iam,
              trigramme: el.trigramme,
              typeElement: el.type_element,
              localisationArchi: el.localisation_archi,
              attributAttache: el.attribut_attache,
              idContrat: el.id_contrat,
              versionContrat: el.version_contrat,
              proprietesEffectives: el.proprietes_effectives,
              exceptionsAcceptees: el.exceptions_acceptees,
              estException: Boolean(el.est_exception),
              motifExceptions: el.motif_exceptions,
              clesObligatoiresManquantes: el.cles_obligatoires_manquantes,
              estConformeContrat: Boolean(el.est_conforme_contrat),
              statutElement: el.statut_element,
            },
          };
        }
      }

      fail('NOT_FOUND', 'mapping.elementNotFound', { idProjet: proj, cle });
    });
  }

  /** 2M_EXT_L_listerElementsComplets — Lecture 2-RTT (`2M_PROC_ouvrir_lot` + `2M_empreintes` + capteurs auto). */
  function listerElementsComplets(_ctx = {}, idProjet, queryParams = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const typeElement = queryParams?.typeElement ?? queryParams?.type_element ?? null;
    const espace = queryParams?.espace ?? null;
    const nonConformes = queryParams?.nonConformes === true || queryParams?.nonConformes === 'true';

    return objects.read({ scopeId: proj }, (view) => {
      const lot = calculations.reading(view, 'elementsComplets');
      let rows = typeElement ? lot.by('type_element', typeElement) : lot.all();
      if (espace) rows = rows.filter((r) => r.espace_2iam === espace);
      if (nonConformes) rows = rows.filter((r) => !r.est_conforme_contrat);
      return rows;
    });
  }

  /** 2M_EXT_L_checksumSeq — Empreinte d'invariance `Σ(seq)` + SHA-256 canonique (paritaire JS `_2m_checksumSeq`). */
  async function checksumSeq(_ctx = {}, idProjet) {
    const proj = checks.requiredId('idProjet', idProjet);
    return runTx(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql('SELECT * FROM "2M_FUNC_checksum_seq"($1::text)'),
        [proj],
      );
      return {
        idProjet: row.id_projet,
        nbActifs: Number(row.nb_actifs),
        nbArchives: Number(row.nb_archives),
        sommeSeq: Number(row.somme_seq),
        minSeq: row.min_seq === null ? null : Number(row.min_seq),
        maxSeq: row.max_seq === null ? null : Number(row.max_seq),
        checksumSha256: row.checksum_sha256,
      };
    });
  }

  /**
   * 2M_EXT_L_construireProjection — Construit (ou sert depuis le cache RAM invalidé par `2M_versions`)
   * le tableau contigu `entries[0..N]` en accès O(1) (`< 0,001 ms`) pour un projet donné.
   */
  async function construireProjection(_ctx = {}, idProjet, { avecDetails = false, forcer = false } = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const cacheKey = `${proj}|${avecDetails ? '1' : '0'}`;

    return runTx(async (client) => {
      const { rows: [verRow] } = await query(
        client,
        sql("SELECT coalesce(sum(ver), 0)::bigint AS ver FROM \"2M_versions\" WHERE table_name IN ('2M_seq_mapping', '2M_elements_detail', '2M_contrats_proprietes')"),
      );
      const version = Number(verRow?.ver ?? 0);
      const cached = projectionCache.get(cacheKey);
      if (!forcer && cached && cached.version === version) {
        return cached.projection;
      }

      const selectSql = avecDetails
        ? `SELECT t.seq_code, t.id_2iam, t.fichier_source, t.statut,
  c.espace_2iam, c.trigramme, c.type_element, c.localisation_archi, c.attribut_attache,
  c.id_contrat, c.proprietes_effectives, c.est_exception, c.est_conforme_contrat, c.statut_element
FROM "2M_EXT_1_table_transcodage" t
LEFT JOIN "2M_EXT_1_contrats_resolus" c
  ON c.id_projet = t.id_projet AND c.id_2iam = t.id_2iam
WHERE t.id_projet = $1::text
ORDER BY t.seq_code ASC`
        : `SELECT t.seq_code, t.id_2iam, t.fichier_source, t.statut
FROM "2M_EXT_1_table_transcodage" t
WHERE t.id_projet = $1::text
ORDER BY t.seq_code ASC`;

      const [{ rows }, { rows: [chk] }] = await Promise.all([
        query(client, sql(selectSql), [proj]),
        query(client, sql('SELECT * FROM "2M_FUNC_checksum_seq"($1::text)'), [proj]),
      ]);

      const normalized = rows.map((r) => ({
        seqCode: Number(r.seq_code),
        id2iam: r.id_2iam,
        fichierSource: r.fichier_source,
        statut: r.statut,
        ...(avecDetails && r.type_element ? {
          detail: {
            espace2iam: r.espace_2iam,
            trigramme: r.trigramme,
            typeElement: r.type_element,
            localisationArchi: r.localisation_archi,
            attributAttache: r.attribut_attache,
            idContrat: r.id_contrat,
            proprietesEffectives: r.proprietes_effectives,
            estException: Boolean(r.est_exception),
            estConformeContrat: Boolean(r.est_conforme_contrat),
            statutElement: r.statut_element,
          },
        } : {}),
      }));

      const projection = _2m_createProjection({
        idProjet: proj,
        rows: normalized,
        checksum: chk ? {
          nbActifs: Number(chk.nb_actifs),
          nbArchives: Number(chk.nb_archives),
          sommeSeq: Number(chk.somme_seq),
          minSeq: chk.min_seq === null ? null : Number(chk.min_seq),
          maxSeq: chk.max_seq === null ? null : Number(chk.max_seq),
          checksumSha256: chk.checksum_sha256,
        } : null,
        genereLe: registry.clock(),
      });

      projectionCache.set(cacheKey, { version, projection });
      return projection;
    });
  }

  function invaliderProjection(idProjet = null) {
    if (idProjet === null) {
      projectionCache.clear();
      return;
    }
    projectionCache.delete(`${idProjet}|0`);
    projectionCache.delete(`${idProjet}|1`);
  }

  return {
    statuses: () => ({
      seq: Object.keys(registry.vocabulary.lists.seq_statut?.values ?? {}),
      element: Object.keys(registry.vocabulary.lists.element_statut?.values ?? {}),
    }),
    canTransitionSeq: (from, to) => from === to || objects.allowedTransitions('seq_statut', from).includes(to),
    canTransitionElement: (from, to) => from === to || objects.allowedTransitions('element_statut', from).includes(to),
    assertSeqTransition: (from, to) => objects.checkTransition('seq_statut', from, to),
    assertElementTransition: (from, to) => objects.checkTransition('element_statut', from, to),
    hasProjectionPlug: () => Boolean(projectionPlug),
    getProjectionPlug: () => projectionPlug,
    creerProjet,
    getProjet,
    allouerSeq,
    archiverSeq,
    listerSequences,
    listerTypesElements,
    creerContrat,
    enregistrerPivot,
    enregistrerElement,
    lierPivotElement,
    resoudreElement,
    listerElementsComplets,
    checksumSeq,
    construireProjection,
    invaliderProjection,
    construireProjectionDepuisLockfile: _2m_projectionFromLockfile,
  };
}
