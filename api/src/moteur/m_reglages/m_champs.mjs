// Dictionnaire des champs (Réglages › Calculs de base) : chaque chiffre que le site affiche tel quel porte un nom, et
// sa source est retrouvée dans le code : un calcul de base du registre, un calcul du serveur (avec le fichier et la
// ligne qui le font), une valeur saisie, ou une valeur de l'écran qui reprend un chiffre déjà nommé.
//
// Les noms sont déclarés ici une fois. Les sources sont tirées des sources du serveur et du site à chaque lecture :
// rien à recopier quand un calcul change. Un champ affiché sans nom est signalé, et la CI refuse d'en ajouter
// (`npm run controle:calculs -- --verifier`, plafond `champsSansNom`).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculsDeclares } from '../../produit/calculs/index.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const API_DIRS = ['api/src/modules', 'api/src/moteur'].map((d) => path.join(root, d));
const WEB_DIR = path.join(root, 'web/src/app');
const SQL_DIR = path.join(root, 'base-de-donnees/objets');

/** Nom affiché d'un champ : paramètre administré `metric-label.champ.<champ>` (pipe `chiffre` : clé `champ.<champ>`). */
export const CHAMP_LABEL_PREFIX = 'metric-label.champ.';

/** Nature d'un champ : d'où vient la valeur affichée. */
export const NATURES = {
  registre: 'Calcul de base du registre',
  serveur: 'Calculé par le serveur',
  site: 'Calculé par les fonctionnalités du site',
  saisi: 'Saisi',
  cloture: 'Figé à la clôture',
  ecran: 'Valeur de l’écran',
  inconnue: 'Source introuvable',
};

/** @param {string} nom @param {keyof typeof NATURES | null} [nature] */
const n = (nom, nature = null) => ({ nom, nature });

