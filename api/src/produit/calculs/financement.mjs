// Calculs du serveur — famille Financement (zone FN_) : enveloppes, parts ventilées, dépassements,
// budget et consommation des sous-éléments, abandon et imputation par cycle ou hors cycle.
import { declarerAgregat, declarerCalcul } from '../../../../m_moteur/api/m_settings/m_calculations.mjs';
import { DEPASSEMENT, DEPENSE_FINANCEE, REGLEMENT_DE_PROJET, REGLE_PAR_CYCLE, montantSeul } from './formes.mjs';

const F = 'Financement';
const e = (label, exemple, unite) => ({ label, exemple, ...(unite ? { unite } : {}) });

// ---------- enveloppes, parts et dépassements ----------

declarerAgregat({ key: 'financement.sommeDesEnveloppes', famille: F, label: 'Enveloppes attribuées', champs: ['allocatedCents'],
  description: 'Somme des enveloppes attribuées aux projets (un projet sans enveloppe compte pour zéro).',
  regle: 'Somme des enveloppes des projets.', ligne: montantSeul('Enveloppe du projet', (p) => p.allocationCents ?? 0, 100, { cle: 'projet.enveloppe', objet: 'projet (financement)' }), formule: 'montant' });
declarerAgregat({ key: 'financement.parts', famille: F, label: 'Parts des tâches', champs: ['sharesCents', 'sharesGrantedCents'],
  description: 'Somme des parts d’enveloppe accordées.',
  regle: 'Somme des parts accordées.', ligne: montantSeul('Part accordée', (cents) => cents), formule: 'montant' });
declarerAgregat({ key: 'financement.partsDesProjets', famille: F, label: 'Parts des tâches (tous les projets)', champs: ['sharesCents'],
  description: 'Somme des parts accordées aux tâches de chaque projet.',
  regle: 'Somme des parts des tâches de chaque projet.', ligne: montantSeul('Parts des tâches du projet', (p) => p.sharesCents), formule: 'montant' });
declarerAgregat({ key: 'financement.depassementsAccordes', famille: F, label: 'Dépassements accordés', champs: ['approvedOverrunCents', 'overrunsApprovedCents'],
  description: 'Dépassements d’enveloppe accordés et pas encore facturés.',
  regle: 'Somme des montants des dépassements à l’état « accordé ».', ligne: DEPASSEMENT, formule: 'si(estAccorde, montant, 0)' });
declarerAgregat({ key: 'financement.depassementsDesProjets', famille: F, label: 'Dépassements accordés (tous les projets)', champs: ['approvedOverrunCents'],
  description: 'Somme des dépassements accordés de chaque projet.',
  regle: 'Somme des dépassements accordés de chaque projet.', ligne: montantSeul('Dépassements accordés du projet', (p) => p.approvedOverrunCents, 100, { cle: 'projet.depassementsAccordes', objet: 'projet (financement)' }), formule: 'montant' });
declarerAgregat({ key: 'financement.depassementsFactures', famille: F, label: 'Dépassements facturés', champs: ['billedOverrunCents'],
  description: 'Dépassements d’enveloppe déjà facturés au budget de vie.',
  regle: 'Somme des montants des dépassements à l’état « facturé ».', ligne: DEPASSEMENT, formule: 'si(estFacture, montant, 0)' });
declarerAgregat({ key: 'financement.facturable', famille: F, label: 'Facturable', champs: ['billableCents'],
  description: 'Dépassements accordés dont la date de facturation est atteinte : à facturer au budget de vie.',
  regle: 'Somme des montants des dépassements à facturer (accordés, date de facturation atteinte).', ligne: DEPASSEMENT, formule: 'si(estAccorde, montant, 0)' });
declarerAgregat({ key: 'financement.demandesEnAttente', famille: F, label: 'Demandes en attente', champs: ['pendingRequestsCents'],
  description: 'Montants des demandes de part ou de dépassement encore à décider.',
  regle: 'Somme des montants demandés.', ligne: DEPASSEMENT, formule: 'montant' });
declarerCalcul({ key: 'financement.complementDemande', famille: F, label: 'Complément demandé', champs: ['pendingRequestsCents'],
  description: 'Ce qu’une demande de part ajoute à la part déjà accordée (zéro si elle ne l’augmente pas).',
  entrees: { demande: e('Part demandée', 600), part: e('Part accordée', 450) }, formule: 'max(0, demande - siInconnu(part, 0))' });
