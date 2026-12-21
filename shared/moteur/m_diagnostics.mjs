// Source unique des diagnostics du socle (Lot S3d — modèle PARAM_formules étendu aux diagnostics).
//
// Tout diagnostic (santé des 6 volets du projet de vie, météo, contrôles du budget de vie, verrou de clôture,
// parcours du cycle et contrôles de clôture) déclare ici — une seule fois — ses règles, leur ordre de priorité,
// leur ton/niveau, leur clé de texte RJSF Texte Management (`cleTexte`), leur cible sémantique et leurs références
// de réglage (`PARAM_reglages`) ou de formule (`PARAM_formules`).
//
// Ce catalogue alimente en une passe :
//   1. La table PostgreSQL `PARAM_diagnostics` (installée par `base-de-donnees/installation/installer.mjs`) ;
//   2. L'inventaire `SITUATIONS` de RJSF Texte Management (`api/src/socle/rjsf-texte/situations.mjs`, 0 phrase `enDur`) ;
//   3. Le cadre unique invariant `evaluerDiagnostic(domaine, propositions)` utilisé par `life.mjs`, `meteo.mjs`
//      `parcours.mjs`, les contrôles du budget et le verrou de clôture, ainsi que `controlesClotureDuCatalogue()` utilisé par `closing-checks.mjs`.

/** Tons d'une situation de diagnostic, dans l'ordre de gravité (santé des volets, météo, parcours). */
export const TONS = Object.freeze({
  alert: 'Alerte',
  watch: 'À surveiller',
  unknown: 'À renseigner',
  ok: 'En règle',
});

/** Niveaux des contrôles de cohérence de clôture (ordre d'importance). */
export const NIVEAUX_CONTROLE = Object.freeze({
  blocking: 0,
  warning: 1,
  info: 2,
});

const r = (
  cle,
  ton,
  cleTexte,
  quand,
  { cible = null, formule = null, reglage = null, code = null, libelle = null, actif = true } = {},
) =>
  Object.freeze({
    cle,
    ton,
    cleTexte: cleTexte ?? null,
    cible,
    quand,
    formule,
    reglage,
    ...(code ? { code } : {}),
    ...(libelle ? { libelle } : {}),
    actif,
  });

const domaine = (id, { famille, titre, ou, source, dansSituations = true, regles }) =>
  Object.freeze({
    domaine: id,
    famille,
    titre,
    ou,
    source,
    dansSituations,
    regles: Object.freeze(regles.map((regle, index) => Object.freeze({ ...regle, domaine: id, priorite: index + 1 }))),
  });

/**
 * Catalogue déclaratif exhaustif de tous les diagnostics du socle (18 domaines : 17 situations RJSF TM + contrôles
 * de clôture). Chaque règle a une clé primaire unique `cle` et une priorité unique `(domaine, priorite)`.
 */
