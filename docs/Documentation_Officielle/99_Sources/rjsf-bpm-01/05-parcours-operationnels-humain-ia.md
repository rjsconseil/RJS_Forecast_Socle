---
titre: Les 8 Parcours Opérationnels — Double Lecture Humain ↔ IA (2IAM)
courant: 8 Parcours Humain ↔ IA
chapeau: Comment accomplir les huit tâches majeures de Mon projet de vie, présentées en miroir exact entre les clics d’un utilisateur humain dans le navigateur et les séquences exécutées à la volée par une IA via CHUB.2IAM.PROTOCOLE.EXECUTER (Pivot Autonome 2IAM :3430).
---
## Principes d’exécution des parcours à la volée (`2M9`)

Conformément à la spécification **`RJSF-J2-2M-03 v0.3`** (architecture pure sans modes stockés ni bassine), aucun parcours n’est figé dans une table de recettes : **chaque agent IA compose à la volée son tableau `etapes[]`** en combinant les séquences certifiées `1..115` qu’il lit dans le manuel vivant (`CHUB.2IAM.MANUEL.LIRE`, `appCode: "mon-projet-de-vie"`) et dans les écrans (`CHUB.2IAM.ECRANS.LIRE`, `idProjet: "forecast-bpm"`).

Les **8 parcours canoniques** ci-dessous sont strictement identiques à ceux stockés dans `api/data/2iam/mon-projet-de-vie.manuel-2iam.json`.

## Synthèse des 8 parcours guidés (Humain ↔ Séquences `2IAM` exactes)

| Code | Parcours opérationnel | Étapes humaines dans BPM | Séquence `2IAM` exacte (`cible` + `CHUB`) |
| :---: | :--- | :--- | :--- |
| **P1** | **Météo, trésorerie & directives** (`bpm.parcours.meteo-et-pilotage`) | Passer sur *Prévisions & Météo* et lire la météo 3 sections, la trésorerie 6 cycles et les directives d’épargne. | `#17` (Nav) → `#23` (`CHUB.PILOTAGE.METEO.LIRE`) → `#25` (`CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE`, `{ cycles: 6 }`) → `#27` (`CHUB.PILOTAGE.DIRECTIVES.LIRE`) |
| **P2** | **Budget récurrent** (`bpm.parcours.budget-recurrent`) | Ouvrir *Budget récurrent*, lire le budget type, déclarer un revenu mensuel puis une charge récurrente. | `#21` (Nav) → `#28` (`CHUB.BUDGET.TYPE.LIRE`) → `#29` (`CHUB.ENTREE.CREER`, `income`) → `#30` (`CHUB.ENTREE.CREER`, `charge`) |
| **P3** | **Simuler & saisir une opération** (`bpm.parcours.saisie-et-apercu`) | Ouvrir l’éditeur d’opération, renseigner montant & poste, vérifier l’aperçu sans écriture puis enregistrer. | `#62` (`CHUB.ENTREE.CREER`) · `#93` (Montant) → `#49` (`CHUB.MOUVEMENTS.APERCU.SIMULER`) → `#19` (`CHUB.ENTREE.CREER`, `requestKey`) |
| **P4** | **Poste personnel & plafond** (`bpm.parcours.plafonds-et-postes`) | Basculer sur *Postes*, créer un poste personnel, revenir sur *Plafonds* et fixer le plafond du poste. | `#61` → `#67` → `#70` → `#68` (`CHUB.POSTES.CREER`) → `#72` → `#66` (`CHUB.PLAFONDS.DEFINIR`, `expectedRevision`) |
| **P5** | **Import bancaire CSV / OFX** (`bpm.parcours.import-bancaire`) | Sur *Mouvements*, ouvrir l’import bancaire, analyser en aperçu sans écriture puis confirmer l’import atomique. | `#63` (Ouvrir dialogue) → `#90` (`CHUB.MOUVEMENTS.IMPORT.APERCEVOIR`) → `#91` (`CHUB.MOUVEMENTS.IMPORT.EXECUTER`, `requestKey`) |
| **P6** | **Projet, enveloppe & tâche** (`bpm.parcours.projet-et-taches`) | Ouvrir *Projets*, créer un projet, allouer son enveloppe (0 flux), créer une tâche et attribuer sa part. | `#43` (Nav) → `#102` (`CHUB.PROJETS.CREER`) → `#103` (`CHUB.PROJET.ENVELOPPE.ALLOUER`) → `#105` (`CHUB.TACHES.CREER`) → `#106` (`CHUB.TACHE.PART.DEFINIR`) |
| **P7** | **Clôture de cycle & bilans** (`bpm.parcours.cloture-cycle`) | Ouvrir *Clôture*, lire les 4 sections, arbitrer chaque point ouvert, finaliser irréversiblement puis lire *Bilans*. | `#18` (Nav) → `#107` (`CHUB.CLOTURE.PARCOURS.LIRE`) → `#108` (`CHUB.CLOTURE.DECIDER`) → `#84` (`CHUB.CLOTURE.FINALISER`, `requestKey`) → `#83` (Nav Bilans) |
| **P8** | **Patrimoine, actif & objectif daté** (`bpm.parcours.patrimoine-objectifs-actifs`) | Lire le stock patrimonial, créer un actif, régler le cap dans *Projection*, créer puis relire un objectif daté. | `#35` (`CHUB.PATRIMOINE.DETAIL.LIRE`) → `#78` (`CHUB.PATRIMOINE.ACTIFS.CREER`) → `#34` (Nav) → `#73` (`CHUB.VISION.MODIFIER`) → `#37` (`CHUB.OBJECTIFS.CREER`) → `#38` (`CHUB.OBJECTIFS.LISTER`) |

