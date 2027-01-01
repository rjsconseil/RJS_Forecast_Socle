/**
 * Poupée 2 · la généalogie de la suite.
 *
 * L'arbre est celui de la base : `suite-genealogie.gen.ts` sort des mêmes notes de version et du même calcul des liens que les
 * tables du schéma `Genealogie` (docs/socle/GENEALOGIE.md). Ici, on ne dit que ce qui se voit : la teinte et l'air de famille
 * de chaque nom, et les mots de la parenté.
 */
import { texteDuSite } from '../../core/textes';
import { suiteApplications, type SuiteApplication, type SuiteOpsFamily, type SuitePlace } from './suite-application';
import type { SuiteAirDeFamille, SuitePartTone, SuiteText } from './suite-display';
import { SUITE_GENEALOGIE, type SuiteLien, type SuiteMembre } from './suite-genealogie.gen';

export { SUITE_GENEALOGIE, type SuiteLien, type SuiteMembre };

/** Les familles qui ont leur allure : la fratrie de Programme et ses trois unions. */
export type SuiteLigneeId = 'fratrie' | 'maintenance' | 'mco' | 'supervision';

/** Une lignée : son nom de famille, sa teinte et l'air de famille qu'elle donne à ses enfants. */
export interface SuiteLignee {
  readonly id: SuiteLigneeId;
  /** Le nom porté après le prénom, tel que l'arbre le donne. */
  readonly nomFamille: string;
  readonly ops: SuiteOpsFamily;
  readonly teinte: SuitePartTone;
  readonly air: SuiteAirDeFamille;
  readonly label: SuiteText;
  readonly airLabel: SuiteText;
}

export const SUITE_LIGNEES: Readonly<Record<SuiteLigneeId, SuiteLignee>> = {
  fratrie: {
    id: 'fratrie', nomFamille: 'Forecast', ops: 'pilotage', teinte: 'projets', air: 'cadre',
    label: 'libelle.suite.genealogie.lignee.fratrie', airLabel: 'libelle.suite.genealogie.air.cadre',
  },
  maintenance: {
    id: 'maintenance', nomFamille: 'Forecast-Maintenance', ops: 'maintenance', teinte: 'quotidien', air: 'colonne',
    label: 'libelle.suite.genealogie.lignee.maintenance', airLabel: 'libelle.suite.genealogie.air.colonne',
  },
  mco: {
    id: 'mco', nomFamille: 'Forecast-MCO', ops: 'mco', teinte: 'cycles', air: 'chapelet',
    label: 'libelle.suite.genealogie.lignee.mco', airLabel: 'libelle.suite.genealogie.air.chapelet',
  },
  supervision: {
    id: 'supervision', nomFamille: 'Forecast-Supervision', ops: 'supervision', teinte: 'patrimoine', air: 'bandeau',
    label: 'libelle.suite.genealogie.lignee.supervision', airLabel: 'libelle.suite.genealogie.air.bandeau',
  },
};

const LIGNEES = Object.values(SUITE_LIGNEES);

/** La lignée d'une personne, par son nom de famille. Une famille sans allure à elle garde le cadre commun. */
export const suiteLigneeDuMembre = (membre: SuiteMembre): SuiteLignee =>
  LIGNEES.find((lignee) => lignee.nomFamille === membre.nom) ?? SUITE_LIGNEES.fratrie;

const ligneeDesOps = (ops: SuiteOpsFamily | undefined): SuiteLignee => LIGNEES.find((lignee) => lignee.ops === ops) ?? SUITE_LIGNEES.fratrie;

/** Une personne par son id, son écran, son code officiel ou le nom de sa table. */
export const suiteMembre = (repere: string | null | undefined): SuiteMembre | null => (repere
  ? SUITE_GENEALOGIE.find((m) => m.id === repere || m.ecran === repere || m.code === repere || m.table === repere) ?? null
  : null);

/** Une personne vit dans sa propre application quand une fiche de la suite porte son id ; sinon un écran l'héberge. */
export const suiteAutonome = (membre: SuiteMembre): boolean => suiteApplications().some((application) => application.id === membre.id);

