---
titre: Décisions et suite
chapeau: Une décision est prise, quatre attendent. Les travaux sont rangés dans l'ordre où ils apportent le plus.
---
## À décider

| Question | Recommandation |
|---|---|
| Un schéma ou une base par CHUB ? | Un schéma pour commencer, une base dès que la charge ou le responsable diffère |
| Faut-il charger trois CHUB distincts ? | Oui, avant d'ouvrir un second CHUB à un public |
| Combien de temps garder les journaux ? | 7 jours pour les relevés et les reçus, 30 jours pour 2IAM, tout pour le journal métier |
| `/healthz` doit-il échouer pour un seul CHUB ? | Non : signaler le manque, échouer si la façade ne sert plus rien |

## Les travaux, dans l'ordre

1. Charger deux puis trois CHUB distincts, avec l'arrêt de l'un d'eux pendant l'essai.
2. Faire basculer la façade vers une réplique vivante.
3. Rendre le principal, la jambe 2 et les moteurs indépendants au lancement.
4. Étendre l'entretien et les sauvegardes à tous les CHUB et à leur Financement.
5. Comprendre la croissance de la base et le ralentissement du calcul de Financement.
6. Ajouter une page qui liste les CHUB, leur lot et leur état.
7. Permettre plusieurs exemplaires de la jambe 2 et de 2IAM, ou retirer les réglages `jambe2NbInstances` et `cellules` qui n'ont pas d'effet.

Ces travaux sont repris avec ceux des autres sujets dans `RJSF-ST-01`.

:::detail
Guide du dépôt : `docs/socle/MULTI-CHUB.md`. Code : `shared/exploitation/chubs.mjs`, `scripts/dispatcheur-bi-chub.mjs`, `shared/exploitation/identity-directory.mjs`, `scripts/start.mjs`.
:::
