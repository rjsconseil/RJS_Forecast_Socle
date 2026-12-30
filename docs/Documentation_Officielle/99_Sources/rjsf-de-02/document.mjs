// RJSF-DE-02 · Jambe 2 en autonomie complète — Architecture temporaire, anatomie Jambe 1 & choix du raccrochage (v0.1).
// Spécifie exclusivement la Jambe 2 coupée temporairement de la Jambe 1 (seul organe vivant de Forecast pendant
// la phase de construction des outils de maintenance), analyse ce qui se passe lorsque la Jambe 1 est en autonomie
// complète, et présente les invariants et les quatre modes de raccrochage envisageables sans en figer un prématurément.
import { jambe2AutonomeCover } from './schemas-de02.mjs';

const repere = (...avant) => () => jambe2AutonomeCover({ clair: true, avant: avant.length ? avant : null });

export default {
  cle: 'rjsf-de-02',
  dossier: '02_Architecture/3_Plateforme_Forecast_Exploitation',
  fichier: 'RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage',
  serie: 'RJS Forecast · Documentation d’exploitation',
  reference: 'RJSF-DE-02',
  genre: 'Dossier d’architecture — Jambe 2 autonome & Raccrochage',
  titre: 'Jambe 2 Autonome',
  tailleTitre: 46,
  sousTitre: 'Coupure temporaire de la Jambe 1 : architecture complète de la Jambe 2 comme seul organe vivant de Forecast (lien fort vers l’unique Moteur F_), comportement d’une Jambe 1 autonome et choix du mode de raccrochage futur.',
  courant: 'Jambe 2 Autonome · Architecture temporaire & Raccrochage',
  version: '0.2',
  etat: 'architecture de phase active (coupure temporaire Jambe 1)',
  date: '30 décembre 2026',
  couleurs: { a: '#0f766e', fonce: '#0f2942', fond: '#eefaf7', trait: '#99f6e4' },
  schemas: ['schemas-de02.mjs'],
  identite: [
    ['Référence', 'RJSF-DE-02'],
    ['Titre', 'Jambe 2 Autonome — Architecture temporaire (Jambe 1 coupée) & Protocole de raccrochage'],
    ['Version', '0.1, architecture active de construction de la Jambe 2 (prouvée sur PostgreSQL 17 + HTTP sans Jambe 1)'],
    ['Date', '27 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
    ['Rédaction', 'Équipe RJS Forecast (avec assistance IA), à partir du mode live `SOCLE_MODE=jambe2-seule`, du test PG 17 sans Jambe 1 et de l’architecture cible `RJSF-DE-01` v0.6'],
    ['Destination', 'Atelier `docs/Documentation_Exploitation/` — cadre temporaire d’ingénierie de la Jambe 2 jusqu’au raccrochage de la Jambe 1'],
  ],
  objet: 'Ce dossier spécifie l’architecture **temporaire mais 100 % autonome** de la **Jambe 2** (suite applicative de maintenance et de pilotage programme) lorsque la **Jambe 1 est volontairement coupée et mise en attente** afin de concentrer tout l’effort de développement sur la Jambe 2 comme **seul organe vivant** de RJS Forecast. Il décrit d’abord la Jambe 2 complète sur ses trois schémas (`"Program"`, `"Operations"`, unique `"Financement"` `F_`) avec sa preuve réelle sans Jambe 1 ; il analyse ensuite tout ce qui se passe lorsque la **Jambe 1 tourne elle-même en autonomie complète** et les cinq surfaces de divergence à surveiller ; enfin, il formalise les invariants de réversibilité et compare **quatre modes de raccrochage envisageables** pour décider en connaissance de cause le jour où la Jambe 2 sera mature.',
  public: 'À la direction technique (Roosevelt JEAN-SIMON), aux architectes, développeurs, exploitants et assistants IA qui construisent la Jambe 2 en autonomie complète et prépareront le raccrochage ultérieur de la Jambe 1.',
  perimetre: [
    ['Mode nominal & mode autonome', 'Mode nominal V2.0 **`bi-jambe` actif `4/4`** (`:3410/:3420/:3430/:3440`) ; mode optionnel `jambe2-seule` : Moteur `M_ #2` (`135` tables = `98` Program + `37` Operations `EP_*`, `154` routines, **`25` modules** dont `8` N0–N2 filtrés + `14` N2 + `3` N3)'],
    ['Pivots Autonomes Hors-Jambe', 'Financement `F_` (`"Financement"`, `31` t., `45` rout., `:3440`, Option 3A) **détaché de la Jambe 2** (`jambe2Detachee: true`, zéro `j2::`) + `2IAM` (`"2IAM"`, `31` t., `:3430`, Option B)'],
    ['Organe en attente (Jambe 1)', 'Coupée du serveur actif (`404` sur toute demande N3 Jambe 1), conservée intacte dans le dépôt (`public` + `SOCLE_MODULES` + `76` FK vérifiées) — indispensable à terme pour héberger les applications clientes de la DSI'],
    ['Raccrochage différé', '**Raccrochage uniquement si valeur ajoutée impossible séparément**, piloté de façon déclarative par un **fichier JSON sur le serveur de fichiers** (`api/data/plateforme-topologie.json`), avec 6 invariants et 4 modes (A, B, C, D) à arbitrer le moment venu'],
  ],
  historique: [
    ['0.1', '27 décembre 2026', 'Création du dossier maître temporaire de la Jambe 2 en autonomie complète : mode `SOCLE_MODE=jambe2-seule`, preuve PG 17 + HTTP sans Jambe 1 (`api/test/jambe2-autonome-sans-jambe1.test.mjs`), anatomie d’une Jambe 1 autonome, 5 surfaces de divergence et comparatif des 4 modes de raccrochage futurs'],
  ],
  lies: [
    ['RJSF-DE-01', 'Plateforme Forecast, Dossier d’architecture — Plateforme nue bi-jambe cible (v0.6)'],
    ['RJSF-MR-01', 'Moteur du site, Manuel de référence — `M_` 3.0.0 et `m_shell` (v1.1 officielle)'],
    ['RJSF-MR-02', 'Moteur de Financement, Manuel de référence — `F_` 1.0.0 (v1.1 officielle)'],
    ['RJSF-DA-01', 'Plateforme Forecast, Dossier d’architecture — Socle et Jambe 1 (v1.1 officielle)'],
    ['RJSF-MD-01', 'Développement et paramétrage, Guide pratique — Usine `app:creer` (v1.1 officielle)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (PF-CHF-0001..PF-CHF-0037, PF-J1I-0001..PF-J1I-0001, PF-J2I-0001..PF-J2I-0003, PF-J2S-0001..PF-J2S-1093, …)'],
  ],
  couverture: () => jambe2AutonomeCover(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'La Jambe 2 en autonomie complète',
      texte: `Architecture intégrale de la Jambe 2 lorsqu’elle devient temporairement le seul organe vivant de Forecast : 3 schémas sans public, Auth/CHUB locaux, double socle N2, lien fort vers l’unique Moteur F_ et preuve réelle PG 17 + HTTP.`,
      dessin: repere('j2', 'fin', 'chub', 'ui'),
      chapitres: ['01-jambe-2-seul-organe-vivant', '02-socle-n0-n2-financement-et-outils'],
    },
    {
      rang: 'II',
      titre: 'Anatomie de la Jambe 1 coupée et en autonomie',
      texte: `Ce que sait faire la Jambe 1 lorsqu’elle tourne seule, pourquoi elle reste indispensable pour servir des clients finaux, ce qui lui manque sans Jambe 2 et les cinq surfaces de divergence à surveiller pendant la séparation.`,
      dessin: repere('j1', 'fin'),
      chapitres: ['03-jambe-1-en-autonomie-complete', '04-cinq-surfaces-de-divergence'],
    },
    {
      rang: 'III',
      titre: 'Invariants et choix du mode de raccrochage',
      texte: `Comment travailler sur la Jambe 2 sans fermer aucune option, comparer les quatre modes possibles pour raccrocher la Jambe 1 une fois la Jambe 2 mature, et conduire la réunification en sept étapes sans perte.`,
      dessin: repere('j1', 'j2', 'fin', 'chub'),
      chapitres: ['05-invariants-et-modes-de-raccrochage', '06-protocole-decision-et-raccrochage'],
    },
    {
      titre: 'Annexes',
      annexes: true,
      texte: `Les commandes d’exploitation quotidienne du mode Jambe 2 seule, la matrice d’arbitrage des quatre modes de raccrochage, la table des figures et l’index des pièces.`,
      chapitres: ['A-commandes-jambe2-seule', 'B-matrice-arbitrage-raccrochage', 'C-figures', 'D-index'],
    },
  ],
};
