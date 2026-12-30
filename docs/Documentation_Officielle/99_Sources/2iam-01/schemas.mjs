// Schémas vectoriels de 2IAM-01 v0.2 (Spécification Générale Autonome — 100 % agnostique, 0 dépendance hôte, 0 Bassine, 0 Mode stocké).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function cover2iamGen() {
  const iso = new Iso(560, 290, { ox: 185, oy: 205, echelle: 0.84 });
  const tApp = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const t2iam = ['#38bdf8', '#0284c7', '#0369a1', '#e0f2fe'];
  const tHum = ['#e2e8f0', '#94a3b8', '#64748b', '#ffffff'];
  const tIa = ['#c4b5fd', '#7c3aed', '#5b21b6', '#ede9fe'];
  const tIso = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];

  // Application hôte souveraine (Anneau 3)
  iso.volume(-145, -65, 0, 290, 130, 22, tApp);
  iso.texte('gauche', 0, 65, 11, 'Application Hôte Souveraine (Passerelle & RBAC)', { taille: 8.4 });

  // Moteur protocole pur 2M_ (Anneau 2) + Preuve 100 % ISO
  iso.volume(-140, -58, 34, 175, 114, 24, t2iam);
  iso.texte('gauche', -52, 56, 46, 'Moteur 2M_ (31 tables)', { taille: 8.6 });

  iso.volume(48, -58, 34, 92, 114, 24, tIso);
  iso.texte('gauche', 94, 56, 46, 'Preuve ISO', { taille: 8.8 });

  // Double interface au-dessus en amont de la passerelle : Humain & IA
  iso.volume(-138, -50, 72, 130, 96, 26, tHum);
  iso.texte('gauche', -73, 46, 85, 'Interface Humaine', { taille: 8.8, couleur: '#0f172a' });

  iso.volume(8, -50, 72, 130, 96, 26, tIa);
  iso.texte('gauche', 73, 46, 85, 'IA mandatée (3 crans)', { taille: 8.6 });

  iso.legende([138, -50, 88], 376, 58, '4 Anneaux Étanches', 'Code 1..N · 2M_ · Hôte · SKILL', { couleur: '#ddd6fe', taille: 9.6 });
  iso.legende([-138, -50, 88], 376, 116, 'Symétrie Case Inactive', 'Lisible · Refus 422 en écriture', { couleur: '#f1f5f9', taille: 9.6 });
  iso.legende([140, 0, 46], 376, 174, 'Surface O(1) & ISO 100 %', 'Méd. 1,79 ms · iso_strict', { couleur: '#99f6e4', taille: 9.6 });
  iso.legende([145, 40, 12], 376, 232, 'Souveraineté Hôte', 'En amont · 3 crans · 0 Bassine', { couleur: '#bae6fd', taille: 9.6 });

  return iso.html();
}

