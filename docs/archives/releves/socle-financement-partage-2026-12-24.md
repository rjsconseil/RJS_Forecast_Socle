# Relevés — les projets de Budget Famille sur le Financement commun (24 décembre 2026)

Mode socle. Comparaison avec le lot précédent (un réglage pour chaque module), sur des bases d'essai jetables.

## Réponses comparées

| Jeu | Réponses | Écarts |
|---|---|---|
| Budget Famille, parcours complet sur une base neuve | 6 294 | 0 |
| Budget Famille, base du lot précédent reprise par la migration | 354 | 0 |
| BPM, lectures et écritures sur une base reprise | 1 212 | 0 sur les chiffres |

L'ordre des listes n'est pas comparé quand aucun écran ne le lit. Pour BPM, chaque enveloppe rend en plus ses six comportements
et ses sources ; hors comparaison, comme avant : le catalogue du calendrier, la liste des sections et les contrôles d'intégrité.

## Données déplacées par la migration `financement-partage`

| Information | Avant | Maintenant |
|---|---|---|
| Enveloppe d'un projet | Trois montants dans `FB_projets` | `M_envelopes` (`shared`), une ligne `M_envelope_sources` par source |
| Comportements de l'enveloppe | Dans le code de l'application | `FN_envelope_rules`, reçus à la création des réglages de l'application |
| Dépassement demandé ou accordé | `FB_depassements` | `M_envelope_overruns` (`shared`) |

| Table | Avant | Après |
|---|---|---|
| `FB_projets` | 2 | 2 |
| `FB_lots` | 2 | 2 |
| `FB_depassements` | 1 | supprimée |
| `M_envelopes` | 0 | 2 |
| `M_envelope_sources` | n'existait pas | 6 |
| `FN_envelope_rules` | 0 | 2 |
| `M_envelope_overruns` | 0 | 1 |
| `MQ_operations` | 24 | 24 |

124 tables avant, 125 après : `FB_depassements` part, `M_envelope_sources` arrive avec sa table de résultats gardés, `FN_res_sources`.

## Fonctions : lignes, valeurs et EXPLAIN ANALYZE

À gauche la base d'avant, à droite la même base reprise. Nombre de lignes, empreinte des valeurs, durée, blocs lus.

```
FUNC_FB_lots               2 l. c59f6032 0.20 ms 7 blocs    |  2 l. c59f6032 0.44 ms 14 blocs
FUNC_FB_projets            2 l. b48ddcba 0.99 ms 19 blocs   |  2 l. b48ddcba 1.71 ms 54 blocs
FUNC_FB_patrimoine         4 l. ad0b220f 1.53 ms 27 blocs   |  4 l. ad0b220f 0.75 ms 20 blocs
FUNC_FB_synthese           1 l. aeadfb87 1.03 ms 20 blocs   |  1 l. aeadfb87 1.56 ms 55 blocs
FUNC_FB_alertes            16 l. 0078652e 4.34 ms 87 blocs  |  16 l. 0078652e 5.98 ms 122 blocs
FUNC_FB_actions            6 l. a2e7e417 1.86 ms 51 blocs   |  6 l. a2e7e417 2.89 ms 95 blocs
FUNC_FB_taches             2 l. 4185a805 0.26 ms 9 blocs    |  2 l. 4185a805 0.47 ms 16 blocs
FUNC_FB_groupes            43 l. ff9ea4b5 0.83 ms 19 blocs  |  43 l. ff9ea4b5 0.84 ms 26 blocs
FUNC_FB_calendrier         81 l. 7b762dc5 2.25 ms 26 blocs  |  81 l. 7b762dc5 2.02 ms 26 blocs
FUNC_MB_partage_cycles     64 l. f403be12 2.56 ms 13 blocs  |  64 l. f403be12 1.77 ms 13 blocs
FUNC_PT_partage_epargne    4 l. ed79c855 0.29 ms 8 blocs    |  4 l. ed79c855 0.34 ms 8 blocs

FUNC_FN_enveloppes             2 l. 0.89 ms 32 blocs
FUNC_FN_soldes_sous_elements   2 l. 0.28 ms 11 blocs
FUNC_FN_sources                6 l. 0.37 ms 11 blocs
```

## Vitesse d'un enregistrement

Foyer de 6 projets et 24 lots, médiane de 40 enregistrements, deux passages de chaque version en alternance.

| Mouvements déjà saisis | Avant | Maintenant |
|---|---|---|
| 40 | 65 et 61 ms | 64 et 70 ms |
| 280 | 90 et 89 ms | 93 et 101 ms |

Les lectures (liste, fiche, accueil) prennent le même temps. Un enregistrement coûte quelques millisecondes de plus dans un grand
foyer. Une première version montait à 117 ms ; quatre changements l'ont ramenée là :

- les enveloppes d'une personne et celles d'un foyer se calculent à part, une écriture de l'un ne recalcule pas l'autre ;
- les mouvements sont lus une seule fois quel que soit le nombre de projets ;
- les lots et l'épargne lisent seulement les montants dont ils ont besoin ;
- l'arrondi d'une formule est écrit en toutes lettres dans la fonction compilée (`M_FUNC_arrondi_sql`), sans appel de fonction.
  Tous les calculs du site en profitent, avec le même résultat.

## Les six réglages du Financement

Chacun a maintenant un effet, vérifié en le changeant (`api/test/financement-partage.test.mjs`).

| Réglage | BPM | Budget Famille |
|---|---|---|
| Plusieurs dépassements en attente | Non | Oui |
| Un dépassement accordé se facture | Au cycle | Non |
| Ce qui paie un dépassement | Le cycle | Le cycle |
| Projet ouvert avec 0 € | Non | Oui |
| Ce qu'un lot ou une tâche réserve | Sa part déclarée | Le plus grand de sa part et de ce qui est payé ou engagé |
| Un projet terminé rend ce qui n'est pas dépensé | Non | Oui |

Une enveloppe garde les réglages reçus à sa création : les changer ensuite ne modifie que les nouveaux projets.

## Écarts avec le plan

- `ouvrirPartage` ne demande ni nom ni signature à l'appelant : l'appel signé les porte déjà.
- La règle « plusieurs sources, au moins une source » touche deux tables. Elle est tenue à l'écriture (refus) et par le contrôle
  d'intégrité FN-01, pas par une contrainte de colonne.
- Les lots lisent `FUNC_FN_soldes_sous_elements`, plus courte que `FUNC_FN_ventilations`, pour la vitesse.
- La formule « Enveloppe du projet » de Budget Famille devient « Plafond » du Financement. Les autres formules personnalisées sont reprises ;
  une version personnalisée de celle-là ne l'est pas, car les montants qu'elle recevait ont changé.
