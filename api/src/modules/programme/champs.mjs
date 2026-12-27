// Pilotage Programme & Poste Exploitation : chiffres calculés par PROC_PRG_* (`champs`) et champs saisis (`saisies`).
const n = (nom, nature = null) => ({ nom, nature });
const s = (nom, description) => ({ nom, description });

export const champs = {
  avancementPct: n('Avancement de la vague', 'registre'),
  disponibilitePct: n('Disponibilité des sondes', 'registre'),
  mcoTauxReussitePct: n('Taux de réussite MCO', 'registre'),
  tauxResolutionPct: n('Taux de résolution auto-évolution', 'registre'),
};

export const saisies = {
  component: s('Composant concerné', 'La brique technique ou applicative touchée par le ticket (ex. moteur-2, chub, backup).'),
  commandKey: s('Clé commande MCO', 'Identifiant d’une commande de la liste blanche MCO autorisée côté serveur.'),
  content: s('Contenu détaillé', 'Le texte structuré d’un article de Base de Connaissance (procédure, diagnostic, résolution).'),
  decisionStatus: s('Décision d’arbitrage', 'L’état retenu pour un arbitrage du programme : en attente, validé ou à reprendre.'),
  depthLevel: s('Niveau de profondeur', 'Le degré de maturation d’une section de livrable : contour, détaillé, exhaustif ou éprouvé.'),
  message: s('Message du journal', 'Une entrée horodatée ajoutée au fil chronologique d’un ticket ou incident.'),
  moteur: s('Moteur cible', 'L’identifiant du moteur PostgreSQL hébergeant l’outil (principal ou exploitation).'),
  programId: s('Programme', 'L’identifiant du programme auquel se rattache le projet, le livrable, la lacune ou la décision.'),
  projectId: s('Projet du programme', 'L’identifiant du projet du programme portant le livrable.'),
  proposal: s('Proposition d’arbitrage', 'L’option recommandée soumise à validation pour une décision de gouvernance.'),
  protocolVersion: s('Version de protocole', 'La version du contrat d’interopérabilité CHUB parlée par l’outil autonome (ex. CHUB-1.0).'),
  routePath: s('Route de l’interface', 'L’adresse Angular permettant d’ouvrir directement l’outil autonome dans Forecast.'),
  schemaName: s('Schéma PostgreSQL', 'Le nom du schéma de base de données isolé utilisé par l’outil (ex. Program, Operations).'),
  sectionCode: s('Code de section', 'Le numéro ou repère court d’un chapitre ou d’une section dans un livrable (ex. §1.1).'),
  streamId: s('Chantier / Vague', 'L’identifiant de la vague de feuille de route (V0–V4) contenant le projet.'),
  summary: s('Résumé', 'Une synthèse courte d’une preuve terrain, d’un article de connaissance ou d’une exécution MCO.'),
  version: s('Version de l’outil', 'Le numéro de version sémantique de l’outil ou du module référencé dans le portail.'),
  vision: s('Vision du programme', 'L’objectif directeur et les résultats attendus du programme piloté.'),
  waveOrder: s('Rang de vague', 'L’ordre chronologique d’exécution d’une vague dans la feuille de route.'),
};
