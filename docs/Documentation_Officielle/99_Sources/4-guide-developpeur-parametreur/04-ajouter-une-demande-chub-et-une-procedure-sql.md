---
titre: Ajouter une procédure SQL et une demande CHUB
chapeau: Le parcours exact en sept étapes pour exposer une nouvelle capacité métier depuis PostgreSQL 17 jusqu'à la Zone Tampon Angular sans enfreindre aucune porte CI.
pieces: `M_procedures`, `M_readings`, `M_transitions`, `SY_creation_requests`
---
## La règle de propagation verticale

Dans RJS Forecast, une nouvelle fonctionnalité naît toujours **depuis la base PostgreSQL 17 vers l'écran**, jamais l'inverse. Toute logique de calcul s'écrit en SQL dans une procédure enregistrée (`M_procedures`), s'expose par une lecture nommée (`M_readings`) ou une commande Object Management, se déclare dans `chub-catalogue.mjs`, puis se consomme côté Angular via le contrat TypeScript généré.

{{figure: anatomie-demande-chub | Parcours complet en sept étapes de la procédure SQL jusqu'au relais Angular. :: Chaque flèche correspond à un artefact contrôlé en CI.}}

:::detail Clés Pivots `PF-*` (section)
`M_procedures` (`PF-J1M-0604`) ; `M_readings` (`PF-J1M-0598`) ; `chub-catalogue.mjs` (`PF-CHC-0001`) — Onglet(s) : `03e_J1_Moteur1_public`, `02c_CHUB_Catalogue_Client`.
:::

## Étapes détaillées côté serveur et SQL

1. **Écrire la procédure SQL** dans le fichier `base-de-donnees/objets/<nn>-<domaine>.sql` correspondant : respecter le mécanisme commun de `M_procedures` (signature d'entrées, empreinte de cache dans `M_fingerprints`, lignes gardées dans la table `<SEC>_res_…` de la lecture). Pour une lecture, l'inscrire dans `M_readings` afin qu'aucune lecture ne reste hors procédure (`controle:procedures`).
2. **Gérer les états et transitions** : déclarer toute machine à états dans `M_states` et `M_transitions` et ne jamais comparer un code d'état en dur dans le JavaScript (`ETATS.*` / `PREDICATS_ETATS.*`, vérifié par `controle:etats`). Les 16 déclencheurs `M_TRIG_transition_*` protègent aussi les mises à jour SQL directes ({{MR-01 § 9}}).
3. **Déclarer la route dans le module propriétaire (`N0`–`N3`)** : pour une commande d'écriture (`POST`/`PUT`), passer par Object Management avec clé d'idempotence `requestKey` (`SY_creation_requests`) et contrôle de concurrence optimiste `expectedRevision`. Si un module N3 invoque un service N2, il signe toujours son appel (`M_app_signatures`).
4. **Inscrire la demande dans le catalogue CHUB** (`api/src/produit/chub-catalogue.mjs`) : choisir une intention explicite `CHUB.<DOMAINE>.<OBJET>.<ACTION>`, son exposition (`ecran` ou `back-office`) et ses droits RBAC.
5. **Exercer la demande dans le scénario de contrat** (`api/scripts/champs-chub.mjs` ou `champs-chub-<id>.mjs`) : toute demande ajoutée au catalogue doit être réellement appelée sur base d'essai pour que sa photo d'entrée/sortie soit figée.
6. **Régénérer les trois familles de contrats** :

```bash
export SOCLE_PG_URL_ESSAIS=postgres://rjsdesign@localhost:5432/socle_test
npm run contrat -- --maj
npm run chub:contrats -- --maj
npm run chub:schemas -- --maj
```

7. **Vérifier immédiatement les portes serveur** :

```bash
npm run api:check && npm run controle:chub -- --verifier \
  && npm run controle:procedures -- --verifier \
  && npm run controle:calculs-js -- --verifier
```

:::retenir
Si `npm run contrat` ou `npm run controle:chub -- --verifier` échoue, c'est toujours qu'une des étapes 4, 5 ou 6 manque : corriger la déclaration plutôt que contourner le contrôle.
:::

:::detail
Références : `api/src/produit/chub-catalogue.mjs`, `api/scripts/champs-chub.mjs`, `scripts/controle-chub.mjs`, `scripts/controle-procedures.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`M_procedures` (`PF-J1M-0604`) ; `M_readings` (`PF-J1M-0598`) ; `M_states` (`PF-J1M-0593`) ; `M_transitions` (`PF-J1M-0612`) ; `SY_creation_requests` (`PF-J1M-0619`) ; `M_app_signatures` (`PF-J1M-0577`) ; `api/src/produit/chub-catalogue.mjs` (`PF-CHC-0001`) ; `scripts/controle-chub.mjs` (`PF-GOU-0025`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03e_J1_Moteur1_public`, `02c_CHUB_Catalogue_Client`, `05_Gouvernance_CI_Liv`.
:::
