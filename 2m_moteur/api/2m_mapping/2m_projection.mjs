// MOTEUR 2IAM (2M6) — Projection RAM contiguë `entries[0..N]` en accès O(1) (< 0,001 ms).
// Peut être bâtie soit depuis PostgreSQL (`2M_EXT_1_table_transcodage` + `2M_EXT_1_contrats_resolus`),
// soit à froid directement depuis un `2iam-mapping.lock.json` sans aucune requête base.
import { _2m_checksumSeq } from '../../shared/2m_codec.mjs';

/**
 * Construit un snapshot RAM immuable indexé en tableau contigu `entries[0..N]` (`O(1)` pur)
 * plus index inversé `Map(id_2iam -> entry)` (`O(1)` amorti) et regroupement par fichier source.
 * @param {{ idProjet: string, rows: readonly Record<string, any>[], checksum?: any, genereLe?: string }} spec
 */
export function _2m_createProjection({ idProjet, rows = [], checksum = null, genereLe = new Date().toISOString() }) {
  let maxSeq = 0;
  for (const r of rows) {
    const seq = Number(r.seqCode ?? r.seq_code);
    if (Number.isSafeInteger(seq) && seq > maxSeq) maxSeq = seq;
  }

  const entries = new Array(maxSeq + 1).fill(null);
  const byIdMap = new Map();
  const byFileMap = new Map();
  const actifs = [];
  const seqsActifs = [];

  for (const raw of rows) {
    const seqCode = Number(raw.seqCode ?? raw.seq_code);
    const id2iam = String(raw.id2iam ?? raw.id_2iam);
    const statut = String(raw.statut ?? (seqCode === 0 ? 'sentinelle' : 'actif'));
    const fichierSource = raw.fichierSource ?? raw.fichier_source ?? null;

    const entry = Object.freeze({
      seqCode,
      id2iam,
      coupleLisible: `${id2iam} / ${seqCode}`,
      estSentinelle: seqCode === 0,
      estActif: seqCode >= 1 && statut === 'actif',
      statut,
      fichierSource,
      ...(raw.detail ? { detail: Object.freeze({ ...raw.detail }) } : {}),
    });

    if (Number.isSafeInteger(seqCode) && seqCode >= 0) entries[seqCode] = entry;
    byIdMap.set(id2iam, entry);
    if (fichierSource) {
      let bucket = byFileMap.get(fichierSource);
      if (!bucket) {
        bucket = [];
        byFileMap.set(fichierSource, bucket);
      }
      bucket.push(entry);
    }
    if (entry.estActif) {
      actifs.push(entry);
      seqsActifs.push(seqCode);
    }
  }

  Object.freeze(entries);
  Object.freeze(actifs);
  for (const [file, list] of byFileMap) byFileMap.set(file, Object.freeze(list));

  const computedChecksum = checksum ?? _2m_checksumSeq(seqsActifs);
  const emptyList = Object.freeze([]);

  return Object.freeze({
    schema: '2iam-projection-o1-v1',
    idProjet,
    genereLe,
    taille: entries.length,
    nbActifs: actifs.length,
    entries,
    actifs,
    checksum: Object.freeze({ ...computedChecksum }),
    /** Accès tableau contigu O(1) par numéro de séquence `0..N`. */
    bySeq(seqCode) {
      const n = typeof seqCode === 'number' ? seqCode : Number(seqCode);
      if (!Number.isSafeInteger(n) || n < 0 || n >= entries.length) return null;
      return entries[n];
    },
    /** Accès index O(1) amorti par `id_2iam` complet. */
    byId(id2iam) {
      return byIdMap.get(String(id2iam)) ?? null;
    },
    /** Résolution unifiée O(1) acceptant indifféremment un `seqCode` (`1`, `"1"`) ou un `id_2iam`. */
    resolve(cle) {
      if (typeof cle === 'number') return this.bySeq(cle);
      const s = String(cle ?? '').trim();
      if (/^\d+$/.test(s)) return this.bySeq(Number(s));
      return byIdMap.get(s) ?? null;
    },
    /** Entrées rattachées à un fichier source donné. */
    byFile(fichierSource) {
      return byFileMap.get(String(fichierSource)) ?? emptyList;
    },
    /** Liste des fichiers sources connus dans cette projection. */
    files() {
      return [...byFileMap.keys()].sort();
    },
  });
}
