---
titre: Les limites connues
chapeau: Ce qui fonctionne, mais imparfaitement. Chaque point dit ce qu'il coûte aujourd'hui.
---
## La base

| Limite | Conséquence |
|---|---|
| Une mise à jour recopie toute la base | Longue et gourmande sur une grande base |
| L'empreinte de version ne surveille pas tous les fichiers | Un changement rare peut passer sans être signalé |
| Les reçus sont gardés 7 jours, le mode d'emploi d'origine disait 30 | Une saisie rejouée après 7 jours peut créer un double |
| La base prend 1,4 à 1,5 Ko par demande sous charge | À surveiller en grand volume |
| Environ 400 000 éléments d'essai restent dans la base de Roosevelt | De la place, sans effet sur ses chiffres |

## Plusieurs CHUB

| Limite | Conséquence |
|---|---|
| Un seul CHUB a été chargé, en quatre répliques | Plusieurs CHUB sous charge restent à prouver |
| La façade ne change pas de réplique quand l'une tombe | Les comptes de cette réplique attendent son retour |
| Le CHUB principal, la jambe 2 et les moteurs se lancent ensemble | L'arrêt de l'un peut demander une relance générale |
| La nuit et l'entretien couvrent mal les autres CHUB | À lancer à la main |
| `jambe2NbInstances` et `cellules` n'ont aucun effet | Le simulateur le signale |

## Financement et 2IAM

| Limite | Conséquence |
|---|---|
| Le calcul direct est passé de 3,8 à 10,8 ms entre deux essais | Cause inconnue |
| Les numéros 2IAM ne se chargent pas à l'installation | Deux programmes à lancer ensuite |
| L'égalité entre 2IAM et le geste humain n'est pas prouvée sur la base réelle | Pas d'usage autonome |

## Exploitation et écrans

| Limite | Conséquence |
|---|---|
| Onze des douze incidents n'ont pas été joués | Fiches à éprouver |
| Serveur Linux, Cloud et Kubernetes jamais installés en réel | Modèles contrôlés dans leur forme seulement |
| La Forge écrit dans le dossier du site, un fichier après l'autre | Une écriture interrompue se nettoie à la main |
| Une partie des données de la jambe 2 est simulée | Toujours marquée comme telle |
| Environ 25 défauts mineurs d'écran relevés | Aucun ne fausse un chiffre |
| Quatre espaces par section presque vides | À remplir section par section |
