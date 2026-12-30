---
titre: Avant de commencer
chapeau: Pourquoi couper temporairement la Jambe 1 pour concentrer tout le développement sur la Jambe 2 comme seul organe vivant de Forecast, et comment ce dossier prépare sans précipitation le raccrochage ultérieur de la Jambe 1.
---
## Une décision d’architecture stricte et assumée

L’architecture cible de la Plateforme nue RJS Forecast — fixée dans {{DE-01 § 1}} — repose en **V2.0** sur le **mode nominal `bi-jambe` actif (Bi-CHUB 4/4 upstreams)** : Jambe 1 (`:3410`), Jambe 2 (`:3420`), **Pivot Autonome `2IAM` (`:3430`)** et **Pivot Autonome `Financement` `F_` (`:3440`, Option 3A, rattaché à Jambe 1 et détaché de Jambe 2)** : la **Jambe 1** pour héberger les applications métier clientes d’une DSI, et la **Jambe 2** pour porter l’ensemble de la suite d’exploitation, de maintenance, de MCO, de supervision et de pilotage de programme.

Au moment d’engager la construction intensive des outils de la Jambe 2, faire vivre et arbitrer les deux jambes en parallèle créerait un bruit permanent. La décision actée ici est **volontairement radicale, propre et temporaire** :

1. **On coupe temporairement la Jambe 1 du périmètre vivant.** Elle reste intacte et en attente dans le dépôt (`public`, `SOCLE_MODULES`, `76` clés étrangères), mais elle n’est ni montée ni sollicitée pendant la phase de construction de la Jambe 2.
2. **La Jambe 2 devient le seul organe vivant de la plateforme.** Elle tourne en **autonomie complète** sur le Moteur `#2` (`"Program"` + `"Operations"`) tout en conservant un **lien fort et direct avec l’unique Moteur de Financement `F_` (`"Financement"`)**.
3. **Le raccrochage de la Jambe 1 est volontairement différé.** Une fois la Jambe 2 suffisamment mature pour démontrer que la maintenance de Forecast fonctionne réellement avec les outils construits, la Jambe 1 sera raccrochée — dans le **mode d’assemblage qui sera choisi à ce moment-là** — pour servir à nouveau des applications clientes.

## Rôle exact de `RJSF-DE-02` face à `RJSF-DE-01`

| Document | Nature | Horizon | Ce qu’il fixe |
|---|---|---|---|
| `RJSF-DE-01` *(v0.6)* | Architecture cible bi-jambe | **Plateforme nue complète (cible DSI)** | Les deux jambes réunies (`M_ #1` nu + `F_` unique symétrique + `M_ #2` complet), 4 familles N3, double socle N2 et trajectoire V1. |
| **`RJSF-DE-02`** *(v0.1, ce document)* | **Architecture de phase temporaire & guide de raccrochage** | **Période de construction Jambe 2 → bascule vers `DE-01`** | **Spécification de la Jambe 2 seule coupée de la Jambe 1**, anatomie complète d’une **Jambe 1 autonome**, 5 surfaces de divergence, 6 invariants de réversibilité et comparatif de **4 modes de raccrochage** à arbitrer le jour venu. |

## Deux principes directeurs pour le raccrochage futur

Conformément à la discipline d’architecture, **`RJSF-DE-02` ne fige ni ne code prématurément un mode unique de raccrochage**, et pose deux règles directrices claires avant même d’y arriver :

1. **Raccrocher uniquement pour des fonctionnalités inaccessibles en séparation.** Le raccrochage entre la Jambe 1 et la Jambe 2 n’est jamais une fin en soi : il n’est nécessaire que lorsqu’il débloque des capacités réellement impossibles si les deux jambes restent séparées (SSO natif sans double connexion, SSO zéro-secret sans double connexion, bus Bi-CHUB 4/4 unifié (`:3400`), déploiement contrôlé de paquets N3 et vérification atomique des 5 schémas PG 17). Tant qu’une capacité fonctionne en séparation, elle reste découplée.
2. **Privilégier un raccrochage 100 % paramétrable par fichier JSON sur le serveur de fichiers.** Plutôt que de figer le couplage dans le code ou de multiplier les variables d’environnement opaques, l’activation de la Jambe 1, de la Jambe 2, du mode de raccrochage et des capacités partagées se pilote de façon déclarative depuis un **fichier JSON posé sur le serveur de fichiers de la plateforme** (`api/data/plateforme-topologie.json`, spécifié au chapitre 5).

En parallèle, ce document prouve dès aujourd’hui deux certitudes techniques :
- **La Jambe 2 tourne déjà à 100 % sans la Jambe 1** (preuve PostgreSQL 17 + HTTP + Auth + CHUB + `F_` unique exécutée avec **zéro table dans `public`**).
- **Six invariants simples** maintenus pendant tout le développement de la Jambe 2 suffisent à garantir qu’**aucune configuration du fichier JSON de raccrochage ne sera bloquée** le jour de la décision.

:::image
Dans un chantier naval, on n’assemble pas la cabine passagers tant que la salle des machines, les pompes de cale, le radar et le poste de commandement n’ont pas fait leurs essais en mer sur banc autonome. Couper temporairement la Jambe 1, c’est faire tourner toute la salle des machines de Forecast — la Jambe 2 et son bloc financier `F_` — en pleine mer, seul et sans béquille, avant de venir y boulonner la coque cliente Jambe 1.
:::

:::retenir
Pendant toute cette phase, **la Jambe 2 est le seul organe vivant de Forecast**, parfaitement autonome sur `M_ #2` + `F_` unique. La Jambe 1 attend hors circuit, et toutes les clés techniques et architecturales sont posées ici pour la raccrocher proprement dans le mode choisi une fois la Jambe 2 mature.
:::

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-00 · RJSF-DA-02** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-J1I-0001..PF-J1I-0001` (03a_J1_CHUB_Instance) ; `PF-J2I-0001..PF-J2I-0003` (04a_J2_CHUB_Instance_SSO) ; `PF-J2S-0001..PF-J2S-1093` (04d_J2_m_shell) ; `PF-J2M-0001..PF-J2M-1978` (04e_J2_Moteur2_Prg_Ops).
:::
