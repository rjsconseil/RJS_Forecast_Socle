// La liste des documents officiels : une seule fois, ici. La fabrique des PDF, le contrôle de synchronisation (scripts/verifier-docs-officielles.mjs),
// le fichier Excel de repérage (scripts/generer-repertoire-documentation.mjs) et la fiche de chaque document la lisent.
export const VERSION_CORPUS = '3.0';
export const DATE_CORPUS = '31 décembre 2026';
export const PLATEFORME = '3.0.0';

const t = (a, fonce, fond, trait) => ({ a, fonce, fond, trait });

/** Dans l'ordre de lecture. `remplace` : les références d'avant la V3 que ce document reprend. */
export const CORPUS = [
  { cle: 'da-01-architecture-plateforme', reference: 'RJSF-DA-01', genre: 'Dossier d’architecture', titre: 'Architecture de la plateforme', theme: '1. Architecture', dossier: '1_Architecture', fichier: 'RJSF-DA-01_Architecture-de-la-plateforme',
    couleurs: t('#4338ca', '#1e1b4b', '#eef2ff', '#c7d2fe'),
    resume: 'La vue d’ensemble : façade, CHUB, jambe 2, trois moteurs, niveaux N0 à N3, coquille du site, sécurité et contrôles.',
    lecteurs: 'Tout le monde, en premier', remplace: ['RJSF-DA-00', 'RJSF-DE-01', 'RJSF-DE-02', 'RJSF-DE-03'] },
  { cle: 'da-02-architecture-multi-chub', reference: 'RJSF-DA-02', genre: 'Dossier d’architecture', titre: 'Architecture multi-CHUB', theme: '1. Architecture', dossier: '1_Architecture', fichier: 'RJSF-DA-02_Architecture-multi-CHUB',
    couleurs: t('#6d28d9', '#2e1065', '#f5f0ff', '#d8c8fb'),
    resume: 'Plusieurs CHUB derrière une façade : comptes, données, répliques, pannes, mesures de charge et dimensionnement.',
    lecteurs: 'Architectes et exploitants', remplace: [] },
  { cle: 'mr-01-moteur-du-site', reference: 'RJSF-MR-01', genre: 'Manuel de référence', titre: 'Moteur du site', theme: '2. Moteurs', dossier: '2_Moteurs', fichier: 'RJSF-MR-01_Moteur-du-site',
    couleurs: t('#1e40af', '#12235c', '#eef3fe', '#b9cbf5'),
    resume: 'Le moteur `M_` et son m_shell : réglages, calculs, cycles, écriture, lecture, installation et limites.',
    lecteurs: 'Développeurs et assistants IA', remplace: [] },
  { cle: 'mr-02-moteur-de-financement', reference: 'RJSF-MR-02', genre: 'Manuel de référence', titre: 'Moteur de Financement', theme: '2. Moteurs', dossier: '2_Moteurs', fichier: 'RJSF-MR-02_Moteur-de-Financement',
    couleurs: t('#0f766e', '#0b3b38', '#ebf7f5', '#a9d9d2'),
    resume: 'Le moteur `F_` : la vie d’une enveloppe, ses organes, son service autonome et son branchement au site.',
    lecteurs: 'Développeurs et assistants IA', remplace: [] },
  { cle: 'mr-03-moteur-2iam', reference: 'RJSF-MR-03', genre: 'Manuel de référence', titre: 'Moteur 2IAM', theme: '2. Moteurs', dossier: '2_Moteurs', fichier: 'RJSF-MR-03_Moteur-2IAM',
    couleurs: t('#a21caf', '#4a044e', '#fdf2fe', '#ecc4f1'),
    resume: 'Le moteur `2M_` : numéroter les éléments d’écran pour qu’une IA comprenne le site et agisse par CHUB.',
    lecteurs: 'Développeurs, intégrateurs d’une IA', remplace: ['2IAM-01', '2IAM-FC-01', '2IAM-FC-02', 'RJSF-J2-2M-01', 'RJSF-J2-2M-02', 'RJSF-J2-2M-03', 'RJSF-J2-2M-04'] },
  { cle: 'mr-04-chub', reference: 'RJSF-MR-04', genre: 'Manuel de référence', titre: 'CHUB', theme: '3. CHUB', dossier: '3_CHUB', fichier: 'RJSF-MR-04_CHUB',
    couleurs: t('#c2410c', '#5a1e06', '#fff3ec', '#f6c9ae'),
    resume: 'Le passage unique entre les écrans et le serveur : demandes, transports, contrats, erreurs, temps réel, SDK et administration.',
    lecteurs: 'Développeurs, intégrateurs', remplace: [] },
  { cle: 'md-01-developpement-parametrage', reference: 'RJSF-MD-01', genre: 'Guide pratique', titre: 'Développement, paramétrage et Forge', theme: '4. Développement', dossier: '4_Developpement', fichier: 'RJSF-MD-01_Developpement-parametrage-et-Forge',
    couleurs: t('#b45309', '#451a03', '#fef6e7', '#f3cfa0'),
    resume: 'Les gestes : installer un poste, créer une application, ajouter une demande et un calcul, régler, passer les contrôles, se servir de la Forge.',
    lecteurs: 'Développeurs, paramétreurs, assistants IA', remplace: ['RJSF-DEV-01', 'RJSF-DEV-02', 'RJSF-J2-EP-10'] },
  { cle: 'me-01-installation-deploiement', reference: 'RJSF-ME-01', genre: 'Manuel d’exploitation', titre: 'Installation et déploiement', theme: '5. Exploitation', dossier: '5_Exploitation', fichier: 'RJSF-ME-01_Installation-et-deploiement',
    couleurs: t('#0369a1', '#082f49', '#eef8fe', '#b5dcf3'),
    resume: 'Installer, configurer, mettre à jour, livrer et revenir en arrière, sur Mac, serveur Linux ou Docker.',
    lecteurs: 'Exploitants', remplace: ['RJSF-PE-01', 'OUT-MNT-01', 'OUT-MNT-02', 'OUT-MNT-03', 'RJSF-J2-EP-02', 'RJSF-J2-EP-03', 'RJSF-J2-EP-04'] },
  { cle: 'me-02-exploitation-supervision', reference: 'RJSF-ME-02', genre: 'Manuel d’exploitation', titre: 'Exploitation et supervision', theme: '5. Exploitation', dossier: '5_Exploitation', fichier: 'RJSF-ME-02_Exploitation-et-supervision',
    couleurs: t('#be123c', '#4c0519', '#fff1f3', '#f7c3cd'),
    resume: 'Le quotidien, les douze incidents types, les performances, les mesures et les outils de la jambe 2.',
    lecteurs: 'Exploitants', remplace: ['RJSF-PRG-00', 'RJSF-ME-00', 'RJSF-ME-03', 'RJSF-PE-02', 'RJSF-OT-00', 'OUT-PRG-01', 'OUT-MCO-01', 'OUT-MCO-02', 'OUT-MCO-03', 'OUT-SUP-01', 'OUT-SUP-02', 'OUT-SUP-03', 'RJSF-J2-EP-00', 'RJSF-J2-EP-01', 'RJSF-J2-EP-05', 'RJSF-J2-EP-06', 'RJSF-J2-EP-07', 'RJSF-J2-EP-08', 'RJSF-J2-EP-09', 'PROMPT-P0', 'PROMPT-P1', 'PROMPT-P2', 'PROMPT-P3'] },
  { cle: 'ma-01-applications', reference: 'RJSF-MA-01', genre: 'Manuel des applications', titre: 'Les applications', theme: '6. Applications', dossier: '6_Applications', fichier: 'RJSF-MA-01_Les-applications',
    couleurs: t('#15803d', '#052e16', '#eefaf1', '#b4e2c1'),
    resume: 'Ce que fait chaque application, ses notions, ses règles et ce qu’elle demande aux services communs.',
    lecteurs: 'Utilisateurs avancés, concepteurs', remplace: ['RJSF-BPM-01'] },
  { cle: 'st-01-methode-et-trajectoire', reference: 'RJSF-ST-01', genre: 'Méthode et trajectoire', titre: 'Méthode, limites et trajectoire', theme: '7. Trajectoire', dossier: '7_Trajectoire', fichier: 'RJSF-ST-01_Methode-limites-et-trajectoire',
    couleurs: t('#475569', '#0f172a', '#f3f6f9', '#cbd5e1'),
    resume: 'La méthode GIAM, le nommage, ce que la V3 ne fait pas encore, et l’ordre des travaux.',
    lecteurs: 'Direction du projet', remplace: ['RJSF-ST-00', 'RJSF-ST-02', 'RJSF-ST-03', 'GIAM-FC-01'] },
];