## Exemple complet d’exécution IA via le Pivot Autonome `2IAM` (`P8` — Objectif daté)

Voici la requête exacte envoyée par une IA externe au **Dispatcheur Bi-CHUB (`:3400`)** avec le cookie de session HMAC de l’utilisateur pour simuler le clic sur **« Créer un objectif daté »** (`PF-J1A-0112` · `N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE / #37`) :

```json
POST /api/chub/demande
{
  "demande": "CHUB.2IAM.PROTOCOLE.EXECUTER",
  "entree": {
    "requestKey": "rk-ia-bpm-goal-20261230-01",
    "idProjet": "forecast-bpm",
    "cible": 37,
    "depart": "mpv-quotidien",
    "autoNaviguer": true,
    "payload": {
      "label": "Apport résidence principale",
      "type": "achat",
      "date": "2030-06-01",
      "targetToday": 25000,
      "requestKey": "rk-bpm-goal-20261230-01"
    }
  }
}
```

### Ce qui se passe en coulisses (100 % agnostique des jambes)

1. **Routage Bi-CHUB (`:3400 → :3430`)** : le Dispatcheur reconnaît la demande autonome `CHUB.2IAM.PROTOCOLE.EXECUTER` (déclarée dans `moteursAutonomes.2iam`) et la transmet au **Service Autonome `2IAM` hors-jambe (`:3430`)** avec le cookie HMAC de l’utilisateur (fonctionne même si la Jambe 2 `:3420` est éteinte).
2. **Résolution & Garde `iso_strict` (`2m_moteur/`)** : le Moteur `2IAM` résout `cible = 37` en `O(1)` (`N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE`, écran `mpv-objectifs-dates`, cible amont `CHUB.OBJECTIFS.CREER`), vérifie la certification **`100 % ISO`** (`422 FORBIDDEN_BY_RULE` sinon), calcule le plus court chemin Sitemap (`mpv-quotidien → mpv-patrimoine → mpv-objectif → mpv-objectifs-dates`) et pose l’en-tête anti-boucle `x-rjs-2iam-hop: 1`.
3. **Appel amont (`:3430 → :3400 → :3410`)** : l’adaptateur `adaptateur-2iam.mjs` poste **exactement la même requête `CHUB.OBJECTIFS.CREER`** que l’IHM Angular vers le Dispatcheur `:3400`, qui l’achemine vers la **Jambe 1 (`:3410`)** où l’objectif est persisté en ACID dans PostgreSQL 17.
4. **Retour 100 % ISO** : l’IA reçoit `resultat.statutSortie = 201`, la réponse JSON exacte de Jambe 1, la trace `ecransVisites` et l’enveloppe `_2iamResult` (`triggerUiId: "N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE"`, `triggerSeq: 37`, `chubDemande: "CHUB.2IAM.PROTOCOLE.EXECUTER"`).
