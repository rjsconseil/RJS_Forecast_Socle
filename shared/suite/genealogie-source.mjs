// Source canonique de l'arbre généalogique de la suite Forecast.
//
// Chaque personne de l'arbre est modélisée comme un objet-table portant son niveau hiérarchique et son prénom dans son nom
// (`N0_InterfaceProgramme`, `N1_Programme`, `N1_Ticketing`, …, `N2_Performances`) ET comme attribut explicite (`niveau`).
// Au sein de l'objet d'une personne :
//   - `personneId` est toujours le même (l'identifiant propre de cette personne) ;
//   - chaque ligne porte une relation familiale avec un `relationId` distinct, l'identifiant de l'autre personne (`autreId`),
//     et le lien de parenté (`lienParente`) tel qu'il est reçu par cette personne.
//
// La fonction `compilerGenealogieSuite(...)` produit en une passe :
//   1. `tablesParPersonne` : un objet-table éclaté par personne ;
//   2. `tableResultat`     : la table de résultat compilée qui pousse toutes les relations possibles en une fois.
//
// Recalculée uniquement à la livraison d'une application (`npm run genealogie:suite`), d'après la note de livraison
// (`CHANGELOG.md`), les fiches `shared/applications/*.json` et le manifeste des outils.

/** Les quatre lignées de la suite Forecast (fratrie + trois unions). */
export const LIGNEES_SUITE = Object.freeze({
  fratrie: Object.freeze({
    id: 'fratrie',
    nomFamille: 'Forecast',
    union: null,
    ops: 'pilotage',
    teinte: 'projets',
    air: 'cadre',
    label: 'libelle.suite.genealogie.lignee.fratrie',
    airLabel: 'libelle.suite.genealogie.air.cadre',
  }),
  maintenance: Object.freeze({
    id: 'maintenance',
    nomFamille: 'Forecast-Maintenance',
    union: 1,
    ops: 'maintenance',
    teinte: 'quotidien',
    air: 'colonne',
    label: 'libelle.suite.genealogie.lignee.maintenance',
    airLabel: 'libelle.suite.genealogie.air.colonne',
  }),
  mco: Object.freeze({
    id: 'mco',
    nomFamille: 'Forecast-MCO',
    union: 2,
    ops: 'mco',
    teinte: 'cycles',
    air: 'chapelet',
    label: 'libelle.suite.genealogie.lignee.mco',
    airLabel: 'libelle.suite.genealogie.air.chapelet',
  }),
  supervision: Object.freeze({
    id: 'supervision',
    nomFamille: 'Forecast-Supervision',
    union: 3,
    ops: 'supervision',
    teinte: 'patrimoine',
    air: 'bandeau',
    label: 'libelle.suite.genealogie.lignee.supervision',
    airLabel: 'libelle.suite.genealogie.air.bandeau',
  }),
});

/**
 * Les 14 personnes de l'arbre généalogique de la suite Forecast :
 *   - Niveau 0 (`N0`) : la mère de la fratrie (`InterfaceProgramme`, qui porte le cadre commun) ;
 *   - Niveau 1 (`N1`) : la fratrie (`Programme` frère aîné, `Ticketing`, `Connaissance`, `Forge` petites sœurs) ;
 *   - Niveau 2 (`N2`) : les neuf enfants issus des trois unions de Programme (Maintenance, MCO, Supervision).
 */
