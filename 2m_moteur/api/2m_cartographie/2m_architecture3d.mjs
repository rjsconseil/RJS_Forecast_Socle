// MOTEUR 2IAM (2M7) — Algorithme de plus court chemin du Plan du Site (BFS/Dijkstra avec prérequis séquentiels `#2`)
// et générateurs déterministes des projections plates `sitemap-2iam.json` et `corpus-3d.json` (`#7`).
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const _2M_SITEMAP_SCHEMA = '2iam-sitemap-v1';
export const _2M_CORPUS_3D_SCHEMA = '2iam-corpus-3d-v1';

const _2m_sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

/**
 * Calcule le plus court chemin optimal dans le Plan du Site entre `depart` et `arrivee`
 * en respectant strictement les écrans prérequis séquentiels (`prerequisEcrans` des nœuds et des liens `#2`).
 * Utilise une recherche de plus court chemin sur l'espace d'états `(ecran, masquePrerequisVisites)`.
 *
 * @param {{ noeuds: readonly any[], liens: readonly any[], depart: string, arrivee: string, dejaVisites?: readonly string[], eviterIncidenceBack?: boolean }} spec
 */
export function _2m_findShortestPath({
  noeuds = [],
  liens = [],
  depart,
  arrivee,
  dejaVisites = [],
  eviterIncidenceBack = false,
}) {
  const nodesByCode = new Map();
  for (const n of noeuds) {
    const code = n.codeEcran ?? n.code_ecran;
    nodesByCode.set(code, {
      codeEcran: code,
      routeEcran: n.routeEcran ?? n.route_ecran,
      libelle: n.libelle ?? code,
      estAccessibleDirect: n.estAccessibleDirect ?? n.est_accessible_direct ?? true,
      prerequisEcrans: [...(n.prerequisEcrans ?? n.prerequis_ecrans ?? [])],
    });
  }

  if (!nodesByCode.has(depart)) {
    return Object.freeze({ trouve: false, mode: 'inaccessible', depart, arrivee, raison: `écran de départ inconnu : ${depart}`, etapes: [], ecransTraverses: [] });
  }
  if (!nodesByCode.has(arrivee)) {
    return Object.freeze({ trouve: false, mode: 'inaccessible', depart, arrivee, raison: `écran d’arrivée inconnu : ${arrivee}`, etapes: [], ecransTraverses: [] });
  }

  // Normalise les liens actifs et indexe par source.
  const adj = new Map();
  const relevantPrereqsSet = new Set();
  for (const n of nodesByCode.values()) {
    for (const req of n.prerequisEcrans) relevantPrereqsSet.add(req);
  }
  for (const raw of liens) {
    if (raw.actif === false) continue;
    if (eviterIncidenceBack && (raw.incidenceBack ?? raw.incidence_back)) continue;
    const src = raw.ecranSource ?? raw.ecran_source;
    const dst = raw.ecranCible ?? raw.ecran_cible;
    if (!nodesByCode.has(src) || !nodesByCode.has(dst)) continue;
    const prerequis = [...(raw.prerequisEcrans ?? raw.prerequis_ecrans ?? [])];
    for (const req of prerequis) relevantPrereqsSet.add(req);
    const edge = {
      idLien: raw.idLien ?? raw.id_lien,
      de: src,
      vers: dst,
      libelle: raw.libelle ?? '',
      typeLien: raw.typeLien ?? raw.type_lien ?? 'navigation',
      id2iamDeclencheur: raw.id2iamDeclencheur ?? raw.id_2iam_declencheur ?? null,
      seqCodeDeclencheur: raw.seqCodeDeclencheur ?? raw.seq_code_declencheur ?? null,
      coupleDeclencheur: raw.coupleDeclencheur ?? raw.couple_declencheur ?? null,
      incidenceBack: Boolean(raw.incidenceBack ?? raw.incidence_back),
      prerequisEcrans: prerequis,
      poids: Math.max(1, Number(raw.poids ?? 1)),
    };
    let list = adj.get(src);
    if (!list) {
      list = [];
      adj.set(src, list);
    }
    list.push(edge);
  }

  // Tri déterministe des arêtes (poids croissant puis idLien).
  for (const list of adj.values()) {
    list.sort((a, b) => a.poids - b.poids || (a.idLien < b.idLien ? -1 : a.idLien > b.idLien ? 1 : 0));
  }

  const relevantList = [...relevantPrereqsSet].sort();
  const bitOf = new Map(relevantList.map((code, idx) => [code, 1n << BigInt(idx)]));

  const maskFromSet = (codes) => {
    let m = 0n;
    for (const code of codes) {
      const b = bitOf.get(code);
      if (b !== undefined) m |= b;
    }
    return m;
  };

  const hasAll = (mask, reqs) => {
    for (const r of reqs) {
      const b = bitOf.get(r);
      if (b !== undefined && (mask & b) === 0n) return false;
    }
    return true;
  };

  const startVisited = new Set([...dejaVisites, depart]);
  const startMask = maskFromSet(startVisited);

  // Cas trivial : déjà sur l'écran cible.
  if (depart === arrivee) {
    return Object.freeze({
      trouve: true,
      mode: 'deja_sur_ecran',
      depart,
      arrivee,
      coutTotal: 0,
      nbEtapes: 0,
      etapes: Object.freeze([]),
      ecransTraverses: Object.freeze([depart]),
      prerequisSatisfaits: Object.freeze([...startVisited].sort()),
    });
  }

  // Dijkstra exact sur l'espace `(ecran, mask)` (file de priorité légère par coût croissant).
  const startKey = `${depart}|${startMask}`;
  const bestCost = new Map([[startKey, 0]]);
  const queue = [{ code: depart, mask: startMask, cost: 0, steps: [], screens: [depart] }];

  let safety = 0;
  const maxStates = Math.max(4096, nodesByCode.size * 256);

  while (queue.length > 0 && safety < maxStates) {
    safety += 1;
    // Extraire le sommet de coût minimal (ordre déterministe : coût puis nombre d'étapes).
    let bestIdx = 0;
    for (let i = 1; i < queue.length; i += 1) {
      if (queue[i].cost < queue[bestIdx].cost || (queue[i].cost === queue[bestIdx].cost && queue[i].steps.length < queue[bestIdx].steps.length)) {
        bestIdx = i;
      }
    }
    const current = queue.splice(bestIdx, 1)[0];
    const currKey = `${current.code}|${current.mask}`;
    if (current.cost > (bestCost.get(currKey) ?? Infinity)) continue;

    if (current.code === arrivee) {
      return Object.freeze({
        trouve: true,
        mode: 'chemin_navigation',
        depart,
        arrivee,
        coutTotal: current.cost,
        nbEtapes: current.steps.length,
        etapes: Object.freeze(current.steps.map((s) => Object.freeze(s))),
        ecransTraverses: Object.freeze(current.screens),
      });
    }

    for (const edge of adj.get(current.code) ?? []) {
      const targetNode = nodesByCode.get(edge.vers);
      // Vérifie les prérequis du lien ET les prérequis de l'écran cible !
      if (!hasAll(current.mask, edge.prerequisEcrans)) continue;
      if (!hasAll(current.mask, targetNode.prerequisEcrans)) continue;

      const nextMask = current.mask | (bitOf.get(edge.vers) ?? 0n);
      const nextCost = current.cost + edge.poids;
      const nextKey = `${edge.vers}|${nextMask}`;
      if (nextCost < (bestCost.get(nextKey) ?? Infinity)) {
        bestCost.set(nextKey, nextCost);
        queue.push({
          code: edge.vers,
          mask: nextMask,
          cost: nextCost,
          steps: [...current.steps, edge],
          screens: [...current.screens, edge.vers],
        });
      }
    }
  }

  // Diagnostic des prérequis non satisfaits si la cible était protégée.
  const target = nodesByCode.get(arrivee);
  const prerequisManquants = target.prerequisEcrans.filter((r) => !startVisited.has(r));
  return Object.freeze({
    trouve: false,
    mode: 'inaccessible',
    depart,
    arrivee,
    coutTotal: null,
    nbEtapes: 0,
    etapes: Object.freeze([]),
    ecransTraverses: Object.freeze([]),
    prerequisManquants: Object.freeze(prerequisManquants),
  });
}