declarerCalcul({ key: 'financement.depassementDeLAccord', famille: F, label: 'Dépassement de l’accord', champs: ['grantOverrunCents'],
  description: 'Ce qu’il faudrait accorder en plus de la part et du disponible de l’enveloppe pour régler une dépense.',
  entrees: { besoin: e('Besoin', 700), part: e('Part', 450), disponible: e('Disponible', 100) }, formule: 'max(0, besoin - siInconnu(part, 0) - disponible)' });

declarerCalcul({ key: 'financement.plafond', famille: F, label: 'Plafond de la part', champs: ['ceilingCents', 'enveloppeCents'],
  description: 'Enveloppe du projet augmentée des dépassements accordés : ce que les parts des tâches ne peuvent pas dépasser.',
  entrees: { enveloppe: e('Enveloppe', 2000), accordes: e('Dépassements accordés', 300) }, formule: 'enveloppe + accordes' });
declarerCalcul({ key: 'financement.disponible', famille: F, label: 'Disponible à répartir', champs: ['availableCents', 'disponibleCents'],
  description: 'Plafond de l’enveloppe, moins ce que ses sous-éléments réservent et, si l’enveloppe les compte, les charges hors sous-élément.',
  entrees: { enveloppe: e('Enveloppe', 6000), reserve: e('Réservé', 4650), horsLot: e('Charges hors sous-élément', 0) }, formule: 'enveloppe - reserve - horsLot' });
declarerCalcul({ key: 'financement.reserveDuSousElement', famille: F, label: 'Réservé', champs: ['reservedCents', 'reserveCents'],
  description: 'Le budget d’un sous-élément (tâche, lot), ou ce qui y est réglé et engagé quand cela le dépasse.',
  entrees: { budget: e('Budget', 1450), regle: e('Réglé', 1450), engage: e('Engagé', 0) }, formule: 'max(budget, regle + engage)' });
declarerCalcul({ key: 'financement.resteDeLaSource', famille: F, label: 'Reste à prendre sur la source', champs: ['remainingCents', 'resteCycleCents', 'restePatrimoineCents', 'resteCagnotteCents'],
  description: 'Ce qu’une enveloppe peut encore prendre sur une de ses sources.',
  entrees: { prevu: e('Prévu sur la source', 4000), regle: e('Déjà réglé par la source', 1450) }, formule: 'max(0, prevu - regle)' });
declarerCalcul({ key: 'financement.depassementDeLaVentilation', famille: F, label: 'Dépassement', champs: ['overrunCents'],
  description: 'Ce qu’une nouvelle part ajouterait au-delà du plafond du projet : le dépassement à faire autoriser.',
  entrees: { partsApres: e('Parts après', 2450), plafond: e('Plafond', 2300) }, formule: 'partsApres - plafond' });
declarerAgregat({ key: 'financement.depenseNette', famille: F, label: 'Réglé par le projet', champs: ['paidToDateCents', 'paidCents'],
  description: 'Dépenses réglées d’un projet, nettes de ses gains (un gain réduit la dépense).',
  regle: 'Somme des montants réglés, en plus pour une charge et en moins pour une entrée.', ligne: REGLEMENT_DE_PROJET, formule: 'si(estEntree, -montantRegle, montantRegle)' });

// ---------- budget et consommation d'un sous-élément (tâche) ----------

declarerCalcul({ key: 'financement.resteSelonLeTemps', famille: F, label: 'Budget restant', champs: ['remainingCents', 'timeRemainingCents'],
  description: 'Part de la tâche × (temps prévu − temps passé) / temps prévu. Négatif quand le temps est dépassé. Inconnu sans temps prévu.',
  entrees: { part: e('Part', 450), heuresPrevues: e('Heures prévues', 10, 'h'), heuresPassees: e('Heures passées', 4, 'h') }, formule: 'si(heuresPrevues > 0, arrondi(part * (1 - heuresPassees / heuresPrevues)), inconnu())' });
declarerCalcul({ key: 'financement.tempsConsomme', famille: F, label: 'Temps consommé en %', unite: '%', decimales: 1, champs: ['timeConsumptionPercent', 'workConsumptionPercent'],
  description: 'Heures passées rapportées aux heures prévues. Inconnu sans temps prévu.',
  entrees: { heuresPrevues: e('Heures prévues', 10, 'h'), heuresPassees: e('Heures passées', 4, 'h') }, formule: 'si(heuresPrevues > 0, heuresPassees / heuresPrevues * 100, inconnu())' });
declarerCalcul({ key: 'financement.tempsRestant', famille: F, label: 'Temps restant en %', unite: '%', decimales: 1, champs: ['timeRemainingPct'],
  description: 'Part du temps prévu qui reste. Inconnu sans temps prévu.',
  entrees: { heuresPrevues: e('Heures prévues', 10, 'h'), heuresPassees: e('Heures passées', 4, 'h') }, formule: 'si(heuresPrevues > 0, (1 - heuresPassees / heuresPrevues) * 100, inconnu())' });