export const CATALOGUE_DIAGNOSTICS = Object.freeze([
  domaine('sante.cycle', {
    famille: 'Santé du projet de vie',
    titre: 'Volet « Cycle en cours »',
    ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    regles: [
      r('sante.cycle.aConfigurer', 'unknown', 'message.sante.cycle.aConfigurer', 'Le cycle n’a pas de jour d’ancrage.', { cible: 'cloture' }),
      r('sante.cycle.negatif', 'watch', 'message.sante.cycle.negatif', 'Le cycle est clôturé avec un résultat négatif.', { cible: 'cloture' }),
      r('sante.cycle.nonRealiseesDeux', 'watch', 'message.sante.cycle.nonRealiseesDeux', 'Le cycle est clôturé avec des entrées jamais reçues et des charges jamais réglées.', { cible: 'echeances' }),
      r('sante.cycle.nonRealiseesEntrees', 'watch', 'message.sante.cycle.nonRealiseesEntrees', 'Le cycle est clôturé avec des entrées jamais reçues.', { cible: 'echeances' }),
      r('sante.cycle.nonRealiseesCharges', 'watch', 'message.sante.cycle.nonRealiseesCharges', 'Le cycle est clôturé avec des charges jamais réglées.', { cible: 'echeances' }),
      r('sante.cycle.clotureOk', 'ok', null, 'Le cycle est clôturé avec un résultat positif ou nul et aucune ligne non réalisée.', { cible: 'cloture' }),
      r('sante.cycle.soldeAvance', 'watch', 'message.sante.solde.avance', 'Solde prévu négatif, mais des entrées de ce cycle reçues d’avance le ramènent au positif.', { cible: 'cloture' }),
      r('sante.cycle.soldeNegatifAvance', 'alert', 'message.sante.solde.negatifAvance', 'Solde prévu négatif, même avec les entrées reçues d’avance.', { cible: 'cloture' }),
      r('sante.cycle.soldeNegatif', 'alert', 'message.sante.solde.negatif', 'Solde prévu négatif, sans entrée reçue d’avance.', { cible: 'cloture' }),
      r('sante.cycle.entreesRetard', 'watch', 'message.sante.entrees.retard', 'Des entrées attendues sont en retard.', { cible: 'echeances' }),
      r('sante.cycle.periodeACloturer', 'watch', 'message.sante.periode.aCloturer', 'La période est terminée mais pas clôturée.', { cible: 'cloture' }),
      r('sante.cycle.soldeSousBudget', 'watch', 'message.sante.solde.sousBudget', 'Le solde prévu est nettement sous le budget initial du cycle (seuil réglé).', { formule: 'budget.seuilEcartInitial', cible: 'cloture' }),
      r('sante.cycle.ok', 'ok', null, 'Rien de tout cela.', { cible: 'cloture' }),
    ],
  }),

  domaine('sante.indispensables', {
    famille: 'Santé du projet de vie',
    titre: 'Volet « Charges indispensables »',
    ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    regles: [
      r('sante.indispensables.sansPeriode', 'unknown', 'message.sante.indispensables.sansPeriode', 'Aucune période à lire.', { cible: 'budget' }),
      r('sante.indispensables.retard', 'alert', 'message.sante.indispensables.retard', 'Des charges indispensables sont en retard de paiement.', { cible: 'echeances' }),
      r('sante.indispensables.plafondDepasse', 'alert', 'message.sante.indispensables.plafondDepasse', 'Des postes indispensables sont au-delà de leur plafond sur le cycle en cours.', { cible: 'plafonds' }),
      r('sante.indispensables.plafondDepassePeriode', 'alert', 'message.sante.indispensables.plafondDepassePeriode', 'Des postes indispensables sont au-delà de leur plafond sur la période consultée.', { cible: 'plafonds' }),
      r('sante.indispensables.aujourdhui', 'watch', 'message.sante.indispensables.aujourdhui', 'Des charges indispensables sont à régler aujourd’hui.', { cible: 'echeances' }),
      r('sante.indispensables.plafond', 'watch', 'message.sante.indispensables.plafond', 'Un poste indispensable approche de son plafond (seuil des jauges).', { cible: 'plafonds', reglage: 'seuil.jauges' }),
      r('sante.indispensables.aucune', 'unknown', 'message.sante.indispensables.aucune', 'Aucune charge indispensable prévue ni payée.', { cible: 'budget' }),
      r('sante.indispensables.ok', 'ok', null, 'Rien de tout cela.', { cible: 'budget' }),
    ],
  }),

  domaine('sante.courantes', {
    famille: 'Santé du projet de vie',
    titre: 'Volet « Charges courantes »',
    ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    regles: [
      r('sante.courantes.sansPeriode', 'unknown', 'message.sante.indispensables.sansPeriode', 'Aucune période à lire.', { cible: 'plafonds' }),
      r('sante.courantes.plafondDepasse', 'alert', 'message.sante.courantes.plafondDepasse', 'Des postes courants sont au-delà de leur plafond sur le cycle en cours.', { cible: 'plafonds' }),
      r('sante.courantes.plafondDepassePeriode', 'alert', 'message.sante.courantes.plafondDepassePeriode', 'Des postes courants sont au-delà de leur plafond sur la période consultée.', { cible: 'plafonds' }),
      r('sante.courantes.retard', 'watch', 'message.sante.courantes.retard', 'Des charges courantes sont en retard.', { cible: 'echeances' }),
      r('sante.courantes.disponible', 'watch', 'message.sante.courantes.disponible', 'Le disponible du cycle en cours est négatif après l’épargne visée.', { cible: 'plafonds' }),
      r('sante.courantes.plafond', 'watch', 'message.sante.courantes.plafond', 'Un poste courant approche de son plafond (seuil des jauges).', { cible: 'plafonds', reglage: 'seuil.jauges' }),
      r('sante.courantes.ok', 'ok', null, 'Rien de tout cela.', { cible: 'plafonds' }),
    ],
  }),

  domaine('sante.projets', {
    famille: 'Santé du projet de vie',
    titre: 'Volet « Projets de la vie »',
    ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    regles: [
      r('sante.projets.decisions', 'alert', 'message.sante.projets.decisions', 'Des dépassements ou des parts de tâches attendent une décision.', { cible: 'financement' }),
      r('sante.projets.aFacturer', 'watch', 'message.sante.projets.aFacturer', 'Des dépassements autorisés sont à facturer.', { cible: 'financement' }),
      r('sante.projets.deficit', 'watch', 'message.sante.projets.deficit', 'Des projets sont en déficit autorisé.', { cible: 'projets' }),
      r('sante.projets.sansBudget', 'watch', 'message.sante.projets.sansBudget', 'Des projets n’ont pas de budget attribué.', { cible: 'projets' }),
      r('sante.projets.ok', 'ok', null, 'Rien de tout cela.', { cible: 'projets' }),
    ],
  }),

  domaine('sante.resultats', {
    famille: 'Santé du projet de vie',
    titre: 'Volet « Résultats des cycles »',
    ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    regles: [
      r('sante.resultats.aCloturer', 'alert', 'message.sante.resultats.aCloturer', 'Des périodes terminées restent à clôturer.', { cible: 'cloture' }),
      r('sante.resultats.retard', 'watch', 'message.sante.resultats.retard', 'L’excédent cumulé est en retard sur l’objectif à date.', { cible: 'bilans', reglage: 'seuil.epargne.atteinte' }),
      r('sante.resultats.dernierNegatif', 'watch', 'message.sante.resultats.dernierNegatif', 'Le dernier cycle clôturé est négatif.', { cible: 'bilans' }),
      r('sante.resultats.sansObjectifClosNegatifs', 'unknown', 'message.sante.resultats.sansObjectifClosNegatifs', 'Ni objectif d’excédent ni épargne visée, avec des cycles clôturés dont au moins un négatif.', { cible: 'patrimoine' }),
      r('sante.resultats.sansObjectifClos', 'unknown', 'message.sante.resultats.sansObjectifClos', 'Ni objectif d’excédent ni épargne visée, avec des cycles clôturés.', { cible: 'patrimoine' }),
      r('sante.resultats.sansObjectif', 'unknown', 'message.sante.resultats.sansObjectif', 'Ni objectif d’excédent ni épargne visée, sans cycle clôturé.', { cible: 'patrimoine' }),
      r('sante.resultats.ok', 'ok', null, 'Rien de tout cela.', { cible: 'bilans' }),
    ],
  }),

  domaine('sante.patrimoine', {
    famille: 'Santé du projet de vie',
    titre: 'Volet « Patrimoine accumulé »',
    ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    regles: [
      r('sante.patrimoine.sansStock', 'unknown', 'message.sante.patrimoine.sansStock', 'Le stock d’ouverture n’est pas renseigné.', { cible: 'patrimoine' }),
      r('sante.patrimoine.negatif', 'watch', 'message.sante.patrimoine.negatif', 'Le patrimoine à date est négatif (simple information, jamais une alerte).', { cible: 'patrimoine' }),
      r('sante.patrimoine.baisseCloture', 'watch', 'message.sante.patrimoine.baisseCloture', 'Le cycle clôturé a fait baisser le patrimoine.', { cible: 'patrimoine' }),
      r('sante.patrimoine.baisseEnCours', 'watch', 'message.sante.patrimoine.baisseEnCours', 'Le cycle en cours fait baisser le patrimoine à ce jour.', { cible: 'patrimoine' }),
      r('sante.patrimoine.sansObjectif', 'watch', 'message.sante.patrimoine.sansObjectif', 'Aucun objectif de stock.', { cible: 'objectif' }),
      r('sante.patrimoine.ok', 'ok', null, 'Rien de tout cela.', { cible: 'patrimoine', formule: 'patrimoine.attenduApresCloture' }),
    ],
  }),

  domaine('meteo.temps', {
    famille: 'Météo',
    titre: 'Le temps du jour',
    ou: 'Météo (en-tête)',
    source: 'api/src/modules/bpm/meteo.mjs',
    regles: [
      r('meteo.temps.orageUn', 'alert', 'meteo.regle.orageUn', 'Un signal en alerte ou plus (seuil d’orage réglé à 1).', { reglage: 'seuil.meteo.orage' }),
      r('meteo.temps.oragePlusieurs', 'alert', 'meteo.regle.oragePlusieurs', 'Plusieurs signaux en alerte ou plus (seuil d’orage réglé).', { reglage: 'seuil.meteo.orage' }),
      r('meteo.temps.nuagesUn', 'watch', 'meteo.regle.nuagesUn', 'Un seul signal en alerte (seuil d’orage réglé à 2).', { reglage: 'seuil.meteo.orage' }),
      r('meteo.temps.nuagesDeux', 'watch', 'meteo.regle.nuagesDeux', 'Un ou deux signaux en alerte (seuil d’orage réglé à 3).', { reglage: 'seuil.meteo.orage' }),
      r('meteo.temps.nuagesPlusieurs', 'watch', 'meteo.regle.nuagesPlusieurs', 'Des signaux en alerte sous le seuil d’orage réglé (4 ou plus).', { reglage: 'seuil.meteo.orage' }),
      r('meteo.temps.eclaircies', 'watch', 'meteo.regle.eclaircies', 'Aucune alerte, mais au moins un signal à surveiller ou à renseigner.'),
      r('meteo.temps.soleil', 'ok', 'meteo.regle.soleil', 'Tous les signaux sont en règle.'),
    ],
  }),

  domaine('meteo.projet-de-vie', {
    famille: 'Météo',
    titre: 'Signaux du projet de vie',
    ou: 'Météo › Projet de vie',
    source: 'api/src/modules/bpm/meteo.mjs',
    regles: [
      r('meteo.projet-de-vie.cycleEtat', 'ok', 'meteo.cycle.etat', 'Toujours : l’état du cycle en cours.', { cible: 'cloture' }),
      r('meteo.projet-de-vie.plafondMarge', 'ok', 'meteo.plafond.marge', 'Un poste a un plafond.', { cible: 'plafonds' }),
      r('meteo.projet-de-vie.plafondSans', 'ok', 'meteo.plafond.sans', 'Pas de plafond.', { cible: 'plafonds' }),
      r('meteo.projet-de-vie.resultatsMoyen', 'ok', 'meteo.resultats.moyen', 'Des cycles sont clos.', { cible: 'bilans' }),
      r('meteo.projet-de-vie.resultatsAucun', 'ok', 'meteo.resultats.aucun', 'Aucun cycle clos.', { cible: 'bilans' }),
      r('meteo.projet-de-vie.echeancesRetardEtSemaine', 'alert', 'meteo.echeances.retardEtSemaine', 'Des règlements sont en retard et d’autres attendus sous 7 jours.', { cible: 'echeances' }),
      r('meteo.projet-de-vie.echeancesRetard', 'alert', 'meteo.echeances.retard', 'Des règlements sont en retard.', { cible: 'echeances' }),
      r('meteo.projet-de-vie.echeancesSemaine', 'watch', 'meteo.echeances.semaine', 'Des règlements sont attendus sous 7 jours.', { cible: 'echeances' }),
      r('meteo.projet-de-vie.echeancesAucune', 'ok', 'meteo.echeances.aucune', 'Rien à régler.', { cible: 'echeances' }),
      r('meteo.projet-de-vie.cycleCloture', 'ok', 'meteo.cycle.cloture', 'Fin du cycle en cours au calendrier.', { cible: 'cloture' }),
    ],
  }),

  domaine('meteo.patrimoine', {
    famille: 'Météo',
    titre: 'Signaux du patrimoine',
    ou: 'Météo › Patrimoine',
    source: 'api/src/modules/bpm/meteo.mjs',
    regles: [
      r('meteo.patrimoine.stock', 'ok', 'meteo.patrimoine.stock', 'Toujours : comment se lit le stock.', { cible: 'patrimoine' }),
      r('meteo.patrimoine.mouvements', 'watch', 'meteo.patrimoine.mouvements', 'Toujours : les achats et gains annoncés.', { formule: 'patrimoine.apresAnnonces', cible: 'patrimoine' }),
      r('meteo.patrimoine.capAFixer', 'unknown', 'meteo.cap.aFixer', 'Le cap n’est pas fixé.', { cible: 'objectif' }),
      r('meteo.patrimoine.capStockInconnu', 'ok', 'meteo.cap.stockInconnu', 'Le cap est fixé mais le stock est inconnu.', { cible: 'objectif' }),
      r('meteo.patrimoine.capReste', 'ok', 'meteo.cap.reste', 'Le cap est fixé et le stock connu.', { formule: 'patrimoine.resteVersLeCap', cible: 'objectif' }),
    ],
  }),

  domaine('meteo.projets', {
    famille: 'Météo',
    titre: 'Signaux des projets de la vie',
    ou: 'Météo › Projets, fiche d’un projet',
    source: 'api/src/modules/bpm/meteo.mjs',
    regles: [
      r('meteo.projets.enveloppeDepassee', 'alert', 'meteo.projet.enveloppeDepassee', 'L’enveloppe du projet est dépassée.', { cible: 'financement' }),
      r('meteo.projets.depassementEnAttente', 'watch', 'meteo.projet.depassementEnAttente', 'Un dépassement attend une décision.', { cible: 'financement' }),
      r('meteo.projets.sansTache', 'watch', 'meteo.projet.sansTache', 'Le projet n’a aucune tâche.', { cible: 'projets' }),
      r('meteo.projets.tachesEnRetard', 'alert', 'meteo.taches.enRetard', 'Des tâches sont en retard.', { cible: 'taches' }),
      r('meteo.projets.tachesSemaine', 'watch', 'meteo.taches.semaine', 'Des tâches arrivent à échéance cette semaine.', { cible: 'taches' }),
      r('meteo.projets.tachesDansLesTemps', 'ok', 'meteo.taches.dansLesTemps', 'Toutes les tâches datées sont dans les temps.', { cible: 'taches' }),
    ],
  }),

  domaine('controles.budget-de-vie', {
    famille: 'Contrôles du budget de vie',
    titre: 'Contrôles du financement des projets',
    ou: 'Projets › Financement',
    source: 'api/src/modules/bpm/project-figures.mjs',
    regles: [
      r('controles.budget-de-vie.cycleAConfigurer', 'watch', 'message.controle.cycle.aConfigurer', 'Le budget de vie n’a pas de ressources de cycle.', { code: 'cycle', cible: 'cloture' }),
      r('controles.budget-de-vie.cycleACloturer', 'watch', 'message.controle.cycle.aCloturer', 'Des périodes terminées restent à clôturer.', { code: 'cycle', cible: 'cloture' }),
      r('controles.budget-de-vie.cycleEnCours', 'ok', 'message.controle.cycle.enCours', 'Toutes les périodes terminées sont clôturées.', { code: 'cycle', cible: 'cloture' }),
      r('controles.budget-de-vie.soldeNegatif', 'watch', 'message.controle.solde.negatif', 'Le solde attendu du cycle est négatif.', { code: 'expected', cible: 'cloture' }),
      r('controles.budget-de-vie.soldeAttendu', 'ok', 'message.controle.solde.attendu', 'Le solde attendu du cycle est positif ou nul.', { code: 'expected', cible: 'cloture' }),
      r('controles.budget-de-vie.enveloppesSans', 'unknown', 'message.controle.enveloppes.sans', 'Des projets rattachés n’ont pas d’enveloppe.', { code: 'shares', cible: 'financement' }),
      r('controles.budget-de-vie.enveloppesAttribuees', 'ok', 'message.controle.enveloppes.attribuees', 'Tous les projets rattachés ont une enveloppe.', { code: 'shares', cible: 'financement' }),
      r('controles.budget-de-vie.depassementADecider', 'watch', 'message.controle.depassement.aDecider', 'Un dépassement attend une décision.', { code: 'overrun-pending', cible: 'financement' }),
      r('controles.budget-de-vie.depassementAFacturer', 'watch', 'message.controle.depassement.aFacturer', 'Des dépassements autorisés sont à facturer.', { code: 'overrun-billable', cible: 'financement' }),
      r('controles.budget-de-vie.enveloppeDepassee', 'watch', 'message.controle.enveloppe.depassee', 'Un projet a réglé plus que son enveloppe.', { code: 'task-paid', cible: 'financement' }),
      r('controles.budget-de-vie.demandesAttente', 'unknown', 'message.controle.demandes.attente', 'Des demandes de montant de tâches attendent.', { code: 'requests', cible: 'financement' }),
    ],
  }),

  domaine('cloture.verrou', {
    famille: 'Verrou de la clôture',
    titre: 'Saisie refusée après un cycle non clôturé',
    ou: 'Saisie d’une opération',
    source: 'api/src/modules/bpm/closing.mjs',
    regles: [
      r('cloture.verrou.attentePlusieurs', 'alert', 'message.cloture.attente.plusieurs', 'Plusieurs cycles terminés attendent leur clôture.', { cible: 'cloture' }),
      r('cloture.verrou.attenteUn', 'alert', 'message.cloture.attente.un', 'Un seul cycle terminé attend sa clôture.', { cible: 'cloture' }),
      r('cloture.verrou.message', 'alert', 'message.cloture.verrou', 'Toujours : le message complet du verrou.', { cible: 'cloture' }),
    ],
  }),

  domaine('parcours.preparer', {
    famille: 'Parcours du cycle',
    titre: 'Étape « Préparer le cycle »',
    ou: 'Mon projet de vie › Mon quotidien',
    source: 'api/src/modules/bpm/parcours.mjs',
    regles: [
      r('parcours.preparer.cycle', 'unknown', 'message.parcours.preparer.cycle', 'Le cycle n’a pas de jour d’ancrage.', { cible: 'cloture' }),
      r('parcours.preparer.budget', 'unknown', 'message.parcours.preparer.budget', 'Le budget récurrent est vide.', { cible: 'budget' }),
      r('parcours.preparer.plafonds', 'watch', 'message.parcours.preparer.plafonds', 'Des postes sont au-delà de leur plafond.', { cible: 'plafonds' }),
      r('parcours.preparer.pret', 'ok', 'message.parcours.preparer.pret', 'Rien de tout cela.', { cible: 'budget' }),
    ],
  }),

  domaine('parcours.vivre', {
    famille: 'Parcours du cycle',
    titre: 'Étape « Vivre le cycle »',
    ou: 'Mon projet de vie › Mon quotidien',
    source: 'api/src/modules/bpm/parcours.mjs',
    regles: [
      r('parcours.vivre.retards', 'alert', 'message.parcours.vivre.retards', 'Des règlements sont en retard.', { cible: 'echeances' }),
      r('parcours.vivre.aujourdhui', 'watch', 'message.parcours.vivre.aujourdhui', 'Des règlements sont prévus aujourd’hui.', { cible: 'echeances' }),
      r('parcours.vivre.aJour', 'ok', 'message.parcours.vivre.aJour', 'Rien de tout cela.', { cible: 'echeances' }),
    ],
  }),

  domaine('parcours.projets', {
    famille: 'Parcours du cycle',
    titre: 'Étape « Mener mes projets »',
    ou: 'Mon projet de vie › Mon quotidien',
    source: 'api/src/modules/bpm/parcours.mjs',
    regles: [
      r('parcours.projets.decisions', 'alert', 'message.parcours.projets.decisions', 'Des dépassements ou des parts de tâches attendent une décision.', { cible: 'financement' }),
      r('parcours.projets.deficit', 'watch', 'message.parcours.projets.deficit', 'Des projets sont en déficit.', { cible: 'projets' }),
      r('parcours.projets.aJour', 'ok', 'message.parcours.projets.aJour', 'Rien de tout cela.', { cible: 'projets' }),
    ],
  }),

  domaine('parcours.cloturer', {
    famille: 'Parcours du cycle',
    titre: 'Étape « Clôturer le cycle »',
    ou: 'Mon projet de vie › Mon quotidien',
    source: 'api/src/modules/bpm/parcours.mjs',
    regles: [
      r('parcours.cloturer.aCloturer', 'alert', 'message.parcours.cloturer.aCloturer', 'Des cycles terminés attendent leur clôture.', { cible: 'cloture' }),
      r('parcours.cloturer.proche', 'watch', 'message.parcours.cloturer.proche', 'La fin du cycle en cours est dans le seuil réglé (Parcours : clôture proche).', { cible: 'cloture', reglage: 'seuil.parcours.clotureProche' }),
      r('parcours.cloturer.plusTard', 'ok', 'message.parcours.cloturer.plusTard', 'Le cycle en cours a encore du temps.', { cible: 'cloture' }),
      r('parcours.cloturer.aJour', 'ok', 'message.parcours.cloturer.aJour', 'Aucun cycle en cours à lire.', { cible: 'cloture' }),
    ],
  }),

  domaine('parcours.patrimoine', {
    famille: 'Parcours du cycle',
    titre: 'Étape « Faire grandir mon patrimoine »',
    ou: 'Mon projet de vie › Mon quotidien',
    source: 'api/src/modules/bpm/parcours.mjs',
    regles: [
      r('parcours.patrimoine.pointDeDepart', 'unknown', 'message.parcours.patrimoine.pointDeDepart', 'Le point de départ du patrimoine n’est pas renseigné.', { cible: 'patrimoine' }),
      r('parcours.patrimoine.objectif', 'unknown', 'message.parcours.patrimoine.objectif', 'Le patrimoine visé n’est pas fixé.', { cible: 'objectif' }),
      r('parcours.patrimoine.aJour', 'ok', 'message.parcours.patrimoine.aJour', 'Rien de tout cela.', { cible: 'patrimoine' }),
    ],
  }),

  domaine('cloture.controles', {
    famille: 'Contrôles de clôture',
    titre: 'Contrôles de cohérence d’un cycle',
    ou: 'Clôture du cycle',
    source: 'api/src/modules/bpm/closing-checks.mjs',
    dansSituations: false,
    regles: [
      r('cloture.controles.points', 'blocking', null, 'Chaque point du cycle est clos ou reporté par décision avant clôture.', { code: 'points', libelle: 'Points du cycle traités', cible: 'closing-path-title' }),
      r('cloture.controles.integrity', 'blocking', null, 'Aucun contrôle d’intégrité du socle en échec sur les objets du profil.', { code: 'integrity', libelle: 'Données intègres' }),
      r('cloture.controles.result', 'blocking', null, 'Le résultat à capitaliser se recalcule à l’identique du solde réalisé.', { code: 'result', libelle: 'Résultat recalculé à l’identique', cible: 'closing-bilan-title' }),
      r('cloture.controles.centers', 'warning', null, 'Chaque mouvement du cycle est rattaché à un poste connu.', { code: 'centers', libelle: 'Mouvements rattachés à un poste' }),
      r('cloture.controles.variances', 'info', null, 'Montants réglés conformes aux montants prévus.', { code: 'variances', libelle: 'Règlements conformes au prévu' }),
      r('cloture.controles.late', 'info', null, 'Échéances du cycle réglées pendant la période.', { code: 'late', libelle: 'Règlements dans le cycle' }),
    ],
  }),
]);