export default () => ({
  deuxVersants2iam() {
    const s = new Scene(620, 344);
    s.zone(8, 8, 604, 328, 'Les Deux Versants Indissociables de 2IAM v2.0 — 100 % Agnostique de toute Application Hôte', { ton: 'n' });

    s.zone(18, 34, 286, 224, 'VERSANT 1 · Auto-Instruction & Cartographie 3D', { ton: 'p' });
    s.boite('v1a', 28, 62, 266, 58, '1. Modélisation 3D & Plan du Site', 'Hiérarchie .md ⊃ Clé/Objet ⊃ ID/Élément\nGraphe d’écrans & plus court chemin BFS', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('v1b', 28, 128, 266, 58, '2. Écrans Annotés & Code Certifié', 'Descripteurs JSON / Markdown / SVG\nVérification code certifié · 0 hallucination', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('v1c', 28, 194, 266, 56, '3. Maïeutique & Essence du Besoin', 'Instruit un utilisateur novice sans jargon\nIdentifie la vraie solution offerte par l’hôte', { ton: 'f', taille: 'petit' });

    s.zone(316, 34, 286, 224, 'VERSANT 2 · Actionnement Amont O(1) & ISO', { ton: 'v' });
    s.boite('v2a', 326, 62, 266, 58, '4. Surface O(1) & Case Inactive', '2M_EXT_4_surface_execution (1,79 ms méd.)\nSéquences 1..N · Refus 422 si inactif', { ton: 'v', plein: true, taille: 'petit' });
    s.boite('v2b', 326, 128, 266, 58, '5. Amont Passerelle & Parcours Volée', 'Unitaire ou guidé ($etapes.*, branches #8)\n3 crans · Anti-boucle 422 · RBAC hôte', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('v2c', 326, 194, 266, 56, '6. Preuve 100 % ISO & Verrous Prod', '4 classes #19 · 2M_EXT_5_couverture_iso\nprotocole.iso_strict · auto_allouer', { ton: 'f', taille: 'petit' });

    s.boite('pont', 18, 270, 584, 56, 'Moteur Protocole Pur 2M_ v2.0.0 (31 tables · 0 RBAC · 0 Bassine · 0 Catalogue de Modes stocké)', 'Les mêmes Clés Pivots d’architecture et couples id2IAM / numSeq relient compréhension 3D et actionnement 100 % ISO', { ton: 'n', taille: 'petit' });

    s.fleche('v1c', 'v2a', { par: 'd g', ton: 'v' });
    return s;
  },

  continuite2iam() {
    const s = new Scene(620, 250);
    s.zone(8, 8, 604, 234, 'Continuité d’Intermédiaire (GIAM V6 · C.4) & Constitution en 4 Anneaux Étanches', { ton: 'n' });

    s.boite('usr', 20, 38, 108, 76, '1. Utilisateur', 'Objectif métier\n3 crans latitude', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('ia', 138, 38, 108, 76, '2. IA choisie', 'Anneau 4 : SKILL\nV1 3D · V2 Volée', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('p2iam', 256, 38, 108, 76, '3. Moteur 2M_', 'Anneau 2 : Pur\n31 tables · O(1)', { ton: 'v', plein: true, taille: 'petit' });
    s.boite('app', 374, 38, 108, 76, '4. App Hôte', 'Anneau 3 : RBAC\nAnti-boucle 422', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('mot', 492, 38, 108, 76, '5. Moteurs', 'Règles · ACID\nIdempotence', { ton: 'n', taille: 'petit' });

    s.boite('hum', 20, 148, 580, 78, 'Interface Humaine Parallèle (Anneau 1 : seuls attributs séquences 1..N dans le code hôte)', 'Positionnement strict EN AMONT de la passerelle hôte : humain et IA franchissent la même porte.\nSymétrie de la case inactive : visible et lisible, mais refusée en écriture en 422 FORBIDDEN_BY_RULE.', { ton: 'b', taille: 'petit' });

    s.fleche('usr', 'ia', { par: 'd g', ton: 'p' });
    s.fleche('ia', 'p2iam', { par: 'd g', ton: 'v', double: true });
    s.fleche('p2iam', 'app', { par: 'd g', ton: 'f', double: true });
    s.fleche('app', 'mot', { par: 'd g', ton: 'n' });
    s.fleche('usr', 'hum', { par: 'b h', ton: 'm' });
    s.fleche('hum', 'app', { par: 'h b', ton: 'f' });
    return s;
  },

  chaineO1EtIso() {
    const s = new Scene(620, 308);
    s.zone(8, 8, 604, 292, 'Chaîne Pure 2IAM v2.0.0 : Surface O(1), Parcours à la Volée & Preuve 100 % ISO', { ton: 'n' });

    s.boite('v1', 20, 40, 182, 82, '1. Cartographie 3D', 'Doc ancrée au paragraphe\nPlan du Site (BFS #2)\nÉcrans JSON / MD / SVG', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('o1', 218, 40, 184, 82, '2. Surface O(1) (2M_)', '2M_EXT_4_surface_execution\n1 requête · 1,79 ms méd.\nUnitaire ou Parcours volée', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('iso', 418, 40, 182, 82, '3. Preuve 100 % ISO', 'Capture IHM ↔ Rejeu 2IAM\n4 classes #19 · 0 écart\nVerrou protocole.iso_strict', { ton: 'v', plein: true, taille: 'petit' });

    s.boite('g1', 20, 150, 182, 76, 'Symétrie Case Inactive', 'est_actif = false : lisible\nAction bloquée en 422\nIdentique à l’humain', { ton: 'f', taille: 'petit' });
    s.boite('g2', 218, 150, 184, 76, 'Couverture ISO (2-RTT)', '2M_EXT_5_couverture_iso\ntaux_couverture_contrats\ntaux_couverture_iso', { ton: 'v', taille: 'petit' });
    s.boite('g3', 418, 150, 182, 76, 'Verrous & Audit 2M_', 'reconciliation.auto_allouer\n2M_EXT_6_audit_coherence\n0 anomalie · 0 doublon', { ton: 'n', taille: 'petit' });

    s.boite('pur', 20, 240, 580, 48, 'Pureté Protocole v2.0.0 : zéro Bassine ni Catalogue de Modes stockés dans le moteur 2M_', 'La capitalisation de recettes, prompts et préférences relève du consommateur IA, hors du protocole.', { ton: 'n', taille: 'petit' });

    s.fleche('v1', 'o1', { par: 'd g', ton: 'p' });
    s.fleche('o1', 'iso', { par: 'd g', ton: 'v' });
    s.fleche('v1', 'g1', { par: 'b h', ton: 'f' });
    s.fleche('o1', 'g2', { par: 'b h', ton: 'v' });
    s.fleche('iso', 'g3', { par: 'b h', ton: 'n' });
    return s;
  },
});
