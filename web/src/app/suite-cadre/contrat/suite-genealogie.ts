/**
 * Poupée 2 · la généalogie de la suite Forecast.
 *
 * Modèle relationnel par personne + table de résultat compilée à chaque livraison (`npm run genealogie:suite`,
 * source `shared/suite/genealogie-source.mjs` + note de livraison `CHANGELOG.md` → `suite-genealogie.gen.ts`) :
 *
 *   - Chaque personne de l'arbre est un objet-table qui porte son niveau hiérarchique et son prénom dans son nom
 *     (`N0_InterfaceProgramme`, `N1_Programme`, `N1_Ticketing`, `N1_Connaissance`, `N1_Forge`, `N2_Installation`, …)
 *     ET comme attribut (`niveau: 0 | 1 | 2`).
 *   - Au sein d'une table personne, `personneId` est toujours identique ; chaque ligne porte un `relationId` distinct,
 *     l'`autreId` du proche et son `lienParente` porté en attribut par le receveur.
 *   - `SUITE_TABLE_RESULTAT` pousse en une fois toutes les relations possibles de la famille.
 *
 * Les fiches d'applications, le cadre commun (`rjs-suite-application`), le portail et `controle:poupees` lisent tous
 * la même table compilée ici.
 */
import type { SuiteApplication, SuiteOpsFamily, SuitePlace } from './suite-application';
import type { SuiteAirDeFamille, SuitePartTone, SuiteText } from './suite-display';
import {
  SUITE_LIVRAISON_GENEALOGIE,
  SUITE_TABLES_PAR_PERSONNE,
  SUITE_TABLE_RESULTAT,
  type SuiteLivraisonGenealogie,
  type SuiteRelationCompilee,
  type SuiteTablePersonne,
  type SuiteTypeRelationParente,
} from './suite-genealogie.gen';

export {
  SUITE_LIVRAISON_GENEALOGIE,
  SUITE_TABLES_PAR_PERSONNE,
  SUITE_TABLE_RESULTAT,
  type SuiteLivraisonGenealogie,
  type SuiteRelationCompilee,
  type SuiteTablePersonne,
  type SuiteTypeRelationParente,
};

/** Les quatre lignées de la suite : la fratrie de Programme et les trois unions. */
export type SuiteLigneeId = 'fratrie' | 'maintenance' | 'mco' | 'supervision';

/** Le lien d'un membre dans l'arbre généalogique. */
export type SuiteLienParente = 'mere' | 'aine' | 'soeur' | 'enfant';

/** Une lignée : son nom de famille, sa teinte et l'air de famille qu'elle donne à ses enfants. */
export interface SuiteLignee {
  readonly id: SuiteLigneeId;
  /** Nom porté après le prénom : Forecast, Forecast-Maintenance, Forecast-MCO, Forecast-Supervision. */
  readonly nomFamille: string;
  /** Numéro de l'union (1, 2, 3) ; null pour la fratrie directe de l'Interface Programme. */
  readonly union: number | null;
  readonly ops: SuiteOpsFamily;
  readonly teinte: SuitePartTone;
  readonly air: SuiteAirDeFamille;
  readonly label: SuiteText;
  readonly airLabel: SuiteText;
}

/** Les lignées déclarées, dans l'ordre de la généalogie. */
export const SUITE_LIGNEES: Readonly<Record<SuiteLigneeId, SuiteLignee>> = {
  fratrie: {
    id: 'fratrie',
    nomFamille: 'Forecast',
    union: null,
    ops: 'pilotage',
    teinte: 'projets',
    air: 'cadre',
    label: 'libelle.suite.genealogie.lignee.fratrie',
    airLabel: 'libelle.suite.genealogie.air.cadre',
  },
  maintenance: {
    id: 'maintenance',
    nomFamille: 'Forecast-Maintenance',
    union: 1,
    ops: 'maintenance',
    teinte: 'quotidien',
    air: 'colonne',
    label: 'libelle.suite.genealogie.lignee.maintenance',
    airLabel: 'libelle.suite.genealogie.air.colonne',
  },
  mco: {
    id: 'mco',
    nomFamille: 'Forecast-MCO',
    union: 2,
    ops: 'mco',
    teinte: 'cycles',
    air: 'chapelet',
    label: 'libelle.suite.genealogie.lignee.mco',
    airLabel: 'libelle.suite.genealogie.air.chapelet',
  },
  supervision: {
    id: 'supervision',
    nomFamille: 'Forecast-Supervision',
    union: 3,
    ops: 'supervision',
    teinte: 'patrimoine',
    air: 'bandeau',
    label: 'libelle.suite.genealogie.lignee.supervision',
    airLabel: 'libelle.suite.genealogie.air.bandeau',
  },
};