/** Le nom de chaque champ affiché ; la nature n'est déclarée que pour une valeur saisie, figée à la clôture ou choisie par l'écran. */
export const CHAMPS = {
  // Flux d'une période et d'un poste
  paidCents: n('Payé'),
  amountCents: n('Montant', 'saisi'),
  amount: n('Montant (en euros)', 'saisi'),
  realizedAmount: n('Montant réglé (en euros)', 'saisi'),
  remainingCents: n('Reste'),
  plannedCents: n('Prévu'),
  realizedCents: n('Réglé', 'saisi'),
  unrealizedCents: n('Non réalisé'),
  receivedCents: n('Reçu'),
  expectedCents: n('Attendu'),
  toPayCents: n('À payer'),
  toReceiveCents: n('À recevoir'),
  netCents: n('Solde'),
  netSettledCents: n('Solde réglé'),
  balanceCents: n('Solde des opérations'),
  settledCents: n('Montant réglé'),
  openCents: n('Montant ouvert'),
  specialCents: n('Opérations exceptionnelles'),
  incomeCents: n('Entrées'),
  chargeCents: n('Dépenses'),
  incomingCents: n('Entrées attendues'),
  outgoingCents: n('Sorties attendues'),
  spentCents: n('Dépensé'),
  resultCents: n('Résultat'),
  closedResultCents: n('Résultat clos', 'cloture'),
  closedCents: n('Montant clos'),
  periodPaidCents: n('Payé sur la période'),
  averageCents: n('Moyenne par période'),
  cumulatedCents: n('Cumul'),
  currentCents: n('Montant actuel'),
  overCents: n('Dépassement des plafonds'),
  // Plafonds et jauges
  capCents: n('Plafond', 'saisi'),
  engagedCents: n('Consommé (payé + à payer)'),
  availableCents: n('Disponible'),
  marginCents: n('Marge'),
  ceilingCents: n('Plafond de la part'),
  // Projets de la vie, enveloppes et parts
  allocatedCents: n('Enveloppes attribuées'),
  allocationCents: n('Enveloppe', 'saisi'),
  allocationAfterCents: n('Enveloppe après'),
  allocationBeforeCents: n('Enveloppe avant', 'saisi'),
  initialAllocationCents: n('Enveloppe initiale', 'saisi'),
  initialBudgetCents: n('Budget initial'),
  gapToInitialCents: n('Écart au budget initial'),
  sharesCents: n('Parts des tâches'),
  shareCents: n('Part de la tâche', 'saisi'),
  sharePct: n('Part en %'),
  sharesGrantedCents: n('Parts accordées'),
  grantedCents: n('Accordé', 'saisi'),
  approvedOverrunCents: n('Dépassement accordé'),
  overrunsApprovedCents: n('Dépassements accordés'),
  billedOverrunCents: n('Dépassement facturé'),
  goalsTargetTodayCents: n('Cibles en euros actuels'),
  overrunCents: n('Dépassement'),
  grantOverrunCents: n('Dépassement de l’accord'),
  pendingRequestsCents: n('Demandes en attente'),
  unsharedChargesCents: n('Charges hors parts'),
  projectsPaidCents: n('Projets de la vie · réglé validé'),
  projectsCents: n('Projets de la vie'),
  projectsClosedCents: n('Projets clos'),
  projectsRetainedCents: n('Retenu et prélevé sur le patrimoine'),
  proposedContributionCents: n('Apport proposé'),
  projectsIncomeCents: n('Revenus des projets'),
  projectsSharePct: n('Part des projets'),
  projectChargeCents: n('Dépenses des projets'),
  projectIncomeCents: n('Entrées des projets'),
  pendingPaidCents: n('Payé en attente'),
  pendingReceivedCents: n('Reçu en attente'),
  releasedCents: n('Libéré'),
  billableCents: n('Facturable'),
  timeConsumedCents: n('Temps consommé (valeur)'),
  timeConsumptionPercent: n('Temps consommé en %'),
  futureCostCents: n('Coût à venir'),
  waitingCents: n('En attente'),
  extraCents: n('Supplément', 'saisi'),
  // Patrimoine, objectifs et projections
  stockCents: n('Patrimoine'),
  stockAfterCents: n('Patrimoine après la clôture'),
  stockBeforeCents: n('Patrimoine avant la clôture'),
  openingStockCents: n('Point de départ', 'saisi'),
  patrimoineCents: n('Patrimoine à date'),
  capitalizedCents: n('Versé au patrimoine'),
  withdrawnCents: n('Prélevé par les projets'),
  wealthChargeCents: n('Dépenses prélevées'),
  wealthIncomeCents: n('Entrées versées au patrimoine'),
  lifeChargeCents: n('Dépenses du projet de vie'),
  lifeIncomeCents: n('Entrées du projet de vie'),
  cycleCents: n('Montant du cycle'),
  actualCents: n('Réalisé'),
  expectedAfterCents: n('Attendu après la clôture'),
  objectiveCents: n('Cap', 'saisi'),
  targetCents: n('Objectif', 'saisi'),
  targetTodayCents: n('Objectif en euros d’aujourd’hui', 'saisi'),
  nominalTargetCents: n('Objectif en euros courants'),
  savingsTargetCents: n('Épargne visée', 'saisi'),
  perPeriodCents: n('Par période'),
  provisionPerPeriodCents: n('Provision par période'),
  provisionalCents: n('Provision'),
  contributionCents: n('Contribution', 'saisi'),
  annualContributionCents: n('Contribution annuelle'),
  reservedCents: n('Réservé'),
  coveredCents: n('Couvert'),
  coveragePct: n('Couverture'),
  gapCents: n('Écart'),
  startCents: n('Départ', 'saisi'),
  nominalCents: n('Valeur en euros courants'),
  realCents: n('Valeur en euros constants'),
  nominalAtHorizonCents: n('Valeur à l’horizon (euros courants)'),
  realAtHorizonCents: n('Valeur à l’horizon (euros constants)'),
  erosionWithoutReturnCents: n('Érosion sans rendement'),
  realReturnPct: n('Rendement réel'),
  inflationPct: n('Inflation', 'saisi'),
  paidToDateCents: n('Payé à date'),
  totalCents: n('Total'),
  valueCents: n('Valeur', 'ecran'),
  budgetBalanceAfterCents: n('Solde du budget après', 'cloture'),
  // Taux et avancements
  savingsRatePct: n('Taux d’épargne'),
  savingsPct: n('Épargne en %'),
  progressPct: n('Progression'),
  progressAfterPct: n('Progression après la clôture'),
  progressBeforePct: n('Progression avant la clôture'),
  completionPercent: n('Avancement'),
  spentToPlannedPercent: n('Consommé sur prévu'),
  plannedHours: n('Heures prévues', 'saisi'),
  spentHours: n('Heures passées', 'saisi'),
  spentHoursTotal: n('Heures passées (total)'),
  // Accueils des applications autonomes (fonctionnalités des sections)
  recuCents: n('Reçu'),
  payeCents: n('Payé'),
  aPayerCents: n('À payer'),
  aRecevoirCents: n('À recevoir'),
  depenseCents: n('Dépensé'),
  epargneCents: n('Épargne'),
  disponibleCents: n('Disponible'),
  engagesCents: n('Engagé', 'site'),
  constitueCents: n('Patrimoine constitué'),
  objectifCents: n('Cap'),
  resteCents: n('Reste'),
  tauxEpargnePct: n('Taux d’épargne'),
  tauxVise: n('Taux d’épargne visé', 'saisi'),
  aInvestirCents: n('À investir'),
  effortMensuelCents: n('Effort mensuel'),
  reserveCents: n('Réserve de sécurité', 'saisi'),
  partInvestie: n('Part investie', 'saisi'),
  // Réglages
  conformite: n('Conformité', 'ecran'),
  couverture: n('Sources nommées', 'ecran'),
  // Valeurs de l'écran : une variable du gabarit qui reprend un chiffre déjà nommé
  objective: n('Cap (en euros)', 'ecran'),
  openingStock: n('Point de départ (en euros)', 'ecran'),
  before: n('Avant', 'ecran'),
  rest: n('Reste', 'ecran'),
  result: n('Résultat', 'ecran'),
  paid: n('Payé', 'ecran'),
  received: n('Reçu', 'ecran'),
  toPay: n('À payer', 'ecran'),
  toReceive: n('À recevoir', 'ecran'),
  over: n('Dépassement', 'ecran'),
  cents: n('Montant', 'ecran'),
  time: n('Temps', 'ecran'),
  unused: n('Non utilisé', 'ecran'),
  amountOf: n('Montant de la ligne', 'ecran'),
  key: n('Valeur de la ligne', 'ecran'),
  label: n('Valeur du libellé', 'ecran'),
  u: n('Valeur de la ligne', 'ecran'),
  abs: n('Valeur absolue', 'ecran'),
  mid: n('Seuil moyen des jauges', 'ecran'),
  meter: n('Jauge', 'ecran'),
  balance: n('Solde', 'ecran'),
  envelope: n('Enveloppe', 'ecran'),
  cyclePaid: n('Payé sur le cycle', 'ecran'),
  lastStock: n('Dernier patrimoine', 'ecran'),
  openNetAbs: n('Solde ouvert', 'ecran'),
  stockAfter: n('Patrimoine après', 'ecran'),
  progress: n('Progression', 'ecran'),
  completion: n('Avancement', 'ecran'),
  resultWithoutProjects: n('Résultat hors projets', 'ecran'),
};

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
// Un calcul de base cité par son nom : métrique (`f('bpm.charges')`, `figures['…']`) ou calcul du serveur
// (`calcul('budget.marge', …)`, `agregat('budget.prevu', …)`, api/src/socle/calc/calculs-serveur.mjs).
const REGISTRE_RE = /\b(?:f|c|fig|metric|figure|calcul|agregat)\(\s*['"]([a-z]+\.[A-Za-z]+)['"]|figures\[\s*['"]([a-z]+\.[A-Za-z]+)['"]\s*\]/g;
/** Constantes du code qui nomment une métrique (le résultat de la période). */
const CONSTANTES_DU_REGISTRE = { RESULT: 'bpm.resultatPeriode', RESULT_METRIC: 'bpm.resultatPeriode' };
const CONSTANTE_RE = /(?<![.\w$])(RESULT(?:_METRIC)?)\b/g;

/** Le texte d'une valeur jusqu'à la première virgule ou au premier point-virgule hors parenthèses (140 caractères au plus). */
export function valeurJusquALaVirgule(texte) {
  let depth = 0;
  let fin = texte.length;
  for (let i = 0; i < texte.length; i += 1) {
    const c = texte[i];
    if ('([{'.includes(c)) depth += 1;
    else if (')]}'.includes(c)) { if (depth === 0) { fin = i; break; } depth -= 1; }
    else if ((c === ',' || c === ';') && depth === 0) { fin = i; break; }
  }
  const v = texte.slice(0, fin).trim();
  return v.length > 140 ? v.slice(0, 139) + '…' : v;
}

/** Les lignes de code qui donnent leur valeur aux champs demandés : `champ: …` ou `champ = …`, hors commentaires. */
export function definitionsDe(champs, dirs, ext) {
  const wanted = new Set(champs);
  const out = new Map(champs.map((c) => [c, []]));
  const files = dirs.filter((d) => fs.existsSync(d)).flatMap(walk).filter((f) => f.endsWith(ext) && !f.endsWith('.spec.ts') && !f.endsWith('m_champs.mjs') && !f.endsWith('m_controle_ecrans.mjs'));
  const re = /(?:^|[\s{,(])([A-Za-z_$][\w$]*)\s*(?::(?!:)|=(?![=>]))\s*/g;
  for (const file of files) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      for (const m of line.matchAll(re)) {
        if (!wanted.has(m[1])) continue;
        // Une valeur écrite à la ligne suivante (`champ:` seul en fin de ligne) est lue sur cette ligne-là.
        const expression = valeurJusquALaVirgule(line.slice(m.index + m[0].length)) || valeurJusquALaVirgule(lines[i + 1] ?? '');
        if (!expression) continue;
        if (/^(number|string|boolean|readonly|Record|\w+\[\])\b/.test(expression) || /^\w+;?$/.test(expression) && expression === m[1]) continue;
        out.get(m[1]).push({ fichier: path.relative(root, file).split(path.sep).join('/'), ligne: i + 1, expression });
      }
    });
  }
  return out;
}

/** Les calculs de base cités par une définition (`f('bpm.charges')`, `figures['bpm.progression']`, `calcul('budget.marge', …)`…). */
export function calculsCites(definitions) {
  const keys = new Set();
  for (const d of definitions) {
    for (const m of d.expression.matchAll(REGISTRE_RE)) keys.add(m[1] ?? m[2]);
    for (const m of d.expression.matchAll(CONSTANTE_RE)) keys.add(CONSTANTES_DU_REGISTRE[m[1]]);
  }
  return [...keys].sort();
}

/**
 * Champ servi → calculs du serveur qui le déclarent parmi leurs champs et que le code appelle par leur nom : en
 * JavaScript (calcul('…'), agregat('…')) ou dans une procédure de la base (outils."FUNC_formule_appliquee"('…', …),
 * outils."FUNC_formule_arrondie"('…', …), base-de-donnees/objets).
 */
export function champsDesCalculsAppeles(apiDirs = API_DIRS, sqlDir = SQL_DIR) {
  const sources = apiDirs.flatMap(walk).filter((f) => f.endsWith('.mjs') && !f.includes(`${path.sep}calculs${path.sep}`)).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
    + (fs.existsSync(sqlDir) ? fs.readdirSync(sqlDir).filter((f) => f.endsWith('.sql')).map((f) => fs.readFileSync(path.join(sqlDir, f), 'utf8')).join('\n') : '');
  const out = new Map();
  for (const d of calculsDeclares()) {
    if (!new RegExp(`(?:\\b(?:calcul|agregat)\\(|"(?:M_)?FUNC_formule_(?:appliquee|arrondie)"\\(|@(?:formule|formule_brute|somme|somme_brute|somme_filtre)\\()\\s*['"]?${d.key.replace('.', '\\.')}['"]?\\b`).test(sources)) continue;
    for (const ch of d.champs) out.set(ch, [...(out.get(ch) ?? []), d.key]);
  }
  return out;
}

/**
 * Le dictionnaire des champs affichés : pour chaque champ relevé par le contrôle des écrans, son nom, sa nature, les
 * calculs de base qu'il reprend et les lignes qui le calculent (trois au plus par côté).
 */
export function dictionnaireDesChamps(champsAffiches, { apiDirs = API_DIRS, webDir = WEB_DIR } = {}) {
  const noms = champsAffiches.map((c) => c.champ);
  const serveur = definitionsDe(noms, apiDirs, '.mjs');
  const site = definitionsDe(noms, [webDir], '.ts');
  const declares = champsDesCalculsAppeles(apiDirs);
  const lignes = champsAffiches.map((c) => {
    const declare = Object.hasOwn(CHAMPS, c.champ) ? CHAMPS[c.champ] : null;
    const defsServeur = serveur.get(c.champ) ?? [];
    const defsSite = (site.get(c.champ) ?? []).filter((d) => !/^(input|signal|model)\b/.test(d.expression));
    // Un champ qui recopie un calcul du serveur (ex. la dernière ligne d'une projection) porte ce calcul quand la
    // déclaration le nomme parmi ses champs et que le code l'appelle bien.
    const calculs = [...new Set([...calculsCites(defsServeur), ...(declares.get(c.champ) ?? [])])].sort();
    const nature = declare?.nature ?? (calculs.length ? 'registre' : defsServeur.length ? 'serveur' : defsSite.length ? 'site' : 'inconnue');
    return {
      champ: c.champ,
      nom: declare?.nom ?? null,
      nature,
      natureLabel: NATURES[nature],
      calculs,
      // Les lignes qui citent un calcul de base d'abord : ce sont elles qui disent d'où vient le chiffre.
      definitions: [...defsServeur.filter((d) => calculsCites([d]).length), ...defsServeur.filter((d) => !calculsCites([d]).length), ...defsSite].slice(0, 3),
      occurrences: c.occurrences,
      ecrans: c.ecrans,
    };
  });
  const compte = (pred) => lignes.filter(pred).reduce((s, l) => s + l.occurrences, 0);
  return {
    champs: lignes,
    totaux: {
      champs: lignes.length,
      nommes: lignes.filter((l) => l.nom).length,
      sansNom: lignes.filter((l) => !l.nom).length,
      sansSource: lignes.filter((l) => l.nature === 'inconnue').length,
      parNature: Object.fromEntries(Object.keys(NATURES).map((k) => [k, compte((l) => l.nature === k)])),
    },
  };
}
