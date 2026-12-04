// Calculs du serveur — famille Mes projets : enveloppes, parts des tâches, dépassements, temps et budget des tâches,
// avancement des projets, abandon d'un projet.
import { declarerAgregat, declarerCalcul } from '../calculs-serveur.mjs';
import { DEPASSEMENT, DEPENSE_FINANCEE, REGLEMENT_DE_PROJET, REGLE_PAR_CYCLE, TEMPS_DE_TACHE, montantSeul } from './formes.mjs';

const F = 'Mes projets';
const e = (label, exemple, unite) => ({ label, exemple, ...(unite ? { unite } : {}) });

// ---------- enveloppes, parts et dépassements ----------

declarerAgregat({ key: 'projets.sommeDesEnveloppes', famille: F, label: 'Enveloppes attribuées', champs: ['allocatedCents'],
  description: 'Somme des enveloppes attribuées aux projets (un projet sans enveloppe compte pour zéro).',
  regle: 'Somme des enveloppes des projets.', ligne: montantSeul('Enveloppe du projet', (p) => p.allocationCents ?? 0, 100, { cle: 'projet.enveloppe', objet: 'projet (financement)' }), formule: 'montant' });
declarerAgregat({ key: 'projets.parts', famille: F, label: 'Parts des tâches', champs: ['sharesCents', 'sharesGrantedCents'],
  description: 'Somme des parts d’enveloppe accordées.',
  regle: 'Somme des parts accordées.', ligne: montantSeul('Part accordée', (cents) => cents), formule: 'montant' });
declarerAgregat({ key: 'projets.partsDesProjets', famille: F, label: 'Parts des tâches (tous les projets)', champs: ['sharesCents'],
  description: 'Somme des parts accordées aux tâches de chaque projet.',
  regle: 'Somme des parts des tâches de chaque projet.', ligne: montantSeul('Parts des tâches du projet', (p) => p.sharesCents), formule: 'montant' });
declarerAgregat({ key: 'projets.depassementsAccordes', famille: F, label: 'Dépassements accordés', champs: ['approvedOverrunCents', 'overrunsApprovedCents'],
  description: 'Dépassements d’enveloppe accordés et pas encore facturés.',
  regle: 'Somme des montants des dépassements à l’état « accordé ».', ligne: DEPASSEMENT, formule: 'si(estAccorde, montant, 0)' });
declarerAgregat({ key: 'projets.depassementsDesProjets', famille: F, label: 'Dépassements accordés (tous les projets)', champs: ['approvedOverrunCents'],
  description: 'Somme des dépassements accordés de chaque projet.',
  regle: 'Somme des dépassements accordés de chaque projet.', ligne: montantSeul('Dépassements accordés du projet', (p) => p.approvedOverrunCents, 100, { cle: 'projet.depassementsAccordes', objet: 'projet (financement)' }), formule: 'montant' });
declarerAgregat({ key: 'projets.depassementsFactures', famille: F, label: 'Dépassements facturés', champs: ['billedOverrunCents'],
  description: 'Dépassements d’enveloppe déjà facturés au budget de vie.',
  regle: 'Somme des montants des dépassements à l’état « facturé ».', ligne: DEPASSEMENT, formule: 'si(estFacture, montant, 0)' });
declarerAgregat({ key: 'projets.facturable', famille: F, label: 'Facturable', champs: ['billableCents'],
  description: 'Dépassements accordés dont la date de facturation est atteinte : à facturer au budget de vie.',
  regle: 'Somme des montants des dépassements à facturer (accordés, date de facturation atteinte).', ligne: DEPASSEMENT, formule: 'si(estAccorde, montant, 0)' });
declarerAgregat({ key: 'projets.demandesEnAttente', famille: F, label: 'Demandes en attente', champs: ['pendingRequestsCents'],
  description: 'Montants des demandes de part ou de dépassement encore à décider.',
  regle: 'Somme des montants demandés.', ligne: DEPASSEMENT, formule: 'montant' });
declarerCalcul({ key: 'projets.complementDemande', famille: F, label: 'Complément demandé', champs: ['pendingRequestsCents'],
  description: 'Ce qu’une demande de part ajoute à la part déjà accordée (zéro si elle ne l’augmente pas).',
  entrees: { demande: e('Part demandée', 600), part: e('Part accordée', 450) }, formule: 'max(0, demande - siInconnu(part, 0))' });