// Index en mémoire dérivés une fois pour toutes (coût O(1) à l'évaluation).
const PAR_DOMAINE = new Map(CATALOGUE_DIAGNOSTICS.map((d) => [d.domaine, d]));
if (PAR_DOMAINE.size !== CATALOGUE_DIAGNOSTICS.length) throw new Error('PARAM_diagnostics : domaine dupliqué');
const PAR_CLE = new Map();
for (const d of CATALOGUE_DIAGNOSTICS) {
  for (const regle of d.regles) {
    if (!Object.hasOwn(TONS, regle.ton) && !Object.hasOwn(NIVEAUX_CONTROLE, regle.ton)) {
      throw new Error('PARAM_diagnostics : ton inconnu pour ' + regle.cle);
    }
    if (PAR_CLE.has(regle.cle)) throw new Error(`PARAM_diagnostics : clé en double « ${regle.cle} ».`);
    PAR_CLE.set(regle.cle, regle);
  }
}

function construireSituations(domaines) {
  return Object.freeze(
    domaines.filter((d) => d.dansSituations).map((d) =>
      Object.freeze({
        cle: d.domaine,
        famille: d.famille,
        titre: d.titre,
        ou: d.ou,
        source: d.source,
        inventaire: Object.freeze(
          d.regles.map((regle) =>
            Object.freeze({
              cle: regle.cle,
              quand: regle.quand,
              ton: regle.ton,
              ...(regle.cleTexte ? { texte: regle.cleTexte } : {}),
            }),
          ),
        ),
      }),
    ),
  );
}