declarerCalcul({ key: 'financement.valeurDuTempsConsomme', famille: F, label: 'Temps consommé (valeur)', champs: ['timeConsumedCents'],
  description: 'Part de la tâche moins son budget restant.',
  entrees: { part: e('Part', 450), reste: e('Budget restant', 270) }, formule: 'part - reste' });
declarerCalcul({ key: 'financement.coutDuTempsPasse', famille: F, label: 'Budget consommé', champs: ['spentCostCents'],
  description: 'Taux horaire du projet × heures passées sur la tâche. Inconnu sans taux horaire.',
  entrees: { tauxHoraire: e('Taux horaire', 45), heuresPassees: e('Heures passées', 4, 'h') }, formule: 'arrondi(tauxHoraire * heuresPassees)' });
declarerCalcul({ key: 'financement.consommationAchats', famille: F, label: 'Achats réglés sur la part', unite: '%', decimales: 1, champs: ['purchaseConsumptionPercent'],
  description: 'Achats réglés de la tâche rapportés à sa part. Inconnu sans part positive.',
  entrees: { paye: e('Réglé', 120), part: e('Part', 450) }, formule: 'si(part > 0, pourcentage(paye, part), inconnu())' });
declarerCalcul({ key: 'financement.tresorerieRestante', famille: F, label: 'Reste en trésorerie', champs: ['cashRemainingCents'],
  description: 'Part de la tâche moins ses achats réglés. Inconnu sans part.',
  entrees: { part: e('Part', 450), paye: e('Réglé', 120) }, formule: 'part - paye' });
declarerCalcul({ key: 'financement.partInutilisee', famille: F, label: 'Part inutilisée', champs: ['unusedCents'],
  description: 'Part d’une tâche terminée, sans dépense ouverte, qui n’a pas été dépensée : à rendre à l’enveloppe.',
  entrees: { terminee: e('Tâche terminée (1 ou 0)', 1, 'nombre'), ouvert: e('Dépenses ouvertes', 0), part: e('Part', 450), paye: e('Réglé', 400) }, formule: 'siInconnu(si(terminee == 1, si(ouvert <= 0, si(paye < part, part - paye, 0), 0), 0), 0)' });

// ---------- abandon d'une enveloppe ----------

declarerCalcul({ key: 'financement.enveloppeApresAbandon', famille: F, label: 'Enveloppe après', champs: ['allocationAfterCents'],
  description: 'Enveloppe ramenée à ce que le projet a réglé (au moins ce qui a déjà été facturé), sans dépasser l’enveloppe d’avant.',
  entrees: { enveloppe: e('Enveloppe', 2000), paye: e('Réglé', 1200), facture: e('Dépassements facturés', 0) }, formule: 'min(enveloppe, max(paye, facture))' });
declarerCalcul({ key: 'financement.libereParAbandon', famille: F, label: 'Libéré', champs: ['releasedCents'],
  description: 'Ce qui revient au budget de vie à l’abandon : enveloppe non consommée et dépassements devenus inutiles.',
  entrees: { plafondAvant: e('Plafond avant', 2300), plafondApres: e('Plafond après', 1200) }, formule: 'max(0, plafondAvant - plafondApres)' });

// ---------- saisies et synthèses de financement ----------

declarerCalcul({ key: 'financement.enveloppeAugmentee', famille: F, label: 'Nouveau total de l’enveloppe', champs: [],
  description: 'Enveloppe actuelle augmentée du montant ajouté (saisie « ajouter à l’enveloppe »).',
  entrees: { enveloppe: e('Enveloppe actuelle', 2000), ajout: e('Montant ajouté', 500) }, formule: 'siInconnu(enveloppe, 0) + ajout' });
declarerCalcul({ key: 'financement.depassementDeLaPart', famille: F, label: 'Dépassement de la part', champs: [],
  description: 'Ce que la nouvelle part d’une tâche prend en plus de ce qui reste à répartir dans l’enveloppe : le dépassement à autoriser.',
  entrees: { nouvelle: e('Nouvelle part', 700), actuelle: e('Part actuelle', 450), disponible: e('Reste à répartir', 100) }, formule: 'max(0, nouvelle - siInconnu(actuelle, 0) - max(0, siInconnu(disponible, 0)))' });