/**
 * Construit le fichier plat déterministe `sitemap-2iam.json` (zéro champ volatil → SHA-256 reproductible).
 */
export function _2m_buildSitemapJson({ idProjet, noeuds = [], liens = [] }) {
  const orderedNodes = [...noeuds]
    .map((n) => ({
      codeEcran: n.code_ecran ?? n.codeEcran,
      routeEcran: n.route_ecran ?? n.routeEcran,
      libelle: n.libelle,
      description: n.description ?? '',
      ecranParent: n.ecran_parent ?? n.ecranParent ?? null,
      id2iamEcran: n.id_2iam_ecran ?? n.id2iamEcran ?? null,
      seqCodeEcran: n.seq_code_ecran ?? n.seqCodeEcran ?? null,
      coupleEcran: n.couple_ecran ?? n.coupleEcran ?? null,
      clePivot: n.cle_pivot ?? n.clePivot ?? null,
      estPointEntree: Boolean(n.est_point_entree ?? n.estPointEntree),
      estAccessibleDirect: Boolean(n.est_accessible_direct ?? n.estAccessibleDirect ?? true),
      prerequisEcrans: [...(n.prerequis_ecrans ?? n.prerequisEcrans ?? [])].sort(),
      sectionsDoc: [...(n.sections_doc ?? n.sectionsDoc ?? [])].sort(),
    }))
    .sort((a, b) => (a.codeEcran < b.codeEcran ? -1 : a.codeEcran > b.codeEcran ? 1 : 0));

  const orderedLinks = [...liens]
    .map((l) => ({
      idLien: l.id_lien ?? l.idLien,
      ecranSource: l.ecran_source ?? l.ecranSource,
      ecranCible: l.ecran_cible ?? l.ecranCible,
      libelle: l.libelle ?? '',
      typeLien: l.type_lien ?? l.typeLien ?? 'navigation',
      id2iamDeclencheur: l.id_2iam_declencheur ?? l.id2iamDeclencheur ?? null,
      seqCodeDeclencheur: l.seq_code_declencheur ?? l.seqCodeDeclencheur ?? null,
      coupleDeclencheur: l.couple_declencheur ?? l.coupleDeclencheur ?? null,
      incidenceBack: Boolean(l.incidence_back ?? l.incidenceBack),
      prerequisEcrans: [...(l.prerequis_ecrans ?? l.prerequisEcrans ?? [])].sort(),
      poids: Number(l.poids ?? 1),
    }))
    .sort((a, b) => (a.idLien < b.idLien ? -1 : a.idLien > b.idLien ? 1 : 0));

  const sitemap = {
    schema: _2M_SITEMAP_SCHEMA,
    idProjet,
    stats: {
      nbNoeuds: orderedNodes.length,
      nbLiens: orderedLinks.length,
      nbPointsEntree: orderedNodes.filter((n) => n.estPointEntree).length,
      nbAvecPrerequis: orderedNodes.filter((n) => n.prerequisEcrans.length > 0).length,
    },
    noeuds: orderedNodes,
    liens: orderedLinks,
  };

  const json = `${JSON.stringify(sitemap, null, 2)}\n`;
  return Object.freeze({ sitemap, json, sha256Fichier: _2m_sha256(json) });
}

