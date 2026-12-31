---
titre: Les limites connues
chapeau: Ce que le moteur ne fait pas, ce qu'il laisse volontairement à son hôte, et ce qu'il faut surveiller. Les six limites relevées le 25 décembre 2026 ont été levées ; deux points restent à surveiller.
origine: le chapitre 25 de RJSF-MR-01, établi de la même façon
---
## Comment lire ce chapitre

Un premier relevé a été fait le 25 décembre 2026, un second le 30, après le dernier changement de montage, et une mise à jour le 31. Ce chapitre dit ce qui est réglé, ce qui reste à surveiller, et ce qui est voulu.

## Les six limites levées

- **Deux calculs pour les mêmes chiffres.** Le site avait ses propres calculs, à côté de ceux du moteur. Tous les chiffres viennent maintenant des douze pistons, et un test compare les résultats au centime près.
- **Un relais qui gardait des restes.** Dix-sept fonctions et libellés que plus rien n'employait ont été retirés de `api.mjs`. Les modules Budget et Mon projet de vie lisent les enveloppes par le relais, et non plus directement.
- **Des réglages sans mémoire.** `F_setting_history` garde l'ancienne valeur, la nouvelle, l'auteur et l'heure de chaque changement. La fonction `listSettingHistory` la relit.
- **Un journal qui ne se vidait pas.** `F_PROC_purge_journal` efface les lignes de plus de trente jours, ou de la durée demandée. Encore faut-il l'appeler : rien ne le fait dans Forecast, où ce journal était vide au moment du relevé.
- **Une langue choisie en silence.** Quand la langue demandée n'existe pas, le moteur prend l'anglais et le signale.
- **Un document en retard sur le code.** Les cinq écarts relevés dans `Tome11` ont été corrigés.

## Un point réglé depuis

- **Le service autonome contrôle les droits.** Le 30 décembre, tout compte connecté pouvait y changer un réglage commun ou une formule. Depuis le 31, le service vérifie le compte et la session, et réserve ces changements aux administrateurs. Le moteur, lui, laisse toujours ce soin à son hôte.

## Deux points à surveiller

- **La copie ne va que dans un sens.** Forecast verse ses données dans le moteur. Une enveloppe créée ou changée directement dans le schéma `Financement`, par le service autonome par exemple, n'apparaît pas dans le site (chapitre 23).
- **Les formules n'ont pas de mémoire.** Un changement de réglage est noté par le moteur, un changement de formule ne l'est pas. Dans Forecast, le journal des réglages du site en garde la trace, tant que l'on passe par la page Réglages.

## Des codes venus de Forecast

Le moteur ne nomme aucune application, et un contrôle le vérifie. Quatre de ses codes d'usine viennent pourtant de Forecast : `patrimoine`, `ventilation`, `reglement` et `awaiting-life`. Ils ont été gardés pour que les données existantes restent lisibles. Un autre hôte les remplace par la prise `F_EXT_T_vocabulary`.

## Ce qu'il ne cherche pas à faire

Certaines absences sont voulues. Le moteur n'a ni cycle, ni clôture de période, ni projection à dix ans, ni plafond par poste, ni mémoire partagée entre les écrans. Il ne gère ni les droits, ni les mots de passe : un hôte qui ouvre `changeFormula` contrôle les droits avant. Tout cela appartient à l'hôte ou au Moteur du site.

:::retenir
Les six limites du 25 décembre 2026 sont levées, et deux points restent à surveiller. Le reste est voulu : ni droits, ni cycle, ni écran.
:::

:::detail
**Les contrôles :** `npm run controle:moteur -- --verifier` pour le code, `npm run base:verifier` pour la base. **Les tests :** `api/test/f-moteur-autonome-ci.test.mjs` et `api/test/f-equivalence-croisee.test.mjs`.
:::
