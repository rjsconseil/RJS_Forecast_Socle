// RJSF-DA-02 · Bible d'Architecture de la Plateforme Forecast d'Exploitation (Jambe 2 · v1.0).
// Pendant direct de RJSF-DA-01 (Bible Jambe 1 · Plateforme Forecast nue + démonstrations).
// Formalise et gouverne l'intégralité de la Jambe 2 : Moteur #2 ("Program"+"Operations"), accès symétrique F_,
// outil maître Pilotage du Programme & des Outils d'Exploitation (PRG-00), Pool N2 #1, 5 familles d'outils
// (1 outil = 1 N3 + 5 groupes M_app_groups + 1 unique N2 transverse *-sync par famille + 14 N2 fournisseurs),
// et la matrice exhaustive des communications dans tous les sens possibles.
import { bibleJambe2Cover } from './schemas-da02.mjs';

const repere = (...avant) => () => bibleJambe2Cover({ clair: true, avant: avant.length ? avant : null });

export default {
  cle: 'rjsf-da-02',
  dossier: '02_Architecture/3_Plateforme_Forecast_Exploitation',
  fichier: 'RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture',
  serie: 'RJS Forecast V2.0 · Documents d’architecture de référence',
  reference: 'RJSF-DA-02',
  genre: 'Dossier d’architecture — Bible de la Jambe 2 (Exploitation V2.0)',
  titre: 'Forecast d’Exploitation',
  tailleTitre: 43,
  sousTitre: 'Bible d’architecture de la Plateforme Forecast d’Exploitation (Jambe 2 · CHUB #2 :3420) : Moteur #2 détaché de Financement (Option 3A :3440), 14 middlewares N2 (Pool #1 + Forge), 3 N3 livrées (trajectoire 5 familles), Pivot Autonome 2IAM (:3430) et lois de communication.',
  courant: 'Forecast Exploitation V2.0 · Bible RJSF-DA-02',
  version: '1.2',
  etat: 'bible d’architecture officielle de la Jambe 2 (V2.0 Bi-CHUB 4/4)',
  date: '30 décembre 2026',
  couleurs: { a: '#0f766e', fonce: '#0b2b34', fond: '#edf7f5', trait: '#9bd3ca' },
  schemas: ['schemas-da02.mjs'],
  identite: [
    ['Référence', 'RJSF-DA-02'],
    ['Titre', 'Plateforme Forecast d’Exploitation — Dossier d’architecture (Bible Jambe 2)'],
    ['Position', 'Niveau 1 (Bible Jambe 2), symétrique de `RJSF-DA-01` (Bible Jambe 1) sous le Document Chapeau `RJSF-DA-00`'],
    ['Version', '1.2 — alignée V2.0 Bi-CHUB 4/4 (:3410/:3420/:3430/:3440), détachement Financement J2 & Pivot 2IAM :3430'],
    ['Date', '30 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
    ['Rédaction', 'Équipe RJS Forecast (avec assistance IA), consolidée sur le socle PG 17 live (`Pool N2 #1`, `ops-etats-outils`, `EP_OUT_tool_states`, `48` `familyMetrics`, `1 381` fichiers Jambe 1 scellés)'],
  ],
  objet: 'Ce dossier constitue la **Bible d’architecture de la Plateforme Forecast d’Exploitation (Jambe 2)**, symétrique direct de la Bible de la Plateforme Forecast (`RJSF-DA-01`, Jambe 1). Là où la Jambe 1 est livrée **nue** (avec de simples applications de démonstration pour montrer le châssis), la Jambe 2 est livrée **complète et souveraine** avec l’**outil maître de Pilotage du Programme et des Outils d’Exploitation** (`PRG-00`), l’ensemble des **outils d’exploitation répartis en 5 familles** (1 outil = 1 application N3 dédiée, regroupée par famille via `M_app_groups`), leurs **modules N2 transverses uniques (`*-sync`)** et **toutes les règles qui régissent leurs communications dans tous les sens possibles et imaginables**.',
  public: 'À la direction technique (Roosevelt JEAN-SIMON), aux DSI, aux architectes socle, aux équipes d’exploitation/MCO et aux agents IA qui bâtissent, vérifient, maintiennent et font évoluer tout l’écosystème de la Jambe 2.',
  perimetre: [
    ['Différence Jambe 1 / Jambe 2', 'Jambe 1 = **Plateforme nue** (+ 3 apps démo hors livraison DSI) ; Jambe 2 = **Plateforme d’Exploitation livrée complète** (`PRG-00` + `10+` outils N3 + toutes règles d’orchestration)'],
    ['Socle Jambe 2', 'Moteur `#2` (`"Program"` `98` t. + `"Operations"` `37` t. `EP_*` = `135` t., `154` rout.), `8` N0–N2 filtrés (`filtrerModulesJambe2`), **Financement détaché vers Pivot `:3440`**, Pivot Autonome `2IAM` `:3430`'],
    ['Écosystème N3 & N2', '**Livré V2.0** : `3` N3 (`programme`, `exp`, `forge`) + `14` N2 (`6 ops-*` + `8 dev-*`, `98` CHUB) ; **trajectoire cible** : `1 outil = 1 N3`, `5` groupes `M_app_groups`, `4` transverses `*-sync`'],
    ['Communications (6 sens)', 'Pilotage ↔ Familles (`*-sync` + `EP_OUT_tool_states`), Intra-Famille (appels signés N3 `M_app_groups`), Inter-Familles (bloqué en direct · 3 canaux sanctionnés), Intra-Pool #1 (360°), Angular ↔ CHUB, Jambe 2 ↔ Jambe 1 (`DE-02` JSON)'],
  ],
  historique: [
    ['1.0', '28 décembre 2026', 'Création de la Bible d’architecture souveraine de la Plateforme Forecast d’Exploitation (`RJSF-DA-02`), consolidant la Jambe 2 autonome, l’outil maître Pilotage Programme, le découpage `1 outil = 1 N3` groupé par `M_app_groups`, l’entonnoir N2 `*-sync` → `EP_OUT_tool_states`, la matrice exhaustive des communications dans les 6 sens et la porte de certification en 9 critères'],
    ['1.1', '28 décembre 2026', 'Activation livrée du **Mode Bi-CHUB V2.0**, ajout officiel de `Forge Forecast` (`RJSF-DEV-01`), `ops-2iam` et `OUT-PRG-01`'],
    ['1.2', '30 décembre 2026', 'Alignement réel **Bi-CHUB 4/4 upstreams (`:3410/:3420/:3430/:3440`)**, détachement complet Financement J2 (`filtrerModulesJambe2`, `8` N0–N2, zéro `j2::`, Pivot `F_` `:3440` `31` t./`45` rout.), extraction Pivot Autonome `2IAM` `:3430` (retrait Bassine), renommage `EP_OUT_*`/`FUNC_EP_OUT_*`, mode nominal `bi-jambe` actif (gel J1 optionnel `1 381` fichiers) et séparation Livré (`3` N3 + `14` N2) vs Cible (`*-sync`)'],
  ],
  lies: [
    ['RJSF-DA-00', 'Plateforme Forecast Globale — Document Chapeau démonstratif & visuel (Jambe 1 + Jambe 2, v1.0)'],
    ['RJSF-DA-01', 'Plateforme Forecast — Bible d’architecture de la Jambe 1 nue & démonstrations (v1.1 officielle)'],
    ['RJSF-DE-03', 'Spécification détaillée des Échanges Pilotage ↔ Familles N2 & 48 champs `familyMetrics` (v1.1)'],
    ['RJSF-DE-02', 'Jambe 2 Autonome — Coupure temporaire & Raccrochage déclaratif JSON (v0.1)'],
    ['RJSF-DE-01', 'Dossier mi-parcours Plateforme nue & greffe N0–N2 (v0.7)'],
    ['RJSF-MR-01', 'Moteur du site `M_` 3.0.0 — Principes P1–P6, `M_app_groups`, `m_shell` (v1.2 officielle)'],
    ['RJSF-MR-02', 'Moteur de Financement `F_` 1.0.0 — Pivot Autonome `:3440` (Option 3A, détaché de J2, v1.2 officielle)'],
    ['RJSF-MD-01', 'Guide Développeur & Paramétreur — Usine `app:creer` et Frontière #1 (v1.1 officielle)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (PF-IF1-0001..PF-IF1-0055, PF-CHF-0001..PF-CHF-0037, PF-CHS-0001..PF-CHS-0070, PF-J2I-0001..PF-J2I-0003, …)'],
  ],
  couverture: () => bibleJambe2Cover(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Vocation et fondations Jambe 2',
      texte: `Ce qui distingue fondamentalement Forecast (Jambe 1 nue) de Forecast d’Exploitation (Jambe 2 complète), le socle PostgreSQL 17 du Moteur #2, l’instance CHUB autonome le détachement complet de Financement (Option 3A :3440) et le raccordement au Pivot Autonome 2IAM (:3430).`,
      dessin: repere('socle', 'moteur2', 'financement'),
      chapitres: ['01-vocation-jambe2-et-difference-jambe1', '02-socle-technique-moteur2-chub-et-f'],
    },
    {
      rang: 'II',
      titre: 'Outil maître et cinq familles',
      texte: `L’outil souverain de Pilotage du Programme et des Outils d’Exploitation (PRG-00 + Pool N2 #1), la règle d’or « 1 outil = 1 application N3 » regroupée par famille via M_app_groups et l’entonnoir N2 transverse unique.`,
      dessin: repere('pilotage', 'groupes', 'syncs'),
      chapitres: ['03-pilotage-programme-orchestrateur-maitre', '04-cinq-familles-outils-n3-et-groupes'],
    },
    {
      rang: 'III',
      titre: 'Lois de communication (6 sens)',
      texte: `Toutes les règles qui gouvernent les échanges dans tous les sens possibles : Pilotage ↔ Familles, Intra-Famille N3, Inter-Familles, Intra-Pool #1, Frontière #1 CHUB/Angular et Inter-Jambes, appuyées sur les contrats EP_OUT_tool_states et RJSF-OPS-EVENT.`,
      dessin: repere('pilotage', 'syncs', 'groupes', 'chub'),
      chapitres: ['05-matrice-communications-tous-les-sens', '06-contrats-echanges-pivot-evenements-et-simulation'],
    },
    {
      rang: 'IV',
      titre: 'Interfaces, certification et vie',
      texte: `L’habitacle Angular en poupées russes partagé par tous les outils, le cycle de vie SQL verrouillé (23514), le packaging .rjs-app.tgz, la porte de certification en 9 critères et le raccrochage déclaratif JSON avec la Jambe 1.`,
      dessin: repere('ui', 'chub', 'groupes', 'pilotage'),
      chapitres: ['07-habitacle-poupees-russes-et-contrats-ui', '08-gouvernance-certification-packaging-et-raccrochage'],
    },
    {
      titre: 'Annexes',
      annexes: true,
      texte: `Table de poche normative des règles de communication, inventaire complet de la Jambe 2 (groupes, N3, N2, 48 familyMetrics), table des figures et index des pièces.`,
      chapitres: ['A-matrice-regles-communication', 'B-inventaire-complet-jambe2', 'C-figures', 'D-index'],
    },
  ],
};