/**
 * Construit le fichier plat déterministe `corpus-3d.json` reliant :
 *   Sections Doc (paragraphes) ↔ Clés Pivots (`idClé/Objet`) ↔ Fichiers code ↔ `id_2iam / numSeq` ↔ Contrats.
 */
export function _2m_buildCorpus3dJson({ idProjet, sections = [], graphe360 = [], checksumSeq = null }) {
  const orderedSections = [...sections]
    .map((s) => ({
      idSection: s.id_section ?? s.idSection,
      docSource: s.doc_source ?? s.docSource,
      cheminMd: s.chemin_md ?? s.cheminMd ?? null,
      titre: s.titre,
      niveau: Number(s.niveau ?? 1),
      ordre: Number(s.ordre ?? 0),
      resumeIa: s.resume_ia ?? s.resumeIa ?? '',
      clesPivots: [...(s.cles_pivots ?? s.clesPivots ?? [])].sort(),
      ids2iam: [...(s.ids_2iam ?? s.ids2iam ?? [])].sort(),
      codeEcran: s.code_ecran ?? s.codeEcran ?? null,
    }))
    .sort((a, b) => (a.docSource < b.docSource ? -1 : a.docSource > b.docSource ? 1 : a.ordre - b.ordre || (a.idSection < b.idSection ? -1 : 1)));

  const parPivotMap = new Map();
  for (const row of graphe360) {
    const cle = row.cle_pivot ?? row.clePivot;
    let bucket = parPivotMap.get(cle);
    if (!bucket) {
      bucket = {
        clePivot: cle,
        codeElement: row.code_element ?? row.codeElement ?? null,
        ongletXlsx: row.onglet_xlsx ?? row.ongletXlsx ?? null,
        natureObjet: row.nature_objet ?? row.natureObjet ?? null,
        nomObjet: row.nom_objet ?? row.nomObjet ?? null,
        fichierSource: row.fichier_source_objet ?? row.fichierSource ?? null,
        docArchiRef: row.doc_archi_ref ?? row.docArchiRef ?? '',
        sectionsDoc: [...new Set(row.sections_doc ?? row.sectionsDoc ?? [])].sort(),
        elements: [],
      };
      parPivotMap.set(cle, bucket);
    }
    const id2iam = row.id_2iam ?? row.id2iam ?? null;
    if (id2iam) {
      bucket.elements.push({
        id2iam,
        seqCode: row.seq_code === null || row.seq_code === undefined ? null : Number(row.seq_code),
        coupleLisible: row.couple_lisible ?? null,
        statutSeq: row.statut_seq ?? 'non_alloue',
        espace2iam: row.espace_2iam ?? null,
        trigramme: row.trigramme ?? null,
        typeElement: row.type_element ?? null,
        localisationArchi: row.localisation_archi ?? null,
        attributAttache: row.attribut_attache ?? null,
        idContrat: row.id_contrat ?? null,
        estException: Boolean(row.est_exception),
        estConformeContrat: row.est_conforme_contrat === null || row.est_conforme_contrat === undefined ? null : Boolean(row.est_conforme_contrat),
        relationType: row.relation_type ?? null,
      });
    }
  }

  const pivots = [...parPivotMap.values()]
    .map((p) => ({
      ...p,
      elements: p.elements.sort((a, b) => (a.seqCode ?? 2147483647) - (b.seqCode ?? 2147483647) || (a.id2iam < b.id2iam ? -1 : 1)),
    }))
    .sort((a, b) => (a.clePivot < b.clePivot ? -1 : a.clePivot > b.clePivot ? 1 : 0));

  const corpus = {
    schema: _2M_CORPUS_3D_SCHEMA,
    idProjet,
    checksumSeq,
    stats: {
      nbSectionsDoc: orderedSections.length,
      nbPivots: pivots.length,
      nbElementsLies: pivots.reduce((acc, p) => acc + p.elements.length, 0),
    },
    sections: orderedSections,
    pivots,
  };

  const json = `${JSON.stringify(corpus, null, 2)}\n`;
  return Object.freeze({ corpus, json, sha256Fichier: _2m_sha256(json) });
}

/** Écrit un fichier JSON plat sur disque en créant les dossiers parents si nécessaire. */
export function _2m_writeJsonFile(cheminFichier, json) {
  mkdirSync(dirname(cheminFichier), { recursive: true });
  writeFileSync(cheminFichier, json, 'utf8');
}
