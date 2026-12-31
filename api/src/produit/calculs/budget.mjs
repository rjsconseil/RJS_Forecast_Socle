// Calculs du serveur — famille Budget : lignes du budget (prévu, réglé, en attente, non réalisé), postes et plafonds.
// Une ligne lue par ces agrégats a la forme des lignes de budget servies au site (forme LIGNE_DE_BUDGET, formes.mjs) :
// { direction, plannedCents, realizedCents, settled, status, special }.
import { declarerAgregat, declarerCalcul } from '../../../../m_moteur/api/m_settings/m_calculations.mjs';
import { LIGNE_DE_BUDGET, MOUVEMENT_SIGNE, montantSeul } from './formes.mjs';

const F = 'Budget';
const e = (label, exemple, unite) => ({ label, exemple, ...(unite ? { unite } : {}) });

// ---------- agrégats des lignes ----------

declarerAgregat({ key: 'budget.prevu', famille: F, label: 'Prévu', champs: ['plannedCents'],
  description: 'Montant prévu de toutes les lignes lues.',
  regle: 'Somme des montants prévus des lignes.', ligne: LIGNE_DE_BUDGET, formule: 'montantPrevu' });
declarerAgregat({ key: 'budget.regle', famille: F, label: 'Montant réglé', champs: ['settledCents', 'paidCents'],
  description: 'Ce qui a déjà été payé ou reçu sur les lignes lues.',
  regle: 'Somme des montants réglés des lignes réglées.', ligne: LIGNE_DE_BUDGET, formule: 'si(estRegle, montantRegle, 0)' });
declarerAgregat({ key: 'budget.ouvert', famille: F, label: 'Montant ouvert', champs: ['openCents', 'toPayCents'],
  description: 'Ce qui reste à payer ou à recevoir sur les lignes lues.',
  regle: 'Somme des montants prévus des lignes en retard, du jour ou à venir.', ligne: LIGNE_DE_BUDGET, formule: 'si(estOuvert, montantPrevu, 0)' });
declarerAgregat({ key: 'budget.nonRealise', famille: F, label: 'Non réalisé', champs: ['unrealizedCents'],
  description: 'Échéances d’un cycle clos qui n’ont jamais été réglées.',
  regle: 'Somme des montants prévus des lignes non réalisées.', ligne: LIGNE_DE_BUDGET, formule: 'si(estNonRealise, montantPrevu, 0)' });
declarerAgregat({ key: 'budget.exceptionnel', famille: F, label: 'Opérations exceptionnelles', champs: ['specialCents'],
  description: 'Charges spéciales des projets : présentées, jamais totalisées (comptées à la validation de leurs dépenses).',
  regle: 'Somme des montants prévus des lignes spéciales.', ligne: LIGNE_DE_BUDGET, formule: 'si(estSpeciale, montantPrevu, 0)' });
declarerAgregat({ key: 'budget.enAttenteDEnveloppe', famille: F, label: 'En attente d’une enveloppe', champs: ['awaitingEnvelopeCents'],
  description: 'Dépenses pas encore payées des projets sans enveloppe : listées, jamais comptées dans ce qui reste à payer.',
  regle: 'Somme des montants prévus des lignes qui attendent une enveloppe.', ligne: LIGNE_DE_BUDGET, formule: 'si(attendEnveloppe, montantPrevu, 0)' });
declarerAgregat({ key: 'budget.soldeRegle', famille: F, label: 'Solde réglé', champs: ['netSettledCents'],
  description: 'Reçu moins payé sur les lignes réglées.',
  regle: 'Somme des montants réglés des lignes réglées, comptés en plus pour une entrée et en moins pour une charge.', ligne: LIGNE_DE_BUDGET, formule: 'si(estRegle, si(estEntree, montantRegle, -montantRegle), 0)' });
declarerAgregat({ key: 'budget.soldePrevu', famille: F, label: 'Solde prévu des lignes', champs: ['netPlannedCents', 'totalCents'],
  description: 'Entrées prévues moins charges prévues des lignes lues.',
  regle: 'Somme des montants prévus, comptés en plus pour une entrée et en moins pour une charge.', ligne: LIGNE_DE_BUDGET, formule: 'si(estEntree, montantPrevu, -montantPrevu)' });