/** Un membre inscrit au registre de famille de la suite (vue synthétique tirée des tables par personne). */
export interface SuiteMembre {
  readonly id: string;
  readonly personneId: string;
  readonly nomTable: string;
  readonly niveau: 0 | 1 | 2;
  readonly ordre: number;
  readonly prenom: SuiteText;
  readonly lignee: SuiteLigneeId;
  readonly parente: SuiteLienParente;
  /** Identifiant du parent dans le registre ; null pour la mère (N0). */
  readonly parentId: string | null;
  /** Identifiant d'application autonome lorsqu'il vit ou vivra dans sa propre fiche. */
  readonly appId: string | null;
  /** Identifiant de l'outil qui le porte aujourd'hui dans la suite ou le plan du site. */
  readonly outilId: string | null;
  /** Code officiel du manifeste des outils (`OUT-MNT-01`…), pour les neuf enfants. */
  readonly code?: `OUT-${string}`;
  /** Tout membre peut fonder une famille et transmettre son propre cadre (berceau prêt). */
  readonly fecond: true;
  readonly applicationAutonomeActive: boolean;
}

export type SuiteMembreId =
  | 'programme'
  | 'ticketing'
  | 'connaissance'
  | 'forge'
  | 'installation'
  | 'catalogue'
  | 'administration'
  | 'sauvegarde'
  | 'incidents'
  | 'ordonnanceur'
  | 'alertes'
  | 'disponibilite'
  | 'performances';

const tables = Object.values(SUITE_TABLES_PAR_PERSONNE).sort((a, b) => a.ordre - b.ordre);

/** Les 13 membres applicatifs de la descendance (niveaux 1 et 2), dans l'ordre généalogique. */
export const SUITE_GENEALOGIE: readonly SuiteMembre[] = tables
  .filter((table) => table.niveau > 0)
  .map((table): SuiteMembre => ({
    id: table.membreId,
    personneId: table.personneId,
    nomTable: table.nomTable,
    niveau: table.niveau,
    ordre: table.ordre,
    prenom: table.prenomCle,
    lignee: table.lignee,
    parente: table.parente,
    parentId: table.parentId === 'interface-programme' ? null : table.parentId,
    appId: table.appId,
    outilId: table.outilId,
    ...(table.code ? { code: table.code } : {}),
    fecond: table.fecond,
    applicationAutonomeActive: table.applicationAutonomeActive,
  }));

/** Les liens de parenté calculés pour un membre à partir de sa table personne compilée. */
export interface SuiteParente {
  readonly membre: SuiteMembre;
  readonly table: SuiteTablePersonne;
  readonly lignee: SuiteLignee;
  readonly parent: SuiteMembre | null;
  readonly fratrie: readonly SuiteMembre[];
  readonly tantes: readonly SuiteMembre[];
  readonly enfants: readonly SuiteMembre[];
  readonly relations: readonly SuiteRelationCompilee[];
  readonly air: SuiteAirDeFamille;
  readonly nomFamille: string;
  readonly lienLabel: SuiteText;
}

const LIEN_TEXTES: Readonly<Record<SuiteLienParente, SuiteText>> = {
  mere: 'libelle.suite.genealogie.parente.mere',
  aine: 'libelle.suite.genealogie.parente.aine',
  soeur: 'libelle.suite.genealogie.parente.soeur',
  enfant: 'libelle.suite.genealogie.parente.enfant',
};

/** Lit une lignée par son identifiant. */
export const suiteLignee = (id: SuiteLigneeId): SuiteLignee => SUITE_LIGNEES[id];

/** Trouve la table personne d'un membre par son nom de table, personneId, id, appId, outilId ou code officiel. */
export function suiteTablePersonne(identifiant: string | null | undefined): SuiteTablePersonne | null {
  if (!identifiant) return null;
  if (identifiant in SUITE_TABLES_PAR_PERSONNE) return SUITE_TABLES_PAR_PERSONNE[identifiant];
  return tables.find(
    (t) => t.personneId === identifiant
      || t.membreId === identifiant
      || t.appId === identifiant
      || t.outilId === identifiant
      || t.code === identifiant,
  ) ?? null;
}

