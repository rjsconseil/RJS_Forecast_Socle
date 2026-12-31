---
titre: Sur un Mac
chapeau: L'installation de référence. Le site s'ouvre seul à l'ouverture de session.
---
```bash
git clone https://github.com/rjsconseil/RJS_Forecast_Socle.git ~/Developer/RJS_Forecast_Socle
cd ~/Developer/RJS_Forecast_Socle
npm ci && npm ci --prefix web
# base et réglages : chapitres 2 et 3
npm run build
npm run start:production
```

Le site répond sur `http://localhost:4300`. Le premier compte se crée à l'écran, puis reçoit le rôle d'administration :

```bash
node api/scripts/make-admin.mjs <adresse e-mail du compte>
```

## Les automatismes

`npm run mac:automatismes -- --installer` pose deux agents : l'ouverture du site à l'ouverture de session, et le travail de la nuit à 3 h 30. `--verifier` les contrôle, `--retirer` les enlève.

:::attention Sur le Mac de Roosevelt
- Les sauvegardes sont coupées (`SOCLE_SAUVEGARDES=non`) et l'agent de nuit est retiré. Ne pas réinstaller les automatismes sans son accord.
- Le dossier du site reste toujours sur la branche `main`. Une autre branche peut changer l'empreinte de la base et arrêter les CHUB.
- Aucun test, scénario ou jeu d'essai ne se lance dans ce dossier.
:::

Les journaux sont dans `~/Library/Logs/rjs-forecast/`. Après une mise à jour, Option + Commande + R recharge la page dans Safari.
