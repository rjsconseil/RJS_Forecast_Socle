# Documentation officielle V3

11 documents et 2 classeurs décrivent la plateforme RJS Forecast 3.0.0, telle qu'elle est dans le code au 31 décembre 2026.

**Pour s'y repérer : [`00_REPERTOIRE-DOCUMENTATION-OFFICIELLE_V3.xlsx`](00_REPERTOIRE-DOCUMENTATION-OFFICIELLE_V3.xlsx).** Il donne la liste, les chapitres, par où commencer selon le besoin et ce que chaque document remplace.

| Référence | Document | Pages | Ce qu'on y trouve |
|---|---|---:|---|
| RJSF-DA-01 | [Architecture de la plateforme](1_Architecture/RJSF-DA-01_Architecture-de-la-plateforme.pdf) | 37 | La vue d’ensemble : façade, CHUB, jambe 2, trois moteurs, niveaux N0 à N3, coquille du site, sécurité et contrôles. |
| RJSF-DA-02 | [Architecture multi-CHUB](1_Architecture/RJSF-DA-02_Architecture-multi-CHUB.pdf) | 23 | Plusieurs CHUB derrière une façade : comptes, données, répliques, pannes, mesures de charge et dimensionnement. |
| RJSF-MR-01 | [Moteur du site](2_Moteurs/RJSF-MR-01_Moteur-du-site.pdf) | 116 | Le moteur `M_` et son m_shell : réglages, calculs, cycles, écriture, lecture, installation et limites. |
| RJSF-MR-02 | [Moteur de Financement](2_Moteurs/RJSF-MR-02_Moteur-de-Financement.pdf) | 119 | Le moteur `F_` : la vie d’une enveloppe, ses organes, son service autonome et son branchement au site. |
| RJSF-MR-03 | [Moteur 2IAM](2_Moteurs/RJSF-MR-03_Moteur-2IAM.pdf) | 18 | Le moteur `2M_` : numéroter les éléments d’écran pour qu’une IA comprenne le site et agisse par CHUB. |
| RJSF-MR-04 | [CHUB](3_CHUB/RJSF-MR-04_CHUB.pdf) | 19 | Le passage unique entre les écrans et le serveur : demandes, transports, contrats, erreurs, temps réel, SDK et administration. |
| RJSF-MD-01 | [Développement, paramétrage et Forge](4_Developpement/RJSF-MD-01_Developpement-parametrage-et-Forge.pdf) | 40 | Les gestes : installer un poste, créer une application, ajouter une demande et un calcul, régler, passer les contrôles, se servir de la Forge. |
| RJSF-ME-01 | [Installation et déploiement](5_Exploitation/RJSF-ME-01_Installation-et-deploiement.pdf) | 20 | Installer, configurer, mettre à jour, livrer et revenir en arrière, sur Mac, serveur Linux ou Docker. |
| RJSF-ME-02 | [Exploitation et supervision](5_Exploitation/RJSF-ME-02_Exploitation-et-supervision.pdf) | 21 | Le quotidien, les douze incidents types, les performances, les mesures et les outils de la jambe 2. |
| RJSF-MA-01 | [Les applications](6_Applications/RJSF-MA-01_Les-applications.pdf) | 20 | Ce que fait chaque application, ses notions, ses règles et ce qu’elle demande aux services communs. |
| RJSF-ST-01 | [Méthode, limites et trajectoire](7_Trajectoire/RJSF-ST-01_Methode-limites-et-trajectoire.pdf) | 17 | La méthode GIAM, le nommage, ce que la V3 ne fait pas encore, et l’ordre des travaux. |
| RJSF-RP-01 | [Répertoire des objets](8_Repertoires/RJSF-RP-01_Repertoire-des-objets.xlsx) | | Toutes les listes : tables, champs, fonctions, réglages, formules, demandes, commandes, variables. |

## Tenir la documentation à jour

1. Corriger le chapitre dans `99_Sources/<document>/`.
2. `npm run docs:officielle:construire` refait les PDF et refuse tout défaut de mise en page.
3. `npm run docs:officielle:repertoire` refait le fichier de repérage et ce texte. Avec `-- --base <base d'essai>`, il refait aussi le répertoire des objets.
4. `npm run docs:officielle:verifier` contrôle le tout ; GitHub le lance à chaque livraison.

La liste des documents n'est écrite qu'une fois, dans `99_Sources/outils/corpus.mjs`. Aucun autre PDF n'est admis dans ce dossier.

_Fichier généré par `npm run docs:officielle:repertoire`._