export const PERSONNES_SUITE = Object.freeze([
  // Niveau 0 : la mère de la fratrie (porte le cadre commun)
  Object.freeze({
    id: 'interface-programme',
    personneId: 'per_n0_interface_programme',
    nomTable: 'N0_InterfaceProgramme',
    niveau: 0,
    niveauCode: 'N0',
    ordre: 0,
    prenomTexte: 'Interface Programme',
    prenomCle: 'libelle.suite.genealogie.membre.interface-programme',
    lignee: 'fratrie',
    parente: 'mere',
    parentId: null,
    appId: null,
    outilId: null,
    code: null,
    fecond: true,
  }),

  // Niveau 1 : la fratrie (nom de famille : Forecast)
  Object.freeze({
    id: 'programme',
    personneId: 'per_n1_programme',
    nomTable: 'N1_Programme',
    niveau: 1,
    niveauCode: 'N1',
    ordre: 1,
    prenomTexte: 'Programme',
    prenomCle: 'libelle.suite.genealogie.membre.programme',
    lignee: 'fratrie',
    parente: 'aine',
    parentId: 'interface-programme',
    appId: 'programme',
    outilId: 'programme-cockpit',
    code: null,
    fecond: true,
  }),
  Object.freeze({
    id: 'ticketing',
    personneId: 'per_n1_ticketing',
    nomTable: 'N1_Ticketing',
    niveau: 1,
    niveauCode: 'N1',
    ordre: 2,
    prenomTexte: 'Ticketing',
    prenomCle: 'libelle.suite.genealogie.membre.ticketing',
    lignee: 'fratrie',
    parente: 'soeur',
    parentId: 'interface-programme',
    appId: 'ticketing',
    outilId: 'ticketing-file',
    code: null,
    fecond: true,
  }),
  Object.freeze({
    id: 'connaissance',
    personneId: 'per_n1_connaissance',
    nomTable: 'N1_Connaissance',
    niveau: 1,
    niveauCode: 'N1',
    ordre: 3,
    prenomTexte: 'Connaissance',
    prenomCle: 'libelle.suite.genealogie.membre.connaissance',
    lignee: 'fratrie',
    parente: 'soeur',
    parentId: 'interface-programme',
    appId: 'connaissance',
    outilId: 'connaissance-espaces',
    code: null,
    fecond: true,
  }),
  Object.freeze({
    id: 'forge',
    personneId: 'per_n1_forge',
    nomTable: 'N1_Forge',
    niveau: 1,
    niveauCode: 'N1',
    ordre: 4,
    prenomTexte: 'Forge',
    prenomCle: 'libelle.suite.genealogie.membre.forge',
    lignee: 'fratrie',
    parente: 'soeur',
    parentId: 'interface-programme',
    appId: 'forge',
    outilId: 'forge-catalogue',
    code: null,
    fecond: true,
  }),

  // Niveau 2 · 1re union : Maintenance (Forecast-Maintenance · colonne verte à gauche)
  Object.freeze({
    id: 'installation',
    personneId: 'per_n2_installation',
    nomTable: 'N2_Installation',
    niveau: 2,
    niveauCode: 'N2',
    ordre: 11,
    prenomTexte: 'Installation',
    prenomCle: 'libelle.suite.genealogie.membre.installation',
    lignee: 'maintenance',
    parente: 'enfant',
    parentId: 'programme',
    appId: 'installation',
    outilId: 'exp-installation',
    code: 'OUT-MNT-01',
    fecond: true,
  }),
  Object.freeze({
    id: 'catalogue',
    personneId: 'per_n2_catalogue',
    nomTable: 'N2_Catalogue',
    niveau: 2,
    niveauCode: 'N2',
    ordre: 12,
    prenomTexte: 'Catalogue',
    prenomCle: 'libelle.suite.genealogie.membre.catalogue',
    lignee: 'maintenance',
    parente: 'enfant',
    parentId: 'programme',
    appId: 'catalogue',
    outilId: 'exp-catalogue-n3',
    code: 'OUT-MNT-02',
    fecond: true,
  }),
  Object.freeze({
    id: 'administration',
    personneId: 'per_n2_administration',
    nomTable: 'N2_Administration',
    niveau: 2,
    niveauCode: 'N2',
    ordre: 13,
    prenomTexte: 'Administration',
    prenomCle: 'libelle.suite.genealogie.membre.administration',
    lignee: 'maintenance',
    parente: 'enfant',
    parentId: 'programme',
    appId: 'administration',
    outilId: 'admin',
    code: 'OUT-MNT-03',
    fecond: true,
  }),

  // Niveau 2 · 2e union : MCO (Forecast-MCO · chapelet d'étapes framboise)
  Object.freeze({
    id: 'sauvegarde',
    personneId: 'per_n2_sauvegarde',
    nomTable: 'N2_Sauvegarde',
    niveau: 2,
    niveauCode: 'N2',
    ordre: 21,
    prenomTexte: 'Sauvegarde',
    prenomCle: 'libelle.suite.genealogie.membre.sauvegarde',
    lignee: 'mco',
    parente: 'enfant',
    parentId: 'programme',
    appId: 'sauvegarde',
    outilId: 'exp-mco',
    code: 'OUT-MCO-01',
    fecond: true,
  }),
  Object.freeze({
    id: 'incidents',
    personneId: 'per_n2_incidents',
    nomTable: 'N2_Incidents',
    niveau: 2,
    niveauCode: 'N2',
    ordre: 22,
    prenomTexte: 'Incidents',
    prenomCle: 'libelle.suite.genealogie.membre.incidents',
    lignee: 'mco',
    parente: 'enfant',
    parentId: 'programme',
    appId: 'incidents',
    outilId: 'exp-incidents',
    code: 'OUT-MCO-02',
    fecond: true,
  }),
  Object.freeze({
    id: 'ordonnanceur',
    personneId: 'per_n2_ordonnanceur',
    nomTable: 'N2_Ordonnanceur',
    niveau: 2,
    niveauCode: 'N2',
    ordre: 23,
    prenomTexte: 'Ordonnanceur',
    prenomCle: 'libelle.suite.genealogie.membre.ordonnanceur',
    lignee: 'mco',
    parente: 'enfant',
    parentId: 'programme',
    appId: 'ordonnanceur',
    outilId: 'programme-exploitation',
    code: 'OUT-MCO-03',
    fecond: true,
  }),

  // Niveau 2 · 3e union : Supervision (Forecast-Supervision · bandeau de mesures ambre)
  Object.freeze({
    id: 'alertes',
    personneId: 'per_n2_alertes',
    nomTable: 'N2_Alertes',
    niveau: 2,
    niveauCode: 'N2',
    ordre: 31,
    prenomTexte: 'Alertes',
    prenomCle: 'libelle.suite.genealogie.membre.alertes',
    lignee: 'supervision',
    parente: 'enfant',
    parentId: 'programme',
    appId: 'alertes',
    outilId: 'exp-supervision',
    code: 'OUT-SUP-01',
    fecond: true,
  }),
  Object.freeze({
    id: 'disponibilite',
    personneId: 'per_n2_disponibilite',
    nomTable: 'N2_Disponibilite',
    niveau: 2,
    niveauCode: 'N2',
    ordre: 32,
    prenomTexte: 'Disponibilité',
    prenomCle: 'libelle.suite.genealogie.membre.disponibilite',
    lignee: 'supervision',
    parente: 'enfant',
    parentId: 'programme',
    appId: 'disponibilite',
    outilId: 'exp-disponibilite',
    code: 'OUT-SUP-02',
    fecond: true,
  }),
  Object.freeze({
    id: 'performances',
    personneId: 'per_n2_performances',
    nomTable: 'N2_Performances',
    niveau: 2,
    niveauCode: 'N2',
    ordre: 33,
    prenomTexte: 'Performances',
    prenomCle: 'libelle.suite.genealogie.membre.performances',
    lignee: 'supervision',
    parente: 'enfant',
    parentId: 'programme',
    appId: 'performances',
    outilId: 'exp-performances',
    code: 'OUT-SUP-03',
    fecond: true,
  }),
]);