declarerAgregat({ key: 'financement.depassementsFacturesDesProjets', famille: F, label: 'Dépassements facturés (tous les projets)', champs: ['billedOverrunCents'],
  description: 'Somme des dépassements déjà facturés de chaque projet financé.',
  regle: 'Somme des dépassements facturés de chaque projet.', ligne: montantSeul('Dépassements facturés du projet', (p) => p.billedOverrunCents, 100, { cle: 'projet.depassementsFactures', objet: 'projet (financement)' }), formule: 'montant' });
declarerCalcul({ key: 'financement.depassementsDuFinancement', famille: F, label: 'Dépassements des projets', champs: ['overrunCents'],
  description: 'Dépassements accordés et facturés de tous les projets financés.',
  entrees: { accordes: e('Dépassements accordés', 300), factures: e('Dépassements facturés', 200) }, formule: 'accordes + factures' });
declarerAgregat({ key: 'financement.regleDesCyclesClos', famille: F, label: 'Montant clos', champs: ['closedCents'],
  description: 'Ce qu’un projet a réglé sur les cycles déjà clôturés (bilans).',
  regle: 'Somme du réglé du projet sur les cycles à l’état « clôturé ».', ligne: REGLE_PAR_CYCLE, formule: 'si(estClos, regle, 0)' });
declarerAgregat({ key: 'financement.regleDesCyclesOuverts', famille: F, label: 'Provision', champs: ['provisionalCents'],
  description: 'Ce qu’un projet a réglé sur les cycles pas encore clôturés (montant provisoire des bilans).',
  regle: 'Somme du réglé du projet sur les cycles qui ne sont pas clôturés.', ligne: REGLE_PAR_CYCLE, formule: 'si(estClos, 0, regle)' });
declarerAgregat({ key: 'financement.regleHorsCycle', famille: F, label: 'Pris sur le patrimoine', champs: ['paidFromWealthCents'],
  description: 'Ce que les projets financés par le patrimoine (hors cycle) ont réglé.',
  regle: 'Somme du réglé des projets dont la source de financement est le patrimoine.', ligne: DEPENSE_FINANCEE, formule: 'si(financeParLePatrimoine, depense, 0)' });

// ---------- étalement et provisionnement multi-cycles (Évolution C) ----------

declarerCalcul({ key: 'financement.provisionParPeriode', famille: F, label: 'Effort périodique d’étalement', champs: ['provisionPerPeriodCents'],
  description: 'Montant d’une enveloppe réparti sur le nombre de cycles choisi, arrondi au centime supérieur.',
  entrees: { enveloppe: e('Enveloppe', 1200), periodes: e('Nombre de cycles', 6, 'nombre') },
  formule: 'si(periodes > 0, arrondiSup(enveloppe / periodes), inconnu())' });
declarerCalcul({ key: 'financement.epargneAffectee', famille: F, label: 'Épargne affectée à l’enveloppe', champs: ['earmarkedCents'],
  description: 'Part des provisions cumulées encore immobilisée pour une enveloppe étalée (libérée automatiquement au fil des règlements réels).',
  entrees: { provisionne: e('Provisionné cumulé', 600), plafond: e('Plafond de l’enveloppe', 1200), paye: e('Déjà réglé', 200) },
  formule: 'min(provisionne, max(0, plafond - paye))' });
declarerCalcul({ key: 'financement.dotationDeLaPeriode', famille: F, label: 'Provision à constituer sur le cycle', champs: ['periodProvisionCents'],
  description: 'Effort périodique restant à provisionner sur le cycle en cours pour une enveloppe étalée (plafonné au reste non payé et non encore provisionné).',
  entrees: { parPeriode: e('Effort par période', 200), plafond: e('Plafond de l’enveloppe', 1200), paye: e('Déjà réglé', 200), affecte: e('Déjà affecté', 400) },
  formule: 'si(parPeriode > 0, min(parPeriode, max(0, plafond - paye - affecte)), 0)' });
declarerCalcul({ key: 'financement.provisionCumulee', famille: F, label: 'Provision cumulée après dotation', champs: ['provisionedCents'],
  description: 'Provision cumulée d’une enveloppe après la dotation de clôture d’un cycle, plafonnée au reste non payé.',
  entrees: { provisionne: e('Provisionné avant clôture', 200), dotation: e('Dotation du cycle', 200), plafond: e('Plafond de l’enveloppe', 1200), paye: e('Déjà réglé', 0) },
  formule: 'min(max(0, plafond - paye), siInconnu(provisionne, 0) + dotation)' });

/**
 * Correspondance canonique des 22 formules Financement déléguées en SQL au moteur de Financement autonome
 * (`[clé Forecast, clé moteur, [[varFr, varEn], ...]]`), source unique partagée par l'installation et le dictionnaire.
 */