function construireControlesCloture(parDomaine) {
  const d = parDomaine.get('cloture.controles');
  if (!d) return Object.freeze({});
  return Object.freeze(
    Object.fromEntries(
      d.regles.map((regle) => [
        regle.code ?? regle.cle.split('.').at(-1),
        Object.freeze({
          cle: regle.cle,
          key: regle.code ?? regle.cle.split('.').at(-1),
          priorite: regle.priorite,
          level: regle.ton,
          label: regle.libelle ?? regle.titre,
          target: regle.cible,
        }),
      ]),
    ),
  );
}

/**
 * Construit les index en mémoire figés des diagnostics à partir des lignes PostgreSQL `PARAM_diagnostics`.
 * Les champs de décision (`priorite`, `ton`, `cleTexte`, `cible`, `quand`, `formule`, `reglage`, `actif`) viennent
 * directement de la base.
 */
export function construireIndexDiagnostics(rows) {
  const ordonnees = [...rows].sort((a, b) => a.domaine.localeCompare(b.domaine) || (a.priorite - b.priorite));
  const groupes = new Map();
  const parCle = new Map();
  for (const row of ordonnees) {
    const statique = PAR_CLE.get(row.cle);
    const domStatique = PAR_DOMAINE.get(row.domaine);
    const regle = Object.freeze({
      cle: row.cle,
      domaine: row.domaine,
      priorite: Number(row.priorite),
      ton: row.ton,
      cleTexte: row.cleTexte ?? null,
      cible: row.cible ?? null,
      quand: row.quand,
      formule: row.formule ?? null,
      reglage: row.reglage ?? null,
      ...(statique?.code ? { code: statique.code } : {}),
      ...(statique?.libelle ? { libelle: statique.libelle } : {}),
      actif: Boolean(row.actif),
    });
    parCle.set(regle.cle, regle);
    let dom = groupes.get(row.domaine);
    if (!dom) {
      dom = {
        domaine: row.domaine,
        famille: row.famille,
        titre: row.titre,
        ou: row.ou,
        source: row.source,
        dansSituations: domStatique ? domStatique.dansSituations : row.domaine !== 'cloture.controles',
        regles: [],
      };
      groupes.set(row.domaine, dom);
    }
    dom.regles.push(regle);
  }
  // Conserver l'ordre de présentation canonique des domaines du socle, suivi des éventuels domaines ajoutés en base.
  const ordreDomaines = CATALOGUE_DIAGNOSTICS.map((d) => d.domaine).filter((id) => groupes.has(id));
  for (const id of groupes.keys()) if (!ordreDomaines.includes(id)) ordreDomaines.push(id);
  const domaines = Object.freeze(ordreDomaines.map((id) => {
    const dom = groupes.get(id);
    return Object.freeze({ ...dom, regles: Object.freeze(dom.regles) });
  }));
  const parDomaine = new Map(domaines.map((d) => [d.domaine, d]));
  return Object.freeze({
    parDomaine,
    parCle,
    situations: construireSituations(domaines),
    controlesCloture: construireControlesCloture(parDomaine),
  });
}

