// 2M8 — CARTOGRAPHIE (Partie II · Versant 1 complet : Apprentissage 3D, Plan du Site & Écrans Annotés).
// Regroupe 100 % des capacités de compréhension et de vision spatiale d'une application hôte sans interface graphique :
//   - Modélisation 3D (`2M_DOC_sections_ia`, indexeur `2M_EXT_R_indexerArchitecture3d`, `2M_EXT_3_graphe_360`, `corpus-3d.json`) ;
//   - Plan du Site (`2M_sitemap_noeuds`, `2M_sitemap_liens`, `2M_EXT_3_plan_du_site` 2-RTT, BFS prérequis, `sitemap-2iam.json`) ;
//   - Écrans Annotés (`2M_ecrans_elements`, `2M_EXT_3_ecrans_annotes` 2-RTT, rendus JSON / Markdown / SVG).
export const _2M_CARTOGRAPHIE = Object.freeze({
  code: '2M8',
  id: 'cartographie',
  part: 'protocole2iam',
  label: { en: '3D Knowledge, Sitemap & Annotated Screens', fr: 'Cartographie 3D, Plan du Site & Écrans Annotés' },
  purpose: {
    en: 'Complete Side 1 (AI understanding): 3D Markdown indexing, anchored doc sections, Sitemap BFS navigation and annotated screens.',
    fr: 'Versant 1 complet (compréhension IA) : indexation 3D Markdown, sections documentaires ancrées, Plan du Site BFS et écrans annotés.',
  },
  requires: ['registry', 'storage', 'objects', 'calculations', 'mapping'],
  scripts: { tables: '2m_cartographie' },
  sockets: {
    '2M_EXT_R_indexerArchitecture3d': 'single',
  },
  pistons: [
    '2M_EXT_3_graphe_360',
    '2M_EXT_3_plan_du_site',
    '2M_EXT_3_ecrans_annotes',
  ],
  readings: {
    planDuSite: { piston: '2M_EXT_3_plan_du_site', position: 2, onDemand: true },
    ecransAnnotes: { piston: '2M_EXT_3_ecrans_annotes', position: 3, onDemand: true },
  },
  levers: {
    '2M_EXT_L_indexerArchitecture3d': {
      method: 'POST',
      path: '/cartographie/projets/:idProjet/indexer-3d',
      label: { en: 'Index 3D Markdown architecture and pivot anchors', fr: 'Indexer la modélisation 3D Markdown et ses ancres pivots' },
    },
    '2M_EXT_L_listerPlanDuSite': {
      method: 'GET',
      path: '/cartographie/projets/:idProjet/plan-du-site',
      label: { en: 'Read Site Map via 2-RTT fingerprinted reading', fr: 'Lire le Plan du Site en lecture 2-RTT à empreinte' },
    },
    '2M_EXT_L_trouverChemin': {
      method: 'POST',
      path: '/cartographie/projets/:idProjet/plan-du-site/chemin',
      label: { en: 'Compute shortest prerequisite-aware path between two screens', fr: 'Calculer le plus court chemin entre deux écrans (avec prérequis)' },
    },
    '2M_EXT_L_exporterSitemap': {
      method: 'GET',
      path: '/cartographie/projets/:idProjet/sitemap',
      label: { en: 'Export deterministic sitemap-2iam.json', fr: 'Exporter le fichier déterministe sitemap-2iam.json' },
    },
    '2M_EXT_L_exporterCorpus3d': {
      method: 'GET',
      path: '/cartographie/projets/:idProjet/corpus-3d',
      label: { en: 'Export deterministic corpus-3d.json', fr: 'Exporter le fichier déterministe corpus-3d.json' },
    },
    '2M_EXT_L_enregistrerElementEcran': {
      method: 'POST',
      path: '/cartographie/projets/:idProjet/ecrans/:codeEcran/elements',
      label: { en: 'Register annotated screen control', fr: 'Enregistrer un contrôle sur un écran annoté' },
    },
    '2M_EXT_L_listerEcransAnnotes': {
      method: 'GET',
      path: '/cartographie/projets/:idProjet/ecrans',
      label: { en: 'Read annotated screens via 2-RTT reading', fr: 'Lire les écrans annotés en lecture 2-RTT' },
    },
    '2M_EXT_L_exporterEcranAnnote': {
      method: 'GET',
      path: '/cartographie/projets/:idProjet/ecrans/:codeEcran/rendu',
      label: { en: 'Render annotated screen descriptor, Markdown and SVG', fr: 'Exporter le descripteur, le Markdown et le SVG d’un écran annoté' },
    },
  },
  messages: {
    'cartographie.mdSourceRequired': { en: 'Provide either racineDir or fichiersMd map to index 3D architecture.', fr: 'Fournir soit racineDir, soit fichiersMd pour indexer la modélisation 3D.' },
    'cartographie.screenNotFound': { en: 'Annotated screen “{codeEcran}” not found in project “{idProjet}”.', fr: 'Écran annoté « {codeEcran} » introuvable dans le projet « {idProjet} ».' },
    'cartographie.idInvalid': { en: 'Invalid self-delimited 2IAM identifier: {id2iam}.', fr: 'Identifiant 2IAM auto-délimité invalide : {id2iam}.' },
  },
});
