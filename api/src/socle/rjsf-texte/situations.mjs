// RJSF Texte Management › situations : le contenu écrit SELON LA SITUATION.
// Une situation est un moment du site où le socle choisit une phrase parmi un petit nombre de cas cadrés (le premier cas
// qui s'applique l'emporte), comme la santé d'un volet du projet de vie ou le temps de la météo.
//
// Deux usages :
// 1. L'INVENTAIRE des situations déjà en place (`SITUATIONS`, cas sans `si`) : chaque cas dit en clair QUAND il
//    s'applique, son TON (alert, watch, unknown, ok) et sa phrase (clé du catalogue, ou `enDur` quand la phrase est
//    encore écrite dans le code). Le choix du cas reste fait dans le code indiqué par `source` : l'inventaire sert à
//    relire la couverture des cas avec Roosevelt avant de les étendre. Le test api/test/rjsf-texte.test.mjs vérifie
//    que chaque clé citée existe et que chaque phrase `meteo.*` / `message.*` du catalogue appartient à une situation.
// 2. Le MOTEUR pour les nouvelles situations : déclarer des cas avec `si(contexte)` (et `valeurs(contexte)`), puis
//    appeler `situation(cle, contexte)` (index.mjs). La condition reste du code ; la phrase, elle, se règle dans Réglages.

/** Tons d'un cas, dans l'ordre de gravité (ceux de la santé des volets et de la météo). */
export const TONS = Object.freeze({ alert: 'Alerte', watch: 'À surveiller', unknown: 'À renseigner', ok: 'En règle' });

const cas = (quand, ton, texte, enDur = null) => ({ quand, ton, ...(texte ? { texte } : {}), ...(enDur ? { enDur } : {}) });

