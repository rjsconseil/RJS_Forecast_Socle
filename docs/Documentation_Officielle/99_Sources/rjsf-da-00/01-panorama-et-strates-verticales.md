---
titre: Panorama bi-jambe et coupe verticale en six strates
courant: Panorama bi-jambe et six strates
chapeau: Autant de CHUB parallèles qu’on veut à piles complètes (principal :3410 + chubs[] via serveur-chub.mjs), une Jambe 2 d’exploitation totalement indépendante de tout CHUB (:3420, via annuaire signé HMAC) et deux Pivots Autonomes hors-jambe (2IAM :3430 et Financement F_ :3440 / par CHUB), pour livrer simultanément des châssis métier isolés et une plateforme d’exploitation complète.
image: la plateforme globale vue de face (les deux jambes + F_ unique) puis en coupe verticale sur ses six strates identiques
detail: Jambe 1 dans {{DA-01 § 1}} et {{DA-01 § 2}} ; Jambe 2 dans {{DA-02 § 1}} et {{DA-02 § 2}}
---
## Une plateforme, deux jambes, un seul moteur dupliqué proprement

{{figure: panorama-bi-jambe-complet | Panorama global de la plateforme RJS Forecast V2.0 : Jambe 1 nue (:3410), Jambe 2 d’exploitation complète (:3420) et deux Pivots Autonomes hors-jambe (2IAM :3430 et Financement F_ :3440). :: L’unique différence entre les deux jambes est leur vocation livrée : la Jambe 1 arrive nue pour accueillir les métiers du client ; la Jambe 2 arrive équipée de son outil maître de Pilotage et de toute sa suite d’outils d’exploitation.}}

- **Autant de CHUB parallèles qu’on veut (`chubs[]`, standard `docs/socle/MULTI-CHUB.md`, vue commune `shared/exploitation/chub-stacks.mjs`)** : derrière une façade unique (`createMultiChubRouter`, `:3400` / `:4300`), chaque CHUB embarque sa **pile complète isolée** — son lot d’applications `N3` (`scripts/chub-applications.mjs` / `chub-modules.mjs`), ses services `N0`–`N2`, son schéma `M_` (`public` ou `chub_<id>`, sur la même base ou sa propre base `pgUrlEnv`), ses réplicas horizontaux sticky FNV-1a isolés par cookie CHUB, sa session chiffrée isolée (`rjs_session_<id>`, clé HKDF-SHA256 ou `sessionSecretEnv` dédié) et **sa propre copie du Moteur de Financement** (`"Financement"` ou `"Financement_<schema>"`, `moteur-financement[-<id>]`, avec service autonome optionnel `financing.servicePort`).
- **Symétrie origine / cible & Jambe 2 indépendante de tout CHUB** : la façade distingue toujours l’origine logique (`x-rjs-chub`) de la cible technique destinataire (`x-rjs-chub-id` / `x-rjs-moteur-id`), enrichit le flux SSE JSON avec `{ jambe, chub, chubId }`, et refuse en `404`/`503` tout CHUB inconnu/inactif ou `F_` non exposé sans contacter aucune autre pile. La Jambe 2 (`:3420`, `"Program"` + `"Operations"`) **ne lit la table SQL d’aucun CHUB** et interroge uniquement l’annuaire signé HMAC-SHA256 (`shared/exploitation/identity-directory.mjs` → `GET /internal/identity/v1/<userId>`, origine sur `200`/`404`, conservation TLS, refus des collisions `userId` sur mémoire `16 384` comptes). Sous `npm start` (`scripts/chub-processes.mjs`), tout processus `J1` (y compris `principal`) ou `F_` redémarre isolément après `5 s` sans couper `J2` ni les piles voisines.
- **Deux Pivots Autonomes hors-jambe** : le Moteur `F_` (`"Financement"`, Option 3A `:3440`, dupliqué par CHUB et **détaché de la Jambe 2**, `0` préfixe `j2::`) et le Moteur `2IAM` (`"2IAM"`, Option B `:3430`, servant **14/14 demandes `CHUB.2IAM.*`** nativement multi-CHUB, BPM + Forge) s’exécutent en processus autonomes hermétiques (`0` dépendance SQL externe).

## Même anatomie verticale en six strates sur les deux jambes

{{figure: coupe-verticale-six-strates | Coupe verticale comparée des six strates hermétiques S1 à S6 sur la Jambe 1 et la Jambe 2. :: De PostgreSQL 17 (S1) jusqu’à l’habitacle Angular (S6), les deux jambes obéissent aux mêmes lois strictes (0 calcul JS, P1–P6, goulet CHUB unique, Frontière #1).}}

:::retenir
La force du modèle tient dans sa **symétrie totale** : maîtriser les 6 strates d’une jambe, c’est maîtriser instantanément toute la plateforme.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-IFS-0001..PF-IFS-1410` (01c_IFACE_Socle_Front) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) — Onglet(s) : `01a_IFACE_Cadre0`, `01c_IFACE_Socle_Front`, `02b_CHUB_Serveur_Auth`.
:::