export const FORMULES_DELEGUEES_FINANCEMENT = Object.freeze([
  ['financement.parts', 'allocation.shares', [['montant', 'amount']]],
  ['financement.complementDemande', 'allocation.requestTopUp', [['demande', 'requested'], ['part', 'share']]],
  ['financement.reserveDuSousElement', 'allocation.reservedByItem', [['budget', 'share'], ['regle', 'paid'], ['engage', 'engaged']]],
  ['financement.resteSelonLeTemps', 'allocation.restByUnits', [['part', 'share'], ['heuresPrevues', 'plannedUnits'], ['heuresPassees', 'spentUnits']]],
  ['financement.coutDuTempsPasse', 'allocation.spentUnitsCost', [['tauxHoraire', 'unitRate'], ['heuresPassees', 'spentUnits']]],
  ['financement.tempsRestant', 'allocation.unitsRemaining', [['heuresPrevues', 'plannedUnits'], ['heuresPassees', 'spentUnits']]],
  ['financement.tempsConsomme', 'allocation.unitsConsumed', [['heuresPrevues', 'plannedUnits'], ['heuresPassees', 'spentUnits']]],
  ['financement.valeurDuTempsConsomme', 'allocation.consumedValue', [['part', 'share'], ['reste', 'rest']]],
  ['financement.consommationAchats', 'allocation.purchaseConsumption', [['paye', 'paid'], ['part', 'share']]],
  ['financement.tresorerieRestante', 'allocation.cashRemaining', [['part', 'share'], ['paye', 'paid']]],
  ['financement.partInutilisee', 'allocation.unusedShare', [['terminee', 'done'], ['ouvert', 'open'], ['part', 'share'], ['paye', 'paid']]],
  ['financement.resteDeLaSource', 'allocation.sourceRemaining', [['prevu', 'planned'], ['regle', 'paid']]],
  ['financement.plafond', 'envelopes.ceiling', [['enveloppe', 'allocation'], ['accordes', 'approved']]],
  ['financement.disponible', 'envelopes.available', [['enveloppe', 'ceiling'], ['reserve', 'reserved'], ['horsLot', 'outsideItems']]],
  ['financement.provisionParPeriode', 'envelopes.provisionPerPeriod', [['enveloppe', 'amount'], ['periodes', 'periods']]],
  ['financement.epargneAffectee', 'envelopes.earmarked', [['provisionne', 'provisioned'], ['plafond', 'ceiling'], ['paye', 'paid']]],
  ['financement.dotationDeLaPeriode', 'envelopes.periodProvision', [['parPeriode', 'perPeriod'], ['plafond', 'ceiling'], ['paye', 'paid'], ['affecte', 'earmarked']]],
  ['financement.depassementsAccordes', 'decisions.approvedOverruns', [['montant', 'amount'], ['estAccorde', 'isApproved'], ['estFacture', 'isBilled']]],
  ['financement.depassementsFactures', 'decisions.billedOverruns', [['montant', 'amount'], ['estAccorde', 'isApproved'], ['estFacture', 'isBilled']]],
  ['financement.depassementDeLAccord', 'decisions.grantOverrun', [['besoin', 'needed'], ['part', 'share'], ['disponible', 'available']]],
  ['financement.enveloppeApresAbandon', 'lifecycle.allocationAfterAbandonment', [['enveloppe', 'allocation'], ['paye', 'paid'], ['facture', 'billed']]],
  ['financement.libereParAbandon', 'lifecycle.releasedByAbandonment', [['plafondAvant', 'ceilingBefore'], ['plafondApres', 'ceilingAfter']]],
]);

/** Liste canonique des 30 noms déplacés de `projets.*` vers `financement.*` (reprise automatique dans recharger.mjs). */
export const CLES_FORMULES_MIGREES_DEPUIS_PROJETS = Object.freeze([
  'sommeDesEnveloppes', 'parts', 'partsDesProjets', 'depassementsAccordes', 'depassementsDesProjets',
  'depassementsFactures', 'facturable', 'demandesEnAttente', 'complementDemande', 'depassementDeLAccord',
  'plafond', 'depassementDeLaVentilation', 'depenseNette', 'resteSelonLeTemps', 'tempsConsomme',
  'tempsRestant', 'valeurDuTempsConsomme', 'coutDuTempsPasse', 'consommationAchats', 'tresorerieRestante',
  'partInutilisee', 'enveloppeApresAbandon', 'libereParAbandon', 'enveloppeAugmentee', 'depassementDeLaPart',
  'depassementsFacturesDesProjets', 'depassementsDuFinancement', 'regleDesCyclesClos',
  'regleDesCyclesOuverts', 'regleHorsCycle',
]);