/** De la mère tout en haut jusqu'à elle : une union se tient à côté de celui qu'elle a rejoint. */
export function suiteAscendance(membre: SuiteMembre): SuiteMembre[] {
  const suivant = suiteMembre(membre.conjoint ?? membre.mere ?? membre.pere);
  return suivant ? [...suiteAscendance(suivant), membre] : [membre];
}

/** Ce que `autre` est pour `moi`. */
export const suiteLienEntre = (moi: string, autre: string): SuiteLien | null => suiteMembre(moi)?.relations[suiteMembre(autre)?.id ?? ''] ?? null;

/** Celles et ceux qui sont l'un de ces liens pour une personne. */
const proches = (membre: SuiteMembre, liens: readonly SuiteLien[]): SuiteMembre[] =>
  SUITE_GENEALOGIE.filter((autre) => liens.includes(membre.relations[autre.id]));

export interface SuiteParente {
  readonly lignee: SuiteLignee;
  readonly parents: readonly SuiteMembre[];
  readonly fratrie: readonly SuiteMembre[];
  readonly tantes: readonly SuiteMembre[];
  readonly enfants: readonly SuiteMembre[];
}

export const suiteParente = (membre: SuiteMembre): SuiteParente => ({
  lignee: suiteLigneeDuMembre(membre),
  parents: proches(membre, ['mere', 'pere']),
  fratrie: proches(membre, ['frere_aine', 'soeur_ainee', 'frere', 'soeur']),
  tantes: proches(membre, ['tante', 'oncle']),
  enfants: proches(membre, ['enfant']),
});

const PLACES: Readonly<Record<Exclude<SuiteMembre['parente'], 'union' | 'enfant'>, SuiteText>> = {
  mere: 'libelle.suite.genealogie.parente.mere',
  pere: 'libelle.suite.genealogie.parente.pere',
  frere_aine: 'libelle.suite.genealogie.parente.frere-aine',
  soeur_ainee: 'libelle.suite.genealogie.parente.soeur-ainee',
  frere: 'libelle.suite.genealogie.parente.frere',
  soeur: 'libelle.suite.genealogie.parente.soeur',
};

/** Sa place en quelques mots ; un enfant nomme celui de ses parents qui l'a fait entrer dans la suite. */
export function suitePlaceFamiliale(membre: SuiteMembre): string {
  if (membre.parente === 'union') return texteDuSite(suiteLigneeDuMembre(membre).label);
  if (membre.parente !== 'enfant') return texteDuSite(PLACES[membre.parente]);
  const parent = suiteParente(membre).parents.find((p) => !p.conjoint)?.prenom ?? '';
  return texteDuSite('libelle.suite.genealogie.parente.enfant', { parent });
}

/** Qui l'on a sous les yeux : la personne de l'outil ouvert, sinon celle de l'application. */
export const suiteMembreDe = (application: SuiteApplication, place: SuitePlace | null): SuiteMembre | null =>
  suiteMembre(place?.tool.code) ?? suiteMembre(place?.tool.id) ?? suiteMembre(application.id);

/** L'allure de l'écran ouvert : celle de sa personne, sinon celle de sa famille d'outils. */
export function suiteLigneeDe(application: SuiteApplication, place: SuitePlace | null): SuiteLignee {
  const membre = suiteMembreDe(application, place);
  return membre ? suiteLigneeDuMembre(membre) : ligneeDesOps(place?.family.ops);
}

/** Les applications dans l'ordre de la famille : la fratrie, puis les unions, puis celles qui n'y sont pas. */
export function suiteOrdreApplications<A extends SuiteApplication>(applications: readonly A[]): A[] {
  const rang = (application: A): number => {
    const ops = application.families[0]?.ops;
    const qui = suiteMembre(application.id) ?? SUITE_GENEALOGIE.find((m) => m.conjoint && suiteLigneeDuMembre(m).ops === ops);
    return qui ? SUITE_GENEALOGIE.indexOf(qui) : SUITE_GENEALOGIE.length;
  };
  return [...applications].sort((a, b) => rang(a) - rang(b));
}
