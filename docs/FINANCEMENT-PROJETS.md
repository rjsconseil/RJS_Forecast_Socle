# Le financement des projets de la vie

_17 novembre 2026. Comment le projet de vie finance ses projets, comment leurs frais pèsent sur les cycles
et sur le patrimoine, et ce qui reste à décider._

## Le parcours, tel que BPM l'applique

1. **Le projet de vie attribue** une enveloppe à un projet de la vie. L'attribution ne coûte rien au cycle :
   elle réserve un droit à dépenser, présenté dans le registre sans entrer dans les totaux.
2. **Le projet répartit** son enveloppe en parts entre ses tâches. Une tâche peut demander plus ; un
   dépassement d'enveloppe se demande et s'accorde.
3. **Les tâches règlent** leurs dépenses. Une dépense réglée compte dans le **cycle où elle est payée**
   (date réelle), comme dépense « Projets de la vie ».
4. **Le cycle les retient** : elles réduisent son résultat.
5. **Le patrimoine reçoit le reste** : à la clôture, le résultat du cycle, projets déduits, rejoint le patrimoine.

## Ce qui est en place (17 novembre 2026)

- **Bilan de chaque cycle** (`/projet-de-vie/bilans`) : entrées, dépenses par nature (indispensables,
  courantes, projets), résultat, patrimoine avant et après, projets de la vie (réglé ce cycle, enveloppe,
  réglé depuis l'attribution), postes, plafonds dépassés, échéances, décisions, et faits marquants.
  Le bilan est **enregistré dans la clôture** et ne change plus ensuite. Une clôture faite avant les bilans
  est recalculée avec les données actuelles, et le dit. La période en cours a un bilan provisoire.
- **Coût des projets pour le patrimoine** : chaque bilan dit ce que les projets ont retenu du résultat versé
  (« sans eux, le patrimoine aurait reçu X de plus ») ; la page cumule ce qui a déjà été retenu sur les
  cycles clos.
- **Cycles qui ont financé un projet** : le tableau « Ce que les projets ont coûté, cycle par cycle » des
  bilans, et le bloc « Financé par vos cycles » de l'onglet budget de chaque fiche projet.
- **Le parcours du financement** en cinq étapes, avec les montants réels, en tête de « Financer et décider ».

## Évolutions métier paramétrables (livrées le 25 décembre 2026, inactives par défaut)

Les trois mécanismes suivants sont désormais **implémentés dans le socle** et **100 % paramétrables par application** depuis `/admin/Patrimoine` et `/admin/Financement` (tous réglés à `false` par défaut afin de laisser les applications existantes fonctionner exactement comme décrit ci-dessus ; voir aussi [Tome 8](socle/Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md#3-les-5-propositions-dévolution-structurantes-a--e) et [Tome 10 §20.3](socle/Tome10-DOCUMENTATION-CHUB-MOTEUR-ET-ARCHITECTURE-FORECAST-GPT.md#203-cinq-mécanismes-métier-paramétrables-a-à-e)) :

- **A. Actifs patrimoniaux, 3 modes de financement et valorisation par type (Lot 3 · `patrimoine.actifsActifs`, `financement.modeInvestissementActif`)** : tables `PT_assets` et `PT_asset_valuations`, colonne `MQ_operations.assetId` et `FN_envelope_rules.projectKind` (`'consumption' | 'investment'`). Trois modes d'acquisition atomiques sur `CHUB.PATRIMOINE.ACTIFS.CREER` (*patrimoine seul* → opération blanche à `t0`, *budget seul* → dépense budgétaire tracée au bilan dans `investments`, *mixte* → prélèvement liquidités `−P` + dépense budgétaire `B`). Séparation **Liquidités / Valeur des actifs / Patrimoine total**, appréciation ou dépréciation signée par type réglable dans `/admin/Patrimoine` (`M_FUNC_valeur_actif`), réévaluation manuelle et cession (jamais comptées en revenu de cycle), projection duale dans `M10b`.
- **B. Réservation prévisionnelle de l'enveloppe sur le solde prévu (Lot 1 · `financement.reserverEnveloppeSurPrevu`)** : `PROC_MB_sommes_periodes` calcule le seul reliquat non payé ni déjà engagé dans la période (`bpm.enveloppesReservees`) et le retranche de `bpm.soldeAttendu`, sans double comptage et sans impact sur le résultat réalisé ni la clôture.
- **C. Étalement et provisionnement multi-cycles d'un gros projet (Lot 2 · `financement.etalementActif`)** : étalement sur `N` périodes (`spread: { periods, startKey?, perPeriod? }` sur `CHUB.PROJET.ENVELOPPE.ALLOUER`), intégré aux provisions de `CHUB.PILOTAGE.DIRECTIVES.LIRE` (`spreadProvisions`) et consigné en `epargneAffecteeProjetsCents` dans le bilan figé à la clôture **sans jamais modifier `resultCents` ni `PT_capitalizations`**, avec libération automatique au fil des règlements réels.
- **Projets financés par le patrimoine (codé le 17 novembre 2026)** : voir [docs/COMPTABILITE-PROJET-DE-VIE.md](COMPTABILITE-PROJET-DE-VIE.md) : un projet hors cycle a ses dépenses prélevées directement sur les liquidités du patrimoine.