export const documentDe = (cle) => {
  const d = CORPUS.find((x) => x.cle === cle);
  if (!d) throw new Error(`Document « ${cle} » absent de outils/corpus.mjs.`);
  return d;
};

const HISTORIQUE_V3 = 'Passage de toute la documentation en V3 : un seul corpus de onze documents, relu contre le code de la plateforme 3.0.0';

/** Complète la fiche d'un document avec ce que tous partagent : titre, version, date, documents liés. */
export function ficheV3(cle, propre) {
  const d = documentDe(cle);
  const { historique = [], identite = [], perimetre = [], voir = [], ...reste } = propre;
  return {
    cle, dossier: d.dossier, fichier: d.fichier, reference: d.reference, genre: d.genre, titre: d.titre, couleurs: d.couleurs,
    serie: 'RJS Forecast · Documentation officielle V3',
    tailleTitre: Math.min(47, Math.round(1030 / d.titre.length)),
    courant: `${d.titre} · ${d.genre}`,
    version: VERSION_CORPUS,
    etat: 'version officielle',
    date: DATE_CORPUS,
    identite: [
      ['Référence', d.reference],
      ['Titre', `${d.titre}, ${d.genre.charAt(0).toLowerCase()}${d.genre.slice(1)}`],
      ['Version', `${VERSION_CORPUS}, version officielle`],
      ['Date', DATE_CORPUS],
      ['Responsable', 'Roosevelt JEAN-SIMON'],
      ['Rédaction', 'Équipe RJS Forecast (avec assistance IA), à partir du code et de la base installée'],
      ...identite,
    ],
    public: d.lecteurs,
    perimetre: [['Plateforme', `RJS Forecast ${PLATEFORME}, branche principale du dépôt au ${DATE_CORPUS}`], ...perimetre],
    historique: [[VERSION_CORPUS, DATE_CORPUS, d.remplace.length ? `${HISTORIQUE_V3}. Reprend ${d.remplace.length > 4 ? `${d.remplace.length} documents antérieurs (liste dans le fichier Excel de repérage)` : d.remplace.join(', ')}` : HISTORIQUE_V3], ...historique],
    lies: [
      ...CORPUS.filter((x) => x.cle !== cle && (x.reference === 'RJSF-DA-01' || voir.includes(x.reference.slice(-5)))).map((x) => [x.reference, `${x.titre}, ${x.genre.charAt(0).toLowerCase()}${x.genre.slice(1)}`]),
      ['RJSF-RP-01', 'Répertoire des objets (classeur Excel)'],
      ['Repérage', '`00_REPERTOIRE-DOCUMENTATION-OFFICIELLE_V3.xlsx`, la liste de tous les documents'],
    ],
    ...reste,
  };
}