export const SITUATIONS = Object.freeze([
  {
    cle: 'sante.cycle', famille: 'Santé du projet de vie', titre: 'Volet « Cycle en cours »', ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    inventaire: [
      cas('Le cycle n’a pas de jour d’ancrage.', 'unknown', null, 'Cycle à configurer : renseignez le jour d’ancrage pour suivre la période.'),
      cas('Le cycle est clôturé avec un résultat négatif.', 'watch', 'message.sante.cycle.negatif'),
      cas('Le cycle est clôturé avec des entrées jamais reçues ou des charges jamais réglées.', 'watch', null, 'Cycle clôturé avec N entrée(s) jamais reçue(s)… et N charge(s) jamais réglée(s)…'),
      cas('Solde prévu négatif, mais des entrées de ce cycle reçues d’avance le ramènent au positif.', 'watch', 'message.sante.solde.avance'),
      cas('Solde prévu négatif, même avec les entrées reçues d’avance.', 'alert', 'message.sante.solde.negatifAvance'),
      cas('Solde prévu négatif, sans entrée reçue d’avance.', 'alert', 'message.sante.solde.negatif'),
      cas('Des entrées attendues sont en retard.', 'watch', 'message.sante.entrees.retard'),
      cas('La période est terminée mais pas clôturée.', 'watch', 'message.sante.periode.aCloturer'),
      cas('Le solde prévu est nettement sous le budget initial du cycle (seuil réglé).', 'watch', 'message.sante.solde.sousBudget'),
      cas('Rien de tout cela.', 'ok', null),
    ],
  },
  {
    cle: 'sante.indispensables', famille: 'Santé du projet de vie', titre: 'Volet « Charges indispensables »', ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    inventaire: [
      cas('Aucune période à lire.', 'unknown', null, 'Cycle à configurer : aucune période à lire.'),
      cas('Des charges indispensables sont en retard de paiement.', 'alert', 'message.sante.indispensables.retard'),
      cas('Des postes indispensables sont au-delà de leur plafond.', 'alert', null, 'N poste(s) indispensable(s) au-delà de leur plafond.'),
      cas('Des charges indispensables sont à régler aujourd’hui.', 'watch', 'message.sante.indispensables.aujourdhui'),
      cas('Un poste indispensable approche de son plafond.', 'watch', 'message.sante.indispensables.plafond'),
      cas('Aucune charge indispensable prévue ni payée.', 'unknown', null, 'Aucune charge indispensable prévue : complétez le budget type (loyer, courses, transport…).'),
      cas('Rien de tout cela.', 'ok', null),
    ],
  },
  {
    cle: 'sante.courantes', famille: 'Santé du projet de vie', titre: 'Volet « Charges courantes »', ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    inventaire: [
      cas('Des postes courants sont au-delà de leur plafond.', 'alert', null, 'N poste(s) courant(s) au-delà de leur plafond.'),
      cas('Des charges courantes sont en retard.', 'watch', 'message.sante.courantes.retard'),
      cas('Le disponible du cycle en cours est négatif après l’épargne visée.', 'watch', 'message.sante.courantes.disponible'),
      cas('Un poste courant approche de son plafond.', 'watch', 'message.sante.courantes.plafond'),
      cas('Rien de tout cela.', 'ok', null),
    ],
  },
  {
    cle: 'sante.projets', famille: 'Santé du projet de vie', titre: 'Volet « Projets de la vie »', ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    inventaire: [
      cas('Des dépassements ou des parts de tâches attendent une décision.', 'alert', 'message.sante.projets.decisions'),
      cas('Des dépassements autorisés sont à facturer.', 'watch', 'message.sante.projets.aFacturer'),
      cas('Des projets sont en déficit autorisé.', 'watch', 'message.sante.projets.deficit'),
      cas('Des projets n’ont pas de budget attribué.', 'watch', 'message.sante.projets.sansBudget'),
      cas('Rien de tout cela.', 'ok', null),
    ],
  },
  {
    cle: 'sante.resultats', famille: 'Santé du projet de vie', titre: 'Volet « Résultats des cycles »', ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    inventaire: [
      cas('Des périodes terminées restent à clôturer.', 'alert', 'message.sante.resultats.aCloturer'),
      cas('L’excédent cumulé est en retard sur l’objectif à date.', 'watch', 'message.sante.resultats.retard'),
      cas('Le dernier cycle clôturé est négatif.', 'watch', 'message.sante.resultats.dernierNegatif'),
      cas('Ni objectif d’excédent ni épargne visée, avec des cycles clôturés.', 'unknown', null, 'N cycle(s) clôturé(s), cumul … : fixez un objectif d’excédent ou une épargne visée dans la vision pour les mesurer.'),
      cas('Ni objectif d’excédent ni épargne visée, sans cycle clôturé.', 'unknown', null, 'Aucun objectif d’excédent ni épargne visée : fixez-en un dans la vision.'),
      cas('Rien de tout cela.', 'ok', null),
    ],
  },
  {
    cle: 'sante.patrimoine', famille: 'Santé du projet de vie', titre: 'Volet « Patrimoine accumulé »', ou: 'Gestion du projet de vie, Météo',
    source: 'api/src/modules/bpm/life.mjs',
    inventaire: [
      cas('Le stock d’ouverture n’est pas renseigné.', 'unknown', null, 'Stock d’ouverture à renseigner pour suivre le patrimoine.'),
      cas('Le patrimoine à date est négatif (simple information, jamais une alerte).', 'watch', 'message.sante.patrimoine.negatif'),
      cas('Le cycle (clôturé ou en cours) fait baisser le patrimoine.', 'watch', null, 'Ce cycle clôturé a fait baisser le patrimoine. / Ce cycle fait baisser le patrimoine à ce jour.'),
      cas('Aucun objectif de stock.', 'watch', 'message.sante.patrimoine.sansObjectif'),
      cas('Rien de tout cela.', 'ok', null),
    ],
  },
  {
    cle: 'meteo.temps', famille: 'Météo', titre: 'Le temps du jour', ou: 'Météo (en-tête)',
    source: 'api/src/modules/bpm/meteo.mjs',
    inventaire: [
      cas('Un signal en alerte ou plus (seuil d’orage réglé).', 'alert', null, 'Un signal en alerte ou plus. / N signaux en alerte ou plus.'),
      cas('Des signaux à surveiller (nuages).', 'watch', null, 'texte de la règle des nuages'),
      cas('Aucune alerte, mais au moins un signal à surveiller ou à renseigner.', 'watch', 'meteo.regle.eclaircies'),
      cas('Tous les signaux sont en règle.', 'ok', 'meteo.regle.soleil'),
    ],
  },
  {
    cle: 'meteo.projet-de-vie', famille: 'Météo', titre: 'Signaux du projet de vie', ou: 'Météo › Projet de vie',
    source: 'api/src/modules/bpm/meteo.mjs',
    inventaire: [
      cas('Toujours : l’état du cycle en cours.', 'ok', 'meteo.cycle.etat'),
      cas('Un poste a un plafond.', 'ok', 'meteo.plafond.marge'),
      cas('Pas de plafond.', 'ok', 'meteo.plafond.sans'),
      cas('Des cycles sont clos.', 'ok', 'meteo.resultats.moyen'),
      cas('Aucun cycle clos.', 'ok', 'meteo.resultats.aucun'),
      cas('Des règlements sont en retard.', 'alert', null, 'N règlement(s) en retard, N autre(s) d’ici 7 jours.'),
      cas('Des règlements sont attendus sous 7 jours.', 'watch', null, 'N règlement(s) attendu(s) d’ici 7 jours.'),
      cas('Rien à régler.', 'ok', 'meteo.echeances.aucune'),
      cas('Fin du cycle en cours au calendrier.', 'ok', 'meteo.cycle.cloture'),
    ],
  },
  {
    cle: 'meteo.patrimoine', famille: 'Météo', titre: 'Signaux du patrimoine', ou: 'Météo › Patrimoine',
    source: 'api/src/modules/bpm/meteo.mjs',
    inventaire: [
      cas('Toujours : comment se lit le stock.', 'ok', 'meteo.patrimoine.stock'),
      cas('Toujours : les achats et gains annoncés.', 'watch', 'meteo.patrimoine.mouvements'),
      cas('Le cap n’est pas fixé.', 'unknown', 'meteo.cap.aFixer'),
      cas('Le cap est fixé mais le stock est inconnu.', 'ok', 'meteo.cap.stockInconnu'),
      cas('Le cap est fixé et le stock connu.', 'ok', 'meteo.cap.reste'),
    ],
  },
  {
    cle: 'meteo.projets', famille: 'Météo', titre: 'Signaux des projets de la vie', ou: 'Météo › Projets, fiche d’un projet',
    source: 'api/src/modules/bpm/meteo.mjs',
    inventaire: [
      cas('L’enveloppe du projet est dépassée.', 'alert', 'meteo.projet.enveloppeDepassee'),
      cas('Un dépassement attend une décision.', 'watch', 'meteo.projet.depassementEnAttente'),
      cas('Le projet n’a aucune tâche.', 'watch', 'meteo.projet.sansTache'),
      cas('Des tâches sont en retard.', 'alert', null, 'En retard : titres des tâches…'),
      cas('Des tâches arrivent à échéance cette semaine.', 'watch', null, 'N tâche(s) arrive(nt) à échéance cette semaine.'),
      cas('Toutes les tâches datées sont dans les temps.', 'ok', 'meteo.taches.dansLesTemps'),
    ],
  },
  {
    cle: 'controles.budget-de-vie', famille: 'Contrôles du budget de vie', titre: 'Contrôles du financement des projets', ou: 'Projets › Financement',
    source: 'api/src/modules/bpm/projects.mjs',
    inventaire: [
      cas('Le budget de vie n’a pas de ressources de cycle.', 'watch', 'message.controle.cycle.aConfigurer'),
      cas('Des périodes terminées restent à clôturer.', 'watch', 'message.controle.cycle.aCloturer'),
      cas('Toutes les périodes terminées sont clôturées.', 'ok', 'message.controle.cycle.enCours'),
      cas('Le solde attendu du cycle est négatif.', 'watch', 'message.controle.solde.negatif'),
      cas('Le solde attendu du cycle est positif ou nul.', 'ok', 'message.controle.solde.attendu'),
      cas('Des projets rattachés n’ont pas d’enveloppe.', 'unknown', 'message.controle.enveloppes.sans'),
      cas('Tous les projets rattachés ont une enveloppe.', 'ok', 'message.controle.enveloppes.attribuees'),
      cas('Un dépassement attend une décision.', 'watch', 'message.controle.depassement.aDecider'),
      cas('Des dépassements autorisés sont à facturer.', 'watch', 'message.controle.depassement.aFacturer'),
      cas('Un projet a réglé plus que son enveloppe.', 'watch', 'message.controle.enveloppe.depassee'),
      cas('Des demandes de montant de tâches attendent.', 'unknown', 'message.controle.demandes.attente'),
    ],
  },
  {
    cle: 'cloture.verrou', famille: 'Verrou de la clôture', titre: 'Saisie refusée après un cycle non clôturé', ou: 'Saisie d’une opération',
    source: 'api/src/modules/bpm/closing.mjs',
    inventaire: [
      cas('Plusieurs cycles terminés attendent leur clôture.', 'alert', 'message.cloture.attente.plusieurs'),
      cas('Un seul cycle terminé attend sa clôture.', 'alert', 'message.cloture.attente.un'),
      cas('Toujours : le message complet du verrou.', 'alert', 'message.cloture.verrou'),
    ],
  },
  {
    cle: 'parcours.preparer', famille: 'Parcours du cycle', titre: 'Étape « Préparer le cycle »', ou: 'Mon projet de vie › Mon quotidien',
    source: 'api/src/modules/bpm/parcours.mjs',
    inventaire: [
      cas('Le cycle n’a pas de jour d’ancrage.', 'unknown', 'message.parcours.preparer.cycle'),
      cas('Le budget récurrent est vide.', 'unknown', 'message.parcours.preparer.budget'),
      cas('Des postes sont au-delà de leur plafond.', 'watch', 'message.parcours.preparer.plafonds'),
      cas('Rien de tout cela.', 'ok', 'message.parcours.preparer.pret'),
    ],
  },
  {
    cle: 'parcours.vivre', famille: 'Parcours du cycle', titre: 'Étape « Vivre le cycle »', ou: 'Mon projet de vie › Mon quotidien',
    source: 'api/src/modules/bpm/parcours.mjs',
    inventaire: [
      cas('Des règlements sont en retard.', 'alert', 'message.parcours.vivre.retards'),
      cas('Des règlements sont prévus aujourd’hui.', 'watch', 'message.parcours.vivre.aujourdhui'),
      cas('Rien de tout cela.', 'ok', 'message.parcours.vivre.aJour'),
    ],
  },
  {
    cle: 'parcours.projets', famille: 'Parcours du cycle', titre: 'Étape « Mener mes projets »', ou: 'Mon projet de vie › Mon quotidien',
    source: 'api/src/modules/bpm/parcours.mjs',
    inventaire: [
      cas('Des dépassements ou des parts de tâches attendent une décision.', 'alert', 'message.parcours.projets.decisions'),
      cas('Des projets sont en déficit.', 'watch', 'message.parcours.projets.deficit'),
      cas('Rien de tout cela.', 'ok', 'message.parcours.projets.aJour'),
    ],
  },
  {
    cle: 'parcours.cloturer', famille: 'Parcours du cycle', titre: 'Étape « Clôturer le cycle »', ou: 'Mon projet de vie › Mon quotidien',
    source: 'api/src/modules/bpm/parcours.mjs',
    inventaire: [
      cas('Des cycles terminés attendent leur clôture.', 'alert', 'message.parcours.cloturer.aCloturer'),
      cas('La fin du cycle en cours est dans le seuil réglé (Parcours : clôture proche).', 'watch', 'message.parcours.cloturer.proche'),
      cas('Le cycle en cours a encore du temps.', 'ok', 'message.parcours.cloturer.plusTard'),
      cas('Aucun cycle en cours à lire.', 'ok', 'message.parcours.cloturer.aJour'),
    ],
  },
  {
    cle: 'parcours.patrimoine', famille: 'Parcours du cycle', titre: 'Étape « Faire grandir mon patrimoine »', ou: 'Mon projet de vie › Mon quotidien',
    source: 'api/src/modules/bpm/parcours.mjs',
    inventaire: [
      cas('Le point de départ du patrimoine n’est pas renseigné.', 'unknown', 'message.parcours.patrimoine.pointDeDepart'),
      cas('Le patrimoine visé n’est pas fixé.', 'unknown', 'message.parcours.patrimoine.objectif'),
      cas('Rien de tout cela.', 'ok', 'message.parcours.patrimoine.aJour'),
    ],
  },
]);

/** Inventaire lisible des situations : chaque cas avec sa phrase en clair (catalogue en vigueur ou écrite dans le code). */
export function situationsDeclarees(texteEnVigueur) {
  return SITUATIONS.map((s) => {
    const lignes = (s.inventaire ?? []).map((c) => ({
      quand: c.quand, ton: c.ton, tonLibelle: TONS[c.ton],
      cle: c.texte ?? null,
      texte: c.texte ? texteEnVigueur(c.texte) : c.enDur ?? null,
      reglable: Boolean(c.texte),
    }));
    return { cle: s.cle, famille: s.famille, titre: s.titre, ou: s.ou, source: s.source, cas: lignes,
      reglables: lignes.filter((c) => c.reglable).length, enDur: lignes.filter((c) => c.texte && !c.reglable).length };
  });
}
