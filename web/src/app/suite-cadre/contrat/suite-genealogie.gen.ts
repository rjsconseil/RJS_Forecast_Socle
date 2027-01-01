// Fichier généré par `npm run genealogie:suite` depuis les notes de version de la base (docs/socle/GENEALOGIE.md). Ne pas l'éditer.

/** Ce que l'autre est pour une personne : les mêmes mots que la table `GEN_liens`. */
export type SuiteLien =
  | 'mere'
  | 'pere'
  | 'enfant'
  | 'grand_mere'
  | 'grand_pere'
  | 'petit_enfant'
  | 'aieul'
  | 'descendant'
  | 'frere_aine'
  | 'soeur_ainee'
  | 'frere'
  | 'soeur'
  | 'demi_frere'
  | 'demi_soeur'
  | 'oncle'
  | 'tante'
  | 'neveu'
  | 'niece'
  | 'cousin'
  | 'cousine'
  | 'epoux'
  | 'epouse'
  | 'autre_union'
  | 'belle_mere'
  | 'beau_pere'
  | 'gendre'
  | 'bru'
  | 'bel_enfant'
  | 'beau_frere'
  | 'belle_soeur'
  | 'allie';

/** Une personne de la suite : sa table en base, ses liens directs, l'écran qui l'ouvre et ce que chacun est pour elle. */
export interface SuiteMembre {
  readonly id: string;
  readonly table: string;
  readonly prenom: string;
  readonly nom: string;
  readonly niveau: number;
  readonly parente: 'mere' | 'pere' | 'frere_aine' | 'soeur_ainee' | 'frere' | 'soeur' | 'union' | 'enfant';
  readonly ordre: number;
  readonly mere: string | null;
  readonly pere: string | null;
  readonly conjoint: string | null;
  /** De qui elle tient son cadre. */
  readonly heriteDe: string | null;
  readonly application: string | null;
  readonly ecran: string | null;
  readonly code: string | null;
  readonly relations: Readonly<Record<string, SuiteLien>>;
}