declarerCalcul({ key: 'projets.horsParts', famille: F, label: 'Charges hors parts', champs: ['unsharedChargesCents'],
  description: 'Dépenses réglées qui ne viennent pas des tâches des projets de la vie.',
  entrees: { paye: e('Dépensé', 2100), payeProjets: e('Réglé par les tâches', 350) }, formule: 'paye - payeProjets' });
declarerCalcul({ key: 'projets.engageDuBudgetDeVie', famille: F, label: 'Engagé du budget de vie', champs: ['engagedCents'],
  description: 'Charges prévues du budget de vie et dépenses validées des tâches imputées au cycle.',
  entrees: { chargesPrevues: e('Charges prévues', 1900), payeProjets: e('Réglé par les tâches', 350) }, formule: 'siInconnu(chargesPrevues, 0) + payeProjets' });
declarerCalcul({ key: 'projets.depassementDeLAccord', famille: F, label: 'Dépassement de l’accord', champs: ['grantOverrunCents'],
  description: 'Ce qu’il faudrait accorder en plus de la part et du disponible de l’enveloppe pour régler une dépense.',
  entrees: { besoin: e('Besoin', 700), part: e('Part', 450), disponible: e('Disponible', 100) }, formule: 'max(0, besoin - siInconnu(part, 0) - disponible)' });

declarerCalcul({ key: 'projets.plafond', famille: F, label: 'Plafond de la part', champs: ['ceilingCents'],
  description: 'Enveloppe du projet augmentée des dépassements accordés : ce que les parts des tâches ne peuvent pas dépasser.',
  entrees: { enveloppe: e('Enveloppe', 2000), accordes: e('Dépassements accordés', 300) }, formule: 'enveloppe + accordes' });
declarerCalcul({ key: 'projets.depassementDeLaVentilation', famille: F, label: 'Dépassement', champs: ['overrunCents'],
  description: 'Ce qu’une nouvelle part ajouterait au-delà du plafond du projet : le dépassement à faire autoriser.',
  entrees: { partsApres: e('Parts après', 2450), plafond: e('Plafond', 2300) }, formule: 'partsApres - plafond' });
declarerAgregat({ key: 'projets.depenseNette', famille: F, label: 'Réglé par le projet', champs: ['paidToDateCents', 'paidCents'],
  description: 'Dépenses réglées d’un projet, nettes de ses gains (un gain réduit la dépense).',
  regle: 'Somme des montants réglés, en plus pour une charge et en moins pour une entrée.', ligne: REGLEMENT_DE_PROJET, formule: 'si(estEntree, -montantRegle, montantRegle)' });
declarerAgregat({ key: 'projets.heuresPassees', famille: F, label: 'Heures passées (total)', unite: 'h', champs: ['spentHoursTotal'],
  description: 'Heures passées sur les tâches, comptées en centièmes d’heure pour des sommes exactes.',
  regle: 'Somme des heures passées de chaque tâche, en centièmes d’heure.', ligne: TEMPS_DE_TACHE, formule: 'arrondi(heures * 100)' });

// ---------- budget et temps d'une tâche ----------

declarerCalcul({ key: 'projets.resteSelonLeTemps', famille: F, label: 'Budget restant', champs: ['remainingCents', 'timeRemainingCents'],
  description: 'Part de la tâche × (temps prévu − temps passé) / temps prévu. Négatif quand le temps est dépassé. Inconnu sans temps prévu.',
  entrees: { part: e('Part', 450), heuresPrevues: e('Heures prévues', 10, 'h'), heuresPassees: e('Heures passées', 4, 'h') }, formule: 'si(heuresPrevues > 0, arrondi(part * (1 - heuresPassees / heuresPrevues)), inconnu())' });
declarerCalcul({ key: 'projets.tempsConsomme', famille: F, label: 'Temps consommé en %', unite: '%', decimales: 1, champs: ['timeConsumptionPercent', 'workConsumptionPercent'],
  description: 'Heures passées rapportées aux heures prévues. Inconnu sans temps prévu.',
  entrees: { heuresPrevues: e('Heures prévues', 10, 'h'), heuresPassees: e('Heures passées', 4, 'h') }, formule: 'si(heuresPrevues > 0, heuresPassees / heuresPrevues * 100, inconnu())' });
