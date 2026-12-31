// RJSF-DA-00 · Document Chapeau Démonstratif & Visuel de la Plateforme Forecast Globale (Jambe 1 + Jambe 2 · v1.0).
// Niveau 0 de la pyramide documentaire : montre en long, en large et en travers — par 11 planches vectorielles et 3D —
// comment s'articulent Forecast (Jambe 1 nue, RJSF-DA-01), Forecast d'Exploitation (Jambe 2 complète, RJSF-DA-02)
// et l'unique Moteur de Financement F_ (RJSF-MR-02).
import { plateformeGlobale3D } from './schemas-da00.mjs';

const repere = (...avant) => () => plateformeGlobale3D({ clair: true, avant: avant.length ? avant : null });

export default {
  cle: 'rjsf-da-00',
  dossier: '02_Architecture',
  fichier: 'RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble',
  motFigure: 'Planche',
  motChapitre: 'Volet',
  etiquetteImage: 'Vue démontrée',
  titrePerimetre: 'Ce qu’il démontre',
  titreLies: 'Documents sous-jacents & méthodes associées',
  serie: 'RJS Forecast V2.0 · Document Chapeau (Niveau 0)',
  reference: 'RJSF-DA-00',
  genre: 'Atlas d’architecture démonstratif — Plateforme Globale V2.0',
  titre: 'Plateforme Forecast',
  tailleTitre: 45,
  sousTitre: 'Document Chapeau visuel de la Plateforme RJS Forecast V2.0 (Bi-CHUB 4/4 upstreams : Jambe 1 :3410, Jambe 2 :3420, Pivot Autonome 2IAM :3430, Pivot Autonome Financement F_ :3440) : 5 schémas PG 17, GIAM Forecast, Forge Forecast et passage à l’échelle cellulaire.',
  courant: 'Plateforme Forecast Globale V2.0 · Chapeau RJSF-DA-00',
  version: '1.2',
  etat: 'atlas chapeau officiel V2.0 (Bi-CHUB 4/4, Pivots 2IAM :3430 & F_ :3440)',
  date: '30 décembre 2026',
  couleurs: { a: '#92400e', fonce: '#0f172a', fond: '#faf6ef', trait: '#e5d3b3' },
  schemas: ['schemas-da00.mjs'],
  identite: [
    ['Référence', 'RJSF-DA-00'],
    ['Titre', 'Plateforme Forecast Globale — Vision & Architecture d’Ensemble (Document Chapeau)'],
    ['Position', 'Niveau 0 (Document Chapeau), surplombant les deux Bibles `RJSF-DA-01` (Jambe 1) et `RJSF-DA-02` (Jambe 2)'],
    ['Nature', 'Document **démonstratif et visuel** (`11` planches architecturales + vues 3D) ; l’explication technique détaillée vit dans les deux Bibles sous-jacentes'],
    ['Version', '1.2 (alignée Plateforme V2.0 Bi-CHUB 4/4 upstreams, Pivots Autonomes 2IAM :3430 & Financement :3440, 5 schémas PG 17)'],
    ['Date', '30 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
  ],
  objet: 'Ce **Document Chapeau** donne en quelques minutes une vision **démonstrative, visuelle et complète** de la plateforme RJS Forecast prise dans sa globalité — **en long** (strates verticales et livraison nue DSI), **en large** (les deux jambes jumelles côte à côte et leurs moteurs extractibles) et **en travers** (flux dans les 6 sens, raccrochage JSON, boucle qualité/IA et carte de navigation vers tous les documents détaillés). Il ne remplace pas les deux Bibles sous-jacentes (`RJSF-DA-01` et `RJSF-DA-02`) : il les met en scène ensemble.',
  public: 'Aux dirigeants, Directions des Systèmes d’Information (DSI), partenaires, architectes et équipes projet qui veulent **voir** comment l’ensemble de RJS Forecast est modélisé avant de plonger dans l’une des deux Bibles d’architecture.',
  perimetre: [
    ['En long (Planches 1–4)', 'Panorama bi-jambe, coupe verticale en `6` strates, modèle produit **« Livraison Nue DSI »** et expérience utilisateur en **poupées russes**'],
    ['En large (Planches 5–7)', 'Cartes synthétiques face à face **Jambe 1 (`RJSF-DA-01`)** vs **Jambe 2 (`RJSF-DA-02`)**, duplication boîte noire de `M_` + Pivots Autonomes hors-jambe `F_` (`:3440`) & `2IAM` (`:3430`)'],
    ['En travers (Planches 8–11)', 'Circulation des `6` sens de flux, `4` modes de raccrochage JSON, boucle fermée Humain/IA → `.rjs-app.tgz` et **Pyramide documentaire complète**'],
  ],
  historique: [
    ['1.0', '28 décembre 2026', 'Création du Document Chapeau démonstratif `RJSF-DA-00` (`11` planches architecturales + couverture 3D bi-jambe) chapeautant `RJSF-DA-01` (Bible Jambe 1) et `RJSF-DA-02` (Bible Jambe 2)'],
    ['1.1', '28 décembre 2026', 'Alignement Plateforme **V2.0 Bi-CHUB nominal** (`plateforme-topologie.json` livré et prouvé sur PG 17), ajout de l’**architecture cellulaire par lots d’utilisateurs** (`1k / 10k / 100k`), formalisation du **gel d’étalement fonctionnel V2.0**, filiation bidirectionnelle **`GIAM Forecast` (GIAM V6) & Table des 12 Lois**, intégration de **`Forge Forecast`** (Jambe 2) et de **`2IAM` / `2IAM Forecast`**, et mise à jour de la pyramide documentaire officielle en triptyque'],
    ['1.2', '30 décembre 2026', 'Alignement réel V2.0 **Bi-CHUB 4/4 upstreams** (`:3410/:3420/:3430/:3440`, `5` schémas PG 17), extraction hors-jambe du **Pivot Autonome 2IAM (`:3430`, Option B, retrait définitif de la Bassine)** et du **Pivot Autonome Financement (`:3440`, Option 3A, détaché de la Jambe 2 sans `j2::`)**, mode nominal `bi-jambe` actif (gel J1 optionnel `1 381` fichiers), renommage `EP_OUT_*`, `14` N2 livrés (`6 ops-*` + `8 dev-*`), ajout pilier `04_Forecast_Exploitation_v0.1/` et bornes `PF-*` live'],
  ],
  lies: [
    ['GIAM-FC-01', '**Méthode SI DSI** — `GIAM Forecast` (déclinaison GIAM V6 & Table des 12 Lois, `98_Travail/` v0.1)'],
    ['2IAM-01 / 2IAM-FC-01', '**Pivot Autonome 2IAM (`:3430`)** — Protocole Pur v2.0.0 hors-jambe (`"2IAM"`, BPM + Forge)'],
    ['RJSF-DEV-01', '**Usine de construction** — `Forge Forecast` N3 sur Jambe 2 (`14` N2 livrés = `6 ops-*` + `8 dev-*` + 2IAM `:3430`, `98_Travail/` v0.1)'],
    ['RJSF-DA-01', '**Bible Jambe 1** — Plateforme Forecast livrée nue + démonstrations (`02_Architecture/2_Plateforme_Forecast/`, v1.1)'],
    ['RJSF-DA-02', '**Bible Jambe 2** — Plateforme Forecast d’Exploitation livrée complète (`02_Architecture/3_Plateforme_Forecast_Exploitation/`, v1.2)'],
    ['RJSF-MR-01 / MR-02 / MD-01', '**Socle & Moteurs** — Manuels `M_`, `F_` (`:3440`) v1.2 et Guide Développeur v1.1 (`02_Architecture/1_Socle_et_Moteurs/`)'],
    ['RJSF-DE-01..03', 'Spécifications détaillées Jambe 2 (Exploitation, Topologie JSON Bi-CHUB, Pivot `EP_OUT_tool_states`)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (PF-IF0-0001..PF-IF0-0135, PF-IF1-0001..PF-IF1-0055, PF-CHF-0001..PF-CHF-0037, PF-CHS-0001..PF-CHS-0070, …)'],
  ],
  couverture: () => plateformeGlobale3D(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'En long — Vision bi-jambe et modèle DSI',
      texte: `Quatre planches démonstratives pour embrasser d’un regard les deux jambes de Forecast, leurs six strates identiques, le modèle de livraison nue aux DSI et la coquille d’interface en poupées russes.`,
      dessin: repere('j1', 'j2', 'fin'),
      chapitres: ['01-panorama-et-strates-verticales', '02-livraison-nue-dsi-et-habitacle'],
    },
    {
      rang: 'II',
      titre: 'En large — Jambe 1, Jambe 2 et moteurs',
      texte: `Trois planches comparatives qui mettent face à face la Jambe 1 (Forecast nue) et la Jambe 2 (Forecast d’Exploitation), puis montrent la mécanique des moteurs extractibles M_ et F_ jusqu’au sharding massif.`,
      dessin: repere('j1', 'j2', 'socle', 'fin'),
      chapitres: ['03-les-deux-jambes-face-a-face', '04-moteurs-extractibles-et-echelle'],
    },
    {
      rang: 'III',
      titre: 'En travers — Flux, vie et pyramide',
      texte: `Quatre planches dynamiques illustrant comment tout circule (les six sens de flux), comment les jambes se raccordent par JSON, comment la boucle Humain/IA certifie chaque outil et comment naviguer dans tout le corpus documentaire.`,
      dessin: repere('j1', 'j2', 'chub', 'fin'),
      chapitres: ['05-flux-raccrochage-et-boucle-qualite', '06-pyramide-documentaire-et-boussole'],
    },
    {
      titre: 'Annexe',
      annexes: true,
      texte: `Répertoire immédiat des onze planches architecturales démonstratives de ce Document Chapeau.`,
      chapitres: ['A-table-planches'],
    },
  ],
};
