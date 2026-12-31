// Formes de ligne des agrégats du serveur : comment une ligne lue (ligne de budget, dépassement, projet, cycle…) se
// présente à la formule par ligne de son agrégat. Les montants sont en centimes (les exemples en euros, comme pour les
// calculs à formule) ; un indicateur vaut 1 (oui) ou 0 (non) et se teste avec si(…).
import { formeDeLigne } from '../../../../m_moteur/api/m_settings/m_calculations.mjs';

const e = (label, exemple, unite) => ({ label, exemple, ...(unite ? { unite } : {}) });
const oui = (label) => e(label, 1, 'indicateur');
const OUVERTS = ['late', 'due', 'pending'];

/** Une ligne de budget : { direction, plannedCents, realizedCents, settled, status, special, awaitingEnvelope }. */
export const LIGNE_DE_BUDGET = formeDeLigne({
  montantPrevu: e('Montant prévu', 120),
  montantRegle: e('Montant réglé', 100),
  estEntree: oui('Ligne d’entrée (1) ou de charge (0)'),
  estRegle: oui('Ligne réglée'),
  estOuvert: oui('Ligne en retard, du jour ou à venir'),
  estNonRealise: oui('Ligne non réalisée (cycle clos)'),
  estSpeciale: oui('Ligne spéciale (opération exceptionnelle)'),
  attendEnveloppe: oui('Dépense d’un projet qui attend son enveloppe'),
}, (l) => ({
  montantPrevu: l.plannedCents, montantRegle: l.realizedCents, estEntree: l.direction === 'income', estRegle: !!l.settled,
  estOuvert: OUVERTS.includes(l.status), estNonRealise: l.status === 'unrealized', estSpeciale: !!l.special,
  attendEnveloppe: !!l.awaitingEnvelope,
}), { cle: 'ligneDeBudget', label: 'Ligne de budget (prévu, réglé, état)', objet: 'ligne de budget' });

/** Un mouvement attendu : { amountCents } signé (positif : entrée, négatif : sortie). */
export const MOUVEMENT_SIGNE = formeDeLigne({ montant: e('Montant signé (+ entrée, − sortie)', -80) }, (x) => ({ montant: x.amountCents }), { cle: 'mouvementSigne', label: 'Mouvement signé', objet: 'mouvement attendu' });

/**
 * Une ligne réduite à un seul montant, lu par `lire`. `meta` { cle, objet } : nommée, elle devient une source possible
 * des autres agrégats qui lisent le même objet (par exemple les trois montants d'un bilan de cycle).
 */
/** @param {{cle?:string, label?:string, objet?:string}} [meta] */
export const montantSeul = (label, lire, exemple = 100, meta = {}) => formeDeLigne({ montant: e(label, exemple) }, (x) => ({ montant: lire(x) }), meta.cle ? { label, ...meta } : {});

/** Une dépense de projet selon sa source de financement : { paidCents, fundingSource }. */
export const DEPENSE_FINANCEE = formeDeLigne({
  depense: e('Dépense de la période', 250),
  financeParLeCycle: oui('Projet financé par le cycle'),
  financeParLePatrimoine: oui('Projet financé par le patrimoine'),
}, (p) => ({ depense: p.paidCents, financeParLeCycle: p.fundingSource === 'cycle', financeParLePatrimoine: p.fundingSource === 'patrimoine' }), { cle: 'depenseFinancee', label: 'Dépense selon la source de financement', objet: 'dépense de projet' });

/** Un dépassement de projet : { amountCents, status }. */
export const DEPASSEMENT = formeDeLigne({
  montant: e('Montant du dépassement', 300),
  estAccorde: oui('Dépassement accordé'),
  estFacture: oui('Dépassement facturé'),
}, (x) => ({ montant: x.amountCents, estAccorde: x.status === 'approved', estFacture: x.status === 'billed' }), { cle: 'depassement', label: 'Dépassement de projet', objet: 'dépassement de projet' });

/** Une ligne réglée d'un projet : { direction, realizedCents }. */
export const REGLEMENT_DE_PROJET = formeDeLigne({
  montantRegle: e('Montant réglé', 90),
  estEntree: oui('Ligne d’entrée (1) ou de charge (0)'),
}, (l) => ({ montantRegle: l.realizedCents, estEntree: l.direction === 'income' }), { cle: 'reglementDeProjet', label: 'Ligne réglée (entrée ou charge)', objet: 'ligne de budget' });

/** Une tâche : { spentHours }. */
export const TEMPS_DE_TACHE = formeDeLigne({ heures: e('Heures passées', 2.5, 'h') }, (t) => ({ heures: t.spentHours ?? 0 }), { cle: 'tempsDeTache', label: 'Temps passé sur une tâche', objet: 'tâche' });

/** Le réglé d'un projet sur un cycle : { paidCents, status }. */
export const REGLE_PAR_CYCLE = formeDeLigne({
  regle: e('Réglé sur ce cycle', 150),
  estClos: oui('Cycle à l’état « clôturé »'),
}, (c) => ({ regle: c.paidCents, estClos: c.status === 'closed' }), { cle: 'regleParCycle', label: 'Réglé d’un projet sur un cycle', objet: 'réglé d’un projet par cycle' });