declarerCalcul({ key: 'projets.tempsRestant', famille: F, label: 'Temps restant en %', unite: '%', decimales: 1, champs: ['timeRemainingPct'],
  description: 'Part du temps prévu qui reste. Inconnu sans temps prévu.',
  entrees: { heuresPrevues: e('Heures prévues', 10, 'h'), heuresPassees: e('Heures passées', 4, 'h') }, formule: 'si(heuresPrevues > 0, (1 - heuresPassees / heuresPrevues) * 100, inconnu())' });
declarerCalcul({ key: 'projets.valeurDuTempsConsomme', famille: F, label: 'Temps consommé (valeur)', champs: ['timeConsumedCents'],
  description: 'Part de la tâche moins son budget restant.',
  entrees: { part: e('Part', 450), reste: e('Budget restant', 270) }, formule: 'part - reste' });
declarerCalcul({ key: 'projets.coutDuTempsPasse', famille: F, label: 'Budget consommé', champs: ['spentCostCents'],
  description: 'Taux horaire du projet × heures passées sur la tâche. Inconnu sans taux horaire.',
  entrees: { tauxHoraire: e('Taux horaire', 45), heuresPassees: e('Heures passées', 4, 'h') }, formule: 'arrondi(tauxHoraire * heuresPassees)' });
declarerCalcul({ key: 'projets.consommationAchats', famille: F, label: 'Achats réglés sur la part', unite: '%', decimales: 1, champs: ['purchaseConsumptionPercent'],
  description: 'Achats réglés de la tâche rapportés à sa part. Inconnu sans part positive.',
  entrees: { paye: e('Réglé', 120), part: e('Part', 450) }, formule: 'si(part > 0, pourcentage(paye, part), inconnu())' });
declarerCalcul({ key: 'projets.tresorerieRestante', famille: F, label: 'Reste en trésorerie', champs: ['cashRemainingCents'],
  description: 'Part de la tâche moins ses achats réglés. Inconnu sans part.',
  entrees: { part: e('Part', 450), paye: e('Réglé', 120) }, formule: 'part - paye' });
declarerCalcul({ key: 'projets.partInutilisee', famille: F, label: 'Part inutilisée', champs: ['unusedCents'],
  description: 'Part d’une tâche terminée, sans dépense ouverte, qui n’a pas été dépensée : à rendre à l’enveloppe.',
  entrees: { terminee: e('Tâche terminée (1 ou 0)', 1, 'nombre'), ouvert: e('Dépenses ouvertes', 0), part: e('Part', 450), paye: e('Réglé', 400) }, formule: 'siInconnu(si(terminee == 1, si(ouvert <= 0, si(paye < part, part - paye, 0), 0), 0), 0)' });

// ---------- avancement d'un projet ----------

declarerCalcul({ key: 'projets.avancement', famille: F, label: 'Avancement', unite: '%', decimales: 0, champs: ['completionPercent'],
  description: 'Tâches terminées rapportées à toutes les tâches du projet, arrondi à l’unité. Zéro sans tâche.',
  entrees: { terminees: e('Tâches terminées', 3, 'nombre'), taches: e('Tâches', 8, 'nombre') }, formule: 'si(taches > 0, terminees / taches * 100, 0)' });
declarerCalcul({ key: 'projets.tempsSurPrevu', famille: F, label: 'Consommé sur prévu', unite: '%', decimales: 0, champs: ['spentToPlannedPercent'],
  description: 'Heures passées rapportées aux heures prévues du projet, seulement quand toutes ses tâches ont une estimation.',
  entrees: { passees: e('Heures passées', 18, 'h'), prevues: e('Heures prévues', 40, 'h'), toutesEstimees: e('Toutes les tâches estimées (1 ou 0)', 1, 'nombre') }, formule: 'si(toutesEstimees == 1, si(prevues > 0, passees / prevues * 100, inconnu()), inconnu())' });

// ---------- abandon d'un projet ----------

declarerCalcul({ key: 'projets.enveloppeApresAbandon', famille: F, label: 'Enveloppe après', champs: ['allocationAfterCents'],
  description: 'Enveloppe ramenée à ce que le projet a réglé (au moins ce qui a déjà été facturé), sans dépasser l’enveloppe d’avant.',
  entrees: { enveloppe: e('Enveloppe', 2000), paye: e('Réglé', 1200), facture: e('Dépassements facturés', 0) }, formule: 'min(enveloppe, max(paye, facture))' });
