---
titre: Écrire sans risque
chapeau: Double-clic, deux onglets, réseau coupé, deux personnes en même temps : chaque cas a sa protection.
---
## Quatre protections

| Risque | Protection | Réponse |
|---|---|---|
| Un geste envoyé deux fois | `requestKey`, 8 à 200 caractères | Le premier résultat est rendu, rien n'est écrit deux fois |
| Une clé réutilisée pour autre chose | Empreinte du contenu | `409 IDEMPOTENCY_CONFLICT` |
| Un objet modifié entre-temps | `expectedRevision` | `409 STALE_VERSION` |
| Plusieurs objets à la fois | `expectedRevisions` | Tout passe ou rien ne passe |

121 demandes acceptent une clé, 122 une révision.

## L'aperçu

Vingt-deux demandes simulent sans écrire. Elles suivent les mêmes règles que l'écriture, montrent l'avant et l'après, puis annulent. L'écran et l'écriture finale donnent donc le même chiffre.

## Le direct

Après une écriture, CHUB prévient les autres onglets et les autres répliques par le flux. L'onglet qui a écrit ne se prévient pas lui-même. Chacun relit seulement ce qui a changé.

:::limite Durée des reçus
Un reçu garde la trace d'une clé. La documentation d'origine annonçait trente jours ; l'entretien du code en garde sept. La durée à retenir reste à décider, dans `RJSF-ST-01`.
:::