const INDEX_STATIQUE = Object.freeze({
  parDomaine: PAR_DOMAINE,
  parCle: PAR_CLE,
  situations: construireSituations(CATALOGUE_DIAGNOSTICS),
  controlesCloture: construireControlesCloture(PAR_DOMAINE),
});

let sourceDiagnosticsRuntime = null;

/** Enregistre le fournisseur d'index `PARAM_diagnostics` lu depuis PostgreSQL à l'ouverture. */
export function enregistrerSourceDiagnostics(fn) {
  sourceDiagnosticsRuntime = typeof fn === 'function' ? fn : null;
}

const diagActif = () => sourceDiagnosticsRuntime?.() ?? INDEX_STATIQUE;

/** Règles déclarées d'un domaine, dans leur ordre de priorité. */
export function reglesDuDomaine(idDomaine) {
  const d = diagActif().parDomaine.get(idDomaine);
  if (!d) throw new Error(`PARAM_diagnostics : domaine inconnu « ${idDomaine} ».`);
  return d.regles;
}

/** Métadonnées d'une règle de diagnostic par sa clé primaire. */
export function regleDeDiagnostic(cle) {
  const regle = diagActif().parCle.get(cle);
  if (!regle) throw new Error(`PARAM_diagnostics : règle inconnue « ${cle} ».`);
  return regle;
}