declarerCalcul({ key: 'projets.libereParAbandon', famille: F, label: 'Libéré', champs: ['releasedCents'],
  description: 'Ce qui revient au budget de vie à l’abandon : enveloppe non consommée et dépassements devenus inutiles.',
  entrees: { plafondAvant: e('Plafond avant', 2300), plafondApres: e('Plafond après', 1200) }, formule: 'max(0, plafondAvant - plafondApres)' });

// ---------- financement des projets (saisies et tableau du budget de vie) ----------

declarerCalcul({ key: 'projets.enveloppeAugmentee', famille: F, label: 'Nouveau total de l’enveloppe', champs: [],
  description: 'Enveloppe actuelle augmentée du montant ajouté (saisie « ajouter à l’enveloppe »).',
  entrees: { enveloppe: e('Enveloppe actuelle', 2000), ajout: e('Montant ajouté', 500) }, formule: 'siInconnu(enveloppe, 0) + ajout' });
declarerCalcul({ key: 'projets.depassementDeLaPart', famille: F, label: 'Dépassement de la part', champs: [],
  description: 'Ce que la nouvelle part d’une tâche prend en plus de ce qui reste à répartir dans l’enveloppe : le dépassement à autoriser.',
  entrees: { nouvelle: e('Nouvelle part', 700), actuelle: e('Part actuelle', 450), disponible: e('Reste à répartir', 100) }, formule: 'max(0, nouvelle - siInconnu(actuelle, 0) - max(0, siInconnu(disponible, 0)))' });
declarerCalcul({ key: 'projets.partDesProjetsTermines', famille: F, label: 'Progression globale', unite: '%', decimales: 0, champs: [],
  description: 'Projets terminés rapportés à tous les projets affichés, arrondi à l’unité. Zéro sans projet.',
  entrees: { termines: e('Projets terminés', 2, 'nombre'), projets: e('Projets', 5, 'nombre') }, formule: 'si(projets > 0, termines / projets * 100, 0)' });
declarerAgregat({ key: 'projets.depassementsFacturesDesProjets', famille: F, label: 'Dépassements facturés (tous les projets)', champs: ['billedOverrunCents'],
  description: 'Somme des dépassements déjà facturés de chaque projet financé.',
  regle: 'Somme des dépassements facturés de chaque projet.', ligne: montantSeul('Dépassements facturés du projet', (p) => p.billedOverrunCents, 100, { cle: 'projet.depassementsFactures', objet: 'projet (financement)' }), formule: 'montant' });
declarerCalcul({ key: 'projets.depassementsDuFinancement', famille: F, label: 'Dépassements des projets', champs: ['overrunCents'],
  description: 'Dépassements accordés et facturés de tous les projets financés.',
  entrees: { accordes: e('Dépassements accordés', 300), factures: e('Dépassements facturés', 200) }, formule: 'accordes + factures' });
declarerAgregat({ key: 'projets.regleDesCyclesClos', famille: F, label: 'Montant clos', champs: ['closedCents'],
  description: 'Ce qu’un projet a réglé sur les cycles déjà clôturés (bilans).',
  regle: 'Somme du réglé du projet sur les cycles à l’état « clôturé ».', ligne: REGLE_PAR_CYCLE, formule: 'si(estClos, regle, 0)' });
declarerAgregat({ key: 'projets.regleDesCyclesOuverts', famille: F, label: 'Provision', champs: ['provisionalCents'],
  description: 'Ce qu’un projet a réglé sur les cycles pas encore clôturés (montant provisoire des bilans).',
  regle: 'Somme du réglé du projet sur les cycles qui ne sont pas clôturés.', ligne: REGLE_PAR_CYCLE, formule: 'si(estClos, 0, regle)' });
declarerAgregat({ key: 'projets.regleHorsCycle', famille: F, label: 'Pris sur le patrimoine', champs: ['paidFromWealthCents'],
  description: 'Ce que les projets financés par le patrimoine (hors cycle) ont réglé.',
  regle: 'Somme du réglé des projets dont la source de financement est le patrimoine.', ligne: DEPENSE_FINANCEE, formule: 'si(financeParLePatrimoine, depense, 0)' });
