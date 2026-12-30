// MOTEUR 2IAM (2M8) — Cartographie runtime (Partie II · Versant 1 complet : Apprentissage 3D, Plan du Site & Écrans Annotés).
import { _2m_isValidId2iam } from '../../shared/2m_codec.mjs';
import { _2m_buildCorpus3dJson, _2m_buildSitemapJson, _2m_findShortestPath, _2m_writeJsonFile } from './2m_architecture3d.mjs';
import {
  _2m_buildScreenDescriptor,
  _2m_renderAnnotatedScreenMd,
  _2m_renderAnnotatedScreenSvg,
  _2m_writeScreenArtifact,
} from './2m_ecrans_annotes.mjs';
import { _2m_indexMarkdown3d } from './2m_indexer_3d.mjs';

const _2M_TYPES_CONTROLES = [
  'bouton', 'input', 'liste', 'checkbox', 'lien',
  'onglet', 'formulaire', 'table_grille', 'zone_affichage', 'statut_retour',
];
const _2M_CARTO_SOCKETS = Object.freeze(['2M_EXT_R_indexerArchitecture3d']);

export function _2m_mount({ registry, storage, objects, calculations, mapping }, { assembly }) {
  const { fail, checks } = registry;
  const { database, names, query } = storage;
  const sql = names.sql;

  const customIndexer = assembly.plugs['2M_EXT_R_indexerArchitecture3d'] ?? null;

  // ---------- 1. Sections Documentaires Ancrées & Graphe 360° (Modélisation 3D) ----------

  async function enregistrerSectionDoc(_ctx = {}, idProjet, input = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const idSection = checks.requiredId('idSection', input.idSection ?? input.id_section);
    const docSource = checks.nonEmptyText('docSource', input.docSource ?? input.doc_source);
    const cheminMd = input.cheminMd ?? input.chemin_md ?? null;
    const titre = checks.nonEmptyText('titre', input.titre);
    const niveau = checks.integer('niveau', input.niveau ?? 1, { min: 1, max: 6 });
    const ordre = checks.integer('ordre', input.ordre ?? 0, { min: 0, max: 100_000 });
    const resumeIa = checks.text('resumeIa', input.resumeIa ?? input.resume_ia ?? '');
    const contenuParagraphe = checks.text('contenuParagraphe', input.contenuParagraphe ?? input.contenu_paragraphe ?? '');
    const clesPivots = [...new Set(input.clesPivots ?? input.cles_pivots ?? [])].sort();
    const ids2iam = [...new Set(input.ids2iam ?? input.ids_2iam ?? [])].sort();
    const codeEcran = input.codeEcran ?? input.code_ecran ?? null;
    const statut = checks.choice('statut', input.statut, ['actif', 'archive'], 'actif');

    return database.transaction(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql(`INSERT INTO "2M_DOC_sections_ia"
  (id_projet, id_section, doc_source, chemin_md, titre, niveau, ordre, resume_ia, contenu_paragraphe, cles_pivots, ids_2iam, code_ecran, statut)
VALUES ($1::text, $2::text, $3::text, $4::text, $5::text, $6::integer, $7::integer, $8::text, $9::text, $10::text[], $11::text[], $12::text, $13::text)
ON CONFLICT (id_projet, id_section) DO UPDATE
  SET doc_source = EXCLUDED.doc_source,
      chemin_md = EXCLUDED.chemin_md,
      titre = EXCLUDED.titre,
      niveau = EXCLUDED.niveau,
      ordre = EXCLUDED.ordre,
      resume_ia = EXCLUDED.resume_ia,
      contenu_paragraphe = EXCLUDED.contenu_paragraphe,
      cles_pivots = EXCLUDED.cles_pivots,
      ids_2iam = EXCLUDED.ids_2iam,
      code_ecran = EXCLUDED.code_ecran,
      statut = EXCLUDED.statut,
      modifie_le = now()
RETURNING id_projet, id_section, doc_source, chemin_md, titre, niveau, ordre, resume_ia, cles_pivots, ids_2iam, code_ecran, statut`),
        [proj, idSection, docSource, cheminMd, titre, niveau, ordre, resumeIa, contenuParagraphe, clesPivots, ids2iam, codeEcran, statut],
      );
      return row;
    });
  }

  async function listerSectionsDoc(_ctx = {}, idProjet, { clePivot = null, docSource = null } = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    return database.transaction(async (client) => {
      const { rows } = await query(
        client,
        sql(`SELECT id_projet, id_section, doc_source, chemin_md, titre, niveau, ordre, resume_ia, contenu_paragraphe, cles_pivots, ids_2iam, code_ecran, statut
FROM "2M_DOC_sections_ia"
WHERE id_projet = $1::text
  AND statut = 'actif'
  AND ($2::text IS NULL OR $2::text = ANY (cles_pivots))
  AND ($3::text IS NULL OR doc_source = $3::text)
ORDER BY doc_source ASC, ordre ASC, id_section ASC`),
        [proj, clePivot, docSource],
      );
      return rows;
    });
  }

  async function lireGraphe360(_ctx = {}, idProjet, { clePivot = null } = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    return database.transaction(async (client) => {
      const { rows } = await query(
        client,
        sql(`SELECT * FROM "2M_EXT_3_graphe_360"
WHERE id_projet = $1::text
  AND ($2::text IS NULL OR cle_pivot = $2::text)
ORDER BY cle_pivot ASC, seq_code ASC NULLS LAST, id_2iam ASC NULLS LAST`),
        [proj, clePivot],
      );
      return rows;
    });
  }

  /** 2M_EXT_L_indexerArchitecture3d — Indexe une hiérarchie Markdown 3D et alimente pivots + sections ancrées. */
  async function indexerArchitecture3d(ctx = {}, idProjet, options = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const racineDir = options?.racineDir ?? null;
    const fichiersMd = options?.fichiersMd ?? null;
    if (!racineDir && !fichiersMd) fail('VALIDATION', 'cartographie.mdSourceRequired');

    let indexed;
    if (typeof customIndexer === 'function') {
      const customRes = await customIndexer({ idProjet: proj, racineDir, fichiersMd });
      if (customRes && Array.isArray(customRes.sections) && Array.isArray(customRes.pivots)) {
        indexed = customRes;
      }
    }
    indexed ??= _2m_indexMarkdown3d({ racineDir, fichiersMd });

    const enregistrerPivots = options?.enregistrerPivots !== false;
    if (enregistrerPivots) {
      for (const p of indexed.pivots) {
        await mapping.enregistrerPivot(ctx, proj, p);
      }
    }
    for (const s of indexed.sections) {
      await enregistrerSectionDoc(ctx, proj, s);
    }

    return {
      idProjet: proj,
      nbFichiers: indexed.nbFichiers ?? 0,
      nbPivotsIndexes: enregistrerPivots ? indexed.pivots.length : 0,
      nbSectionsIndexees: indexed.sections.length,
    };
  }

  /** 2M_EXT_L_exporterCorpus3d — Exporte le fichier plat déterministe `corpus-3d.json`. */
  async function exporterCorpus3d(ctx = {}, idProjet, options = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const [sections, graphe360, checksumSeq] = await Promise.all([
      listerSectionsDoc(ctx, proj),
      lireGraphe360(ctx, proj),
      mapping.checksumSeq(ctx, proj),
    ]);
    const built = _2m_buildCorpus3dJson({ idProjet: proj, sections, graphe360, checksumSeq });
    const cheminFichier = options?.cheminFichier ?? null;
    if (cheminFichier) _2m_writeJsonFile(cheminFichier, built.json);
    return { ...built, cheminFichier };
  }

  // ---------- 2. Plan du Site (`2M_sitemap_noeuds`, `2M_sitemap_liens`, BFS prérequis `#2`) ----------

  async function enregistrerNoeudSitemap(_ctx = {}, idProjet, input = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const codeEcran = checks.requiredId('codeEcran', input.codeEcran ?? input.code_ecran);
    const routeEcran = checks.nonEmptyText('routeEcran', input.routeEcran ?? input.route_ecran);
    const libelle = checks.nonEmptyText('libelle', input.libelle);
    const description = checks.text('description', input.description ?? '');
    const ecranParent = input.ecranParent ?? input.ecran_parent ?? null;
    const id2iamEcran = input.id2iamEcran ?? input.id_2iam_ecran ?? null;
    const clePivot = input.clePivot ?? input.cle_pivot ?? null;
    const estPointEntree = checks.yesNo('estPointEntree', input.estPointEntree ?? input.est_point_entree, { fallback: false });
    const estAccessibleDirect = checks.yesNo('estAccessibleDirect', input.estAccessibleDirect ?? input.est_accessible_direct, { fallback: true });
    const prerequisEcrans = [...new Set(input.prerequisEcrans ?? input.prerequis_ecrans ?? [])].sort();
    const metaJson = input.metaJson ?? input.meta_json ?? {};
    const statut = checks.choice('statut', input.statut, ['actif', 'archive'], 'actif');

    return database.transaction(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql(`INSERT INTO "2M_sitemap_noeuds"
  (id_projet, code_ecran, route_ecran, libelle, description, ecran_parent, id_2iam_ecran, cle_pivot,
   est_point_entree, est_accessible_direct, prerequis_ecrans, meta_json, statut)
VALUES ($1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text, $9::boolean, $10::boolean, $11::text[], $12::jsonb, $13::text)
ON CONFLICT (id_projet, code_ecran) DO UPDATE
  SET route_ecran = EXCLUDED.route_ecran,
      libelle = EXCLUDED.libelle,
      description = EXCLUDED.description,
      ecran_parent = EXCLUDED.ecran_parent,
      id_2iam_ecran = EXCLUDED.id_2iam_ecran,
      cle_pivot = EXCLUDED.cle_pivot,
      est_point_entree = EXCLUDED.est_point_entree,
      est_accessible_direct = EXCLUDED.est_accessible_direct,
      prerequis_ecrans = EXCLUDED.prerequis_ecrans,
      meta_json = EXCLUDED.meta_json,
      statut = EXCLUDED.statut,
      modifie_le = now()
RETURNING id_projet, code_ecran, route_ecran, libelle, ecran_parent, id_2iam_ecran, cle_pivot, est_point_entree, est_accessible_direct, prerequis_ecrans, statut`),
        [proj, codeEcran, routeEcran, libelle, description, ecranParent, id2iamEcran, clePivot, estPointEntree, estAccessibleDirect, prerequisEcrans, JSON.stringify(metaJson), statut],
      );
      return row;
    });
  }

  async function enregistrerLienSitemap(_ctx = {}, idProjet, input = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const idLien = checks.requiredId('idLien', input.idLien ?? input.id_lien);
    const ecranSource = checks.requiredId('ecranSource', input.ecranSource ?? input.ecran_source);
    const ecranCible = checks.requiredId('ecranCible', input.ecranCible ?? input.ecran_cible);
    const libelle = checks.text('libelle', input.libelle ?? '');
    const typeLien = checks.choice('typeLien', input.typeLien ?? input.type_lien, ['navigation', 'action_back', 'onglet', 'modale', 'retour'], 'navigation');
    const id2iamDeclencheur = input.id2iamDeclencheur ?? input.id_2iam_declencheur ?? null;
    const incidenceBack = checks.yesNo('incidenceBack', input.incidenceBack ?? input.incidence_back, { fallback: false });
    const prerequisEcrans = [...new Set(input.prerequisEcrans ?? input.prerequis_ecrans ?? [])].sort();
    const poids = checks.integer('poids', input.poids ?? 1, { min: 1, max: 1000 });
    const actif = checks.yesNo('actif', input.actif, { fallback: true });

    return database.transaction(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql(`INSERT INTO "2M_sitemap_liens"
  (id_projet, id_lien, ecran_source, ecran_cible, libelle, type_lien, id_2iam_declencheur, incidence_back, prerequis_ecrans, poids, actif)
VALUES ($1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::boolean, $9::text[], $10::integer, $11::boolean)
ON CONFLICT (id_projet, id_lien) DO UPDATE
  SET ecran_source = EXCLUDED.ecran_source,
      ecran_cible = EXCLUDED.ecran_cible,
      libelle = EXCLUDED.libelle,
      type_lien = EXCLUDED.type_lien,
      id_2iam_declencheur = EXCLUDED.id_2iam_declencheur,
      incidence_back = EXCLUDED.incidence_back,
      prerequis_ecrans = EXCLUDED.prerequis_ecrans,
      poids = EXCLUDED.poids,
      actif = EXCLUDED.actif,
      modifie_le = now()
RETURNING id_projet, id_lien, ecran_source, ecran_cible, libelle, type_lien, id_2iam_declencheur, incidence_back, prerequis_ecrans, poids, actif`),
        [proj, idLien, ecranSource, ecranCible, libelle, typeLien, id2iamDeclencheur, incidenceBack, prerequisEcrans, poids, actif],
      );
      return row;
    });
  }

  /** 2M_EXT_L_listerPlanDuSite — Lecture 2-RTT du Plan du Site (`2M_PROC_ouvrir_lot` + `2M_empreintes` + capteurs auto). */
  function listerPlanDuSite(_ctx = {}, idProjet) {
    const proj = checks.requiredId('idProjet', idProjet);
    return objects.read({ scopeId: proj }, (view) => calculations.reading(view, 'planDuSite').all());
  }

  /** 2M_EXT_L_trouverChemin — Plus court chemin BFS/Dijkstra entre deux écrans (avec prérequis séquentiels `#2`). */
  async function trouverChemin(ctx = {}, idProjet, body = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const depart = checks.requiredId('depart', body.depart);
    const arrivee = checks.requiredId('arrivee', body.arrivee);
    const dejaVisites = Array.isArray(body.dejaVisites) ? body.dejaVisites : [];
    const eviterIncidenceBack = Boolean(body.eviterIncidenceBack);

    const noeuds = await listerPlanDuSite(ctx, proj);
    const liens = noeuds.flatMap((n) => (n.liens_sortants ?? []).map((l) => ({
      ...l,
      ecranSource: n.code_ecran,
    })));

    return _2m_findShortestPath({
      noeuds,
      liens,
      depart,
      arrivee,
      dejaVisites,
      eviterIncidenceBack,
    });
  }

  /** 2M_EXT_L_exporterSitemap — Exporte le fichier plat déterministe `sitemap-2iam.json`. */
  async function exporterSitemap(ctx = {}, idProjet, options = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const noeuds = await listerPlanDuSite(ctx, proj);
    const liens = noeuds.flatMap((n) => (n.liens_sortants ?? []).map((l) => ({
      ...l,
      ecranSource: n.code_ecran,
    })));
    const built = _2m_buildSitemapJson({ idProjet: proj, noeuds, liens });
    const cheminFichier = options?.cheminFichier ?? null;
    if (cheminFichier) _2m_writeJsonFile(cheminFichier, built.json);
    return { ...built, cheminFichier };
  }

  // ---------- 3. Écrans Annotés (`2M_ecrans_elements`, lecture 2-RTT & rendus JSON/MD/SVG) ----------

  /** 2M_EXT_L_enregistrerElementEcran — Positionne un contrôle typé sur un écran annoté (`"2M_ecrans_elements"`). */
  async function enregistrerElementEcran(_ctx = {}, idProjet, codeEcran, input = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const ecran = checks.requiredId('codeEcran', codeEcran);
    const id2iam = checks.requiredId('id2iam', input.id2iam ?? input.id_2iam);
    if (!_2m_isValidId2iam(id2iam)) fail('VALIDATION', 'cartographie.idInvalid', { id2iam });

    const typeControle = checks.choice('typeControle', input.typeControle ?? input.type_controle, _2M_TYPES_CONTROLES);
    const libelle = checks.nonEmptyText('libelle', input.libelle);
    const zone = checks.nonEmptyText('zone', input.zone ?? 'principal');
    const ligne = checks.integer('ligne', input.ligne ?? 1, { min: 1, max: 500 });
    const colonne = checks.integer('colonne', input.colonne ?? 1, { min: 1, max: 50 });
    const ordre = checks.integer('ordre', input.ordre ?? 0, { min: 0, max: 10_000 });
    const estVisible = checks.yesNo('estVisible', input.estVisible ?? input.est_visible, { fallback: true });
    const estActif = checks.yesNo('estActif', input.estActif ?? input.est_actif, { fallback: true });
    const estObligatoire = checks.yesNo('estObligatoire', input.estObligatoire ?? input.est_obligatoire, { fallback: false });
    const incidenceBack = checks.yesNo('incidenceBack', input.incidenceBack ?? input.incidence_back, { fallback: false });
    const prerequisEcrans = [...new Set(input.prerequisEcrans ?? input.prerequis_ecrans ?? [])].sort();
    const etatInitial = input.etatInitial ?? input.etat_initial ?? {};
    const idCaptureRef = checks.optionalId('idCaptureReference', input.idCaptureReference ?? input.id_capture_reference);
    const ecranArrivee = checks.optionalId('ecranArrivee', input.ecranArrivee ?? input.ecran_arrivee);
    const idStatutRetour = checks.optionalId('idStatutRetour', input.idStatutRetour ?? input.id_statut_retour);
    if (idStatutRetour && !_2m_isValidId2iam(idStatutRetour)) fail('VALIDATION', 'cartographie.idInvalid', { id2iam: idStatutRetour });

    return database.transaction(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql(`INSERT INTO "2M_ecrans_elements"
  (id_projet, code_ecran, id_2iam, type_controle, libelle, zone, ligne, colonne, ordre,
   est_visible, est_actif, est_obligatoire, incidence_back, prerequis_ecrans, etat_initial,
   id_capture_reference, ecran_arrivee, id_statut_retour)
VALUES ($1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::integer, $8::integer, $9::integer,
        $10::boolean, $11::boolean, $12::boolean, $13::boolean, $14::text[], $15::jsonb, $16::text, $17::text, $18::text)
ON CONFLICT (id_projet, code_ecran, id_2iam) DO UPDATE
  SET type_controle = EXCLUDED.type_controle,
      libelle = EXCLUDED.libelle,
      zone = EXCLUDED.zone,
      ligne = EXCLUDED.ligne,
      colonne = EXCLUDED.colonne,
      ordre = EXCLUDED.ordre,
      est_visible = EXCLUDED.est_visible,
      est_actif = EXCLUDED.est_actif,
      est_obligatoire = EXCLUDED.est_obligatoire,
      incidence_back = EXCLUDED.incidence_back,
      prerequis_ecrans = EXCLUDED.prerequis_ecrans,
      etat_initial = EXCLUDED.etat_initial,
      id_capture_reference = EXCLUDED.id_capture_reference,
      ecran_arrivee = EXCLUDED.ecran_arrivee,
      id_statut_retour = EXCLUDED.id_statut_retour,
      modifie_le = now()
RETURNING id_projet, code_ecran, id_2iam, type_controle, libelle, zone, ligne, colonne, ordre,
          est_visible, est_actif, est_obligatoire, incidence_back, prerequis_ecrans, etat_initial,
          id_capture_reference, ecran_arrivee, id_statut_retour`),
        [
          proj, ecran, id2iam, typeControle, libelle, zone, ligne, colonne, ordre,
          estVisible, estActif, estObligatoire, incidenceBack, prerequisEcrans, JSON.stringify(etatInitial),
          idCaptureRef, ecranArrivee, idStatutRetour,
        ],
      );
      return row;
    });
  }

  /** 2M_EXT_L_listerEcransAnnotes — Lecture 2-RTT `ecransAnnotes` (`2M_PROC_ouvrir_lot` + `2M_empreintes` + capteurs auto). */
  function listerEcransAnnotes(_ctx = {}, idProjet) {
    const proj = checks.requiredId('idProjet', idProjet);
    return objects.read({ scopeId: proj }, (view) => calculations.reading(view, 'ecransAnnotes').all());
  }

  /** 2M_EXT_L_exporterEcranAnnote — Génère le descripteur JSON + rendus Markdown & SVG déterministes d'un écran annoté. */
  async function exporterEcranAnnote(ctx = {}, idProjet, codeEcran, options = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const ecran = checks.requiredId('codeEcran', codeEcran);
    const rows = await listerEcransAnnotes(ctx, proj);
    const found = rows.find((r) => r.code_ecran === ecran);
    if (!found) fail('NOT_FOUND', 'cartographie.screenNotFound', { idProjet: proj, codeEcran: ecran });

    const built = _2m_buildScreenDescriptor(found);
    const markdown = _2m_renderAnnotatedScreenMd(built);
    const svg = _2m_renderAnnotatedScreenSvg(built);

    if (options?.cheminMd) _2m_writeScreenArtifact(options.cheminMd, markdown);
    if (options?.cheminSvg) _2m_writeScreenArtifact(options.cheminSvg, svg);
    if (options?.cheminJson) _2m_writeScreenArtifact(options.cheminJson, built.json);

    return {
      ...built,
      markdown,
      svg,
    };
  }

  return {
    declaredSockets: _2M_CARTO_SOCKETS,
    hasIndexer: () => typeof customIndexer === 'function',
    listReconcilers: () => (customIndexer !== null ? ['2M_EXT_R_indexerArchitecture3d'] : []),
    enregistrerSectionDoc,
    listerSectionsDoc,
    lireGraphe360,
    indexerArchitecture3d,
    exporterCorpus3d,
    enregistrerNoeudSitemap,
    enregistrerLienSitemap,
    listerPlanDuSite,
    trouverChemin,
    exporterSitemap,
    enregistrerElementEcran,
    listerEcransAnnotes,
    exporterEcranAnnote,
  };
}