/**
 * Calcule le lien de parenté exact que `receveur` porte vis-à-vis de `autre` (ce que `autre` est pour `receveur`).
 * Rend `null` s'il n'y a pas de relation directe ni indirecte connue.
 */
export function determinerLienParente(receveur, autre, parId) {
  if (receveur.id === autre.id) return null;

  // Parent direct (mère ou père)
  if (receveur.parentId === autre.id) {
    return autre.parente === 'mere' ? 'mere' : 'pere';
  }
  // Enfant direct
  if (autre.parentId === receveur.id) {
    if (autre.parente === 'aine') return 'fils_aine';
    if (autre.parente === 'soeur') return 'fille';
    return 'enfant';
  }
  // Grand-mère (parent du parent)
  const parentReceveur = receveur.parentId ? parId.get(receveur.parentId) : null;
  if (parentReceveur?.parentId === autre.id) {
    return 'grand_mere';
  }
  // Petit-enfant
  const parentAutre = autre.parentId ? parId.get(autre.parentId) : null;
  if (parentAutre?.parentId === receveur.id) {
    return 'petit_enfant';
  }
  // Fratrie directe (même parent)
  if (receveur.parentId && receveur.parentId === autre.parentId) {
    if (receveur.niveau === 1) {
      return autre.parente === 'aine' ? 'frere_aine' : 'soeur';
    }
    return receveur.lignee === autre.lignee ? 'frere_soeur_union' : 'demi_frere_soeur';
  }
  // Tante (sœur du père)
  if (parentReceveur && parentReceveur.parentId && parentReceveur.parentId === autre.parentId && autre.id !== parentReceveur.id) {
    return 'tante';
  }
  // Neveu / nièce (enfant du frère aîné)
  if (parentAutre && receveur.parentId && parentAutre.parentId === receveur.parentId && parentAutre.id !== receveur.id) {
    return 'neveu_niece';
  }
  return null;
}

