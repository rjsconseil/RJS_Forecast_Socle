// Source de vérité unique de la spécification & cartographie de l'Interface V1 de Forge Forecast (`/forge`).
// Consommée à l'identique par :
//   - Le générateur du classeur Excel `01_CARTOGRAPHIE-INTERFACE-V1-FORGE-FORECAST.xlsx` ;
//   - Les chapitres et schémas du document PDF `RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf`.
//
// Continuité stricte des séquences `EXP_2iam_seq_n3` (certifiés 0..51 · 52 IDs → prochains IDs V1 à partir de 52 / 522)
// et `EXP_2iam_seq_n2` (certifiés 0..41 · 42 IDs incluant Ligne #5 `dev-fab-chub` / `FCH` `38..41` → prochain 42 / 422).

export const ECRANS_FORGE_V1 = Object.freeze([
  {
    ordre: 1,
    uiId: 'N3FRG01END',
    statutActuel: 'Existant → Rehaussé V1',
    route: '/forge',
    titre: 'Applications N3 & Conformité',
    teinteMpv: 'projets',
    icone: 'projets',
    lignesN2: ['dev-fab-applications (FAP)', 'dev-fab-lignes-n2 (FLG)'],
    mission: 'Poste d’accueil de Forge : KPIs live, inventaire des applications N3 (Jambe 1 gelée en lecture / Jambe 2 éditable), contrôle Living Mirror R1/R2/R3 et raccourcis vers modification, ajout rapide de ligne N2, manuel 2IAM et logs.',
    railDroitMpv: 'Focus conformité R1/R2/R3 · Filtres Jambe/Statut · Menu Créer (+ Nouvelle app N3) · Ponts chiffrés vers les 5 autres écrans.',
  },
  {
    ordre: 2,
    uiId: 'N3FRG11END',
    statutActuel: 'Existant → Rehaussé V1',
    route: '/forge/creer · /forge/modifier/:code',
    titre: 'Atelier N3 & Lignes de Service',
    teinteMpv: 'budget',
    icone: 'listes',
    lignesN2: ['dev-fab-applications (FAP)', 'dev-fab-lignes-n2 (FLG)'],
    mission: 'Formulaire pilote de création/édition d’une application N3 et de ses Lignes de Service (règle 1:1 N2), sélecteur de Transverses séparé (Communes vs Plateforme) avec jauge de budget performance temps réel, Dry-Run obligatoire et création/édition atomique.',
    railDroitMpv: 'Jauge Budget Performance live (score, latence ms, alertes) · Aide règle 1:1 · Aperçu fichiers générés · Lien retour catalogue.',
  },
  {
    ordre: 3,
    uiId: 'N3FRG522END',
    statutActuel: 'Nouveau V1 (planifié Lot UI-3)',
    route: '/forge/transverses',
    titre: 'Transverses N2 & Perf',
    teinteMpv: 'cloture',
    icone: 'reglages',
    lignesN2: ['dev-fab-lignes-n2 (FLG)'],
    mission: 'Catalogue gouverné des middlewares N2 transverses distinguant clairement les Transverses Communes (privilégiées) des Transverses Plateforme (limitées au structurant), avec matrice « quelle ligne N2 consomme quel transverse » et coût ressource.',
    railDroitMpv: 'Focus coût cumulé · Filtres Portée (commune/plateforme), Tier Perf (léger/modéré/lourd), Jambe · Pont vers Atelier N3.',
  },
  {
    ordre: 4,
    uiId: 'N3FRG21END',
    statutActuel: 'Existant → Rehaussé V1 majeur',
    route: '/forge/manuel',
    titre: 'Usine IDs 2IAM & Cohérence',
    teinteMpv: 'patrimoine',
    icone: 'historique',
    lignesN2: ['dev-fab-2iam-ids (FID)', 'dev-fab-maj-code-ids (FMI)'],
    mission: 'Tour de contrôle 2IAM en 3 sous-vues : (A) Compteurs PG 17 N3/N2 seul + Visualiseur d’IDs découpé par segments + création/statut IDs ; (B) Pipelines Synchro 0→1 (FID), Dry-Run & MAJ Code (FMI) et tableau d’audit Cohérence Base↔Code (VCI) ; (C) Manuel Utilisateur Vivant & Parcours.',
    railDroitMpv: 'Voyant Cohérence VCI + Compteur bit 0 en attente · Filtres Espace/Couche/Fin/Sync/Statut · Actions rapides FID/FMI/VCI.',
  },
  {
    ordre: 5,
    uiId: 'N3FRG392END',
    statutActuel: 'Implémenté V1 (certifié PG 17)',
    route: '/forge/chub',
    titre: 'Console Paramètres CHUB',
    teinteMpv: 'financer',
    icone: 'equilibre',
    lignesN2: ['dev-fab-chub (FCH · Ligne #5 active)'],
    mission: 'Écran maître du Goulet CHUB : Volet 1 pilotant le mode Multi-Instances (activation, nombre d’instances Jambe 1/2, cellules 1k/10k/100k en Dry-Run → Appliquer) ; Volet 2 affichant 100 % des paramètres techniques et routés dans la table canonique Amont / Aval / Nom / Valeur.',
    railDroitMpv: 'Santé Bi-CHUB & nb instances actives · Ponts chiffrés · Filtres Catégorie, Amont, Aval, Origine (json/env/bdd) · Dry-Run anti-collision.',
  },
  {
    ordre: 6,
    uiId: 'N3FRG31END',
    statutActuel: 'Existant → Rehaussé V1',
    route: '/forge/journal-2iam',
    titre: 'Journal & Perf Back 2IAM',
    teinteMpv: 'cycles',
    icone: 'cycle',
    lignesN2: ['dev-fab-applications (FAP)'],
    mission: 'Diagnostic horodaté Back-Office : KPIs SQL temps réel (total, taux succès, moyenne ms, P95 ms par backendActionId via FUNC_DEV_logs_stats), recherche multi-filtres et tiroir latéral de détail (stepsJson, contextJson sans secret, lien Visualiseur ID).',
    railDroitMpv: 'KPIs P95 live par action · Filtres statut (ok/warning/refused/error) & acteur (humain/ia/systeme) · Raccourci effacer filtres.',
  },
]);

/**
 * Carte exhaustive de TOUS les éléments d'interface V1 (6 écrans + contrôles existants + nouveaux contrôles V1).
 * Chaque ID existant est repris tel quel (`N3FRG01END`..`N3FRG342`) ; les nouveaux IDs V1 suivent continûment
 * dès `N3FRG392END` (0 retour à 0, 0 collision avec les 39 IDs N3 déjà en base `0..38`).
 */