/**
 * Cadre unique invariant d'évaluation d'un diagnostic par priorité.
 *
 * Prend le domaine déclaré et un tableau de propositions `{ cle, si, parametres?, texte?, ...extra }` :
 *   - vérifie que chaque `cle` appartient au domaine déclaré dans `PARAM_diagnostics` ;
 *   - ordonne les propositions selon la `priorite` officielle du catalogue (jamais dupliquée) ;
 *   - retient la première règle active dont la condition `si` (booléen ou fonction paresseuse) est vraie ;
 *   - n'évalue `texte` (fonction paresseuse ou chaîne) que pour la règle gagnante ;
 *   - rend `{ cle, domaine, priorite, ton, cleTexte, cible, texte, ...extra }` ou `null`.
 */
export function evaluerDiagnostic(idDomaine, propositions, traduire) {
  const actif = diagActif();
  const regles = reglesDuDomaine(idDomaine);
  const parCle = new Map();
  for (const p of propositions) {
    if (actif.parCle.get(p.cle)?.domaine !== idDomaine) {
      throw new Error('PARAM_diagnostics : règle « ' + p.cle + ' » absente du domaine « ' + idDomaine + ' ».');
    }
    if (parCle.has(p.cle)) throw new Error('PARAM_diagnostics : proposition dupliquée ' + p.cle);
    parCle.set(p.cle, p);
  }
  // Le catalogue est déjà dans l'ordre de priorité. Aucun tri, aucune interpolation avant la décision.
  for (const meta of regles) {
    const prop = parCle.get(meta.cle);
    if (!meta.actif || !prop || !(typeof prop.si === 'function' ? prop.si() : prop.si)) continue;
    const { cle, si, texte, parametres, ...extra } = prop;
    const valeur = (v) => typeof v === 'function' ? v() : v;
    return {
      ...extra,
      cle,
      domaine: meta.domaine,
      priorite: meta.priorite,
      ton: meta.ton,
      cleTexte: meta.cleTexte,
      cible: meta.cible,
      ...(meta.code ? { code: meta.code } : {}),
      texte: traduire && meta.cleTexte ? traduire(meta.cleTexte, valeur(parametres)) : (valeur(texte) ?? null),
    };
  }
  return null;
}

/** Inventaire RJSF TM (`SITUATIONS`) dérivé directement du catalogue en vigueur (`PARAM_diagnostics`). */
export function situationsDuCatalogue() {
  return diagActif().situations;
}

/** Métadonnées des contrôles de clôture indexées par leur code (`points`, `integrity`, `result`, `centers`, `variances`, `late`). */
export function controlesClotureDuCatalogue() {
  return diagActif().controlesCloture;
}

/** Lignes normalisées destinées à peupler la table PostgreSQL `PARAM_diagnostics` à l'installation. */
export function lignesParamDiagnostics() {
  const out = [];
  for (const d of CATALOGUE_DIAGNOSTICS) {
    for (const regle of d.regles) {
      out.push({
        cle: regle.cle,
        domaine: d.domaine,
        famille: d.famille,
        titre: d.titre,
        ou: d.ou,
        priorite: regle.priorite,
        ton: regle.ton,
        cleTexte: regle.cleTexte,
        cible: regle.cible,
        quand: regle.quand,
        formule: regle.formule,
        reglage: regle.reglage,
        source: d.source,
        actif: regle.actif,
      });
    }
  }
  return out;
}
