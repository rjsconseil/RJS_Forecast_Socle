# Relevés — chaque interface ne charge que ses propres textes (24 décembre 2026)

Mode socle. Comparaison avec le lot précédent (montants cachés de Budget Famille), sur les mêmes bases d'essai jetables.
Aucune requête SQL ne change : le tri se fait en mémoire, sur des textes déjà lus.

## Poids de la première réponse du serveur

`npm run chub:bench` : la réponse que le site attend avant d'afficher sa première page (`CHUB.REGLAGES.BOOTSTRAP.LIRE`), en octets.

| Interface ouverte | Avant | Après | Écart | Compressée avant | Compressée après |
|---|---:|---:|---:|---:|---:|
| BPM-Astra | 632 673 | 505 123 | − 20 % | 164 453 | 131 389 |
| Mon projet de vie | 632 673 | 443 997 | − 30 % | 164 453 | 116 064 |
| Budget Famille | 632 673 | 373 500 | − 41 % | 164 453 | 97 024 |

La limite vérifiée par les contrôles GitHub passe de 650 000 à 520 000 octets, pour chacune des trois interfaces.

## Ce que le navigateur reçoit à l'ouverture

Chromium, site construit, réponse et programme du site compressés comme en production. Le programme du site maigrit aussi : il
n'embarque plus que les textes de son cadre (157 025 → 26 971 octets).

| Page ouverte | Réponse avant | Réponse après | Programme avant | Programme après | Total |
|---|---:|---:|---:|---:|---:|
| `/bpm-astra` | 150 306 | 120 769 | 390 072 | 360 924 | − 11 % |
| `/mon-projet-de-vie` | 150 306 | 106 992 | 392 569 | 363 427 | − 13 % |
| `/famille` | 150 306 | 89 834 | 382 908 | 353 862 | − 17 % |

## Passer d'une interface à l'autre

Les textes qui manquent sont lus une seule fois, avant l'affichage de la page. Octets avant compression, et compressés.

| De | Vers | Octets | Compressés |
|---|---|---:|---:|
| BPM-Astra | Mon projet de vie | 21 918 | 5 621 |
| BPM-Astra | Budget Famille | 117 967 | 24 183 |
| Mon projet de vie | BPM-Astra | 77 003 | 16 497 |
| Budget Famille | Mon projet de vie | 192 407 | 37 748 |
| Budget Famille | BPM-Astra | 246 520 | 47 161 |
| toute page | Réglages › pages de textes | 563 817 | 106 347 |

## Textes affichés

L'ancienne et la nouvelle version, ouvertes sur la même base, comparées texte par texte : titres, contenus, étiquettes, aides de
champ, choix des listes.

| Comparaison | Pages | Textes | Textes changés |
|---|---:|---:|---:|
| chaque page ouverte seule | 121 | 68 656 | 0 |
| toutes les pages à la suite dans la même fenêtre, en alternant les interfaces | 117 | 64 230 | 0 |

Les seuls écarts relevés : l'heure de lecture, les identifiants tirés au hasard et un numéro de ligne de code.

## Garde-fous

- `api/test/textes-par-interface.test.mjs` : chaque interface reçoit tous les textes que ses écrans nomment, aucun de ceux que
  seules les autres affichent, et le catalogue est entier une fois les trois ouvertes.
- `api/test/catalogue-du-site.test.mjs` : l'index des textes par interface suit le code du site.
- `e2e/textes-par-interface.e2e.mjs` : dans le navigateur, seulement ce qui manque à chaque passage, aucune clé affichée, et la
  reprise après une lecture en échec.
- `npm run chub:bench -- --verifier` : la limite de poids, interface par interface.
