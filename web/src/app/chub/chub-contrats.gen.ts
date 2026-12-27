// Fichier généré automatiquement par `scripts/generer-contrats-chub.mjs` depuis `api/src/produit/chub-catalogue.mjs`.
// Ne pas éditer à la main : relancer `npm run chub:contrats`.
// Neutralité CHUB garantie : aucun code d'interface métier, uniquement des intentions canoniques `CHUB.*`.

export type ChubEffet = 'lecture' | 'apercu' | 'mutation' | 'flux' | 'telechargement';
export type ChubTransport = 'json' | 'flux' | 'telechargement';

export type ChubDemande =
  | 'CHUB.INTERFACE.RESOUDRE'
  | 'CHUB.INTERFACE.CONFIGURER'
  | 'CHUB.INTERFACE.REINITIALISER'
  | 'CHUB.CATALOGUE.LIRE'
  | 'CHUB.CATALOGUE.SCHEMAS.LIRE'
  | 'CHUB.CATALOGUE.OPENAPI.LIRE'
  | 'CHUB.SESSION.ETAT.LIRE'
  | 'CHUB.SESSION.INSCRIRE'
  | 'CHUB.SESSION.CONNECTER'
  | 'CHUB.SESSION.DECONNECTER'
  | 'CHUB.SESSION.DECONNECTER_PARTOUT'
  | 'CHUB.SESSION.IDENTIFIANTS.MODIFIER'
  | 'CHUB.SESSION.TOTP.PREPARER'
  | 'CHUB.SESSION.TOTP.ACTIVER'
  | 'CHUB.SESSION.TOTP.DESACTIVER'
  | 'CHUB.TEMPS_REEL.ABONNER'
  | 'CHUB.CYCLE.MW.LIRE'
  | 'CHUB.PROFILS.LISTER'
  | 'CHUB.PROFILS.TYPES.LIRE'
  | 'CHUB.PROFILS.CREER'
  | 'CHUB.PROFILS.MODIFIER'
  | 'CHUB.ADMIN.MODULES.LISTER'
  | 'CHUB.ADMIN.MODULE.LIRE'
  | 'CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR'
  | 'CHUB.ADMIN.MODULE.APP_PARAM.REINITIALISER'
  | 'CHUB.ADMIN.PARAMETRES.LISTER'
  | 'CHUB.ADMIN.PARAMETRE.LIRE'
  | 'CHUB.ADMIN.PARAMETRE.MODIFIER'
  | 'CHUB.ADMIN.PARAMETRE.REINITIALISER'
  | 'CHUB.ADMIN.RUNTIME.LIRE'
  | 'CHUB.ADMIN.DROITS.LISTER'
  | 'CHUB.ADMIN.DROITS.MODIFIER'
  | 'CHUB.ADMIN.REGLAGES.JOURNAL.LIRE'
  | 'CHUB.ADMIN.REGLAGES.EXPORTER'
  | 'CHUB.ADMIN.REGLAGES.IMPORTER'
  | 'CHUB.ADMIN.REGLAGES.POINTS.LISTER'
  | 'CHUB.ADMIN.REGLAGES.POINTS.CREER'
  | 'CHUB.ADMIN.REGLAGES.POINTS.RESTAURER'
  | 'CHUB.ADMIN.REGLAGES.POINTS.SUPPRIMER'
  | 'CHUB.ADMIN.CALCULS_DE_BASE.LIRE'
  | 'CHUB.ADMIN.CONTROLE_ECRANS.LIRE'
  | 'CHUB.ADMIN.REGLAGES.SAISIES.LIRE'
  | 'CHUB.ADMIN.CHAMPS_FIGES.LIRE'
  | 'CHUB.ADMIN.CHAMPS_FIGES.CORRIGER'
  | 'CHUB.ADMIN.REGLAGES.SOURCES.LIRE'
  | 'CHUB.ADMIN.REGLAGES.CARTE.LIRE'
  | 'CHUB.ADMIN.FORMATS.LIRE'
  | 'CHUB.ADMIN.METRIQUES.LIBELLES.LIRE'
  | 'CHUB.ADMIN.METRIQUES.LISTER'
  | 'CHUB.ADMIN.METRIQUES.DETAIL.LIRE'
  | 'CHUB.ADMIN.METRIQUES.APERCU.SIMULER'
  | 'CHUB.ADMIN.JOURNAL.LIRE'
  | 'CHUB.ADMIN.ERREURS.LIRE'
  | 'CHUB.ADMIN.NUITS.LIRE'
  | 'CHUB.REGLAGES.MES_DROITS.LIRE'
  | 'CHUB.REGLAGES.BOOTSTRAP.LIRE'
  | 'CHUB.REGLAGES.SEUILS.LIRE'
  | 'CHUB.REGLAGES.CHAMPS_OBLIGATOIRES.LIRE'
  | 'CHUB.REGLAGES.VOCABULAIRE.LIRE'
  | 'CHUB.REGLAGES.TEXTES.LIRE'
  | 'CHUB.REGLAGES.RJSF_TEXTE.LIRE'
  | 'CHUB.REGLAGES.LISTES.LIRE'
  | 'CHUB.REGLAGES.CALCULS.LIRE'
  | 'CHUB.REGLAGES.FORMATS.LIRE'
  | 'CHUB.REGLAGES.APPARENCE.LIRE'
  | 'CHUB.REGLAGES.PREFERENCES.LIRE'
  | 'CHUB.REGLAGES.PREFERENCES.JOURNAL.LIRE'
  | 'CHUB.REGLAGES.PREFERENCES.MODIFIER'
  | 'CHUB.REGLAGES.PREFERENCES.RESTAURER'
  | 'CHUB.REGLAGES.NOMS_CHIFFRES.LIRE'
  | 'CHUB.OM.OBJETS.LISTER'
  | 'CHUB.OM.OBJETS.DETAIL.LIRE'
  | 'CHUB.OM.NATURES.LISTER'
  | 'CHUB.OM.CONTROLES.LIRE'
  | 'CHUB.OM.DIAGNOSTIC.LIRE'
  | 'CHUB.OM.CSV.LISTER'
  | 'CHUB.OM.EXPORT.CSV'
  | 'CHUB.OM.EXPORT.ZIP'
  | 'CHUB.OM.ARCHITECTURE.LIRE'
  | 'CHUB.RECETTE.REINITIALISER'
  | 'CHUB.RECETTE.DATE.DEFINIR'
  | 'CHUB.NOYAU.PROJETS.LISTER'
  | 'CHUB.NOYAU.PROJETS.CREER'
  | 'CHUB.NOYAU.PROJETS.DETAIL.LIRE'
  | 'CHUB.NOYAU.PROJETS.MODIFIER'
  | 'CHUB.NOYAU.TACHES.LISTER'
  | 'CHUB.NOYAU.TACHES.CREER'
  | 'CHUB.NOYAU.TACHES.DETAIL.LIRE'
  | 'CHUB.NOYAU.TACHES.MODIFIER'
  | 'CHUB.NOYAU.TACHES.STATUT.MODIFIER'
  | 'CHUB.NOYAU.TACHES.RATTACHER'
  | 'CHUB.NOYAU.TACHES.DETACHER'
  | 'CHUB.NOYAU.TACHES.TEMPS.MODIFIER'
  | 'CHUB.CALENDRIER.LISTER'
  | 'CHUB.CALENDRIER.CATALOGUE.LIRE'
  | 'CHUB.CALENDRIER.APERCU.SIMULER'
  | 'CHUB.CALENDRIER.LIRE'
  | 'CHUB.CALENDRIER.PREFERENCES.MODIFIER'
  | 'CHUB.CALENDRIER.FORMATS.MODIFIER'
  | 'CHUB.NAVIGATION.SECTIONS.LIRE'
  | 'CHUB.NAVIGATION.REGLAGES.LIRE'
  | 'CHUB.NAVIGATION.REGLAGES.MODIFIER'
  | 'CHUB.FINANCEMENT.CIBLES.LISTER'
  | 'CHUB.FINANCEMENT.ENVELOPPES.LISTER'
  | 'CHUB.FINANCEMENT.ENVELOPPES.CREER'
  | 'CHUB.FINANCEMENT.ENVELOPPES.DETAIL.LIRE'
  | 'CHUB.FINANCEMENT.ENVELOPPES.MODIFIER'
  | 'CHUB.FINANCEMENT.ENVELOPPES.ABANDONNER'
  | 'CHUB.FINANCEMENT.ENVELOPPES.LIBERER'
  | 'CHUB.FINANCEMENT.ENVELOPPES.REPRENDRE'
  | 'CHUB.FINANCEMENT.ENVELOPPES.CLOTURER'
  | 'CHUB.FINANCEMENT.DEMANDES.CREER'
  | 'CHUB.FINANCEMENT.DEMANDES.DECIDER'
  | 'CHUB.FINANCEMENT.DEPASSEMENTS.CREER'
  | 'CHUB.FINANCEMENT.DEPASSEMENTS.DECIDER'
  | 'CHUB.FINANCEMENT.DEPASSEMENTS.FACTURER'
  | 'CHUB.FINANCEMENT.RETOURS.CONFIGURER'
  | 'CHUB.FINANCEMENT.RETOURS.DECLENCHER'
  | 'CHUB.BUDGET.MW.BUDGETS.LISTER'
  | 'CHUB.BUDGET.MW.BUDGETS.DETAIL.LIRE'
  | 'CHUB.BUDGET.MW.POSTES.LISTER'
  | 'CHUB.BUDGET.MW.POSTES.CREER'
  | 'CHUB.BUDGET.MW.OPERATIONS.CREER'
  | 'CHUB.BUDGET.MW.OPERATIONS.MODIFIER'
  | 'CHUB.BUDGET.MW.OPERATIONS.REGLER'
  | 'CHUB.BUDGET.MW.OPERATIONS.ANNULER_REGLEMENT'
  | 'CHUB.BUDGET.MW.OPERATIONS.ANNULER'
  | 'CHUB.BUDGET.MW.RECURRENCES.LISTER'
  | 'CHUB.BUDGET.MW.RECURRENCES.CREER'
  | 'CHUB.BUDGET.MW.RECURRENCES.MODIFIER'
  | 'CHUB.BUDGET.MW.RECURRENCES.REGLER_ECHEANCE'
  | 'CHUB.BUDGET.MW.PLAFONDS.DEFINIR'
  | 'CHUB.BUDGET.MW.CATEGORIES.LISTER'
  | 'CHUB.BUDGET.MW.CATEGORIES.CREER'
  | 'CHUB.BUDGET.MW.CATEGORIES.MODIFIER'
  | 'CHUB.PATRIMOINE.MW.LISTER'
  | 'CHUB.PATRIMOINE.MW.MODIFIER'
  | 'CHUB.AA.CATALOGUE.LIRE'
  | 'CHUB.AA.REGLAGES.LIRE'
  | 'CHUB.AA.CALCULS.SIMULER'
  | 'CHUB.AA.INSTANCIER'
  | 'CHUB.AA.COLLECTION.LISTER'
  | 'CHUB.AA.COLLECTION.CREER'
  | 'CHUB.AA.COLLECTION.DETAIL.LIRE'
  | 'CHUB.AA.COLLECTION.MODIFIER'
  | 'CHUB.COMPOSITION.PREPARATION.LIRE'
  | 'CHUB.COMPOSITION.PREPARER'
  | 'CHUB.DEMARRAGE.PROFIL.LIRE'
  | 'CHUB.DEMARRAGE.EXECUTER'
  | 'CHUB.CYCLE.HORLOGE.LIRE'
  | 'CHUB.CYCLE.OUVRIR'
  | 'CHUB.CYCLE.CONFIGURER'
  | 'CHUB.CYCLE.PERIODES.LISTER'
  | 'CHUB.CYCLE.PERIODE_PAR_DATE.LIRE'
  | 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE'
  | 'CHUB.PILOTAGE.SYNTHESE.LIRE'
  | 'CHUB.PILOTAGE.CHIFFRE.LIRE'
  | 'CHUB.PILOTAGE.GESTION_VIE.LIRE'
  | 'CHUB.PILOTAGE.METEO.LIRE'
  | 'CHUB.PILOTAGE.DIRECTIVES.LIRE'
  | 'CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE'
  | 'CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE'
  | 'CHUB.MOUVEMENTS.REGISTRE.LIRE'
  | 'CHUB.MOUVEMENTS.LIGNE.DETAIL'
  | 'CHUB.MOUVEMENTS.REVENUS.LIRE'
  | 'CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE'
  | 'CHUB.BUDGET.TYPE.LIRE'
  | 'CHUB.BUDGET.RECURRENCES.LISTER'
  | 'CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE'
  | 'CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE'
  | 'CHUB.MOUVEMENTS.HISTORIQUE.LIRE'
  | 'CHUB.MOUVEMENTS.APERCU.SIMULER'
  | 'CHUB.MOUVEMENTS.IMPORT.APERCEVOIR'
  | 'CHUB.ENTREE.CREER'
  | 'CHUB.MOUVEMENTS.IMPORT.EXECUTER'
  | 'CHUB.OPERATION.MODIFIER'
  | 'CHUB.OPERATION.REGLER'
  | 'CHUB.OPERATION.ANNULER_REGLEMENT'
  | 'CHUB.OPERATION.ANNULER'
  | 'CHUB.RECURRENCE.MODIFIER'
  | 'CHUB.RECURRENCE.REGLER_ECHEANCE'
  | 'CHUB.RECURRENCE.ECARTER_ECHEANCE'
  | 'CHUB.RECURRENCE.RETABLIR_ECHEANCE'
  | 'CHUB.RECURRENCE.ANNULER'
  | 'CHUB.POSTES.CATALOGUE.LIRE'
  | 'CHUB.POSTES.CREER'
  | 'CHUB.POSTES.SYNTHESE.LIRE'
  | 'CHUB.POSTES.DETAIL.LIRE'
  | 'CHUB.PLAFONDS.LIRE'
  | 'CHUB.PLAFONDS.REVUE.LIRE'
  | 'CHUB.PLAFONDS.APERCU.SIMULER'
  | 'CHUB.PLAFONDS.DEFINIR'
  | 'CHUB.CLOTURE.PARCOURS.LIRE'
  | 'CHUB.CLOTURE.RESUME_CADRE.LIRE'
  | 'CHUB.CLOTURE.DECIDER'
  | 'CHUB.CLOTURE.FINALISER'
  | 'CHUB.CLOTURE.APERCU.LIRE'
  | 'CHUB.CLOTURES.LISTER'
  | 'CHUB.CLOTURE.DIRECTE.EXECUTER'
  | 'CHUB.BILANS.LISTER'
  | 'CHUB.BILANS.DETAIL.LIRE'
  | 'CHUB.PATRIMOINE.MODIFIER'
  | 'CHUB.PATRIMOINE.DETAIL.LIRE'
  | 'CHUB.PATRIMOINE.ACTIFS.LISTER'
  | 'CHUB.PATRIMOINE.ACTIFS.LIRE'
  | 'CHUB.PATRIMOINE.ACTIFS.CREER'
  | 'CHUB.PATRIMOINE.ACTIFS.MODIFIER'
  | 'CHUB.PATRIMOINE.ACTIFS.REEVALUER'
  | 'CHUB.PATRIMOINE.ACTIFS.CEDER'
  | 'CHUB.VISION.MODIFIER'
  | 'CHUB.PROJECTION.CALCULER'
  | 'CHUB.OBJECTIFS.PROVISIONS.LIRE'
  | 'CHUB.OBJECTIFS.LISTER'
  | 'CHUB.OBJECTIFS.CREER'
  | 'CHUB.OBJECTIFS.MODIFIER'
  | 'CHUB.OBJECTIFS.SUPPRIMER'
  | 'CHUB.PROJETS.VUE_ENSEMBLE.LIRE'
  | 'CHUB.PROJETS.CREER'
  | 'CHUB.PROJETS.ADOPTER_NOYAU'
  | 'CHUB.PROJETS.DETAIL.LIRE'
  | 'CHUB.PROJETS.BRANCHES_VIE.LISTER'
  | 'CHUB.PROJETS.BRANCHE_VIE.CREER'
  | 'CHUB.TACHES.VUE_ENSEMBLE.LIRE'
  | 'CHUB.TACHES.CREER'
  | 'CHUB.PROJET.ENVELOPPE.ALLOUER'
  | 'CHUB.PROJET.REGLES_COUT.MODIFIER'
  | 'CHUB.TACHE.PART.DEFINIR'
  | 'CHUB.TACHE.PART.LIBERER'
  | 'CHUB.TACHE.RETOUR.CONFIGURER'
  | 'CHUB.TACHE.BUDGET.DEMANDER'
  | 'CHUB.TACHE.BUDGET.DECIDER'
  | 'CHUB.PROJET.DEPASSEMENT.DEMANDER'
  | 'CHUB.PROJET.DEPASSEMENT.DECIDER'
  | 'CHUB.PROJET.DEPASSEMENTS.FACTURER'
  | 'CHUB.PROJET.ABANDONNER'
  | 'CHUB.PROJET.REPRENDRE'
  | 'CHUB.FAMILLE.FOYER.LIRE'
  | 'CHUB.FAMILLE.FOYER.CREER'
  | 'CHUB.FAMILLE.FOYER.CONFIGURER'
  | 'CHUB.FAMILLE.MEMBRES.LIRE'
  | 'CHUB.FAMILLE.MEMBRES.INVITER'
  | 'CHUB.FAMILLE.MEMBRES.REJOINDRE'
  | 'CHUB.FAMILLE.MEMBRES.MODIFIER'
  | 'CHUB.FAMILLE.CLES.CONFIGURER'
  | 'CHUB.FAMILLE.COCKPIT.LIRE'
  | 'CHUB.FAMILLE.BUDGET.LIRE'
  | 'CHUB.FAMILLE.POSTES.CREER'
  | 'CHUB.FAMILLE.POSTES.MODIFIER'
  | 'CHUB.FAMILLE.POSTES.EXPLIQUER'
  | 'CHUB.FAMILLE.SERIES.CREER'
  | 'CHUB.FAMILLE.SERIES.MODIFIER'
  | 'CHUB.FAMILLE.SERIES.ARRETER'
  | 'CHUB.FAMILLE.MOUVEMENTS.LISTER'
  | 'CHUB.FAMILLE.MOUVEMENTS.CREER'
  | 'CHUB.FAMILLE.MOUVEMENTS.APERCEVOIR'
  | 'CHUB.FAMILLE.MOUVEMENTS.FICHE.LIRE'
  | 'CHUB.FAMILLE.MOUVEMENTS.MODIFIER'
  | 'CHUB.FAMILLE.MOUVEMENTS.REGLER'
  | 'CHUB.FAMILLE.MOUVEMENTS.ANNULER_REGLEMENT'
  | 'CHUB.FAMILLE.MOUVEMENTS.ECARTER'
  | 'CHUB.FAMILLE.MOUVEMENTS.RETABLIR'
  | 'CHUB.FAMILLE.MOUVEMENTS.JOINDRE'
  | 'CHUB.FAMILLE.RECAPITULATIF.LIRE'
  | 'CHUB.FAMILLE.RECAPITULATIF.EXPORTER_HTML'
  | 'CHUB.FAMILLE.RECAPITULATIF.EXPORTER_MARKDOWN'
  | 'CHUB.FAMILLE.RECAPITULATIF.EXPORTER_CSV'
  | 'CHUB.FAMILLE.PHOTOS.LISTER'
  | 'CHUB.FAMILLE.PHOTOS.COMPARER'
  | 'CHUB.FAMILLE.PHOTOS.PRENDRE'
  | 'CHUB.FAMILLE.PHOTOS.APERCEVOIR'
  | 'CHUB.FAMILLE.PROJETS.LISTER'
  | 'CHUB.FAMILLE.PROJETS.LIRE'
  | 'CHUB.FAMILLE.PROJETS.EXPORTER_MARKDOWN'
  | 'CHUB.FAMILLE.PROJETS.CREER'
  | 'CHUB.FAMILLE.PROJETS.MODIFIER'
  | 'CHUB.FAMILLE.PROJETS.STATUER'
  | 'CHUB.FAMILLE.LOTS.CREER'
  | 'CHUB.FAMILLE.LOTS.MODIFIER'
  | 'CHUB.FAMILLE.JALONS.LISTER'
  | 'CHUB.FAMILLE.JALONS.CREER'
  | 'CHUB.FAMILLE.JALONS.MODIFIER'
  | 'CHUB.FAMILLE.DEPASSEMENTS.DEMANDER'
  | 'CHUB.FAMILLE.DEPASSEMENTS.DECIDER'
  | 'CHUB.FAMILLE.SUJETS.LISTER'
  | 'CHUB.FAMILLE.SUJETS.CREER'
  | 'CHUB.FAMILLE.SUJETS.MODIFIER'
  | 'CHUB.FAMILLE.SUJETS.RELANCER'
  | 'CHUB.FAMILLE.SUJETS.APERCEVOIR'
  | 'CHUB.FAMILLE.SUJETS.CLORE'
  | 'CHUB.FAMILLE.OPTIONS.PROPOSER'
  | 'CHUB.FAMILLE.OPTIONS.MODIFIER'
  | 'CHUB.FAMILLE.AVIS.DONNER'
  | 'CHUB.FAMILLE.VOTES.EXPRIMER'
  | 'CHUB.FAMILLE.CLOTURE.LIRE'
  | 'CHUB.FAMILLE.CLOTURE.VALIDER'
  | 'CHUB.FAMILLE.BILANS.LIRE'
  | 'CHUB.FAMILLE.PATRIMOINE.LIRE'
  | 'CHUB.FAMILLE.PATRIMOINE.MOUVEMENTER'
  | 'CHUB.FAMILLE.PATRIMOINE.APERCEVOIR'
  | 'CHUB.FAMILLE.PATRIMOINE.SIMULER'
  | 'CHUB.FAMILLE.ACTIFS.CREER'
  | 'CHUB.FAMILLE.ACTIFS.MODIFIER'
  | 'CHUB.FAMILLE.ACTIFS.REEVALUER'
  | 'CHUB.FAMILLE.ACTIFS.CEDER'
  | 'CHUB.FAMILLE.OBJECTIFS.CREER'
  | 'CHUB.FAMILLE.OBJECTIFS.APERCEVOIR'
  | 'CHUB.FAMILLE.OBJECTIFS.MODIFIER'
  | 'CHUB.FAMILLE.CALENDRIER.LIRE'
  | 'CHUB.FINANCER.MOTEUR.LIRE'
  | 'CHUB.FINANCER.REGLES.LIRE'
  | 'CHUB.FINANCER.ENVELOPPES.LISTER'
  | 'CHUB.FINANCER.ENVELOPPES.LIRE'
  | 'CHUB.FINANCER.ENVELOPPES.APERCU_ABANDON'
  | 'CHUB.FINANCER.ENVELOPPES.LIBERER'
  | 'CHUB.FINANCER.ENVELOPPES.REPRENDRE'
  | 'CHUB.FINANCER.ENVELOPPES.CLOTURER'
  | 'CHUB.FINANCER.DEPASSEMENTS.ARBITRER'
  | 'CHUB.FINANCER.DEPASSEMENTS.FACTURER'
  | 'CHUB.FINANCER.DEMANDES.ARBITRER'
  | 'CHUB.FINANCER.RETOURS.DECLENCHER'
  | 'CHUB.PRG.COCKPIT.LIRE'
  | 'CHUB.PRG.EXPLOITATION.INITIALISER'
  | 'CHUB.PRG.CORPUS.SYNCHRONISER'
  | 'CHUB.PRG.PROGRAMMES.LISTER'
  | 'CHUB.PRG.PROGRAMMES.CREER'
  | 'CHUB.PRG.FEUILLE_ROUTE.LIRE'
  | 'CHUB.PRG.CHANTIERS.CREER'
  | 'CHUB.PRG.PROJETS.LISTER'
  | 'CHUB.PRG.PROJETS.CREER'
  | 'CHUB.PRG.PROJETS.MODIFIER'
  | 'CHUB.PRG.LIVRABLES.LISTER'
  | 'CHUB.PRG.LIVRABLES.DETAIL.LIRE'
  | 'CHUB.PRG.LIVRABLES.CREER'
  | 'CHUB.PRG.LIVRABLES.MODIFIER'
  | 'CHUB.PRG.SECTIONS.CREER'
  | 'CHUB.PRG.SECTIONS.MODIFIER'
  | 'CHUB.PRG.PREUVES.AJOUTER'
  | 'CHUB.PRG.PROMOTION.EVALUER'
  | 'CHUB.PRG.AUTO_EVOLUTION.LIRE'
  | 'CHUB.PRG.LACUNES.LISTER'
  | 'CHUB.PRG.LACUNES.CREER'
  | 'CHUB.PRG.LACUNES.RESOUDRE'
  | 'CHUB.PRG.DECISIONS.LISTER'
  | 'CHUB.PRG.DECISIONS.CREER'
  | 'CHUB.PRG.DECISIONS.ARBITRER'
  | 'CHUB.PRG.TICKETS.LISTER'
  | 'CHUB.PRG.TICKETS.DETAIL.LIRE'
  | 'CHUB.PRG.TICKETS.CREER'
  | 'CHUB.PRG.TICKETS.TRANSITIONNER'
  | 'CHUB.PRG.TICKETS.COMMENTER'
  | 'CHUB.PRG.TICKETS.CAPITALISER_KB'
  | 'CHUB.PRG.KB.LISTER'
  | 'CHUB.PRG.KB.DETAIL.LIRE'
  | 'CHUB.PRG.KB.CREER'
  | 'CHUB.PRG.KB.MODIFIER'
  | 'CHUB.PRG.KB.EXPORTER'
  | 'CHUB.PRG.MCO.TACHES.LISTER'
  | 'CHUB.PRG.MCO.TACHES.CREER'
  | 'CHUB.PRG.MCO.EXECUTER'
  | 'CHUB.PRG.MCO.EXECUTER_REEL'
  | 'CHUB.PRG.SUPERVISION.LIRE'
  | 'CHUB.PRG.SUPERVISION.CAPTURER'
  | 'CHUB.PRG.OUTILS.LISTER'
  | 'CHUB.PRG.OUTILS.ENREGISTRER';