/** Extrait l'intitulé de la dernière livraison depuis la note de livraison (`CHANGELOG.md`). */
export function lireDerniereLivraison(changelogTexte = '') {
  const match = /^##\s+(.+)$/m.exec(String(changelogTexte));
  return match ? match[1].trim() : 'Livraison courante';
}

/**
 * Compile l'arbre généalogique complet en :
 *   - `tablesParPersonne` : un objet-table par personne (`N0_InterfaceProgramme`, `N1_Programme`, …, `N2_Performances`),
 *     avec le niveau dans le nom ET en attribut, `personneId` constant sur toutes les lignes de la personne,
 *     et un `relationId` distinct par relation ;
 *   - `tableResultat` : la table compilée à plat poussant toutes les relations possibles en une fois.
 */
export function compilerGenealogieSuite({
  personnes = PERSONNES_SUITE,
  lignees = LIGNEES_SUITE,
  releaseNote = '',
  applicationsInstallees = [],
} = {}) {
  const parId = new Map(personnes.map((p) => [p.id, p]));
  const appsSet = new Set(applicationsInstallees);
  const tablesParPersonne = {};
  const tableResultat = [];

  for (const personne of personnes) {
    const lignee = lignees[personne.lignee];
    const lignes = [];

    for (const autre of personnes) {
      const lienParente = determinerLienParente(personne, autre, parId);
      if (!lienParente) continue;
      const ligneeAutre = lignees[autre.lignee];
      const relationId = `rel_${personne.niveauCode.toLowerCase()}_${personne.id.replace(/-/g, '_')}__${autre.niveauCode.toLowerCase()}_${autre.id.replace(/-/g, '_')}`;
      const ligne = {
        relationId,
        personneId: personne.personneId,
        nomTable: personne.nomTable,
        niveau: personne.niveau,
        niveauCode: personne.niveauCode,
        prenom: personne.prenomTexte,
        nomFamille: lignee.nomFamille,
        lignee: personne.lignee,
        airDeFamille: lignee.air,
        autreId: autre.personneId,
        autreMembreId: autre.id,
        autreTable: autre.nomTable,
        autreNiveau: autre.niveau,
        autrePrenom: autre.prenomTexte,
        autreNomFamille: ligneeAutre.nomFamille,
        lienParente,
        union: ligneeAutre.union !== null ? autre.lignee : (lignee.union !== null ? personne.lignee : null),
      };
      lignes.push(ligne);
      tableResultat.push(ligne);
    }

    tablesParPersonne[personne.nomTable] = {
      nomTable: personne.nomTable,
      personneId: personne.personneId,
      membreId: personne.id,
      niveau: personne.niveau,
      niveauCode: personne.niveauCode,
      ordre: personne.ordre,
      prenom: personne.prenomTexte,
      prenomCle: personne.prenomCle,
      nomFamille: lignee.nomFamille,
      lignee: personne.lignee,
      parente: personne.parente,
      parentId: personne.parentId,
      appId: personne.appId,
      outilId: personne.outilId,
      code: personne.code,
      airDeFamille: lignee.air,
      fecond: personne.fecond,
      applicationAutonomeActive: personne.appId ? appsSet.has(personne.appId) : false,
      lignes,
    };
  }

  return {
    schema: 'rjsf-suite-genealogie-v1',
    livraison: {
      note: lireDerniereLivraison(releaseNote),
      applicationsSuite: [...appsSet].sort(),
      totalPersonnes: personnes.length,
      totalRelations: tableResultat.length,
    },
    lignees,
    tablesParPersonne,
    tableResultat,
  };
}