declarerAgregat({ key: 'budget.nonRealiseSigne', famille: F, label: 'Solde non réalisé', champs: ['unrealizedCents'],
  description: 'Effet sur le résultat des échéances jamais réglées d’un cycle clos.',
  regle: 'Somme des montants prévus des lignes non réalisées, en plus pour une entrée et en moins pour une charge.', ligne: LIGNE_DE_BUDGET, formule: 'si(estNonRealise, si(estEntree, montantPrevu, -montantPrevu), 0)' });
declarerAgregat({ key: 'budget.ouvertSigne', famille: F, label: 'Solde ouvert', champs: ['openCents'],
  description: 'Effet sur le résultat des échéances encore attendues.',
  regle: 'Somme des montants prévus des lignes en retard, du jour ou à venir, en plus pour une entrée et en moins pour une charge.', ligne: LIGNE_DE_BUDGET, formule: 'si(estOuvert, si(estEntree, montantPrevu, -montantPrevu), 0)' });
declarerAgregat({ key: 'budget.entreesDesLignes', famille: F, label: 'Entrées prévues', champs: ['incomeCents', 'pendingReceivedCents', 'lifeIncomeCents', 'projectIncomeCents', 'wealthIncomeCents'],
  description: 'Montant prévu des entrées des lignes lues.',
  regle: 'Somme des montants prévus des lignes d’entrée.', ligne: LIGNE_DE_BUDGET, formule: 'si(estEntree, montantPrevu, 0)' });
declarerAgregat({ key: 'budget.chargesDesLignes', famille: F, label: 'Charges prévues', champs: ['chargeCents', 'pendingPaidCents', 'lifeChargeCents', 'projectChargeCents', 'wealthChargeCents'],
  description: 'Montant prévu des charges des lignes lues.',
  regle: 'Somme des montants prévus des lignes de charge.', ligne: LIGNE_DE_BUDGET, formule: 'si(estEntree, 0, montantPrevu)' });
declarerAgregat({ key: 'budget.recu', famille: F, label: 'Reçu', champs: ['receivedCents'],
  description: 'Montant reçu des entrées réglées lues.',
  regle: 'Somme des montants réglés des lignes d’entrée.', ligne: LIGNE_DE_BUDGET, formule: 'si(estEntree, montantRegle, 0)' });
declarerAgregat({ key: 'budget.paye', famille: F, label: 'Payé', champs: ['paidCents'],
  description: 'Montant payé des charges réglées lues.',
  regle: 'Somme des montants réglés des lignes de charge.', ligne: LIGNE_DE_BUDGET, formule: 'si(estEntree, 0, montantRegle)' });
declarerAgregat({ key: 'budget.entreesAttendues', famille: F, label: 'Entrées attendues', champs: ['incomingCents'],
  description: 'Entrées des mouvements attendus (montants signés).',
  regle: 'Somme des montants positifs.', ligne: MOUVEMENT_SIGNE, formule: 'si(montant > 0, montant, 0)' });
declarerAgregat({ key: 'budget.sortiesAttendues', famille: F, label: 'Sorties attendues', champs: ['outgoingCents'],
  description: 'Sorties des mouvements attendus, en valeur positive.',
  regle: 'Somme des montants négatifs, comptée en positif.', ligne: MOUVEMENT_SIGNE, formule: 'si(montant < 0, -montant, 0)' });
declarerAgregat({ key: 'budget.cumulResultats', famille: F, label: 'Cumul des résultats', champs: ['cumulatedCents'],
  description: 'Résultats des cycles clos depuis le début de l’objectif d’excédent.',
  regle: 'Somme des résultats des cycles clos retenus.', ligne: montantSeul('Résultat du cycle clos', (c) => c.resultCents), formule: 'montant' });

// ---------- calculs à formule ----------

