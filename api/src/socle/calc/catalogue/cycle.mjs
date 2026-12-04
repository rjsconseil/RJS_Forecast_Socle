// Calculs du serveur — famille Cycle : résultats des cycles clos, objectif d'excédent, écarts du cycle et perspectives
// des prochains cycles.
import { declarerAgregat, declarerCalcul } from '../calculs-serveur.mjs';
import { montantSeul } from './formes.mjs';

const F = 'Cycle';
const e = (label, exemple, unite) => ({ label, exemple, ...(unite ? { unite } : {}) });

// ---------- résultats des cycles ----------

declarerAgregat({ key: 'cycle.totalDesResultats', famille: F, label: 'Total des résultats', champs: ['totalCents'],
  description: 'Somme des résultats des cycles clos.',
  regle: 'Somme des résultats des cycles clos.', ligne: montantSeul('Résultat du cycle clos', (cents) => cents), formule: 'montant' });
declarerCalcul({ key: 'cycle.moyenneDesResultats', famille: F, label: 'Moyenne par cycle', champs: ['averageCents'],
  description: 'Total des résultats des cycles clos divisé par leur nombre, arrondi au centime. Inconnue sans cycle clos.',
  entrees: { total: e('Total des résultats', 1350), cycles: e('Cycles clos', 3, 'nombre') }, formule: 'si(cycles > 0, arrondi(total / cycles), inconnu())' });
declarerCalcul({ key: 'cycle.ecartAuBudgetInitial', famille: F, label: 'Écart au budget initial', champs: ['gapToInitialCents'],
  description: 'Solde attendu du cycle moins son budget initial.',
  entrees: { attendu: e('Solde attendu', 420), initial: e('Budget initial', 500) }, formule: 'attendu - initial' });

// ---------- objectif d'excédent ----------

declarerCalcul({ key: 'cycle.objectifADate', famille: F, label: 'Objectif à date', champs: ['targetToDateCents'],
  description: 'Montant par période de l’objectif d’excédent multiplié par le nombre de cycles déjà clos depuis son début.',
  entrees: { parPeriode: e('Par période', 100), periodesCloses: e('Cycles clos', 4, 'nombre') }, formule: 'parPeriode * periodesCloses' });
declarerCalcul({ key: 'cycle.ecartALObjectif', famille: F, label: 'Écart', champs: ['gapCents'],
  description: 'Cumul des résultats moins l’objectif à date : positif en avance, négatif en retard.',
  entrees: { cumul: e('Cumul des résultats', 450), objectifADate: e('Objectif à date', 400) }, formule: 'cumul - objectifADate' });
declarerCalcul({ key: 'cycle.resteAConstituer', famille: F, label: 'Reste à constituer', champs: ['remainingCents'],
  description: 'Ce qui manque au cumul des résultats pour atteindre l’objectif d’excédent (zéro une fois atteint).',
  entrees: { objectif: e('Objectif', 1200), cumul: e('Cumul des résultats', 450) }, formule: 'max(objectif - cumul, 0)' });
declarerCalcul({ key: 'cycle.requisParPeriode', famille: F, label: 'Requis par période', champs: ['requiredPerPeriodCents'],
  description: 'Reste à constituer réparti sur les cycles restants, arrondi au centime supérieur. Inconnu quand il ne reste aucun cycle.',
  entrees: { reste: e('Reste à constituer', 750), periodesRestantes: e('Cycles restants', 8, 'nombre') }, formule: 'si(periodesRestantes > 0, arrondiSup(reste / periodesRestantes), inconnu())' });

// ---------- perspectives des prochains cycles ----------

declarerAgregat({ key: 'cycle.enAttenteDeCloture', famille: F, label: 'En attente de clôture', champs: ['waitingCents'],
  description: 'Résultats des cycles terminés pas encore clôturés : ils rejoindront le patrimoine à leur clôture (inconnu si l’un d’eux l’est).',
  regle: 'Somme des résultats des cycles terminés qui attendent leur clôture.', ligne: montantSeul('Résultat du cycle terminé', (w) => w.resultCents), formule: 'montant' });
declarerCalcul({ key: 'cycle.patrimoineDeDepart', famille: F, label: 'Patrimoine de départ des perspectives', champs: ['stockBeforeCents'],
  description: 'Patrimoine disponible plus les résultats des cycles qui attendent leur clôture.',
  entrees: { patrimoine: e('Patrimoine disponible', 12000), enAttente: e('En attente de clôture', 300) }, formule: 'patrimoine + enAttente' });
declarerCalcul({ key: 'cycle.soldeAttenduDuCycle', famille: F, label: 'Solde attendu du cycle', champs: ['expectedCents'],
  description: 'Résultat déjà réalisé (cycle en cours) plus les entrées et moins les charges encore attendues du budget de vie et des projets financés par le cycle.',
  entrees: { realise: e('Réalisé', 250), entreesVie: e('Entrées attendues du budget de vie', 2500), chargesVie: e('Charges attendues du budget de vie', 2100), entreesProjets: e('Entrées attendues des projets', 0), chargesProjets: e('Charges attendues des projets', 150) },
  formule: 'realise + entreesVie - chargesVie + entreesProjets - chargesProjets' });
declarerCalcul({ key: 'cycle.patrimoineApresCycle', famille: F, label: 'Patrimoine après le cycle', champs: ['stockAfterCents'],
  description: 'Patrimoine avant le cycle, plus son solde attendu, plus les entrées et moins les charges attendues des projets financés par le patrimoine.',
  entrees: { avant: e('Patrimoine avant le cycle', 12300), attendu: e('Solde attendu du cycle', 500), entreesPatrimoine: e('Entrées des projets sur le patrimoine', 0), chargesPatrimoine: e('Charges des projets sur le patrimoine', 200) },
  formule: 'avant + attendu + entreesPatrimoine - chargesPatrimoine' });

// ---------- repères de dépense du cycle en cours ----------

declarerAgregat({ key: 'cycle.provisionsDesObjectifs', famille: F, label: 'Provisions indicatives par période', champs: [],
  description: 'Somme des provisions par période des objectifs datés à venir.',
  regle: 'Somme des provisions par période de chaque objectif daté.', ligne: montantSeul('Provision par période de l’objectif', (r) => r.provisionPerPeriodCents ?? 0), formule: 'montant' });
declarerAgregat({ key: 'cycle.sommeDesPlafonds', famille: F, label: 'Plafond de dépenses (somme des plafonds)', champs: [],
  description: 'Somme des plafonds fixés sur les postes du budget du cycle.',
  regle: 'Somme des plafonds de tous les postes qui en ont un.', ligne: montantSeul('Plafond du poste', (c) => c), formule: 'montant' });
declarerCalcul({ key: 'cycle.disponibleDeLaPeriode', famille: F, label: 'Disponible sur la période', champs: ['availableCents'],
  description: 'Solde attendu de la période moins l’épargne nécessaire et les provisions des objectifs.',
  entrees: { attendu: e('Solde attendu', 900), epargne: e('Épargne nécessaire', 300), provisions: e('Provisions', 150) }, formule: 'attendu - epargne - provisions' });
declarerCalcul({ key: 'cycle.disponibleParSemaine', famille: F, label: 'Montant indicatif par semaine', champs: ['weeklyCents'],
  description: 'Disponible de la période réparti sur les semaines qui restent, arrondi au centime inférieur.',
  entrees: { disponible: e('Disponible sur la période', 450), semaines: e('Semaines restantes', 3, 'nombre') }, formule: 'arrondiInf(disponible / semaines)' });