/** Toute la famille, dans l'ordre des naissances. */
export const SUITE_GENEALOGIE: readonly SuiteMembre[] = [
  {
    id: 'interface', table: 'GEN_1_mere_interface', prenom: 'Interface', nom: 'Forecast',
    niveau: 1, parente: 'mere', ordre: 1, mere: null, pere: null, conjoint: null, heriteDe: null,
    application: null, ecran: null, code: null,
    relations: { programme: 'enfant', ticketing: 'enfant', connaissance: 'enfant', forge: 'enfant', maintenance: 'bru', mco: 'bru', supervision: 'bru', installation: 'petit_enfant', catalogue: 'petit_enfant', administration: 'petit_enfant', sauvegarde: 'petit_enfant', incidents: 'petit_enfant', ordonnanceur: 'petit_enfant', alertes: 'petit_enfant', disponibilite: 'petit_enfant', performances: 'petit_enfant' },
  },
  {
    id: 'programme', table: 'GEN_2_frere_aine_programme', prenom: 'Programme', nom: 'Forecast',
    niveau: 2, parente: 'frere_aine', ordre: 1, mere: 'interface', pere: null, conjoint: null, heriteDe: 'interface',
    application: 'programme', ecran: 'programme-cockpit', code: null,
    relations: { interface: 'mere', ticketing: 'soeur', connaissance: 'soeur', forge: 'soeur', maintenance: 'epouse', mco: 'epouse', supervision: 'epouse', installation: 'enfant', catalogue: 'enfant', administration: 'enfant', sauvegarde: 'enfant', incidents: 'enfant', ordonnanceur: 'enfant', alertes: 'enfant', disponibilite: 'enfant', performances: 'enfant' },
  },
  {
    id: 'ticketing', table: 'GEN_2_soeur_ticketing', prenom: 'Ticketing', nom: 'Forecast',
    niveau: 2, parente: 'soeur', ordre: 2, mere: 'interface', pere: null, conjoint: null, heriteDe: 'interface',
    application: 'ticketing', ecran: 'ticketing-file', code: null,
    relations: { interface: 'mere', programme: 'frere_aine', connaissance: 'soeur', forge: 'soeur', maintenance: 'belle_soeur', mco: 'belle_soeur', supervision: 'belle_soeur', installation: 'niece', catalogue: 'neveu', administration: 'niece', sauvegarde: 'niece', incidents: 'neveu', ordonnanceur: 'neveu', alertes: 'niece', disponibilite: 'niece', performances: 'niece' },
  },
  {
    id: 'connaissance', table: 'GEN_2_soeur_connaissance', prenom: 'Connaissance', nom: 'Forecast',
    niveau: 2, parente: 'soeur', ordre: 3, mere: 'interface', pere: null, conjoint: null, heriteDe: 'interface',
    application: 'connaissance', ecran: 'connaissance-espaces', code: null,
    relations: { interface: 'mere', programme: 'frere_aine', ticketing: 'soeur', forge: 'soeur', maintenance: 'belle_soeur', mco: 'belle_soeur', supervision: 'belle_soeur', installation: 'niece', catalogue: 'neveu', administration: 'niece', sauvegarde: 'niece', incidents: 'neveu', ordonnanceur: 'neveu', alertes: 'niece', disponibilite: 'niece', performances: 'niece' },
  },
  {
    id: 'forge', table: 'GEN_2_soeur_forge', prenom: 'Forge', nom: 'Forecast',
    niveau: 2, parente: 'soeur', ordre: 4, mere: 'interface', pere: null, conjoint: null, heriteDe: 'interface',
    application: 'forge', ecran: 'forge-catalogue', code: null,
    relations: { interface: 'mere', programme: 'frere_aine', ticketing: 'soeur', connaissance: 'soeur', maintenance: 'belle_soeur', mco: 'belle_soeur', supervision: 'belle_soeur', installation: 'niece', catalogue: 'neveu', administration: 'niece', sauvegarde: 'niece', incidents: 'neveu', ordonnanceur: 'neveu', alertes: 'niece', disponibilite: 'niece', performances: 'niece' },
  },
  {
    id: 'maintenance', table: 'GEN_2_union_maintenance', prenom: 'Maintenance', nom: 'Forecast-Maintenance',
    niveau: 2, parente: 'union', ordre: 1, mere: null, pere: null, conjoint: 'programme', heriteDe: 'interface',
    application: 'exp', ecran: 'exp-inventaire', code: null,
    relations: { interface: 'belle_mere', programme: 'epoux', ticketing: 'belle_soeur', connaissance: 'belle_soeur', forge: 'belle_soeur', mco: 'autre_union', supervision: 'autre_union', installation: 'enfant', catalogue: 'enfant', administration: 'enfant', sauvegarde: 'bel_enfant', incidents: 'bel_enfant', ordonnanceur: 'bel_enfant', alertes: 'bel_enfant', disponibilite: 'bel_enfant', performances: 'bel_enfant' },
  },
  {
    id: 'mco', table: 'GEN_2_union_mco', prenom: 'MCO', nom: 'Forecast-MCO',
    niveau: 2, parente: 'union', ordre: 2, mere: null, pere: null, conjoint: 'programme', heriteDe: 'interface',
    application: 'exp', ecran: 'mco-accueil', code: null,
    relations: { interface: 'belle_mere', programme: 'epoux', ticketing: 'belle_soeur', connaissance: 'belle_soeur', forge: 'belle_soeur', maintenance: 'autre_union', supervision: 'autre_union', installation: 'bel_enfant', catalogue: 'bel_enfant', administration: 'bel_enfant', sauvegarde: 'enfant', incidents: 'enfant', ordonnanceur: 'enfant', alertes: 'bel_enfant', disponibilite: 'bel_enfant', performances: 'bel_enfant' },
  },
  {
    id: 'supervision', table: 'GEN_2_union_supervision', prenom: 'Supervision', nom: 'Forecast-Supervision',
    niveau: 2, parente: 'union', ordre: 3, mere: null, pere: null, conjoint: 'programme', heriteDe: 'interface',
    application: 'exp', ecran: 'supervision-accueil', code: null,
    relations: { interface: 'belle_mere', programme: 'epoux', ticketing: 'belle_soeur', connaissance: 'belle_soeur', forge: 'belle_soeur', maintenance: 'autre_union', mco: 'autre_union', installation: 'bel_enfant', catalogue: 'bel_enfant', administration: 'bel_enfant', sauvegarde: 'bel_enfant', incidents: 'bel_enfant', ordonnanceur: 'bel_enfant', alertes: 'enfant', disponibilite: 'enfant', performances: 'enfant' },
  },
  {
    id: 'installation', table: 'GEN_3_enfant_installation', prenom: 'Installation', nom: 'Forecast-Maintenance',
    niveau: 3, parente: 'enfant', ordre: 1, mere: 'maintenance', pere: 'programme', conjoint: null, heriteDe: 'maintenance',
    application: 'exp', ecran: 'exp-installation', code: 'OUT-MNT-01',
    relations: { interface: 'grand_mere', programme: 'pere', ticketing: 'tante', connaissance: 'tante', forge: 'tante', maintenance: 'mere', mco: 'belle_mere', supervision: 'belle_mere', catalogue: 'frere', administration: 'soeur', sauvegarde: 'demi_soeur', incidents: 'demi_frere', ordonnanceur: 'demi_frere', alertes: 'demi_soeur', disponibilite: 'demi_soeur', performances: 'demi_soeur' },
  },
  {
    id: 'catalogue', table: 'GEN_3_enfant_catalogue', prenom: 'Catalogue', nom: 'Forecast-Maintenance',
    niveau: 3, parente: 'enfant', ordre: 2, mere: 'maintenance', pere: 'programme', conjoint: null, heriteDe: 'maintenance',
    application: 'exp', ecran: 'exp-catalogue-n3', code: 'OUT-MNT-02',
    relations: { interface: 'grand_mere', programme: 'pere', ticketing: 'tante', connaissance: 'tante', forge: 'tante', maintenance: 'mere', mco: 'belle_mere', supervision: 'belle_mere', installation: 'soeur', administration: 'soeur', sauvegarde: 'demi_soeur', incidents: 'demi_frere', ordonnanceur: 'demi_frere', alertes: 'demi_soeur', disponibilite: 'demi_soeur', performances: 'demi_soeur' },
  },
  {
    id: 'administration', table: 'GEN_3_enfant_administration', prenom: 'Administration', nom: 'Forecast-Maintenance',
    niveau: 3, parente: 'enfant', ordre: 3, mere: 'maintenance', pere: 'programme', conjoint: null, heriteDe: 'maintenance',
    application: null, ecran: 'admin', code: 'OUT-MNT-03',
    relations: { interface: 'grand_mere', programme: 'pere', ticketing: 'tante', connaissance: 'tante', forge: 'tante', maintenance: 'mere', mco: 'belle_mere', supervision: 'belle_mere', installation: 'soeur', catalogue: 'frere', sauvegarde: 'demi_soeur', incidents: 'demi_frere', ordonnanceur: 'demi_frere', alertes: 'demi_soeur', disponibilite: 'demi_soeur', performances: 'demi_soeur' },
  },
  {
    id: 'sauvegarde', table: 'GEN_3_enfant_sauvegarde', prenom: 'Sauvegarde', nom: 'Forecast-MCO',
    niveau: 3, parente: 'enfant', ordre: 1, mere: 'mco', pere: 'programme', conjoint: null, heriteDe: 'mco',
    application: 'exp', ecran: 'exp-mco', code: 'OUT-MCO-01',
    relations: { interface: 'grand_mere', programme: 'pere', ticketing: 'tante', connaissance: 'tante', forge: 'tante', maintenance: 'belle_mere', mco: 'mere', supervision: 'belle_mere', installation: 'demi_soeur', catalogue: 'demi_frere', administration: 'demi_soeur', incidents: 'frere', ordonnanceur: 'frere', alertes: 'demi_soeur', disponibilite: 'demi_soeur', performances: 'demi_soeur' },
  },
  {
    id: 'incidents', table: 'GEN_3_enfant_incidents', prenom: 'Incidents', nom: 'Forecast-MCO',
    niveau: 3, parente: 'enfant', ordre: 2, mere: 'mco', pere: 'programme', conjoint: null, heriteDe: 'mco',
    application: 'exp', ecran: 'exp-incidents', code: 'OUT-MCO-02',
    relations: { interface: 'grand_mere', programme: 'pere', ticketing: 'tante', connaissance: 'tante', forge: 'tante', maintenance: 'belle_mere', mco: 'mere', supervision: 'belle_mere', installation: 'demi_soeur', catalogue: 'demi_frere', administration: 'demi_soeur', sauvegarde: 'soeur', ordonnanceur: 'frere', alertes: 'demi_soeur', disponibilite: 'demi_soeur', performances: 'demi_soeur' },
  },
  {
    id: 'ordonnanceur', table: 'GEN_3_enfant_ordonnanceur', prenom: 'Ordonnanceur', nom: 'Forecast-MCO',
    niveau: 3, parente: 'enfant', ordre: 3, mere: 'mco', pere: 'programme', conjoint: null, heriteDe: 'mco',
    application: 'programme', ecran: 'programme-exploitation', code: 'OUT-MCO-03',
    relations: { interface: 'grand_mere', programme: 'pere', ticketing: 'tante', connaissance: 'tante', forge: 'tante', maintenance: 'belle_mere', mco: 'mere', supervision: 'belle_mere', installation: 'demi_soeur', catalogue: 'demi_frere', administration: 'demi_soeur', sauvegarde: 'soeur', incidents: 'frere', alertes: 'demi_soeur', disponibilite: 'demi_soeur', performances: 'demi_soeur' },
  },
  {
    id: 'alertes', table: 'GEN_3_enfant_alertes', prenom: 'Alertes', nom: 'Forecast-Supervision',
    niveau: 3, parente: 'enfant', ordre: 1, mere: 'supervision', pere: 'programme', conjoint: null, heriteDe: 'supervision',
    application: 'exp', ecran: 'exp-supervision', code: 'OUT-SUP-01',
    relations: { interface: 'grand_mere', programme: 'pere', ticketing: 'tante', connaissance: 'tante', forge: 'tante', maintenance: 'belle_mere', mco: 'belle_mere', supervision: 'mere', installation: 'demi_soeur', catalogue: 'demi_frere', administration: 'demi_soeur', sauvegarde: 'demi_soeur', incidents: 'demi_frere', ordonnanceur: 'demi_frere', disponibilite: 'soeur', performances: 'soeur' },
  },
  {
    id: 'disponibilite', table: 'GEN_3_enfant_disponibilite', prenom: 'Disponibilité', nom: 'Forecast-Supervision',
    niveau: 3, parente: 'enfant', ordre: 2, mere: 'supervision', pere: 'programme', conjoint: null, heriteDe: 'supervision',
    application: 'exp', ecran: 'exp-disponibilite', code: 'OUT-SUP-02',
    relations: { interface: 'grand_mere', programme: 'pere', ticketing: 'tante', connaissance: 'tante', forge: 'tante', maintenance: 'belle_mere', mco: 'belle_mere', supervision: 'mere', installation: 'demi_soeur', catalogue: 'demi_frere', administration: 'demi_soeur', sauvegarde: 'demi_soeur', incidents: 'demi_frere', ordonnanceur: 'demi_frere', alertes: 'soeur', performances: 'soeur' },
  },
  {
    id: 'performances', table: 'GEN_3_enfant_performances', prenom: 'Performances', nom: 'Forecast-Supervision',
    niveau: 3, parente: 'enfant', ordre: 3, mere: 'supervision', pere: 'programme', conjoint: null, heriteDe: 'supervision',
    application: 'exp', ecran: 'exp-performances', code: 'OUT-SUP-03',
    relations: { interface: 'grand_mere', programme: 'pere', ticketing: 'tante', connaissance: 'tante', forge: 'tante', maintenance: 'belle_mere', mco: 'belle_mere', supervision: 'mere', installation: 'demi_soeur', catalogue: 'demi_frere', administration: 'demi_soeur', sauvegarde: 'demi_soeur', incidents: 'demi_frere', ordonnanceur: 'demi_frere', alertes: 'soeur', disponibilite: 'soeur' },
  },
];