/** Toutes les relations compilées reçues par une personne donnée. */
export function suiteRelationsDe(identifiant: string | null | undefined): readonly SuiteRelationCompilee[] {
  return suiteTablePersonne(identifiant)?.lignes ?? [];
}

/** Le lien de parenté exact que `receveur` porte vis-à-vis de `autre`, lu dans la table compilée. */
export function suiteLienEntre(receveur: string, autre: string): SuiteTypeRelationParente | null {
  const tableA = suiteTablePersonne(receveur);
  const tableB = suiteTablePersonne(autre);
  if (!tableA || !tableB) return null;
  return tableA.lignes.find((r) => r.autreId === tableB.personneId)?.lienParente ?? null;
}

/** Trouve un membre dans la généalogie par son identifiant, personneId, nom de table, appId, outilId ou code officiel. */
export function suiteMembre(identifiant: string | null | undefined): SuiteMembre | null {
  if (!identifiant) return null;
  return SUITE_GENEALOGIE.find(
    (m) => m.id === identifiant
      || m.personneId === identifiant
      || m.nomTable === identifiant
      || m.appId === identifiant
      || m.outilId === identifiant
      || m.code === identifiant,
  ) ?? null;
}

/** Trouve le membre correspondant à l'écran ouvert : d'abord l'outil exact (code ou id), sinon l'application elle-même. */
export function suiteMembreDe(application: SuiteApplication, place: SuitePlace | null): SuiteMembre | null {
  if (place) {
    const parOutil = suiteMembre(place.tool.code) ?? suiteMembre(place.tool.id);
    if (parOutil) return parOutil;
  }
  return suiteMembre(application.genealogie) ?? suiteMembre(application.id);
}

/** Détermine la lignée active d'un écran : celle du membre dans la généalogie, sinon celle de sa famille `ops`. */
export function suiteLigneeDe(application: SuiteApplication, place: SuitePlace | null): SuiteLignee {
  const membre = suiteMembreDe(application, place);
  if (membre) return SUITE_LIGNEES[membre.lignee];
  const ops = place?.family.ops;
  if (ops === 'maintenance' || ops === 'mco' || ops === 'supervision') return SUITE_LIGNEES[ops];
  return SUITE_LIGNEES.fratrie;
}

/** Calcule les liens de parenté d'un membre directement depuis sa table personne compilée. */
export function suiteParente(membre: SuiteMembre): SuiteParente {
  const table = SUITE_TABLES_PAR_PERSONNE[membre.nomTable];
  const lignee = SUITE_LIGNEES[membre.lignee];
  const relations = table?.lignes ?? [];
  const parRelations = (types: readonly SuiteTypeRelationParente[]) => relations
    .filter((r) => types.includes(r.lienParente))
    .map((r) => suiteMembre(r.autreMembreId))
    .filter((m): m is SuiteMembre => m !== null);
  const parent = parRelations(['pere'])[0] ?? null;
  const fratrie = parRelations(['frere_aine', 'soeur', 'frere_soeur_union']);
  const tantes = parRelations(['tante']);
  const enfants = parRelations(['enfant']);
  return {
    membre,
    table,
    lignee,
    parent,
    fratrie,
    tantes,
    enfants,
    relations,
    air: lignee.air,
    nomFamille: lignee.nomFamille,
    lienLabel: LIEN_TEXTES[membre.parente],
  };
}

/** Ordonne les applications de la suite selon leur place dans la généalogie (fratrie d'abord, puis unions, puis autres). */
export function suiteOrdreApplications<A extends SuiteApplication>(applications: readonly A[]): A[] {
  const rangDe = (app: A): number => {
    const membre = suiteMembre(app.genealogie) ?? suiteMembre(app.id);
    if (membre) return membre.ordre;
    const ops = app.families[0]?.ops;
    if (ops === 'maintenance') return 10;
    if (ops === 'mco') return 20;
    if (ops === 'supervision') return 30;
    return 100;
  };
  return [...applications].sort((a, b) => rangDe(a) - rangDe(b));
}
