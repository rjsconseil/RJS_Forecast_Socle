# Point de reprise du corpus

Mis à jour le 26 décembre 2026.

## Fait
- RJSF-MR-01, Moteur du site : version 0.10, mis à jour (Lot 2 : PG 17, purge `M_journal`, parité seuils SQL, 16 triggers `M_transitions` actifs), reconstruit (114 pages, 0 défaut).
- RJSF-MR-02, Moteur de Financement : version 0.10, mis à jour (Lot 1 : autonomie 9,8/10, bascule réelle des enveloppes Forecast sur le schéma `"Financement"`, équivalence croisée 14 indicateurs), reconstruit (118 pages, 0 défaut).

## À faire ensuite, au prochain accord de Roosevelt
1. RJSF-DA-01 : rien n'est écrit. Commencer par lire `docs/socle/Tome10*`, `api/src/produit/chub-catalogue.mjs`, `chub-interfaces.mjs`, `web/src/app/platform/`, puis écrire en partant des racines (Moteur Général, puis partie Forecast, puis financement).
2. La suite ci-dessous, dans l'ordre.
3. Les deux manuels passent en version 1.0 quand Roosevelt les valide.

## En pause, sur décision de Roosevelt
- RJSF-DA-01 (plateforme), rapport d'audit, registre des écarts, manuel CHUB, classeurs, manuels d'exploitation et de développement.

## Pour reconstruire un manuel
Depuis ce dossier : `node outils/construire.mjs 2-moteur-de-financement`. Le texte est dans `2-moteur-de-financement/*.md`, les schémas dans `schemas/financement.mjs`. La construction signale elle-même les défauts de mise en page.