export interface ChubContratMeta {
  readonly demande: ChubDemande;
  readonly domaine: string;
  readonly acteur: string;
  readonly effet: ChubEffet;
  readonly transport: ChubTransport;
  readonly publique: boolean;
  readonly idempotence: boolean;
  readonly idempotenceEtat: boolean;
  readonly revision: boolean;
  readonly exigeUtilisateur: boolean;
  readonly methode: string;
  readonly route: string;
  readonly paramsChemin: readonly string[];
  readonly parametresFixes: Readonly<Record<string, string>> | null;
}

export const CHUB_CONTRATS: Readonly<Record<ChubDemande, ChubContratMeta>> = Object.freeze({
  'CHUB.INTERFACE.RESOUDRE': {"demande":"CHUB.INTERFACE.RESOUDRE","domaine":"interface","acteur":"administration","effet":"lecture","transport":"json","publique":true,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/chub/interface","paramsChemin":[],"parametresFixes":null},
  'CHUB.INTERFACE.CONFIGURER': {"demande":"CHUB.INTERFACE.CONFIGURER","domaine":"interface","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/admin/parameters/:key","paramsChemin":["key"],"parametresFixes":{"key":"chub.interfaceActive"}},
  'CHUB.INTERFACE.REINITIALISER': {"demande":"CHUB.INTERFACE.REINITIALISER","domaine":"interface","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/admin/parameters/:key/reset","paramsChemin":["key"],"parametresFixes":{"key":"chub.interfaceActive"}},
  'CHUB.CATALOGUE.LIRE': {"demande":"CHUB.CATALOGUE.LIRE","domaine":"interface","acteur":"chub","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/chub/catalogue","paramsChemin":[],"parametresFixes":null},
  'CHUB.CATALOGUE.SCHEMAS.LIRE': {"demande":"CHUB.CATALOGUE.SCHEMAS.LIRE","domaine":"interface","acteur":"chub","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/chub/schemas","paramsChemin":[],"parametresFixes":null},
  'CHUB.CATALOGUE.OPENAPI.LIRE': {"demande":"CHUB.CATALOGUE.OPENAPI.LIRE","domaine":"interface","acteur":"chub","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/chub/openapi","paramsChemin":[],"parametresFixes":null},
  'CHUB.SESSION.ETAT.LIRE': {"demande":"CHUB.SESSION.ETAT.LIRE","domaine":"session","acteur":"auth","effet":"lecture","transport":"json","publique":true,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/auth/status","paramsChemin":[],"parametresFixes":null},
  'CHUB.SESSION.INSCRIRE': {"demande":"CHUB.SESSION.INSCRIRE","domaine":"session","acteur":"auth","effet":"mutation","transport":"json","publique":true,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/auth/register","paramsChemin":[],"parametresFixes":null},
  'CHUB.SESSION.CONNECTER': {"demande":"CHUB.SESSION.CONNECTER","domaine":"session","acteur":"auth","effet":"mutation","transport":"json","publique":true,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/auth/login","paramsChemin":[],"parametresFixes":null},
  'CHUB.SESSION.DECONNECTER': {"demande":"CHUB.SESSION.DECONNECTER","domaine":"session","acteur":"auth","effet":"mutation","transport":"json","publique":true,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/auth/logout","paramsChemin":[],"parametresFixes":null},
  'CHUB.SESSION.DECONNECTER_PARTOUT': {"demande":"CHUB.SESSION.DECONNECTER_PARTOUT","domaine":"session","acteur":"auth","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/auth/logout-all","paramsChemin":[],"parametresFixes":null},
  'CHUB.SESSION.IDENTIFIANTS.MODIFIER': {"demande":"CHUB.SESSION.IDENTIFIANTS.MODIFIER","domaine":"session","acteur":"auth","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/auth/credentials","paramsChemin":[],"parametresFixes":null},
  'CHUB.SESSION.TOTP.PREPARER': {"demande":"CHUB.SESSION.TOTP.PREPARER","domaine":"session","acteur":"auth","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/auth/totp/setup","paramsChemin":[],"parametresFixes":null},
  'CHUB.SESSION.TOTP.ACTIVER': {"demande":"CHUB.SESSION.TOTP.ACTIVER","domaine":"session","acteur":"auth","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/auth/totp/enable","paramsChemin":[],"parametresFixes":null},
  'CHUB.SESSION.TOTP.DESACTIVER': {"demande":"CHUB.SESSION.TOTP.DESACTIVER","domaine":"session","acteur":"auth","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/auth/totp/disable","paramsChemin":[],"parametresFixes":null},
  'CHUB.TEMPS_REEL.ABONNER': {"demande":"CHUB.TEMPS_REEL.ABONNER","domaine":"temps-reel","acteur":"chub","effet":"flux","transport":"flux","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/chub/flux","paramsChemin":[],"parametresFixes":null},
  'CHUB.CYCLE.MW.LIRE': {"demande":"CHUB.CYCLE.MW.LIRE","domaine":"cycle","acteur":"cycle","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/cycle","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROFILS.LISTER': {"demande":"CHUB.PROFILS.LISTER","domaine":"profils","acteur":"users","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/users","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROFILS.TYPES.LIRE': {"demande":"CHUB.PROFILS.TYPES.LIRE","domaine":"profils","acteur":"users","effet":"lecture","transport":"json","publique":true,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/users/types","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROFILS.CREER': {"demande":"CHUB.PROFILS.CREER","domaine":"profils","acteur":"users","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/users","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROFILS.MODIFIER': {"demande":"CHUB.PROFILS.MODIFIER","domaine":"profils","acteur":"users","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/users/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.ADMIN.MODULES.LISTER': {"demande":"CHUB.ADMIN.MODULES.LISTER","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/modules","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.MODULE.LIRE': {"demande":"CHUB.ADMIN.MODULE.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/modules/:moduleId","paramsChemin":["moduleId"],"parametresFixes":null},
  'CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR': {"demande":"CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/admin/modules/:moduleId/apps/:appId/parameters/:key","paramsChemin":["moduleId","appId","key"],"parametresFixes":null},
  'CHUB.ADMIN.MODULE.APP_PARAM.REINITIALISER': {"demande":"CHUB.ADMIN.MODULE.APP_PARAM.REINITIALISER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/admin/modules/:moduleId/apps/:appId/parameters/:key/reset","paramsChemin":["moduleId","appId","key"],"parametresFixes":null},
  'CHUB.ADMIN.PARAMETRES.LISTER': {"demande":"CHUB.ADMIN.PARAMETRES.LISTER","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/parameters","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.PARAMETRE.LIRE': {"demande":"CHUB.ADMIN.PARAMETRE.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/parameters/:key","paramsChemin":["key"],"parametresFixes":null},
  'CHUB.ADMIN.PARAMETRE.MODIFIER': {"demande":"CHUB.ADMIN.PARAMETRE.MODIFIER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/admin/parameters/:key","paramsChemin":["key"],"parametresFixes":null},
  'CHUB.ADMIN.PARAMETRE.REINITIALISER': {"demande":"CHUB.ADMIN.PARAMETRE.REINITIALISER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/admin/parameters/:key/reset","paramsChemin":["key"],"parametresFixes":null},
  'CHUB.ADMIN.RUNTIME.LIRE': {"demande":"CHUB.ADMIN.RUNTIME.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/runtime","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.DROITS.LISTER': {"demande":"CHUB.ADMIN.DROITS.LISTER","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/reglages/droits","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.DROITS.MODIFIER': {"demande":"CHUB.ADMIN.DROITS.MODIFIER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/admin/reglages/droits/:userId","paramsChemin":["userId"],"parametresFixes":null},
  'CHUB.ADMIN.REGLAGES.JOURNAL.LIRE': {"demande":"CHUB.ADMIN.REGLAGES.JOURNAL.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/reglages/journal","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.REGLAGES.EXPORTER': {"demande":"CHUB.ADMIN.REGLAGES.EXPORTER","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/reglages/export","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.REGLAGES.IMPORTER': {"demande":"CHUB.ADMIN.REGLAGES.IMPORTER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/admin/reglages/import","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.REGLAGES.POINTS.LISTER': {"demande":"CHUB.ADMIN.REGLAGES.POINTS.LISTER","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/reglages/points","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.REGLAGES.POINTS.CREER': {"demande":"CHUB.ADMIN.REGLAGES.POINTS.CREER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/admin/reglages/points","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.REGLAGES.POINTS.RESTAURER': {"demande":"CHUB.ADMIN.REGLAGES.POINTS.RESTAURER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/admin/reglages/points/:id/restore","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.ADMIN.REGLAGES.POINTS.SUPPRIMER': {"demande":"CHUB.ADMIN.REGLAGES.POINTS.SUPPRIMER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/admin/reglages/points/:id/delete","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.ADMIN.CALCULS_DE_BASE.LIRE': {"demande":"CHUB.ADMIN.CALCULS_DE_BASE.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/admin/calculs-de-base","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.CONTROLE_ECRANS.LIRE': {"demande":"CHUB.ADMIN.CONTROLE_ECRANS.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/controle-ecrans","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.REGLAGES.SAISIES.LIRE': {"demande":"CHUB.ADMIN.REGLAGES.SAISIES.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/reglages/saisies","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.CHAMPS_FIGES.LIRE': {"demande":"CHUB.ADMIN.CHAMPS_FIGES.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/champs-figes","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.CHAMPS_FIGES.CORRIGER': {"demande":"CHUB.ADMIN.CHAMPS_FIGES.CORRIGER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/admin/champs-figes/:champ/corriger","paramsChemin":["champ"],"parametresFixes":null},
  'CHUB.ADMIN.REGLAGES.SOURCES.LIRE': {"demande":"CHUB.ADMIN.REGLAGES.SOURCES.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/reglages/sources","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.REGLAGES.CARTE.LIRE': {"demande":"CHUB.ADMIN.REGLAGES.CARTE.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/reglages/carte","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.FORMATS.LIRE': {"demande":"CHUB.ADMIN.FORMATS.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/formats","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.METRIQUES.LIBELLES.LIRE': {"demande":"CHUB.ADMIN.METRIQUES.LIBELLES.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/metric-labels","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.METRIQUES.LISTER': {"demande":"CHUB.ADMIN.METRIQUES.LISTER","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/metrics","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.METRIQUES.DETAIL.LIRE': {"demande":"CHUB.ADMIN.METRIQUES.DETAIL.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/metrics/:key","paramsChemin":["key"],"parametresFixes":null},
  'CHUB.ADMIN.METRIQUES.APERCU.SIMULER': {"demande":"CHUB.ADMIN.METRIQUES.APERCU.SIMULER","domaine":"administration","acteur":"administration","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/admin/metrics/:key/preview","paramsChemin":["key"],"parametresFixes":null},
  'CHUB.ADMIN.JOURNAL.LIRE': {"demande":"CHUB.ADMIN.JOURNAL.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/journal","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.ERREURS.LIRE': {"demande":"CHUB.ADMIN.ERREURS.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/errors","paramsChemin":[],"parametresFixes":null},
  'CHUB.ADMIN.NUITS.LIRE': {"demande":"CHUB.ADMIN.NUITS.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/admin/nuits","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.MES_DROITS.LIRE': {"demande":"CHUB.REGLAGES.MES_DROITS.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/mes-droits","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.BOOTSTRAP.LIRE': {"demande":"CHUB.REGLAGES.BOOTSTRAP.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/bootstrap","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.SEUILS.LIRE': {"demande":"CHUB.REGLAGES.SEUILS.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/seuils","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.CHAMPS_OBLIGATOIRES.LIRE': {"demande":"CHUB.REGLAGES.CHAMPS_OBLIGATOIRES.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/champs-obligatoires","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.VOCABULAIRE.LIRE': {"demande":"CHUB.REGLAGES.VOCABULAIRE.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/vocabulaire","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.TEXTES.LIRE': {"demande":"CHUB.REGLAGES.TEXTES.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/textes","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.RJSF_TEXTE.LIRE': {"demande":"CHUB.REGLAGES.RJSF_TEXTE.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/rjsf-texte","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.LISTES.LIRE': {"demande":"CHUB.REGLAGES.LISTES.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/listes","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.CALCULS.LIRE': {"demande":"CHUB.REGLAGES.CALCULS.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/calculs","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.FORMATS.LIRE': {"demande":"CHUB.REGLAGES.FORMATS.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/formats","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.APPARENCE.LIRE': {"demande":"CHUB.REGLAGES.APPARENCE.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/apparence","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.PREFERENCES.LIRE': {"demande":"CHUB.REGLAGES.PREFERENCES.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/preferences","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.PREFERENCES.JOURNAL.LIRE': {"demande":"CHUB.REGLAGES.PREFERENCES.JOURNAL.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/preferences/journal","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.PREFERENCES.MODIFIER': {"demande":"CHUB.REGLAGES.PREFERENCES.MODIFIER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/reglages/preferences/:key","paramsChemin":["key"],"parametresFixes":null},
  'CHUB.REGLAGES.PREFERENCES.RESTAURER': {"demande":"CHUB.REGLAGES.PREFERENCES.RESTAURER","domaine":"administration","acteur":"administration","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/reglages/preferences/restaurer","paramsChemin":[],"parametresFixes":null},
  'CHUB.REGLAGES.NOMS_CHIFFRES.LIRE': {"demande":"CHUB.REGLAGES.NOMS_CHIFFRES.LIRE","domaine":"administration","acteur":"administration","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/noms-des-chiffres","paramsChemin":[],"parametresFixes":null},
  'CHUB.OM.OBJETS.LISTER': {"demande":"CHUB.OM.OBJETS.LISTER","domaine":"inspection","acteur":"object-management","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/om/objects","paramsChemin":[],"parametresFixes":null},
  'CHUB.OM.OBJETS.DETAIL.LIRE': {"demande":"CHUB.OM.OBJETS.DETAIL.LIRE","domaine":"inspection","acteur":"object-management","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/om/objects/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.OM.NATURES.LISTER': {"demande":"CHUB.OM.NATURES.LISTER","domaine":"inspection","acteur":"object-management","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/om/kinds","paramsChemin":[],"parametresFixes":null},
  'CHUB.OM.CONTROLES.LIRE': {"demande":"CHUB.OM.CONTROLES.LIRE","domaine":"inspection","acteur":"object-management","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/om/checks","paramsChemin":[],"parametresFixes":null},
  'CHUB.OM.DIAGNOSTIC.LIRE': {"demande":"CHUB.OM.DIAGNOSTIC.LIRE","domaine":"inspection","acteur":"object-management","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/om/debug","paramsChemin":[],"parametresFixes":null},
  'CHUB.OM.CSV.LISTER': {"demande":"CHUB.OM.CSV.LISTER","domaine":"inspection","acteur":"object-management","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/om/csv","paramsChemin":[],"parametresFixes":null},
  'CHUB.OM.EXPORT.CSV': {"demande":"CHUB.OM.EXPORT.CSV","domaine":"inspection","acteur":"object-management","effet":"telechargement","transport":"telechargement","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/om/csv/:file","paramsChemin":["file"],"parametresFixes":null},
  'CHUB.OM.EXPORT.ZIP': {"demande":"CHUB.OM.EXPORT.ZIP","domaine":"inspection","acteur":"object-management","effet":"telechargement","transport":"telechargement","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/om/export.zip","paramsChemin":[],"parametresFixes":null},
  'CHUB.OM.ARCHITECTURE.LIRE': {"demande":"CHUB.OM.ARCHITECTURE.LIRE","domaine":"inspection","acteur":"object-management","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/om/architecture","paramsChemin":[],"parametresFixes":null},
  'CHUB.RECETTE.REINITIALISER': {"demande":"CHUB.RECETTE.REINITIALISER","domaine":"inspection","acteur":"object-management","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/_recette/reset","paramsChemin":[],"parametresFixes":null},
  'CHUB.RECETTE.DATE.DEFINIR': {"demande":"CHUB.RECETTE.DATE.DEFINIR","domaine":"inspection","acteur":"object-management","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"PUT","route":"/api/_recette/today","paramsChemin":[],"parametresFixes":null},
  'CHUB.NOYAU.PROJETS.LISTER': {"demande":"CHUB.NOYAU.PROJETS.LISTER","domaine":"noyau","acteur":"core","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/projects","paramsChemin":[],"parametresFixes":null},
  'CHUB.NOYAU.PROJETS.CREER': {"demande":"CHUB.NOYAU.PROJETS.CREER","domaine":"noyau","acteur":"core","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/projects","paramsChemin":[],"parametresFixes":null},
  'CHUB.NOYAU.PROJETS.DETAIL.LIRE': {"demande":"CHUB.NOYAU.PROJETS.DETAIL.LIRE","domaine":"noyau","acteur":"core","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/projects/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.NOYAU.PROJETS.MODIFIER': {"demande":"CHUB.NOYAU.PROJETS.MODIFIER","domaine":"noyau","acteur":"core","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/projects/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.NOYAU.TACHES.LISTER': {"demande":"CHUB.NOYAU.TACHES.LISTER","domaine":"noyau","acteur":"core","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/tasks","paramsChemin":[],"parametresFixes":null},
  'CHUB.NOYAU.TACHES.CREER': {"demande":"CHUB.NOYAU.TACHES.CREER","domaine":"noyau","acteur":"core","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/tasks","paramsChemin":[],"parametresFixes":null},
  'CHUB.NOYAU.TACHES.DETAIL.LIRE': {"demande":"CHUB.NOYAU.TACHES.DETAIL.LIRE","domaine":"noyau","acteur":"core","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/tasks/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.NOYAU.TACHES.MODIFIER': {"demande":"CHUB.NOYAU.TACHES.MODIFIER","domaine":"noyau","acteur":"core","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/tasks/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.NOYAU.TACHES.STATUT.MODIFIER': {"demande":"CHUB.NOYAU.TACHES.STATUT.MODIFIER","domaine":"noyau","acteur":"core","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/tasks/:id/status","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.NOYAU.TACHES.RATTACHER': {"demande":"CHUB.NOYAU.TACHES.RATTACHER","domaine":"noyau","acteur":"core","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/tasks/:id/attach","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.NOYAU.TACHES.DETACHER': {"demande":"CHUB.NOYAU.TACHES.DETACHER","domaine":"noyau","acteur":"core","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/tasks/:id/detach","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.NOYAU.TACHES.TEMPS.MODIFIER': {"demande":"CHUB.NOYAU.TACHES.TEMPS.MODIFIER","domaine":"noyau","acteur":"core","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/tasks/:id/time","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.CALENDRIER.LISTER': {"demande":"CHUB.CALENDRIER.LISTER","domaine":"calendrier","acteur":"calendar","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/calendar","paramsChemin":[],"parametresFixes":null},
  'CHUB.CALENDRIER.CATALOGUE.LIRE': {"demande":"CHUB.CALENDRIER.CATALOGUE.LIRE","domaine":"calendrier","acteur":"calendar","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/calendar/catalog","paramsChemin":[],"parametresFixes":null},
  'CHUB.CALENDRIER.APERCU.SIMULER': {"demande":"CHUB.CALENDRIER.APERCU.SIMULER","domaine":"calendrier","acteur":"calendar","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/calendar/preview","paramsChemin":[],"parametresFixes":null},
  'CHUB.CALENDRIER.LIRE': {"demande":"CHUB.CALENDRIER.LIRE","domaine":"calendrier","acteur":"calendar","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/calendar/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.CALENDRIER.PREFERENCES.MODIFIER': {"demande":"CHUB.CALENDRIER.PREFERENCES.MODIFIER","domaine":"calendrier","acteur":"calendar","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"PUT","route":"/api/calendar/:id/preferences","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.CALENDRIER.FORMATS.MODIFIER': {"demande":"CHUB.CALENDRIER.FORMATS.MODIFIER","domaine":"calendrier","acteur":"calendar","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"PUT","route":"/api/calendar/formats","paramsChemin":[],"parametresFixes":null},
  'CHUB.NAVIGATION.SECTIONS.LIRE': {"demande":"CHUB.NAVIGATION.SECTIONS.LIRE","domaine":"navigation","acteur":"navigation","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/navigation/sections","paramsChemin":[],"parametresFixes":null},
  'CHUB.NAVIGATION.REGLAGES.LIRE': {"demande":"CHUB.NAVIGATION.REGLAGES.LIRE","domaine":"navigation","acteur":"navigation","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/navigation/settings","paramsChemin":[],"parametresFixes":null},
  'CHUB.NAVIGATION.REGLAGES.MODIFIER': {"demande":"CHUB.NAVIGATION.REGLAGES.MODIFIER","domaine":"navigation","acteur":"navigation","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/navigation/settings","paramsChemin":[],"parametresFixes":null},
  'CHUB.FINANCEMENT.CIBLES.LISTER': {"demande":"CHUB.FINANCEMENT.CIBLES.LISTER","domaine":"financement","acteur":"financement","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/financement/targets","paramsChemin":[],"parametresFixes":null},
  'CHUB.FINANCEMENT.ENVELOPPES.LISTER': {"demande":"CHUB.FINANCEMENT.ENVELOPPES.LISTER","domaine":"financement","acteur":"financement","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/financement/envelopes","paramsChemin":[],"parametresFixes":null},
  'CHUB.FINANCEMENT.ENVELOPPES.CREER': {"demande":"CHUB.FINANCEMENT.ENVELOPPES.CREER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/envelopes","paramsChemin":[],"parametresFixes":null},
  'CHUB.FINANCEMENT.ENVELOPPES.DETAIL.LIRE': {"demande":"CHUB.FINANCEMENT.ENVELOPPES.DETAIL.LIRE","domaine":"financement","acteur":"financement","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/financement/envelopes/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.ENVELOPPES.MODIFIER': {"demande":"CHUB.FINANCEMENT.ENVELOPPES.MODIFIER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/financement/envelopes/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.ENVELOPPES.ABANDONNER': {"demande":"CHUB.FINANCEMENT.ENVELOPPES.ABANDONNER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/envelopes/:id/abandon","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.ENVELOPPES.LIBERER': {"demande":"CHUB.FINANCEMENT.ENVELOPPES.LIBERER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/envelopes/:id/release","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.ENVELOPPES.REPRENDRE': {"demande":"CHUB.FINANCEMENT.ENVELOPPES.REPRENDRE","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/envelopes/:id/resume","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.ENVELOPPES.CLOTURER': {"demande":"CHUB.FINANCEMENT.ENVELOPPES.CLOTURER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/envelopes/:id/close","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.DEMANDES.CREER': {"demande":"CHUB.FINANCEMENT.DEMANDES.CREER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/envelopes/:id/requests","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.DEMANDES.DECIDER': {"demande":"CHUB.FINANCEMENT.DEMANDES.DECIDER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/requests/:id/decide","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.DEPASSEMENTS.CREER': {"demande":"CHUB.FINANCEMENT.DEPASSEMENTS.CREER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/envelopes/:id/overruns","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.DEPASSEMENTS.DECIDER': {"demande":"CHUB.FINANCEMENT.DEPASSEMENTS.DECIDER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/overruns/:id/decide","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.DEPASSEMENTS.FACTURER': {"demande":"CHUB.FINANCEMENT.DEPASSEMENTS.FACTURER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/overruns/bill","paramsChemin":[],"parametresFixes":null},
  'CHUB.FINANCEMENT.RETOURS.CONFIGURER': {"demande":"CHUB.FINANCEMENT.RETOURS.CONFIGURER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/financement/envelopes/:id/returns","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCEMENT.RETOURS.DECLENCHER': {"demande":"CHUB.FINANCEMENT.RETOURS.DECLENCHER","domaine":"financement","acteur":"financement","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/financement/returns/:id/trigger","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.BUDGET.MW.BUDGETS.LISTER': {"demande":"CHUB.BUDGET.MW.BUDGETS.LISTER","domaine":"budget-mw","acteur":"budget","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/budget/budgets","paramsChemin":[],"parametresFixes":null},
  'CHUB.BUDGET.MW.BUDGETS.DETAIL.LIRE': {"demande":"CHUB.BUDGET.MW.BUDGETS.DETAIL.LIRE","domaine":"budget-mw","acteur":"budget","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/budget/budgets/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.BUDGET.MW.POSTES.LISTER': {"demande":"CHUB.BUDGET.MW.POSTES.LISTER","domaine":"budget-mw","acteur":"budget","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/budget/cost-centers","paramsChemin":[],"parametresFixes":null},
  'CHUB.BUDGET.MW.POSTES.CREER': {"demande":"CHUB.BUDGET.MW.POSTES.CREER","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/budget/cost-centers","paramsChemin":[],"parametresFixes":null},
  'CHUB.BUDGET.MW.OPERATIONS.CREER': {"demande":"CHUB.BUDGET.MW.OPERATIONS.CREER","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/budget/operations","paramsChemin":[],"parametresFixes":null},
  'CHUB.BUDGET.MW.OPERATIONS.MODIFIER': {"demande":"CHUB.BUDGET.MW.OPERATIONS.MODIFIER","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/budget/operations/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.BUDGET.MW.OPERATIONS.REGLER': {"demande":"CHUB.BUDGET.MW.OPERATIONS.REGLER","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/budget/operations/:id/realize","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.BUDGET.MW.OPERATIONS.ANNULER_REGLEMENT': {"demande":"CHUB.BUDGET.MW.OPERATIONS.ANNULER_REGLEMENT","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/budget/operations/:id/cancel-realization","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.BUDGET.MW.OPERATIONS.ANNULER': {"demande":"CHUB.BUDGET.MW.OPERATIONS.ANNULER","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/budget/operations/:id/cancel","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.BUDGET.MW.RECURRENCES.LISTER': {"demande":"CHUB.BUDGET.MW.RECURRENCES.LISTER","domaine":"budget-mw","acteur":"budget","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/budget/recurrences","paramsChemin":[],"parametresFixes":null},
  'CHUB.BUDGET.MW.RECURRENCES.CREER': {"demande":"CHUB.BUDGET.MW.RECURRENCES.CREER","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/budget/recurrences","paramsChemin":[],"parametresFixes":null},
  'CHUB.BUDGET.MW.RECURRENCES.MODIFIER': {"demande":"CHUB.BUDGET.MW.RECURRENCES.MODIFIER","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/budget/recurrences/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.BUDGET.MW.RECURRENCES.REGLER_ECHEANCE': {"demande":"CHUB.BUDGET.MW.RECURRENCES.REGLER_ECHEANCE","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/budget/recurrences/:id/settle","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.BUDGET.MW.PLAFONDS.DEFINIR': {"demande":"CHUB.BUDGET.MW.PLAFONDS.DEFINIR","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/budget/budgets/:id/caps","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.BUDGET.MW.CATEGORIES.LISTER': {"demande":"CHUB.BUDGET.MW.CATEGORIES.LISTER","domaine":"budget-mw","acteur":"budget","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/budget/categories","paramsChemin":[],"parametresFixes":null},
  'CHUB.BUDGET.MW.CATEGORIES.CREER': {"demande":"CHUB.BUDGET.MW.CATEGORIES.CREER","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/budget/categories","paramsChemin":[],"parametresFixes":null},
  'CHUB.BUDGET.MW.CATEGORIES.MODIFIER': {"demande":"CHUB.BUDGET.MW.CATEGORIES.MODIFIER","domaine":"budget-mw","acteur":"budget","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/budget/categories/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PATRIMOINE.MW.LISTER': {"demande":"CHUB.PATRIMOINE.MW.LISTER","domaine":"patrimoine-mw","acteur":"patrimoine","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/patrimoine","paramsChemin":[],"parametresFixes":null},
  'CHUB.PATRIMOINE.MW.MODIFIER': {"demande":"CHUB.PATRIMOINE.MW.MODIFIER","domaine":"patrimoine-mw","acteur":"patrimoine","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/patrimoine/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.AA.CATALOGUE.LIRE': {"demande":"CHUB.AA.CATALOGUE.LIRE","domaine":"applications","acteur":"applications","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/aa","paramsChemin":[],"parametresFixes":null},
  'CHUB.AA.REGLAGES.LIRE': {"demande":"CHUB.AA.REGLAGES.LIRE","domaine":"applications","acteur":"applications","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/reglages/applications","paramsChemin":[],"parametresFixes":null},
  'CHUB.AA.CALCULS.SIMULER': {"demande":"CHUB.AA.CALCULS.SIMULER","domaine":"applications","acteur":"applications","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/aa/:app/calculs","paramsChemin":["app"],"parametresFixes":null},
  'CHUB.AA.INSTANCIER': {"demande":"CHUB.AA.INSTANCIER","domaine":"applications","acteur":"applications","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":true,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/aa/:app/instanciation","paramsChemin":["app"],"parametresFixes":null},
  'CHUB.AA.COLLECTION.LISTER': {"demande":"CHUB.AA.COLLECTION.LISTER","domaine":"applications","acteur":"applications","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/aa/:app/:collection","paramsChemin":["app","collection"],"parametresFixes":null},
  'CHUB.AA.COLLECTION.CREER': {"demande":"CHUB.AA.COLLECTION.CREER","domaine":"applications","acteur":"applications","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/aa/:app/:collection","paramsChemin":["app","collection"],"parametresFixes":null},
  'CHUB.AA.COLLECTION.DETAIL.LIRE': {"demande":"CHUB.AA.COLLECTION.DETAIL.LIRE","domaine":"applications","acteur":"applications","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/aa/:app/:collection/:id","paramsChemin":["app","collection","id"],"parametresFixes":null},
  'CHUB.AA.COLLECTION.MODIFIER': {"demande":"CHUB.AA.COLLECTION.MODIFIER","domaine":"applications","acteur":"applications","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/aa/:app/:collection/:id","paramsChemin":["app","collection","id"],"parametresFixes":null},
  'CHUB.COMPOSITION.PREPARATION.LIRE': {"demande":"CHUB.COMPOSITION.PREPARATION.LIRE","domaine":"composition","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/preparation","paramsChemin":[],"parametresFixes":null},
  'CHUB.COMPOSITION.PREPARER': {"demande":"CHUB.COMPOSITION.PREPARER","domaine":"composition","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/prepare","paramsChemin":[],"parametresFixes":null},
  'CHUB.DEMARRAGE.PROFIL.LIRE': {"demande":"CHUB.DEMARRAGE.PROFIL.LIRE","domaine":"composition","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/setup","paramsChemin":[],"parametresFixes":null},
  'CHUB.DEMARRAGE.EXECUTER': {"demande":"CHUB.DEMARRAGE.EXECUTER","domaine":"composition","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/setup","paramsChemin":[],"parametresFixes":null},
  'CHUB.CYCLE.HORLOGE.LIRE': {"demande":"CHUB.CYCLE.HORLOGE.LIRE","domaine":"cycle","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/cycle/clock","paramsChemin":[],"parametresFixes":null},
  'CHUB.CYCLE.OUVRIR': {"demande":"CHUB.CYCLE.OUVRIR","domaine":"cycle","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":true,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/cycle/open","paramsChemin":[],"parametresFixes":null},
  'CHUB.CYCLE.CONFIGURER': {"demande":"CHUB.CYCLE.CONFIGURER","domaine":"cycle","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/cycle","paramsChemin":[],"parametresFixes":null},
  'CHUB.CYCLE.PERIODES.LISTER': {"demande":"CHUB.CYCLE.PERIODES.LISTER","domaine":"cycle","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/periods","paramsChemin":[],"parametresFixes":null},
  'CHUB.CYCLE.PERIODE_PAR_DATE.LIRE': {"demande":"CHUB.CYCLE.PERIODE_PAR_DATE.LIRE","domaine":"cycle","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/periods/by-date","paramsChemin":[],"parametresFixes":null},
  'CHUB.PILOTAGE.TABLEAU_BORD.LIRE': {"demande":"CHUB.PILOTAGE.TABLEAU_BORD.LIRE","domaine":"pilotage","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/dashboard","paramsChemin":[],"parametresFixes":null},
  'CHUB.PILOTAGE.SYNTHESE.LIRE': {"demande":"CHUB.PILOTAGE.SYNTHESE.LIRE","domaine":"pilotage","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/summary","paramsChemin":[],"parametresFixes":null},
  'CHUB.PILOTAGE.CHIFFRE.LIRE': {"demande":"CHUB.PILOTAGE.CHIFFRE.LIRE","domaine":"pilotage","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/figures/:key","paramsChemin":["key"],"parametresFixes":null},
  'CHUB.PILOTAGE.GESTION_VIE.LIRE': {"demande":"CHUB.PILOTAGE.GESTION_VIE.LIRE","domaine":"pilotage","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/life-management","paramsChemin":[],"parametresFixes":null},
  'CHUB.PILOTAGE.METEO.LIRE': {"demande":"CHUB.PILOTAGE.METEO.LIRE","domaine":"pilotage","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/meteo","paramsChemin":[],"parametresFixes":null},
  'CHUB.PILOTAGE.DIRECTIVES.LIRE': {"demande":"CHUB.PILOTAGE.DIRECTIVES.LIRE","domaine":"pilotage","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/directives","paramsChemin":[],"parametresFixes":null},
  'CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE': {"demande":"CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE","domaine":"pilotage","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/financial-outlook","paramsChemin":[],"parametresFixes":null},
  'CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE': {"demande":"CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE","domaine":"pilotage","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/impact","paramsChemin":[],"parametresFixes":null},
  'CHUB.MOUVEMENTS.REGISTRE.LIRE': {"demande":"CHUB.MOUVEMENTS.REGISTRE.LIRE","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/register","paramsChemin":[],"parametresFixes":null},
  'CHUB.MOUVEMENTS.LIGNE.DETAIL': {"demande":"CHUB.MOUVEMENTS.LIGNE.DETAIL","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/lines/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.MOUVEMENTS.REVENUS.LIRE': {"demande":"CHUB.MOUVEMENTS.REVENUS.LIRE","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/incomes","paramsChemin":[],"parametresFixes":null},
  'CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE': {"demande":"CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/due","paramsChemin":[],"parametresFixes":null},
  'CHUB.BUDGET.TYPE.LIRE': {"demande":"CHUB.BUDGET.TYPE.LIRE","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/budget-type","paramsChemin":[],"parametresFixes":null},
  'CHUB.BUDGET.RECURRENCES.LISTER': {"demande":"CHUB.BUDGET.RECURRENCES.LISTER","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/recurrences","paramsChemin":[],"parametresFixes":null},
  'CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE': {"demande":"CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/project-flows","paramsChemin":[],"parametresFixes":null},
  'CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE': {"demande":"CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/reglements-par-cycle","paramsChemin":[],"parametresFixes":null},
  'CHUB.MOUVEMENTS.HISTORIQUE.LIRE': {"demande":"CHUB.MOUVEMENTS.HISTORIQUE.LIRE","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/history","paramsChemin":[],"parametresFixes":null},
  'CHUB.MOUVEMENTS.APERCU.SIMULER': {"demande":"CHUB.MOUVEMENTS.APERCU.SIMULER","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/operations/preview","paramsChemin":[],"parametresFixes":null},
  'CHUB.MOUVEMENTS.IMPORT.APERCEVOIR': {"demande":"CHUB.MOUVEMENTS.IMPORT.APERCEVOIR","domaine":"mouvements","acteur":"mon-projet-de-vie","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/operations/import/preview","paramsChemin":[],"parametresFixes":null},
  'CHUB.ENTREE.CREER': {"demande":"CHUB.ENTREE.CREER","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/operations","paramsChemin":[],"parametresFixes":null},
  'CHUB.MOUVEMENTS.IMPORT.EXECUTER': {"demande":"CHUB.MOUVEMENTS.IMPORT.EXECUTER","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/operations/import","paramsChemin":[],"parametresFixes":null},
  'CHUB.OPERATION.MODIFIER': {"demande":"CHUB.OPERATION.MODIFIER","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/operations/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.OPERATION.REGLER': {"demande":"CHUB.OPERATION.REGLER","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/operations/:id/realize","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.OPERATION.ANNULER_REGLEMENT': {"demande":"CHUB.OPERATION.ANNULER_REGLEMENT","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/operations/:id/cancel-realization","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.OPERATION.ANNULER': {"demande":"CHUB.OPERATION.ANNULER","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/operations/:id/cancel","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.RECURRENCE.MODIFIER': {"demande":"CHUB.RECURRENCE.MODIFIER","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/recurrences/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.RECURRENCE.REGLER_ECHEANCE': {"demande":"CHUB.RECURRENCE.REGLER_ECHEANCE","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/recurrences/:id/settle","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.RECURRENCE.ECARTER_ECHEANCE': {"demande":"CHUB.RECURRENCE.ECARTER_ECHEANCE","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/recurrences/:id/skip","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.RECURRENCE.RETABLIR_ECHEANCE': {"demande":"CHUB.RECURRENCE.RETABLIR_ECHEANCE","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/recurrences/:id/restore","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.RECURRENCE.ANNULER': {"demande":"CHUB.RECURRENCE.ANNULER","domaine":"operations","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/recurrences/:id/cancel","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.POSTES.CATALOGUE.LIRE': {"demande":"CHUB.POSTES.CATALOGUE.LIRE","domaine":"postes","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/cost-centers","paramsChemin":[],"parametresFixes":null},
  'CHUB.POSTES.CREER': {"demande":"CHUB.POSTES.CREER","domaine":"postes","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/cost-centers","paramsChemin":[],"parametresFixes":null},
  'CHUB.POSTES.SYNTHESE.LIRE': {"demande":"CHUB.POSTES.SYNTHESE.LIRE","domaine":"postes","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/centers","paramsChemin":[],"parametresFixes":null},
  'CHUB.POSTES.DETAIL.LIRE': {"demande":"CHUB.POSTES.DETAIL.LIRE","domaine":"postes","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/centers/:ref","paramsChemin":["ref"],"parametresFixes":null},
  'CHUB.PLAFONDS.LIRE': {"demande":"CHUB.PLAFONDS.LIRE","domaine":"postes","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/spending-caps","paramsChemin":[],"parametresFixes":null},
  'CHUB.PLAFONDS.REVUE.LIRE': {"demande":"CHUB.PLAFONDS.REVUE.LIRE","domaine":"postes","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/caps-review","paramsChemin":[],"parametresFixes":null},
  'CHUB.PLAFONDS.APERCU.SIMULER': {"demande":"CHUB.PLAFONDS.APERCU.SIMULER","domaine":"postes","acteur":"mon-projet-de-vie","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/caps/preview","paramsChemin":[],"parametresFixes":null},
  'CHUB.PLAFONDS.DEFINIR': {"demande":"CHUB.PLAFONDS.DEFINIR","domaine":"postes","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/caps","paramsChemin":[],"parametresFixes":null},
  'CHUB.CLOTURE.PARCOURS.LIRE': {"demande":"CHUB.CLOTURE.PARCOURS.LIRE","domaine":"cloture","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/closing","paramsChemin":[],"parametresFixes":null},
  'CHUB.CLOTURE.RESUME_CADRE.LIRE': {"demande":"CHUB.CLOTURE.RESUME_CADRE.LIRE","domaine":"cloture","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/closing/brief","paramsChemin":[],"parametresFixes":null},
  'CHUB.CLOTURE.DECIDER': {"demande":"CHUB.CLOTURE.DECIDER","domaine":"cloture","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/closing/decisions","paramsChemin":[],"parametresFixes":null},
  'CHUB.CLOTURE.FINALISER': {"demande":"CHUB.CLOTURE.FINALISER","domaine":"cloture","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/closing/finalize","paramsChemin":[],"parametresFixes":null},
  'CHUB.CLOTURE.APERCU.LIRE': {"demande":"CHUB.CLOTURE.APERCU.LIRE","domaine":"cloture","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/closures/preview","paramsChemin":[],"parametresFixes":null},
  'CHUB.CLOTURES.LISTER': {"demande":"CHUB.CLOTURES.LISTER","domaine":"cloture","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/closures","paramsChemin":[],"parametresFixes":null},
  'CHUB.CLOTURE.DIRECTE.EXECUTER': {"demande":"CHUB.CLOTURE.DIRECTE.EXECUTER","domaine":"cloture","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/closures","paramsChemin":[],"parametresFixes":null},
  'CHUB.BILANS.LISTER': {"demande":"CHUB.BILANS.LISTER","domaine":"cloture","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/bilans","paramsChemin":[],"parametresFixes":null},
  'CHUB.BILANS.DETAIL.LIRE': {"demande":"CHUB.BILANS.DETAIL.LIRE","domaine":"cloture","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/bilans/:periodKey","paramsChemin":["periodKey"],"parametresFixes":null},
  'CHUB.PATRIMOINE.MODIFIER': {"demande":"CHUB.PATRIMOINE.MODIFIER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/patrimoine","paramsChemin":[],"parametresFixes":null},
  'CHUB.PATRIMOINE.DETAIL.LIRE': {"demande":"CHUB.PATRIMOINE.DETAIL.LIRE","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/patrimoine/detail","paramsChemin":[],"parametresFixes":null},
  'CHUB.PATRIMOINE.ACTIFS.LISTER': {"demande":"CHUB.PATRIMOINE.ACTIFS.LISTER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/patrimoine/assets","paramsChemin":[],"parametresFixes":null},
  'CHUB.PATRIMOINE.ACTIFS.LIRE': {"demande":"CHUB.PATRIMOINE.ACTIFS.LIRE","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/patrimoine/assets/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PATRIMOINE.ACTIFS.CREER': {"demande":"CHUB.PATRIMOINE.ACTIFS.CREER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/patrimoine/assets","paramsChemin":[],"parametresFixes":null},
  'CHUB.PATRIMOINE.ACTIFS.MODIFIER': {"demande":"CHUB.PATRIMOINE.ACTIFS.MODIFIER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/patrimoine/assets/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PATRIMOINE.ACTIFS.REEVALUER': {"demande":"CHUB.PATRIMOINE.ACTIFS.REEVALUER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/patrimoine/assets/:id/revalue","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PATRIMOINE.ACTIFS.CEDER': {"demande":"CHUB.PATRIMOINE.ACTIFS.CEDER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/patrimoine/assets/:id/dispose","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.VISION.MODIFIER': {"demande":"CHUB.VISION.MODIFIER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/vision","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROJECTION.CALCULER': {"demande":"CHUB.PROJECTION.CALCULER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/projection","paramsChemin":[],"parametresFixes":null},
  'CHUB.OBJECTIFS.PROVISIONS.LIRE': {"demande":"CHUB.OBJECTIFS.PROVISIONS.LIRE","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/events","paramsChemin":[],"parametresFixes":null},
  'CHUB.OBJECTIFS.LISTER': {"demande":"CHUB.OBJECTIFS.LISTER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/goals","paramsChemin":[],"parametresFixes":null},
  'CHUB.OBJECTIFS.CREER': {"demande":"CHUB.OBJECTIFS.CREER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/goals","paramsChemin":[],"parametresFixes":null},
  'CHUB.OBJECTIFS.MODIFIER': {"demande":"CHUB.OBJECTIFS.MODIFIER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/goals/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.OBJECTIFS.SUPPRIMER': {"demande":"CHUB.OBJECTIFS.SUPPRIMER","domaine":"patrimoine","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/goals/:id/remove","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PROJETS.VUE_ENSEMBLE.LIRE': {"demande":"CHUB.PROJETS.VUE_ENSEMBLE.LIRE","domaine":"projets","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/projects","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROJETS.CREER': {"demande":"CHUB.PROJETS.CREER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/projects","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROJETS.ADOPTER_NOYAU': {"demande":"CHUB.PROJETS.ADOPTER_NOYAU","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/projects/adopt","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROJETS.DETAIL.LIRE': {"demande":"CHUB.PROJETS.DETAIL.LIRE","domaine":"projets","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/projects/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PROJETS.BRANCHES_VIE.LISTER': {"demande":"CHUB.PROJETS.BRANCHES_VIE.LISTER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/life-projects","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROJETS.BRANCHE_VIE.CREER': {"demande":"CHUB.PROJETS.BRANCHE_VIE.CREER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/life-projects","paramsChemin":[],"parametresFixes":null},
  'CHUB.TACHES.VUE_ENSEMBLE.LIRE': {"demande":"CHUB.TACHES.VUE_ENSEMBLE.LIRE","domaine":"projets","acteur":"mon-projet-de-vie","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/mon-projet-de-vie/tasks","paramsChemin":[],"parametresFixes":null},
  'CHUB.TACHES.CREER': {"demande":"CHUB.TACHES.CREER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/tasks","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROJET.ENVELOPPE.ALLOUER': {"demande":"CHUB.PROJET.ENVELOPPE.ALLOUER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/project-budgets/:id/allocation","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PROJET.REGLES_COUT.MODIFIER': {"demande":"CHUB.PROJET.REGLES_COUT.MODIFIER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/project-budgets/:id/task-cost","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.TACHE.PART.DEFINIR': {"demande":"CHUB.TACHE.PART.DEFINIR","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/project-budgets/:id/shares/:taskId","paramsChemin":["id","taskId"],"parametresFixes":null},
  'CHUB.TACHE.PART.LIBERER': {"demande":"CHUB.TACHE.PART.LIBERER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/project-budgets/:id/shares/:taskId/release","paramsChemin":["id","taskId"],"parametresFixes":null},
  'CHUB.TACHE.RETOUR.CONFIGURER': {"demande":"CHUB.TACHE.RETOUR.CONFIGURER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/mon-projet-de-vie/project-budgets/:id/returns/:taskId","paramsChemin":["id","taskId"],"parametresFixes":null},
  'CHUB.TACHE.BUDGET.DEMANDER': {"demande":"CHUB.TACHE.BUDGET.DEMANDER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/project-budgets/:id/requests/:taskId","paramsChemin":["id","taskId"],"parametresFixes":null},
  'CHUB.TACHE.BUDGET.DECIDER': {"demande":"CHUB.TACHE.BUDGET.DECIDER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/task-budget-requests/:id/decision","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PROJET.DEPASSEMENT.DEMANDER': {"demande":"CHUB.PROJET.DEPASSEMENT.DEMANDER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/project-budgets/:id/overruns","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PROJET.DEPASSEMENT.DECIDER': {"demande":"CHUB.PROJET.DEPASSEMENT.DECIDER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/overruns/:id/decision","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PROJET.DEPASSEMENTS.FACTURER': {"demande":"CHUB.PROJET.DEPASSEMENTS.FACTURER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/overruns/bill","paramsChemin":[],"parametresFixes":null},
  'CHUB.PROJET.ABANDONNER': {"demande":"CHUB.PROJET.ABANDONNER","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/project-budgets/:id/abandon","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PROJET.REPRENDRE': {"demande":"CHUB.PROJET.REPRENDRE","domaine":"projets","acteur":"mon-projet-de-vie","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/mon-projet-de-vie/project-budgets/:id/resume","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.FOYER.LIRE': {"demande":"CHUB.FAMILLE.FOYER.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.FOYER.CREER': {"demande":"CHUB.FAMILLE.FOYER.CREER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/foyer","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.FOYER.CONFIGURER': {"demande":"CHUB.FAMILLE.FOYER.CONFIGURER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/foyer","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.MEMBRES.LIRE': {"demande":"CHUB.FAMILLE.MEMBRES.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/membres","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.MEMBRES.INVITER': {"demande":"CHUB.FAMILLE.MEMBRES.INVITER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/membres","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.MEMBRES.REJOINDRE': {"demande":"CHUB.FAMILLE.MEMBRES.REJOINDRE","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":true,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/membres/rejoindre","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.MEMBRES.MODIFIER': {"demande":"CHUB.FAMILLE.MEMBRES.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/membres/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.CLES.CONFIGURER': {"demande":"CHUB.FAMILLE.CLES.CONFIGURER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/cles","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.COCKPIT.LIRE': {"demande":"CHUB.FAMILLE.COCKPIT.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/cockpit","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.BUDGET.LIRE': {"demande":"CHUB.FAMILLE.BUDGET.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/budget","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.POSTES.CREER': {"demande":"CHUB.FAMILLE.POSTES.CREER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/postes","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.POSTES.MODIFIER': {"demande":"CHUB.FAMILLE.POSTES.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/postes/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.POSTES.EXPLIQUER': {"demande":"CHUB.FAMILLE.POSTES.EXPLIQUER","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/postes/:id/explication","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.SERIES.CREER': {"demande":"CHUB.FAMILLE.SERIES.CREER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/series","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.SERIES.MODIFIER': {"demande":"CHUB.FAMILLE.SERIES.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/series/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.SERIES.ARRETER': {"demande":"CHUB.FAMILLE.SERIES.ARRETER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/series/:id/arret","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.MOUVEMENTS.LISTER': {"demande":"CHUB.FAMILLE.MOUVEMENTS.LISTER","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/mouvements","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.MOUVEMENTS.CREER': {"demande":"CHUB.FAMILLE.MOUVEMENTS.CREER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/mouvements","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.MOUVEMENTS.APERCEVOIR': {"demande":"CHUB.FAMILLE.MOUVEMENTS.APERCEVOIR","domaine":"famille","acteur":"famille","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/mouvements/apercu","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.MOUVEMENTS.FICHE.LIRE': {"demande":"CHUB.FAMILLE.MOUVEMENTS.FICHE.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/mouvements/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.MOUVEMENTS.MODIFIER': {"demande":"CHUB.FAMILLE.MOUVEMENTS.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/mouvements/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.MOUVEMENTS.REGLER': {"demande":"CHUB.FAMILLE.MOUVEMENTS.REGLER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/mouvements/:id/reglement","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.MOUVEMENTS.ANNULER_REGLEMENT': {"demande":"CHUB.FAMILLE.MOUVEMENTS.ANNULER_REGLEMENT","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/mouvements/:id/annulation-reglement","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.MOUVEMENTS.ECARTER': {"demande":"CHUB.FAMILLE.MOUVEMENTS.ECARTER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/mouvements/:id/ecart","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.MOUVEMENTS.RETABLIR': {"demande":"CHUB.FAMILLE.MOUVEMENTS.RETABLIR","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/mouvements/:id/retablissement","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.MOUVEMENTS.JOINDRE': {"demande":"CHUB.FAMILLE.MOUVEMENTS.JOINDRE","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/mouvements/:id/pieces","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.RECAPITULATIF.LIRE': {"demande":"CHUB.FAMILLE.RECAPITULATIF.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/recapitulatif","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.RECAPITULATIF.EXPORTER_HTML': {"demande":"CHUB.FAMILLE.RECAPITULATIF.EXPORTER_HTML","domaine":"famille","acteur":"famille","effet":"telechargement","transport":"telechargement","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/recapitulatif/export.html","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.RECAPITULATIF.EXPORTER_MARKDOWN': {"demande":"CHUB.FAMILLE.RECAPITULATIF.EXPORTER_MARKDOWN","domaine":"famille","acteur":"famille","effet":"telechargement","transport":"telechargement","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/recapitulatif/export.md","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.RECAPITULATIF.EXPORTER_CSV': {"demande":"CHUB.FAMILLE.RECAPITULATIF.EXPORTER_CSV","domaine":"famille","acteur":"famille","effet":"telechargement","transport":"telechargement","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/recapitulatif/export.csv","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PHOTOS.LISTER': {"demande":"CHUB.FAMILLE.PHOTOS.LISTER","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/photos","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PHOTOS.COMPARER': {"demande":"CHUB.FAMILLE.PHOTOS.COMPARER","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/photos/comparaison","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PHOTOS.PRENDRE': {"demande":"CHUB.FAMILLE.PHOTOS.PRENDRE","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/photos","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PHOTOS.APERCEVOIR': {"demande":"CHUB.FAMILLE.PHOTOS.APERCEVOIR","domaine":"famille","acteur":"famille","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/photos/apercu","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PROJETS.LISTER': {"demande":"CHUB.FAMILLE.PROJETS.LISTER","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/projets","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PROJETS.LIRE': {"demande":"CHUB.FAMILLE.PROJETS.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/projets/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.PROJETS.EXPORTER_MARKDOWN': {"demande":"CHUB.FAMILLE.PROJETS.EXPORTER_MARKDOWN","domaine":"famille","acteur":"famille","effet":"telechargement","transport":"telechargement","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/projets/:id/export.md","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.PROJETS.CREER': {"demande":"CHUB.FAMILLE.PROJETS.CREER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/projets","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PROJETS.MODIFIER': {"demande":"CHUB.FAMILLE.PROJETS.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/projets/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.PROJETS.STATUER': {"demande":"CHUB.FAMILLE.PROJETS.STATUER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/projets/:id/statut","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.LOTS.CREER': {"demande":"CHUB.FAMILLE.LOTS.CREER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/projets/:id/lots","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.LOTS.MODIFIER': {"demande":"CHUB.FAMILLE.LOTS.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/lots/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.JALONS.LISTER': {"demande":"CHUB.FAMILLE.JALONS.LISTER","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/jalons","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.JALONS.CREER': {"demande":"CHUB.FAMILLE.JALONS.CREER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/projets/:id/jalons","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.JALONS.MODIFIER': {"demande":"CHUB.FAMILLE.JALONS.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/jalons/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.DEPASSEMENTS.DEMANDER': {"demande":"CHUB.FAMILLE.DEPASSEMENTS.DEMANDER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/projets/:id/depassements","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.DEPASSEMENTS.DECIDER': {"demande":"CHUB.FAMILLE.DEPASSEMENTS.DECIDER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/depassements/:id/decision","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.SUJETS.LISTER': {"demande":"CHUB.FAMILLE.SUJETS.LISTER","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/sujets","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.SUJETS.CREER': {"demande":"CHUB.FAMILLE.SUJETS.CREER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/projets/:id/sujets","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.SUJETS.MODIFIER': {"demande":"CHUB.FAMILLE.SUJETS.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/sujets/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.SUJETS.RELANCER': {"demande":"CHUB.FAMILLE.SUJETS.RELANCER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/sujets/:id/relance","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.SUJETS.APERCEVOIR': {"demande":"CHUB.FAMILLE.SUJETS.APERCEVOIR","domaine":"famille","acteur":"famille","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/sujets/:id/apercu","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.SUJETS.CLORE': {"demande":"CHUB.FAMILLE.SUJETS.CLORE","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/sujets/:id/cloture","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.OPTIONS.PROPOSER': {"demande":"CHUB.FAMILLE.OPTIONS.PROPOSER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/sujets/:id/options","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.OPTIONS.MODIFIER': {"demande":"CHUB.FAMILLE.OPTIONS.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/options/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.AVIS.DONNER': {"demande":"CHUB.FAMILLE.AVIS.DONNER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/options/:id/avis","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.VOTES.EXPRIMER': {"demande":"CHUB.FAMILLE.VOTES.EXPRIMER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/sujets/:id/votes","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.CLOTURE.LIRE': {"demande":"CHUB.FAMILLE.CLOTURE.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/cloture","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.CLOTURE.VALIDER': {"demande":"CHUB.FAMILLE.CLOTURE.VALIDER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/cloture","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.BILANS.LIRE': {"demande":"CHUB.FAMILLE.BILANS.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/bilans","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PATRIMOINE.LIRE': {"demande":"CHUB.FAMILLE.PATRIMOINE.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/patrimoine","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PATRIMOINE.MOUVEMENTER': {"demande":"CHUB.FAMILLE.PATRIMOINE.MOUVEMENTER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/patrimoine/mouvements","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PATRIMOINE.APERCEVOIR': {"demande":"CHUB.FAMILLE.PATRIMOINE.APERCEVOIR","domaine":"famille","acteur":"famille","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/patrimoine/apercu","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.PATRIMOINE.SIMULER': {"demande":"CHUB.FAMILLE.PATRIMOINE.SIMULER","domaine":"famille","acteur":"famille","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/patrimoine/simulation","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.ACTIFS.CREER': {"demande":"CHUB.FAMILLE.ACTIFS.CREER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/patrimoine/actifs","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.ACTIFS.MODIFIER': {"demande":"CHUB.FAMILLE.ACTIFS.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/patrimoine/actifs/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.ACTIFS.REEVALUER': {"demande":"CHUB.FAMILLE.ACTIFS.REEVALUER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/patrimoine/actifs/:id/reevaluation","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.ACTIFS.CEDER': {"demande":"CHUB.FAMILLE.ACTIFS.CEDER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/patrimoine/actifs/:id/cession","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.OBJECTIFS.CREER': {"demande":"CHUB.FAMILLE.OBJECTIFS.CREER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/objectifs","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.OBJECTIFS.APERCEVOIR': {"demande":"CHUB.FAMILLE.OBJECTIFS.APERCEVOIR","domaine":"famille","acteur":"famille","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"POST","route":"/api/famille/objectifs/apercu","paramsChemin":[],"parametresFixes":null},
  'CHUB.FAMILLE.OBJECTIFS.MODIFIER': {"demande":"CHUB.FAMILLE.OBJECTIFS.MODIFIER","domaine":"famille","acteur":"famille","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":false,"methode":"PUT","route":"/api/famille/objectifs/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FAMILLE.CALENDRIER.LIRE': {"demande":"CHUB.FAMILLE.CALENDRIER.LIRE","domaine":"famille","acteur":"famille","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/famille/calendrier","paramsChemin":[],"parametresFixes":null},
  'CHUB.FINANCER.MOTEUR.LIRE': {"demande":"CHUB.FINANCER.MOTEUR.LIRE","domaine":"financer","acteur":"financer","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/financer/moteur","paramsChemin":[],"parametresFixes":null},
  'CHUB.FINANCER.REGLES.LIRE': {"demande":"CHUB.FINANCER.REGLES.LIRE","domaine":"financer","acteur":"financer","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":false,"methode":"GET","route":"/api/financer/regles","paramsChemin":[],"parametresFixes":null},
  'CHUB.FINANCER.ENVELOPPES.LISTER': {"demande":"CHUB.FINANCER.ENVELOPPES.LISTER","domaine":"financer","acteur":"financer","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/financer/enveloppes","paramsChemin":[],"parametresFixes":null},
  'CHUB.FINANCER.ENVELOPPES.LIRE': {"demande":"CHUB.FINANCER.ENVELOPPES.LIRE","domaine":"financer","acteur":"financer","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/financer/enveloppes/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCER.ENVELOPPES.APERCU_ABANDON': {"demande":"CHUB.FINANCER.ENVELOPPES.APERCU_ABANDON","domaine":"financer","acteur":"financer","effet":"apercu","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/financer/enveloppes/:id/apercu-abandon","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCER.ENVELOPPES.LIBERER': {"demande":"CHUB.FINANCER.ENVELOPPES.LIBERER","domaine":"financer","acteur":"financer","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/financer/enveloppes/:id/liberer","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCER.ENVELOPPES.REPRENDRE': {"demande":"CHUB.FINANCER.ENVELOPPES.REPRENDRE","domaine":"financer","acteur":"financer","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/financer/enveloppes/:id/reprendre","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCER.ENVELOPPES.CLOTURER': {"demande":"CHUB.FINANCER.ENVELOPPES.CLOTURER","domaine":"financer","acteur":"financer","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/financer/enveloppes/:id/cloturer","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCER.DEPASSEMENTS.ARBITRER': {"demande":"CHUB.FINANCER.DEPASSEMENTS.ARBITRER","domaine":"financer","acteur":"financer","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/financer/depassements/:id/arbitrer","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCER.DEPASSEMENTS.FACTURER': {"demande":"CHUB.FINANCER.DEPASSEMENTS.FACTURER","domaine":"financer","acteur":"financer","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/financer/depassements/facturer","paramsChemin":[],"parametresFixes":null},
  'CHUB.FINANCER.DEMANDES.ARBITRER': {"demande":"CHUB.FINANCER.DEMANDES.ARBITRER","domaine":"financer","acteur":"financer","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/financer/demandes/:id/arbitrer","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.FINANCER.RETOURS.DECLENCHER': {"demande":"CHUB.FINANCER.RETOURS.DECLENCHER","domaine":"financer","acteur":"financer","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/financer/retours/:id/declencher","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.COCKPIT.LIRE': {"demande":"CHUB.PRG.COCKPIT.LIRE","domaine":"programme","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/cockpit","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.EXPLOITATION.INITIALISER': {"demande":"CHUB.PRG.EXPLOITATION.INITIALISER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/initialiser","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.CORPUS.SYNCHRONISER': {"demande":"CHUB.PRG.CORPUS.SYNCHRONISER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/corpus/synchroniser","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.PROGRAMMES.LISTER': {"demande":"CHUB.PRG.PROGRAMMES.LISTER","domaine":"programme","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/programmes","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.PROGRAMMES.CREER': {"demande":"CHUB.PRG.PROGRAMMES.CREER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/programmes","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.FEUILLE_ROUTE.LIRE': {"demande":"CHUB.PRG.FEUILLE_ROUTE.LIRE","domaine":"programme","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/feuille-route","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.CHANTIERS.CREER': {"demande":"CHUB.PRG.CHANTIERS.CREER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/chantiers","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.PROJETS.LISTER': {"demande":"CHUB.PRG.PROJETS.LISTER","domaine":"programme","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/projets","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.PROJETS.CREER': {"demande":"CHUB.PRG.PROJETS.CREER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/projets","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.PROJETS.MODIFIER': {"demande":"CHUB.PRG.PROJETS.MODIFIER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":true,"methode":"PUT","route":"/api/programme/projets/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.LIVRABLES.LISTER': {"demande":"CHUB.PRG.LIVRABLES.LISTER","domaine":"programme","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/livrables","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.LIVRABLES.DETAIL.LIRE': {"demande":"CHUB.PRG.LIVRABLES.DETAIL.LIRE","domaine":"programme","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/livrables/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.LIVRABLES.CREER': {"demande":"CHUB.PRG.LIVRABLES.CREER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/livrables","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.LIVRABLES.MODIFIER': {"demande":"CHUB.PRG.LIVRABLES.MODIFIER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":true,"methode":"PUT","route":"/api/programme/livrables/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.SECTIONS.CREER': {"demande":"CHUB.PRG.SECTIONS.CREER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/livrables/:id/sections","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.SECTIONS.MODIFIER': {"demande":"CHUB.PRG.SECTIONS.MODIFIER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":true,"methode":"PUT","route":"/api/programme/sections/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.PREUVES.AJOUTER': {"demande":"CHUB.PRG.PREUVES.AJOUTER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/livrables/:id/preuves","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.PROMOTION.EVALUER': {"demande":"CHUB.PRG.PROMOTION.EVALUER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/livrables/:id/promotion/:criterionCode","paramsChemin":["id","criterionCode"],"parametresFixes":null},
  'CHUB.PRG.AUTO_EVOLUTION.LIRE': {"demande":"CHUB.PRG.AUTO_EVOLUTION.LIRE","domaine":"programme","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/auto-evolution","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.LACUNES.LISTER': {"demande":"CHUB.PRG.LACUNES.LISTER","domaine":"programme","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/lacunes","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.LACUNES.CREER': {"demande":"CHUB.PRG.LACUNES.CREER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/lacunes","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.LACUNES.RESOUDRE': {"demande":"CHUB.PRG.LACUNES.RESOUDRE","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/lacunes/:id/resoudre","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.DECISIONS.LISTER': {"demande":"CHUB.PRG.DECISIONS.LISTER","domaine":"programme","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/decisions","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.DECISIONS.CREER': {"demande":"CHUB.PRG.DECISIONS.CREER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/decisions","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.DECISIONS.ARBITRER': {"demande":"CHUB.PRG.DECISIONS.ARBITRER","domaine":"programme","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/decisions/:id/arbitrer","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.TICKETS.LISTER': {"demande":"CHUB.PRG.TICKETS.LISTER","domaine":"programme-tickets","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/tickets","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.TICKETS.DETAIL.LIRE': {"demande":"CHUB.PRG.TICKETS.DETAIL.LIRE","domaine":"programme-tickets","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/tickets/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.TICKETS.CREER': {"demande":"CHUB.PRG.TICKETS.CREER","domaine":"programme-tickets","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/tickets","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.TICKETS.TRANSITIONNER': {"demande":"CHUB.PRG.TICKETS.TRANSITIONNER","domaine":"programme-tickets","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/tickets/:id/statut","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.TICKETS.COMMENTER': {"demande":"CHUB.PRG.TICKETS.COMMENTER","domaine":"programme-tickets","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/tickets/:id/commentaires","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.TICKETS.CAPITALISER_KB': {"demande":"CHUB.PRG.TICKETS.CAPITALISER_KB","domaine":"programme-tickets","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/tickets/:id/capitaliser-kb","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.KB.LISTER': {"demande":"CHUB.PRG.KB.LISTER","domaine":"programme-kb","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/kb","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.KB.DETAIL.LIRE': {"demande":"CHUB.PRG.KB.DETAIL.LIRE","domaine":"programme-kb","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/kb/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.KB.CREER': {"demande":"CHUB.PRG.KB.CREER","domaine":"programme-kb","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/kb","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.KB.MODIFIER': {"demande":"CHUB.PRG.KB.MODIFIER","domaine":"programme-kb","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":true,"exigeUtilisateur":true,"methode":"PUT","route":"/api/programme/kb/:id","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.KB.EXPORTER': {"demande":"CHUB.PRG.KB.EXPORTER","domaine":"programme-kb","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/kb-export","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.MCO.TACHES.LISTER': {"demande":"CHUB.PRG.MCO.TACHES.LISTER","domaine":"programme-mco","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/mco/taches","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.MCO.TACHES.CREER': {"demande":"CHUB.PRG.MCO.TACHES.CREER","domaine":"programme-mco","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/mco/taches","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.MCO.EXECUTER': {"demande":"CHUB.PRG.MCO.EXECUTER","domaine":"programme-mco","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/mco/taches/:id/executer","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.MCO.EXECUTER_REEL': {"demande":"CHUB.PRG.MCO.EXECUTER_REEL","domaine":"programme-mco","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/mco/taches/:id/executer-reel","paramsChemin":["id"],"parametresFixes":null},
  'CHUB.PRG.SUPERVISION.LIRE': {"demande":"CHUB.PRG.SUPERVISION.LIRE","domaine":"programme-mco","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/supervision","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.SUPERVISION.CAPTURER': {"demande":"CHUB.PRG.SUPERVISION.CAPTURER","domaine":"programme-mco","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/supervision/capturer","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.OUTILS.LISTER': {"demande":"CHUB.PRG.OUTILS.LISTER","domaine":"programme-portail","acteur":"programme","effet":"lecture","transport":"json","publique":false,"idempotence":false,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"GET","route":"/api/programme/outils","paramsChemin":[],"parametresFixes":null},
  'CHUB.PRG.OUTILS.ENREGISTRER': {"demande":"CHUB.PRG.OUTILS.ENREGISTRER","domaine":"programme-portail","acteur":"programme","effet":"mutation","transport":"json","publique":false,"idempotence":true,"idempotenceEtat":false,"revision":false,"exigeUtilisateur":true,"methode":"POST","route":"/api/programme/outils","paramsChemin":[],"parametresFixes":null},
});

/** Retourne vrai si la demande CHUB est une lecture qui exige un profil utilisateur actif. */
export function estDemandeLectureUtilisateur(demande: string | undefined | null): boolean {
  if (!demande) return false;
  const meta = (CHUB_CONTRATS as Record<string, ChubContratMeta | undefined>)[demande];
  return Boolean(meta?.exigeUtilisateur);
}

/** Retourne vrai si la demande CHUB est garantie sans écriture (lecture, aperçu, flux, téléchargement). */
export function estDemandeSansEcritureContrat(demande: string): boolean {
  const meta = (CHUB_CONTRATS as Record<string, ChubContratMeta | undefined>)[demande];
  if (meta) return meta.effet === 'lecture' || meta.effet === 'apercu' || meta.effet === 'flux' || meta.effet === 'telechargement';
  return /\.(LIRE|LISTER|DETAIL|RESOUDRE|CALCULER|SIMULER)$/.test(demande.trim());
}

interface RouteCompilee {
  readonly demande: ChubDemande;
  readonly methode: string;
  readonly params: readonly string[];
  readonly regex: RegExp;
}

const ROUTES_RESOLUBLES: readonly RouteCompilee[] = Object.values(CHUB_CONTRATS)
  .filter((c) => !c.parametresFixes && c.transport === 'json')
  .map((c) => {
    const params: string[] = [];
    const motif = c.route.replace(/:([a-zA-Z0-9_]+)/g, (_m, nom: string) => {
      params.push(nom);
      return '([^/]+)';
    });
    return { demande: c.demande, methode: c.methode, params, regex: new RegExp(`^${motif}$`) };
  });

/**
 * Traduit une cible dynamique `{ method, url }` (ex. replanification déclarative du Calendrier)
 * en demande CHUB canonique + paramètres de chemin/requête, afin que 100 % des appels passent par CHUB.
 */
export function resoudreDemandeDepuisRoute(
  methode: string,
  url: string,
): { demande: ChubDemande; entree: Record<string, string> } | null {
  const m = methode.toUpperCase();
  const [pathname, search = ''] = url.split('?');
  for (const r of ROUTES_RESOLUBLES) {
    if (r.methode !== m) continue;
    const match = r.regex.exec(pathname);
    if (!match) continue;
    const entree: Record<string, string> = {};
    r.params.forEach((nom, i) => {
      entree[nom] = decodeURIComponent(match[i + 1]);
    });
    if (search) {
      for (const [k, v] of new URLSearchParams(search).entries()) {
        if (!(k in entree)) entree[k] = v;
      }
    }
    return { demande: r.demande, entree };
  }
  return null;
}