declarerCalcul({ key: 'budget.engage', famille: F, label: 'Consommé (payé + à payer)', champs: ['engagedCents', 'depensesTotalCents', 'totalCents', 'precedentCents'],
  description: 'Ce qu’un poste plafonné a déjà consommé : payé et encore à payer sur la période.',
  entrees: { paye: e('Payé', 320), aPayer: e('À payer', 80) }, formule: 'paye + aPayer' });
declarerCalcul({ key: 'budget.marge', famille: F, label: 'Marge', champs: ['marginCents', 'margeCents'],
  description: 'Ce qui reste sous le plafond d’un poste : plafond moins payé et moins à payer. Inconnue sans plafond.',
  entrees: { plafond: e('Plafond', 500), paye: e('Payé', 320), aPayer: e('À payer', 80) }, formule: 'plafond - paye - aPayer' });
declarerCalcul({ key: 'budget.depassement', famille: F, label: 'Dépassement du plafond', champs: ['overCents'],
  description: 'Montant au-delà du plafond d’un poste dépassé.',
  entrees: { marge: e('Marge', -40) }, formule: 'max(-marge, 0)' });
declarerCalcul({ key: 'budget.depassementPaye', famille: F, label: 'Dépassement constaté', champs: ['overCents', 'paidOverCents', 'depassementCents', 'depassementLotCents'],
  description: 'Part des charges déjà payées au-delà du plafond d’un poste (fait du cycle, jamais bloquant). Zéro sans plafond.',
  entrees: { paye: e('Payé', 540), plafond: e('Plafond', 500) }, formule: 'siInconnu(max(0, paye - plafond), 0)' });
declarerCalcul({ key: 'budget.consommationPlafond', famille: F, label: 'Part du plafond consommée', unite: '%', decimales: 1, champs: ['usedPct'],
  description: 'Consommé d’un poste rapporté à son plafond. Inconnue sans plafond.',
  entrees: { engage: e('Consommé', 400), plafond: e('Plafond', 500) }, formule: 'pourcentage(engage, plafond)' });
declarerCalcul({ key: 'budget.partDuPoste', famille: F, label: 'Part du poste', unite: '%', decimales: 1, champs: ['sharePct'],
  description: 'Payé (ou reçu) d’un poste rapporté au total de la période. Inconnue quand le total n’est pas positif.',
  entrees: { paye: e('Payé du poste', 300), base: e('Total de la période', 1200) }, formule: 'si(base > 0, pourcentage(paye, base), inconnu())' });
declarerCalcul({ key: 'budget.solde', famille: F, label: 'Solde', champs: ['balanceCents', 'netCents', 'soldeRealiseCents', 'soldeProjeteCents', 'soldeCents'],
  description: 'Entrées moins charges.',
  entrees: { entrees: e('Entrées', 2500), charges: e('Charges', 2100) }, formule: 'entrees - charges' });
declarerCalcul({ key: 'budget.provisionParPeriode', famille: F, label: 'Par période', champs: ['perPeriodCents'],
  description: 'Montant à mettre de côté à chaque période pour atteindre l’objectif d’excédent, arrondi au centime supérieur.',
  entrees: { objectif: e('Objectif', 1200), periodes: e('Nombre de périodes', 12, 'nombre') }, formule: 'arrondiSup(objectif / periodes)' });
declarerCalcul({ key: 'budget.progressionExcedent', famille: F, label: 'Progression de l’excédent', unite: '%', decimales: 1, champs: ['progressPct'],
  description: 'Cumul des résultats rapporté à l’objectif d’excédent. Inconnue sans objectif positif.',
  entrees: { cumul: e('Cumul des résultats', 450), objectif: e('Objectif', 1200) }, formule: 'si(objectif > 0, pourcentage(cumul, objectif), inconnu())' });

declarerCalcul({ key: 'budget.seuilEcartInitial', famille: F, label: 'Seuil de vigilance sur le budget initial',
  description: 'Manque toléré sur le solde attendu avant alerte. Par défaut, 2 % des revenus prévus avec un minimum de 1 000 centimes.',
  entrees: { revenus: e('Revenus prévus', 2400) }, formule: 'max(1000, arrondi(revenus * 2 / 100))' });
