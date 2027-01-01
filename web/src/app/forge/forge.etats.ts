import type { Rjs2iamActionResult, SuiteStates } from '../suite-cadre';
import type {
  ChubModeLivraison,
  ChubModeTopologie,
  ChubOrigineParametre,
  ChubStrategieCellule,
  ForgeApplicationItem,
  ForgeFichier,
  Log2iamEntry,
  Manuel2iamElement,
  PerfTier,
} from './tampon/forge.types';

/** Les états de Forge Forecast : comment chacun se dit et se colore, une fois pour tous ses écrans. */
export const FORGE_ETATS = {
  jambe: {
    jambe2: { key: 'libelle.forge.form.jambe2', tone: 'ok' },
    jambe1: { key: 'libelle.forge.form.jambe1', tone: 'info' },
  } satisfies SuiteStates<ForgeApplicationItem['jambe']>,
  /** Ce que coûte un service commun à l'application qui l'emploie. */
  perf: {
    leger: { key: 'libelle.forge.form.perf-leger', tone: 'ok' },
    modere: { key: 'libelle.forge.form.perf-modere', tone: 'warn' },
    lourd: { key: 'libelle.forge.form.perf-lourd', tone: 'danger' },
  } satisfies SuiteStates<PerfTier>,
  conformite: {
    conforme: { key: 'libelle.forge.cat.conforme', tone: 'ok' },
    ecarts: { key: 'libelle.forge.cat.ecarts', tone: 'danger' },
  } satisfies SuiteStates<'conforme' | 'ecarts'>,
  gesteFichier: {
    creer: { key: 'libelle.forge.etat.geste-fichier.creer', tone: 'ok' },
    modifier: { key: 'libelle.forge.etat.geste-fichier.modifier', tone: 'warn' },
  } satisfies SuiteStates<ForgeFichier['action']>,
  natureFichier: {
    'manifeste-lignes-service': { key: 'libelle.forge.etat.nature-fichier.lignes' },
    'manuel-registre-2iam': { key: 'libelle.forge.etat.nature-fichier.registre' },
    'module-n2-ligne-service': { key: 'libelle.forge.etat.nature-fichier.module' },
    'application-n3': { key: 'libelle.forge.etat.nature-fichier.application' },
  } satisfies SuiteStates<ForgeFichier['nature']>,
  /** L'issue d'une action 2IAM, dans le journal comme sous l'écran ouvert. */
  resultat: {
    en_cours: { key: 'libelle.forge.etat.resultat.en-cours', tone: 'info' },
    ok: { key: 'libelle.forge.etat.resultat.ok', tone: 'ok' },
    warning: { key: 'libelle.forge.etat.resultat.warning', tone: 'warn' },
    refused: { key: 'libelle.forge.etat.resultat.refused', tone: 'danger' },
    error: { key: 'libelle.forge.etat.resultat.error', tone: 'danger' },
  } satisfies SuiteStates<Log2iamEntry['status'] | NonNullable<Rjs2iamActionResult['status']>>,
  nature: {
    ui_navigation: { key: 'libelle.forge.etat.nature.navigation', tone: 'info' },
    back_action: { key: 'libelle.forge.etat.nature.action', tone: 'warn' },
    ui_field: { key: 'libelle.astra.obligatoires.champ', tone: 'neutral' },
  } satisfies SuiteStates<Manuel2iamElement['kind']>,
  mode: {
    'bi-jambe': { key: 'libelle.forge.chub.mode.bi-jambe', tone: 'ok' },
    'jambe2-seule': { key: 'libelle.forge.chub.mode.jambe2-seule', tone: 'warn' },
    'jambe1-seule': { key: 'libelle.forge.chub.mode.jambe1-seule', tone: 'warn' },
    federe: { key: 'libelle.forge.chub.mode.federe', tone: 'info' },
  } satisfies SuiteStates<ChubModeTopologie>,
  livraison: {
    demo: { key: 'libelle.forge.chub.livraison.demo' },
    nue: { key: 'libelle.forge.chub.livraison.nue' },
  } satisfies SuiteStates<ChubModeLivraison>,
  strategie: {
    chaude: { key: 'libelle.forge.chub.cellule.strategie.chaude' },
    tiede: { key: 'libelle.forge.chub.cellule.strategie.tiede' },
    reveil_demande: { key: 'libelle.forge.chub.cellule.strategie.reveil' },
  } satisfies SuiteStates<ChubStrategieCellule>,
  /** D'où vient la valeur d'un paramètre CHUB. */
  origine: {
    json: { key: 'libelle.forge.chub.origine.json', tone: 'info' },
    env: { key: 'libelle.forge.chub.origine.env', tone: 'warn' },
    bdd: { key: 'libelle.forge.chub.origine.bdd', tone: 'neutral' },
  } satisfies SuiteStates<ChubOrigineParametre>,
} as const;