export const ELEMENTS_UI_FORGE_V1 = Object.freeze([
  // --- CADRE COMMUN MPV (`ForgeCadrePage`) ---
  { ecran: 'Cadre commun', id2iam: 'N3FRG202ANDZONE_INSPECTEUR_2IAM', attribut: 'ZONE_INSPECTEUR_2IAM', etat: 'Existant', classe: 'zone', targetUiId: 'N3FRG01END', chub: '—', backId: '—', cleTexte: 'libelle.forge.2iam.inspecteur', role: 'Bandeau Inspecteur 2IAM (dernier statut taggué + lien log Back).' },
  { ecran: 'Cadre commun', id2iam: 'N3FRG402ANDNAV_ONGLET_CHUB', attribut: 'NAV_ONGLET_CHUB', etat: 'Implémenté V1', classe: 'ui_navigation', targetUiId: 'N3FRG392END', chub: '—', backId: '—', cleTexte: 'libelle.forge.nav.chub', role: 'Accès direct, onglet et pont chiffré vers la Console Paramètres CHUB (`/forge/chub`).' },
  { ecran: 'Cadre commun', id2iam: 'N3FRG532ANDNAV_MENU_NOUVEAU', attribut: 'NAV_MENU_NOUVEAU', etat: 'À créer V1', classe: 'ui_navigation', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.navigation.cadre.nouveau', role: 'Menu MPV `+ Nouveau` (raccourci `+`) ouvrant les créations rapides de Forge.' },
  { ecran: 'Cadre commun', id2iam: 'N3FRG542ANDNAV_ONGLET_TRANSVERSES', attribut: 'NAV_ONGLET_TRANSVERSES', etat: 'À créer V1', classe: 'ui_navigation', targetUiId: 'N3FRG522END', chub: '—', backId: '—', cleTexte: 'libelle.forge.nav.transverses', role: 'Onglet & étape horizontale vers le Catalogue Transverses N2 & Perf (`/forge/transverses`).' },
  { ecran: 'Cadre commun', id2iam: 'N3FRG552ANDZONE_BANNIERE_ALERTE', attribut: 'ZONE_BANNIERE_ALERTE', etat: 'À créer V1', classe: 'zone', targetUiId: 'N3FRG21END', chub: '—', backId: '—', cleTexte: 'libelle.forge.banniere.alerte', role: 'Bannière MPV `.astra-closing-banner` signalant IDs sync=0, orphelins VCI ou violations R1/R2/R3.' },

  // --- ÉCRAN 1 : CATALOGUE (`/forge` · N3FRG01END) ---
  { ecran: '1. Catalogue (/forge)', id2iam: 'N3FRG01END', attribut: '—', etat: 'Existant', classe: 'ecran', targetUiId: 'N3FRG01END', chub: 'CHUB.DEV.VUE.LIRE', backId: 'N2FAP01ANDBACK_VUE_GLOBALE', cleTexte: 'libelle.forge.nav.catalogue', role: 'Écran principal : KPIs, liste des applications N3 et statut conformité Living Mirror.' },
  { ecran: '1. Catalogue (/forge)', id2iam: 'N3FRG41ANDNAV_NOUVELLE_APP', attribut: 'NAV_NOUVELLE_APP', etat: 'Existant', classe: 'ui_navigation', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.forge.btn.nouvelle', role: 'Ouvre le formulaire vierge de création d’une application N3 + Lignes N2.' },
  { ecran: '1. Catalogue (/forge)', id2iam: 'N3FRG51ANDNAV_MODIFIER_APP', attribut: 'NAV_MODIFIER_APP', etat: 'Existant', classe: 'ui_navigation', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.forge.btn.modifier', role: 'Ouvre le formulaire d’édition de l’application N3 sélectionnée (Jambe 2 uniquement).' },
  { ecran: '1. Catalogue (/forge)', id2iam: 'N3FRG61ANDACT_RAFRAICHIR', attribut: 'ACT_RAFRAICHIR', etat: 'Existant', classe: 'back_action', targetUiId: 'N3FRG01END', chub: 'CHUB.DEV.VUE.LIRE', backId: 'N2FAP01ANDBACK_VUE_GLOBALE', cleTexte: 'libelle.forge.btn.rafraichir', role: 'Force le rechargement de l’introspection N3/N2/Transverses et met à jour les KPIs.' },
  { ecran: '1. Catalogue (/forge)', id2iam: 'N3FRG71ANDACT_VERIFIER_CONFORMITE', attribut: 'ACT_VERIFIER_CONFORMITE', etat: 'Existant', classe: 'back_action', targetUiId: 'N3FRG01END', chub: 'CHUB.DEV.CONFORMITE.VERIFIER', backId: 'N2FLG172ANDBACK_VERIFIER_CONFORMITE', cleTexte: 'libelle.forge.btn.conformite', role: 'Lance l’audit Living Mirror R1/R2/R3 sur toutes les apps et taggue la zone conformité.' },
  { ecran: '1. Catalogue (/forge)', id2iam: 'N3FRG222ANDZONE_STATUT_CONF', attribut: 'ZONE_STATUT_CONF', etat: 'Existant', classe: 'zone', targetUiId: 'N3FRG01END', chub: '—', backId: '—', cleTexte: 'libelle.forge.cat.conforme', role: 'Zone badge + tiroir des éventuelles anomalies R1/R2/R3 tagguée par ACT_VERIFIER_CONFORMITE.' },
  { ecran: '1. Catalogue (/forge)', id2iam: 'N3FRG562ANDCHAMP_FILTRE_JAMBE', attribut: 'CHAMP_FILTRE_JAMBE', etat: 'À créer V1', classe: 'ui_field', targetUiId: 'N3FRG01END', chub: '—', backId: '—', cleTexte: 'libelle.forge.filtre.jambe', role: 'Filtre dans la boîte à outils droite : Toutes | Jambe 2 active | Jambe 1 gelée.' },
  { ecran: '1. Catalogue (/forge)', id2iam: 'N3FRG572ANDACT_AJOUTER_LIGNE_RAPIDE', attribut: 'ACT_AJOUTER_LIGNE_RAPIDE', etat: 'À créer V1', classe: 'back_action', targetUiId: 'N3FRG01END', chub: 'CHUB.DEV.LIGNES.APPLIQUER', backId: 'N2FLG162ANDBACK_APPLIQUER_LIGNE', cleTexte: 'libelle.forge.btn.ajouter-ligne-rapide', role: 'Tiroir latéral d’ajout/simulation rapide d’une Ligne de Service N2 seule sur une app existante.' },

  // --- ÉCRAN 2 : ATELIER N3 + LIGNES N2 (`/forge/creer` · N3FRG11END) ---
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG11END', attribut: '—', etat: 'Existant', classe: 'ecran', targetUiId: 'N3FRG11END', chub: 'CHUB.DEV.APPS.DETAIL', backId: 'N2FAP21ANDBACK_DETAIL_APP', cleTexte: 'libelle.forge.nav.creer', role: 'Écran de création ou modification d’une application N3 et de ses Lignes de Service 1:1 N2.' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG81ANDCHAMP_CODE_N3', attribut: 'CHAMP_CODE_N3', etat: 'Existant', classe: 'ui_field', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.forge.form.code', role: 'Saisie du code technique unique de l’application N3 (^[a-z][a-z0-9-]{1,40}$).' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG91ANDCHAMP_NOM_N3', attribut: 'CHAMP_NOM_N3', etat: 'Existant', classe: 'ui_field', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.forge.form.nom', role: 'Saisie du nom métier de l’application N3.' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG102ANDCHAMP_DESC_N3', attribut: 'CHAMP_DESC_N3', etat: 'Existant', classe: 'ui_field', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.forge.form.description', role: 'Description fonctionnelle de la mission de l’application N3.' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG112ANDCHAMP_JAMBE_N3', attribut: 'CHAMP_JAMBE_N3', etat: 'Existant', classe: 'ui_field', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.forge.form.jambe', role: 'Choix de la jambe cible (Jambe 2 active par défaut ; Jambe 1 verrouillée/gelée).' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG122ANDNAV_AJOUTER_LIGNE', attribut: 'NAV_AJOUTER_LIGNE', etat: 'Existant', classe: 'ui_navigation', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.forge.btn.ajouter-ligne', role: 'Ajoute localement un bloc Ligne de Service (1:1 N2) dans le formulaire.' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG132ANDCHAMP_TRANSVERSES_N2', attribut: 'CHAMP_TRANSVERSES_N2', etat: 'Existant', classe: 'ui_field', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.forge.form.ligne-transverses', role: 'Sélecteur groupé Transverses Communes vs Plateforme avec badges coût/latence.' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG142ANDNAV_RETOUR_LISTE', attribut: 'NAV_RETOUR_LISTE', etat: 'Existant', classe: 'ui_navigation', targetUiId: 'N3FRG01END', chub: '—', backId: '—', cleTexte: 'libelle.forge.btn.retour', role: 'Retour sans enregistrement au catalogue `/forge`.' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG152ANDACT_SIMULER_APP', attribut: 'ACT_SIMULER_APP', etat: 'Existant', classe: 'back_action', targetUiId: 'N3FRG11END', chub: 'CHUB.DEV.APPS.SIMULER', backId: 'N2FAP31ANDBACK_SIMULER_APP', cleTexte: 'libelle.forge.btn.simuler', role: 'Exécute le Dry-Run complet, évalue le budget performance et liste les fichiers prévus.' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG162ANDACT_CREER_APP', attribut: 'ACT_CREER_APP', etat: 'Existant', classe: 'back_action', targetUiId: 'N3FRG01END', chub: 'CHUB.DEV.APPS.CREER', backId: 'N2FAP41ANDBACK_CREER_APP', cleTexte: 'libelle.forge.btn.creer', role: 'Crée atomiquement N3 + Lignes N2 + Manuel 2IAM et ramène au catalogue.' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG172ANDACT_MODIFIER_APP', attribut: 'ACT_MODIFIER_APP', etat: 'Existant', classe: 'back_action', targetUiId: 'N3FRG01END', chub: 'CHUB.DEV.APPS.MODIFIER', backId: 'N2FAP51ANDBACK_MODIFIER_APP', cleTexte: 'libelle.forge.btn.enregistrer', role: 'Enregistre les modifications d’une application N3 et de ses lignes de service.' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG212ANDZONE_RESULTAT_SIMUL', attribut: 'ZONE_RESULTAT_SIMUL', etat: 'Existant', classe: 'zone', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.forge.form.resultat-titre', role: 'Zone de sortie tagguée affichant erreurs, avertissements perf et plan de fichiers Dry-Run.' },
  { ecran: '2. Atelier N3/N2 (/forge/creer)', id2iam: 'N3FRG582ANDZONE_BUDGET_PERF', attribut: 'ZONE_BUDGET_PERF', etat: 'À créer V1', classe: 'zone', targetUiId: 'N3FRG11END', chub: '—', backId: '—', cleTexte: 'libelle.forge.form.budget-perf', role: 'Module 1 du rail droit MPV : jauge temps réel score/latence cumulée des transverses cochés.' },

  // --- ÉCRAN 3 : TRANSVERSES N2 & PERF (`/forge/transverses` · N3FRG522END) ---
  { ecran: '3. Transverses N2 (/forge/transverses)', id2iam: 'N3FRG522END', attribut: '—', etat: 'À créer V1', classe: 'ecran', targetUiId: 'N3FRG522END', chub: 'CHUB.DEV.TRANSVERSES.LISTER', backId: 'N2FLG142ANDBACK_LISTER_TRANSVERSES', cleTexte: 'libelle.forge.nav.transverses', role: 'Catalogue gouverné des N2 transverses (Communes vs Plateforme) et matrice d’utilisation.' },
  { ecran: '3. Transverses N2 (/forge/transverses)', id2iam: 'N3FRG592ANDCHAMP_FILTRE_PORTEE_N2', attribut: 'CHAMP_FILTRE_PORTEE_N2', etat: 'À créer V1', classe: 'ui_field', targetUiId: 'N3FRG522END', chub: '—', backId: '—', cleTexte: 'libelle.forge.trans.filtre-portee', role: 'Filtre rail droit : Tous | Transverses Communes | Transverses Plateforme.' },
  { ecran: '3. Transverses N2 (/forge/transverses)', id2iam: 'N3FRG602ANDCHAMP_FILTRE_PERF_TIER', attribut: 'CHAMP_FILTRE_PERF_TIER', etat: 'À créer V1', classe: 'ui_field', targetUiId: 'N3FRG522END', chub: '—', backId: '—', cleTexte: 'libelle.forge.trans.filtre-perf', role: 'Filtre rail droit par impact performance : Tous | Léger | Modéré | Lourd.' },
  { ecran: '3. Transverses N2 (/forge/transverses)', id2iam: 'N3FRG612ANDZONE_MATRICE_USAGE_N2', attribut: 'ZONE_MATRICE_USAGE_N2', etat: 'À créer V1', classe: 'zone', targetUiId: 'N3FRG522END', chub: '—', backId: '—', cleTexte: 'libelle.forge.trans.matrice', role: 'Tableau montrant pour chaque transverse quelles lignes N2 le consomment et son coût ms.' },

  // --- ÉCRAN 4 : USINE IDS 2IAM & COHÉRENCE (`/forge/manuel` · N3FRG21END) ---
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG21END', attribut: '—', etat: 'Existant', classe: 'ecran', targetUiId: 'N3FRG21END', chub: 'CHUB.DEV.IDS.LISTER', backId: 'N2FID112ANDBACK_LISTER_IDS_2IAM', cleTexte: 'libelle.forge.nav.manuel', role: 'Tour de contrôle 2IAM : séquences PG 17 N3/N2, visualiseur d’IDs découpé, synchro FID, MAJ code FMI, audit VCI et manuel.' },
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG192ANDACT_SYNCHRO_IDS_JSON', attribut: 'ACT_SYNCHRO_IDS_JSON', etat: 'Existant', classe: 'back_action', targetUiId: 'N3FRG21END', chub: 'CHUB.DEV.IDS.SYNCHRONISER_JSON', backId: 'N2FID102ANDBACK_SYNCHRO_IDS_JSON', cleTexte: 'libelle.forge.btn.synchro-ids', role: 'Extrait les IDs en base (bit 0) vers le pool JSON serveur RAM et bascule à 1.' },
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG232ANDACT_MAJ_CODE_IDS', attribut: 'ACT_MAJ_CODE_IDS', etat: 'Existant', classe: 'back_action', targetUiId: 'N3FRG21END', chub: 'CHUB.DEV.MAJ_IDS.APPLIQUER', backId: 'N2FMI212ANDBACK_APPLIQUER_MAJ_CODE_IDS', cleTexte: 'libelle.forge.btn.maj-code-ids', role: 'Applique dans tous les fichiers source les IDs exacts de la table EXP_2iam_ids (Ligne #4).' },
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG242ANDACT_VERIFIER_COHERENCE_IDS', attribut: 'ACT_VERIFIER_COHERENCE_IDS', etat: 'Existant', classe: 'back_action', targetUiId: 'N3FRG21END', chub: 'CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE', backId: 'N2FMI222ANDBACK_AUDITER_COHERENCE_IDS', cleTexte: 'libelle.forge.btn.verifier-coherence-ids', role: 'Exécute l’audit VCI Base ↔ Code ↔ Pool JSON + continuité N3/N2 seul.' },
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG622ANDACT_SIMULER_MAJ_CODE', attribut: 'ACT_SIMULER_MAJ_CODE', etat: 'À créer V1', classe: 'back_action', targetUiId: 'N3FRG21END', chub: 'CHUB.DEV.MAJ_IDS.SIMULER', backId: 'N2FMI202ANDBACK_SIMULER_MAJ_CODE_IDS', cleTexte: 'libelle.forge.btn.simuler-maj-code', role: 'Lance un Dry-Run de MAJ du code et prévisualise les fichiers/occurrences avant écriture.' },
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG632ANDACT_GENERER_ID_2IAM', attribut: 'ACT_GENERER_ID_2IAM', etat: 'À créer V1', classe: 'back_action', targetUiId: 'N3FRG21END', chub: 'CHUB.DEV.IDS.GENERER', backId: 'N2FID91ANDBACK_GENERER_ID_2IAM', cleTexte: 'libelle.forge.btn.generer-id', role: 'Tiroir de génération d’un nouvel ID (espace N3/N2, trigramme, attribut) via trigger PG 17 (bit 0).' },
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG642ANDACT_CHANGER_STATUT_ID', attribut: 'ACT_CHANGER_STATUT_ID', etat: 'À créer V1', classe: 'back_action', targetUiId: 'N3FRG21END', chub: 'CHUB.DEV.IDS.STATUT', backId: 'N2FID122ANDBACK_CHANGER_STATUT_ID', cleTexte: 'libelle.forge.btn.statut-id', role: 'Bascule le statut d’un ID (actif / deprecie / desactive) et repasse synchroniseJson à 0.' },
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG652ANDACT_REINIT_SEQ_DEV', attribut: 'ACT_REINIT_SEQ_DEV', etat: 'À créer V1', classe: 'back_action', targetUiId: 'N3FRG21END', chub: 'CHUB.DEV.MAJ_IDS.REINITIALISER_SEQUENCES', backId: 'N2FMI192ANDBACK_REINIT_SEQUENCES_IDS', cleTexte: 'libelle.forge.btn.reinit-seq', role: 'Action dev protégée par confirmation : remet EXP_2iam_seq_n3/n2 à 0 et renumérote en continu.' },
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG662ANDCHAMP_FILTRE_IDS', attribut: 'CHAMP_FILTRE_IDS', etat: 'À créer V1', classe: 'ui_field', targetUiId: 'N3FRG21END', chub: '—', backId: '—', cleTexte: 'libelle.forge.2iam.filtre-ids', role: 'Filtres rail droit sur la table IDs : Espace (N3/N2), Couche, Fin (END/AND), Sync (0/1), Recherche.' },
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG672ANDZONE_VISUALISEUR_IDS', attribut: 'ZONE_VISUALISEUR_IDS', etat: 'À créer V1', classe: 'zone', targetUiId: 'N3FRG21END', chub: '—', backId: '—', cleTexte: 'libelle.forge.2iam.visualiseur', role: 'Table avec composant <rjs-id2iam-pill> découpant chaque ID en 5 pastilles colorées + compteurs N3/N2.' },
  { ecran: '4. Usine IDs 2IAM (/forge/manuel)', id2iam: 'N3FRG682ANDZONE_RESULTAT_VCI', attribut: 'ZONE_RESULTAT_VCI', etat: 'À créer V1', classe: 'zone', targetUiId: 'N3FRG21END', chub: '—', backId: '—', cleTexte: 'libelle.forge.2iam.rapport-vci', role: 'Tableau de bord de certification VCI : 4 voyants, liste manquants/orphelins + bouton corriger.' },

  // --- ÉCRAN 5 : CONSOLE PARAMÈTRES CHUB (`/forge/chub` · N3FRG392END · IMPLÉMENTÉ & CERTIFIÉ V1) ---
  { ecran: '5. Console CHUB (/forge/chub)', id2iam: 'N3FRG392END', attribut: '—', etat: 'Implémenté V1', classe: 'ecran', targetUiId: 'N3FRG392END', chub: 'CHUB.DEV.CHUB.PARAMETRES.LIRE', backId: 'N2FCH392ANDBACK_LIRE_PARAMS_CHUB', cleTexte: 'libelle.forge.nav.chub', role: 'Écran dédié CHUB : pilotage Multi-Instances + table canonique 4 colonnes (Amont / Aval / Nom / Valeur).' },
  { ecran: '5. Console CHUB (/forge/chub)', id2iam: 'N3FRG412ANDCHAMP_CHUB_MODE', attribut: 'CHAMP_CHUB_MODE', etat: 'Implémenté V1', classe: 'ui_field', targetUiId: 'N3FRG392END', chub: '—', backId: '—', cleTexte: 'libelle.forge.chub.mode', role: 'Sélecteur du mode topologique : bi-jambe | jambe2-seule | jambe1-seule | federe.' },
  { ecran: '5. Console CHUB (/forge/chub)', id2iam: 'N3FRG422ANDCHAMP_CHUB_MULTI_ACTIF', attribut: 'CHAMP_CHUB_MULTI_ACTIF', etat: 'Implémenté V1', classe: 'ui_field', targetUiId: 'N3FRG392END', chub: '—', backId: '—', cleTexte: 'libelle.forge.chub.multi-actif', role: 'Interrupteur d’activation du comportement multi-instances / cellulaire de CHUB.' },
  { ecran: '5. Console CHUB (/forge/chub)', id2iam: 'N3FRG432ANDCHAMP_CHUB_NB_INSTANCES', attribut: 'CHAMP_CHUB_NB_INSTANCES', etat: 'Implémenté V1', classe: 'ui_field', targetUiId: 'N3FRG392END', chub: '—', backId: '—', cleTexte: 'libelle.forge.chub.nb-instances-j1', role: 'Compteurs numériques du nombre d’instances CHUB Jambe 1 / Jambe 2 et cellules (1k/10k/100k).' },
  { ecran: '5. Console CHUB (/forge/chub)', id2iam: 'N3FRG442ANDCHAMP_CHUB_FILTRE', attribut: 'CHAMP_CHUB_FILTRE', etat: 'Implémenté V1', classe: 'ui_field', targetUiId: 'N3FRG392END', chub: '—', backId: '—', cleTexte: 'libelle.forge.chub.filtre.categorie', role: 'Filtres temps réel sur le registre CHUB : Catégorie, Origine (json/env/bdd), Amont, Aval, Recherche.' },
  { ecran: '5. Console CHUB (/forge/chub)', id2iam: 'N3FRG452ANDACT_CHUB_SIMULER', attribut: 'ACT_CHUB_SIMULER', etat: 'Implémenté V1', classe: 'back_action', targetUiId: 'N3FRG392END', chub: 'CHUB.DEV.CHUB.PARAMETRES.SIMULER', backId: 'N2FCH402ANDBACK_SIMULER_PARAMS_CHUB', cleTexte: 'libelle.forge.btn.chub-simuler', role: 'Dry-Run d’une modification de topologie / nb d’instances (vérifie ports, schémas et validité JSON).' },
  { ecran: '5. Console CHUB (/forge/chub)', id2iam: 'N3FRG462ANDACT_CHUB_APPLIQUER', attribut: 'ACT_CHUB_APPLIQUER', etat: 'Implémenté V1', classe: 'back_action', targetUiId: 'N3FRG392END', chub: 'CHUB.DEV.CHUB.PARAMETRES.APPLIQUER', backId: 'N2FCH412ANDBACK_APPLIQUER_PARAMS_CHUB', cleTexte: 'libelle.forge.btn.chub-appliquer', role: 'Applique atomiquement le réglage CHUB validé dans plateforme-topologie.json (verrouillé avant Dry-Run).' },
  { ecran: '5. Console CHUB (/forge/chub)', id2iam: 'N3FRG472ANDZONE_TABLE_CHUB', attribut: 'ZONE_TABLE_CHUB', etat: 'Implémenté V1', classe: 'zone', targetUiId: 'N3FRG392END', chub: '—', backId: '—', cleTexte: 'libelle.forge.chub.table-titre', role: 'Table canonique 4 colonnes obligatoires : Amont | Aval | Nom du paramètre | Valeur active (secrets ***).' },
  { ecran: '5. Console CHUB (/forge/chub)', id2iam: 'N3FRG482ANDZONE_RESULTAT_CHUB', attribut: 'ZONE_RESULTAT_CHUB', etat: 'Implémenté V1', classe: 'zone', targetUiId: 'N3FRG392END', chub: '—', backId: '—', cleTexte: 'libelle.forge.chub.resultat.titre', role: 'Zone résultat tagguée affichant erreurs, avertissements et diff champ par champ Dry-Run / Appliquer.' },

  // --- ÉCRAN 6 : JOURNAL & PERF BACK 2IAM (`/forge/journal-2iam` · N3FRG31END) ---
  { ecran: '6. Journal Back (/forge/journal-2iam)', id2iam: 'N3FRG31END', attribut: '—', etat: 'Existant', classe: 'ecran', targetUiId: 'N3FRG31END', chub: 'CHUB.DEV.LOGS_2IAM.LIRE', backId: 'N2FAP71ANDBACK_LIRE_LOGS_2IAM', cleTexte: 'libelle.forge.nav.logs', role: 'Écran de diagnostic horodaté des actions Back-Office 2IAM et KPIs P95 SQL.' },
  { ecran: '6. Journal Back (/forge/journal-2iam)', id2iam: 'N3FRG182ANDACT_RECHERCHER_LOGS', attribut: 'ACT_RECHERCHER_LOGS', etat: 'Existant', classe: 'back_action', targetUiId: 'N3FRG31END', chub: 'CHUB.DEV.LOGS_2IAM.LIRE', backId: 'N2FAP71ANDBACK_LIRE_LOGS_2IAM', cleTexte: 'libelle.forge.btn.rechercher-logs', role: 'Interroge FUNC_DEV_logs_par_action selon les filtres actifs.' },
  { ecran: '6. Journal Back (/forge/journal-2iam)', id2iam: 'N3FRG692ANDCHAMP_LOG_FILTRE_BACK', attribut: 'CHAMP_LOG_FILTRE_BACK', etat: 'À créer V1', classe: 'ui_field', targetUiId: 'N3FRG31END', chub: '—', backId: '—', cleTexte: 'libelle.forge.2iam.filtre-back', role: 'Champ de filtrage par clé backendActionId (autocomplété depuis le pool JSON RAM).' },
  { ecran: '6. Journal Back (/forge/journal-2iam)', id2iam: 'N3FRG702ANDCHAMP_LOG_FILTRE_UI', attribut: 'CHAMP_LOG_FILTRE_UI', etat: 'À créer V1', classe: 'ui_field', targetUiId: 'N3FRG31END', chub: '—', backId: '—', cleTexte: 'libelle.forge.2iam.filtre-ui', role: 'Champ de filtrage par élément déclencheur triggerUiId.' },
  { ecran: '6. Journal Back (/forge/journal-2iam)', id2iam: 'N3FRG712ANDCHAMP_LOG_FILTRE_RUN', attribut: 'CHAMP_LOG_FILTRE_RUN', etat: 'À créer V1', classe: 'ui_field', targetUiId: 'N3FRG31END', chub: '—', backId: '—', cleTexte: 'libelle.forge.2iam.filtre-run', role: 'Champ de filtrage exact par runId (pré-rempli depuis le lien de l’Inspecteur 2IAM).' },
  { ecran: '6. Journal Back (/forge/journal-2iam)', id2iam: 'N3FRG722ANDACT_VOIR_DETAIL_LOG', attribut: 'ACT_VOIR_DETAIL_LOG', etat: 'À créer V1', classe: 'back_action', targetUiId: 'N3FRG31END', chub: 'CHUB.2IAM.LOGS.DETAIL', backId: 'N2IAM302ANDBACK_LIRE_LOGS_SQL', cleTexte: 'libelle.forge.btn.detail-log', role: 'Ouvre le tiroir latéral affichant stepsJson et contextJson (secrets purgés) d’un runId.' },
  { ecran: '6. Journal Back (/forge/journal-2iam)', id2iam: 'N3FRG732ANDZONE_STATS_P95_LOGS', attribut: 'ZONE_STATS_P95_LOGS', etat: 'À créer V1', classe: 'zone', targetUiId: 'N3FRG31END', chub: 'CHUB.2IAM.LOGS.STATS', backId: 'N2IAM302ANDBACK_LIRE_LOGS_SQL', cleTexte: 'libelle.forge.2iam.stats-p95', role: 'Bandeau KPIs & table SQL FUNC_DEV_logs_stats (total, erreurs, moyenne ms, P95 ms).' },
]);

/**
 * Inventaire réel (scanné depuis plateforme-topologie.json, m_http.mjs, m_auth.mjs, server.mjs et REG_parameters)
 * des paramètres affichés dans la Console Paramètres CHUB (Écran 5 · /forge/chub).
 */
export const PARAMETRES_CHUB_INVENTAIRE = Object.freeze([
  // --- Catégorie 1 : Multi-Instances & Topologie ---
  { categorie: 'Multi-Instances & Topologie', origine: 'json', modifiableUi: 'Oui (Dry-Run)', amont: 'plateforme-topologie.json / UI Forge', aval: 'Dispatcheur Bi-CHUB → CHUB #1 & #2', nom: 'topologie.mode', valeurDefaut: 'bi-jambe', valeursPossibles: 'bi-jambe | jambe2-seule | jambe1-seule | federe' },
  { categorie: 'Multi-Instances & Topologie', origine: 'json', modifiableUi: 'Oui (Dry-Run)', amont: 'UI Forge (/forge/chub) / JSON', aval: 'Orchestrateur start.mjs → Instances CHUB', nom: 'topologie.multiInstancesActif', valeurDefaut: 'true (bi-jambe)', valeursPossibles: 'true | false' },
  { categorie: 'Multi-Instances & Topologie', origine: 'json', modifiableUi: 'Oui (Dry-Run)', amont: 'UI Forge (/forge/chub) / JSON', aval: 'CHUB #1 (serveur-jambe1.mjs)', nom: 'topologie.jambe1.nbInstances', valeurDefaut: '1 (extensible 1..N)', valeursPossibles: 'entier >= 1 (ports dédiés)' },
  { categorie: 'Multi-Instances & Topologie', origine: 'json', modifiableUi: 'Oui (Dry-Run)', amont: 'UI Forge (/forge/chub) / JSON', aval: 'CHUB #2 (serveur-jambe2.mjs)', nom: 'topologie.jambe2.nbInstances', valeurDefaut: '1 (extensible 1..N)', valeursPossibles: 'entier >= 1 (ports dédiés)' },
  { categorie: 'Multi-Instances & Topologie', origine: 'json', modifiableUi: 'Oui (Dry-Run)', amont: 'UI Forge (/forge/chub) / Annuaire', aval: 'Dispatcheur → Cellules PG dédiées', nom: 'topologie.cellules[].capaciteCible', valeurDefaut: '10000 (mode cellulaire)', valeursPossibles: '1000 | 10000 | 100000 utilisateurs/cellule' },
  { categorie: 'Multi-Instances & Topologie', origine: 'json', modifiableUi: 'Oui (Dry-Run)', amont: 'plateforme-topologie.json', aval: 'CHUB #1 (Jambe 1)', nom: 'jambe1.modeLivraison', valeurDefaut: 'demo', valeursPossibles: 'demo (3 apps démo) | nue (DSI sans app N3)' },
  { categorie: 'Multi-Instances & Topologie', origine: 'json', modifiableUi: 'Lecture', amont: 'plateforme-topologie.json', aval: 'Façade HTTP / Dev Dispatcheur', nom: 'facade.portSite / portDevDispatcheur', valeurDefaut: '4300 / 3400', valeursPossibles: 'port TCP libre' },
  { categorie: 'Multi-Instances & Topologie', origine: 'json', modifiableUi: 'Lecture', amont: 'plateforme-topologie.json', aval: 'CHUB #1 & CHUB #2', nom: 'jambe1.port / jambe2.port', valeurDefaut: '3410 / 3420', valeursPossibles: 'ports TCP distincts' },
  { categorie: 'Multi-Instances & Topologie', origine: 'env', modifiableUi: 'Lecture', amont: 'Env serveur (SOCLE_INSTANCE_ID)', aval: 'm_http.mjs (logs, /health, Prometheus)', nom: 'SOCLE_INSTANCE_ID', valeurDefaut: '<hostname>:<pid>', valeursPossibles: 'identifiant d’instance unique' },

  // --- Catégorie 2 : Routage CHUB (Amont → Aval) ---
  { categorie: 'Routage CHUB', origine: 'json', modifiableUi: 'Oui (Dry-Run)', amont: 'En-tête HTTP client / ChubClient', aval: 'Dispatcheur Bi-CHUB → Jambe cible', nom: 'routageChub.enteteCible', valeurDefaut: 'x-rjs-jambe', valeursPossibles: 'nom d’en-tête HTTP' },
  { categorie: 'Routage CHUB', origine: 'json', modifiableUi: 'Lecture', amont: 'POST /api/chub/demande (chub-catalogue)', aval: 'CHUB #2 (Moteur #2 · Program/Operations)', nom: 'routageChub.prefixesDemandesJambe2', valeurDefaut: 'CHUB.OPS., PRG., EXP., MNT., MCO., SUP., DEV., 2IAM.', valeursPossibles: 'liste de préfixes CHUB' },
  { categorie: 'Routage CHUB', origine: 'json', modifiableUi: 'Lecture', amont: 'Routes REST /api/*', aval: 'CHUB #2 (Moteur #2)', nom: 'routageChub.prefixesRoutesJambe2', valeurDefaut: '/api/programme, /api/exp, /api/ops, /api/forge', valeursPossibles: 'liste de préfixes de routes' },
  { categorie: 'Routage CHUB', origine: 'json', modifiableUi: 'Lecture', amont: 'Toute requête hors préfixes Jambe 2', aval: 'CHUB #1 (Moteur #1 · public)', nom: 'routageChub.jambeParDefaut', valeurDefaut: 'jambe1', valeursPossibles: 'jambe1 | jambe2' },

  // --- Catégorie 3 : Réseau, SSE & Débit CHUB ---
  { categorie: 'Réseau, SSE & Débit', origine: 'env', modifiableUi: 'Lecture', amont: 'Env serveur (m_http.mjs)', aval: 'Bus CHUB (/api/chub/demande)', nom: 'SOCLE_CHUB_RATE_LIMIT', valeurDefaut: '600 req/fenêtre (0 en test)', valeursPossibles: 'entier >= 0' },
  { categorie: 'Réseau, SSE & Débit', origine: 'env', modifiableUi: 'Lecture', amont: 'Env serveur (m_http.mjs)', aval: 'Bus CHUB (fenêtre glissante)', nom: 'SOCLE_CHUB_RATE_WINDOW_MS', valeurDefaut: '60000 ms (1 min)', valeursPossibles: 'entier > 0 (ms)' },
  { categorie: 'Réseau, SSE & Débit', origine: 'env', modifiableUi: 'Lecture', amont: 'Env serveur (m_http.mjs)', aval: 'Flux temps réel SSE (/api/chub/flux)', nom: 'SOCLE_MAX_SSE / SOCLE_MAX_SSE_PER_USER', valeurDefaut: '1000 global / 10 par user', valeursPossibles: 'entiers > 0' },
  { categorie: 'Réseau, SSE & Débit', origine: 'env', modifiableUi: 'Lecture', amont: 'Env serveur (m_http.mjs)', aval: 'Parseur JSON HTTP entrant', nom: 'SOCLE_BODY_LIMIT', valeurDefaut: '1048576 octets (1 Mo)', valeursPossibles: 'octets > 0' },
  { categorie: 'Réseau, SSE & Débit', origine: 'env', modifiableUi: 'Lecture', amont: 'Env serveur (server.mjs)', aval: 'Serveur HTTP Node.js', nom: 'SOCLE_KEEP_ALIVE_MS / REQUEST_TIMEOUT_MS', valeurDefaut: '65000 ms / 60000 ms', valeursPossibles: 'entiers > 0 (ms)' },

  // --- Catégorie 4 : Sécurité, Auth & SSO inter-jambes ---
  { categorie: 'Sécurité & SSO', origine: 'env', modifiableUi: 'Lecture', amont: 'Env serveur (m_http.mjs)', aval: 'Couche Auth CHUB #1 & #2', nom: 'SOCLE_AUTH', valeurDefaut: 'local', valeursPossibles: 'local | required' },
  { categorie: 'Sécurité & SSO', origine: 'env', modifiableUi: 'Lecture (masqué)', amont: 'Env serveur (m_auth.mjs)', aval: 'Signature cookies HMAC HttpOnly', nom: 'SOCLE_AUTH_SECRET', valeurDefaut: '*** (masqué · >= 32 car.)', valeursPossibles: 'secret masqué, jamais renvoyé' },
  { categorie: 'Sécurité & SSO', origine: 'env', modifiableUi: 'Lecture', amont: 'Env serveur (m_auth.mjs)', aval: 'Durée session utilisateur', nom: 'SOCLE_SESSION_HOURS', valeurDefaut: '336 h (14 jours)', valeursPossibles: 'heures > 0' },
  { categorie: 'Sécurité & SSO', origine: 'json', modifiableUi: 'Lecture', amont: 'plateforme-topologie.json (sso)', aval: 'Projection zéro-secret Jambe 1 → Jambe 2', nom: 'sso.actif / sso.ttlSyncSecondes', valeurDefaut: 'true / 30 s', valeursPossibles: 'booléen / secondes' },

  // --- Catégorie 5 : Paramètres routés par CHUB vers les étages du dessous (PG 17 / M_ / Financement / N2) ---
  { categorie: 'Routés en dessous (Base & Moteurs)', origine: 'json', modifiableUi: 'Lecture', amont: 'CHUB #1 & #2 (symétrique)', aval: 'Moteur de Financement unique ("Financement")', nom: 'financement.schema / prefixeJambe2', valeurDefaut: '"Financement" / "j2::"', valeursPossibles: 'schéma isolé + préfixe symétrique' },
  { categorie: 'Routés en dessous (Base & Moteurs)', origine: 'env', modifiableUi: 'Lecture (masqué)', amont: 'Env serveur (SOCLE_PG_URL / SOCLE_PG_URL_EXP)', aval: 'PostgreSQL 17 ("public" / "Program" + "Operations")', nom: 'SOCLE_PG_URL / SOCLE_PG_URL_EXP', valeurDefaut: 'postgres://***@localhost:5432/...', valeursPossibles: 'URL PG 17 (mot de passe masqué)' },
  { categorie: 'Routés en dessous (Base & Moteurs)', origine: 'bdd', modifiableUi: 'Lien Réglages', amont: 'CHUB.REG.* (Administration)', aval: 'Moteur #1/#2 → REG_parameters', nom: 'REG_parameters.* (catalogue dynamique)', valeurDefaut: 'Lu en direct selon module N0–N3', valeursPossibles: 'paramètres métier/système' },
  { categorie: 'Routés en dessous (Base & Moteurs)', origine: 'bdd', modifiableUi: 'Lien Réglages', amont: 'CHUB.2IAM.* / CHUB.DEV.*', aval: 'ops-2iam ("Operations")', nom: 'ops2iam.journalActif / latitudeDefaut', valeurDefaut: 'true / simulation_proposition', valeursPossibles: 'lecture_seule | simulation_proposition | execution_validee | autonomie_modes' },
  { categorie: 'Routés en dessous (Base & Moteurs)', origine: 'bdd', modifiableUi: 'Lien MCO', amont: 'CHUB.OPS.MCO.*', aval: 'ops-mco ("Operations")', nom: 'jambe2.ordonnanceurMcoActif', valeurDefaut: 'true', valeursPossibles: 'true | false' },
]);

export const PARCOURS_FORGE_V1 = Object.freeze([
  {
    id: 'P1',
    titre: 'Créer une application N3 + Lignes de Service (1:1 N2) avec budget perf',
    acteur: 'Humain & IA (2IAM)',
    ecrans: 'N3FRG01END → N3FRG11END → N3FRG01END',
    etapes: [
      'N3FRG41ANDNAV_NOUVELLE_APP (Classe A → N3FRG11END)',
      'N3FRG81ANDCHAMP_CODE_N3 + N3FRG91ANDCHAMP_NOM_N3 + N3FRG102ANDCHAMP_DESC_N3',
      'N3FRG122ANDNAV_AJOUTER_LIGNE + N3FRG132ANDCHAMP_TRANSVERSES_N2 (lecture jauge N3FRG472ANDZONE_BUDGET_PERF)',
      'N3FRG152ANDACT_SIMULER_APP (Dry-Run → verdict taggué sur N3FRG212ANDZONE_RESULTAT_SIMUL)',
      'N3FRG162ANDACT_CREER_APP (Classe B → N2FAP41ANDBACK_CREER_APP → retour N3FRG01END)',
    ],
    resultatAttendu: 'Application N3 + Lignes N2 + Manuel 2IAM créés atomiquement, log Back horodaté consultable par runId.',
  },
  {
    id: 'P2',
    titre: 'Auditer la conformité Living Mirror N3 ↔ N2 et ajouter rapidement une ligne',
    acteur: 'Humain & IA (2IAM)',
    ecrans: 'N3FRG01END',
    etapes: [
      'N3FRG71ANDACT_VERIFIER_CONFORMITE (Classe B → N2FLG172ANDBACK_VERIFIER_CONFORMITE)',
      'Lecture badge & anomalies sur N3FRG222ANDZONE_STATUT_CONF',
      'Si besoin : N3FRG462ANDACT_AJOUTER_LIGNE_RAPIDE (tiroir latéral → CHUB.DEV.LIGNES.APPLIQUER)',
    ],
    resultatAttendu: 'Verdict R1/R2/R3 à 100 % conforme visible à l’écran et tracé en base.',
  },
  {
    id: 'P3',
    titre: 'Gouverner les modules N2 Transverses (Communes vs Plateforme)',
    acteur: 'Architecte / Humain',
    ecrans: 'N3FRG01END → N3FRG402END',
    etapes: [
      'N3FRG432ANDNAV_ONGLET_TRANSVERSES (Classe A → N3FRG402END)',
      'Filtrage via N3FRG482ANDCHAMP_FILTRE_PORTEE_N2 et N3FRG492ANDCHAMP_FILTRE_PERF_TIER',
      'Inspection de la matrice de dépendance N3FRG502ANDZONE_MATRICE_USAGE_N2',
    ],
    resultatAttendu: 'Repérage immédiat des transverses lourds ou sur-utilisés avant qu’ils ne ralentissent la DSI.',
  },
  {
    id: 'P4',
    titre: 'Générer un nouvel ID 2IAM (bit 0) et le publier dans le Pool JSON RAM (bit 1)',
    acteur: 'Humain & IA (2IAM)',
    ecrans: 'N3FRG21END',
    etapes: [
      'N3FRG522ANDACT_GENERER_ID_2IAM (INSERT PG 17 → trigger EXP_2iam_seq_n3/n2 → synchroniseJson = 0)',
      'Bannière MPV N3FRG442ANDZONE_BANNIERE_ALERTE signale 1 ID en attente (bit 0)',
      'Inspection de l’ID découpé en 5 pastilles dans N3FRG562ANDZONE_VISUALISEUR_IDS',
      'N3FRG192ANDACT_SYNCHRO_IDS_JSON (extraction JSON RAM → bascule bit 0 → 1)',
    ],
    resultatAttendu: 'ID forgé par PG 17 sans retour à 0, immédiatement servi en RAM (< 0,01 ms).',
  },
  {
    id: 'P5',
    titre: 'Propager les IDs de la base vers le code (Dry-Run → Appliquer) & Certifier VCI',
    acteur: 'Humain & IA (2IAM)',
    ecrans: 'N3FRG21END',
    etapes: [
      'N3FRG512ANDACT_SIMULER_MAJ_CODE (Dry-Run Ligne #4 → liste des fichiers & occurrences)',
      'N3FRG332ANDACT_MAJ_CODE_IDS (réécriture atomique mono-passe du code source)',
      'N3FRG342ANDACT_VERIFIER_COHERENCE_IDS (audit VCI → 4 voyants verts sur N3FRG572ANDZONE_RESULTAT_VCI)',
    ],
    resultatAttendu: '100 % alignement Base ↔ Code ↔ Pool JSON, 0 ID orphelin, séquences continues N3/N2.',
  },
  {
    id: 'P6',
    titre: 'Déprécier ou désactiver un ID 2IAM et resynchroniser',
    acteur: 'Humain & IA (2IAM)',
    ecrans: 'N3FRG21END',
    etapes: [
      'Recherche dans N3FRG552ANDCHAMP_FILTRE_IDS',
      'N3FRG532ANDACT_CHANGER_STATUT_ID (statut → deprecie, synchroniseJson repasse à 0)',
      'N3FRG192ANDACT_SYNCHRO_IDS_JSON (ré-extraction pool JSON → bit 1)',
    ],
    resultatAttendu: 'Cycle de vie tracé en base et propagé au pool JSON sans suppression destructive.',
  },
  {
    id: 'P7',
    titre: 'Consulter et piloter la Console Paramètres CHUB & Multi-Instances (Implémenté V1)',
    acteur: 'Admin Plateforme / IA (2IAM)',
    ecrans: 'N3FRG01END → N3FRG392END',
    etapes: [
      'N3FRG402ANDNAV_ONGLET_CHUB (Classe A → N3FRG392END)',
      'Lecture filtrée (N3FRG442ANDCHAMP_CHUB_FILTRE) de la table 4 colonnes Amont / Aval / Nom / Valeur (N3FRG472ANDZONE_TABLE_CHUB)',
      'Réglage N3FRG412ANDCHAMP_CHUB_MODE + N3FRG422ANDCHAMP_CHUB_MULTI_ACTIF + N3FRG432ANDCHAMP_CHUB_NB_INSTANCES',
      'N3FRG452ANDACT_CHUB_SIMULER (Dry-Run anti-conflit de ports) puis N3FRG462ANDACT_CHUB_APPLIQUER',
    ],
    resultatAttendu: 'Visibilité 100 % transparente Amont → CHUB → Aval et pilotage sûr du multi-instances.',
  },
  {
    id: 'P8',
    titre: 'Diagnostiquer une action Back-Office & vérifier les latences P95 DSI',
    acteur: 'Humain & IA (2IAM)',
    ecrans: 'N3FRG202ANDZONE_INSPECTEUR_2IAM → N3FRG31END',
    etapes: [
      'Clic `Voir le log Back` depuis le bandeau Inspecteur 2IAM (ou navigation directe vers N3FRG31END)',
      'Lecture des KPIs SQL P95/moyenne/erreurs sur N3FRG692ANDZONE_STATS_P95_LOGS',
      'Filtrage N3FRG652..N3FRG672 + N3FRG182ANDACT_RECHERCHER_LOGS',
      'N3FRG682ANDACT_VOIR_DETAIL_LOG (tiroir latéral stepsJson + contextJson sans secret)',
    ],
    resultatAttendu: 'Diagnostic horodaté en < 10 secondes sans ouvrir de terminal ni requêter PostgreSQL à la main.',
  },
]);

export const LOTS_REALISATION_V1 = Object.freeze([
  {
    lot: 'Lot UI-1 · Cadre MPV complet & Composants partagés',
    perimetre: 'Activer les 5 modules de la boîte à outils droite `.astra-rail` sur `ForgeCadrePage`, menu `+ Nouveau`, bannière alerte synchro/VCI, ponts chiffrés `.astra-bridges`, badges onglets + créer le composant `<rjs-id2iam-pill>` (visualiseur d’ID découpé en 5 pastilles).',
    fichiersCibles: 'forge-cadre.page.ts, id2iam-pill.component.ts, forge-ui.scss, textes-du-site.json',
    prerequisBack: 'Aucun (100 % données déjà disponibles dans ForgeStore).',
    effort: 'Court',
  },
  {
    lot: 'Lot UI-2 · Écran 4 Usine IDs 2IAM (FID + FMI + VCI) & Écran 6 Journal P95',
    perimetre: 'Rehausser `/forge/manuel` avec les 3 sous-vues (Compteurs PG 17 N3/N2 + Visualiseur IDs + tiroir Générer/Statut + Dry-Run/Appliquer MAJ Code + Tableau d’audit VCI) et rehausser `/forge/journal-2iam` avec KPIs SQL P95 (`LOGS.STATS`) + tiroir détail (`LOGS.DETAIL`).',
    fichiersCibles: 'forge-manuel.page.ts, forge-logs.page.ts, forge.acces.ts, forge.store.ts, forge.types.ts',
    prerequisBack: 'Aucun (toutes les demandes CHUB.DEV.IDS.*, CHUB.DEV.MAJ_IDS.*, CHUB.2IAM.LOGS.* existent déjà !).',
    effort: 'Moyen',
  },
  {
    lot: 'Lot UI-3 · Écran 3 Transverses N2 + Enrichissement Écrans 1 & 2',
    perimetre: 'Créer `/forge/transverses` (Communes vs Plateforme + matrice qui consomme quoi), ajouter la jauge Budget Perf dans le rail droit du Formulaire (`/forge/creer`) et le tiroir d’ajout rapide d’une Ligne N2 dans le Catalogue (`/forge`).',
    fichiersCibles: 'forge-transverses.page.ts, forge-catalogue.page.ts, forge-formulaire.page.ts, forge.application.ts',
    prerequisBack: 'Aucun (CHUB.DEV.TRANSVERSES.LISTER et CHUB.DEV.LIGNES.* existent déjà !).',
    effort: 'Moyen',
  },
  {
    lot: 'Lot UI-4 · Écran 5 Console Paramètres CHUB & Ligne de Service N2 #5 (`dev-fab-chub` / `FCH`) — LIVRÉ',
    perimetre: 'Ligne de Service N2 #5 `dev-fab-chub` (`N2FCH382..412`) + 3 demandes `CHUB.DEV.CHUB.PARAMETRES.*` + écran `/forge/chub` (`N3FRG392END`..`N3FRG482`) livrés et certifiés PG 17 + VCI 94/94.',
    fichiersCibles: 'api/src/modules/exploitation/dev-fab-chub/index.mjs, forge/index.mjs, forge/demandes.mjs, forge-chub.page.ts',
    prerequisBack: 'Livré (3 demandes CHUB.DEV.CHUB.*, 0 impact Jambe 1).',
    effort: 'Livré ✓',
  },
]);
