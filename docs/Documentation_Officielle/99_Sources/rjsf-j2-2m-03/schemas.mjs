// Schémas vectoriels de RJSF-J2-2M-03 v0.3 (Couverture 3D Iso, Deux Versants, Emboîtement 3D, Double Boucle, Continuité 5 acteurs, Chaîne O(1) & Preuve 100 % ISO).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverProtocole2iam() {
  const iso = new Iso(560, 290, { ox: 185, oy: 205, echelle: 0.84 });
  const tApp = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const t2iam = ['#38bdf8', '#0284c7', '#0369a1', '#e0f2fe'];
  const tHum = ['#e2e8f0', '#94a3b8', '#64748b', '#ffffff'];
  const tIa = ['#c4b5fd', '#7c3aed', '#5b21b6', '#ede9fe'];
  const tIso = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];

  iso.volume(-145, -65, 0, 290, 130, 22, tApp);
  iso.texte('gauche', 0, 65, 11, 'Application Hôte Souveraine (CHUB & RBAC)', { taille: 8.6 });

  iso.volume(-140, -58, 34, 175, 114, 24, t2iam);
  iso.texte('gauche', -52, 56, 46, 'Protocole 2IAM O(1)', { taille: 8.8 });

  iso.volume(48, -58, 34, 92, 114, 24, tIso);
  iso.texte('gauche', 94, 56, 46, 'Preuve ISO', { taille: 8.8 });

  iso.volume(-138, -50, 72, 130, 96, 26, tHum);
  iso.texte('gauche', -73, 46, 85, 'Interface Humaine', { taille: 8.8, couleur: '#0f172a' });

  iso.volume(8, -50, 72, 130, 96, 26, tIa);
  iso.texte('gauche', 73, 46, 85, 'IA mandatée (3 crans)', { taille: 8.6 });

  iso.legende([138, -50, 88], 378, 58, 'Gouvernance 3 Crans', 'Lecture · Simul. · Validée', { couleur: '#ddd6fe', taille: 9.8 });
  iso.legende([-138, -50, 88], 378, 116, 'Symétrie Case Inactive', 'Lisible · Refus 422 écriture', { couleur: '#f1f5f9', taille: 9.8 });
  iso.legende([140, 0, 46], 378, 174, 'Surface O(1) & ISO 100 %', 'Méd. 1,79 ms · iso_strict', { couleur: '#99f6e4', taille: 9.8 });
  iso.legende([145, 40, 12], 378, 232, 'Continuité GIAM V6 · C.4', '5 responsabilités étanches', { couleur: '#bae6fd', taille: 9.8 });

  return iso.html();
}

export default () => ({
  deuxVersants2iam() {
    const s = new Scene(620, 344);
    s.zone(8, 8, 604, 328, 'Architecture Complète des Deux Versants de 2IAM v2.0 — Unifiés par Clé Objet (PF-*) + id2IAM / numSeq', { ton: 'n' });

    s.zone(18, 34, 286, 224, 'VERSANT 1 · Cartographie 3D & Maïeutique (2M8)', { ton: 'p' });
    s.boite('v1a', 28, 62, 266, 58, '1. Architecture 3D & Plan du Site', '2M_DOC_sections_ia · sitemap-2iam.json\nClés Pivots PF-* ancrées au paragraphe', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('v1b', 28, 128, 266, 58, '2. Écrans Annotés & Code Certifié', '2M_ecrans_elements (JSON / MD / SVG)\nZéro mauvaise interprétation · 0 hallucination', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('v1c', 28, 194, 266, 56, '3. Maïeutique & Essence du Besoin', 'Instruit l’utilisateur flou · Retire le jargon\nTrouve la vraie solution offerte par l’hôte', { ton: 'f', taille: 'petit' });

    s.zone(316, 34, 286, 224, 'VERSANT 2 · Protocole Amont O(1) & ISO (2M9)', { ton: 'v' });
    s.boite('v2a', 326, 62, 266, 58, '4. Surface O(1) & Case Inactive', '2M_EXT_4_surface_execution (méd. 1,79 ms)\nCouple id2IAM / numSeq · Refus 422 inactif', { ton: 'v', plein: true, taille: 'petit' });
    s.boite('v2b', 326, 128, 266, 58, '5. Appel Amont & Parcours à la Volée', 'Unitaire ou guidé ($etapes.*, BFS #2)\n3 crans · Anti-boucle 422 · RBAC hôte', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('v2c', 326, 194, 266, 56, '6. Preuve 100 % ISO & Couverture', '4 classes #19 · 2M_EXT_5_couverture_iso\nVerrou prod protocole.iso_strict · Log ACID', { ton: 'f', taille: 'petit' });

    s.boite('pont', 18, 270, 584, 56, 'Socle Unique SSOT "2IAM" (Moteur 2M_ v2.0.0 · 0 Bassine · 0 Mode stocké)', 'Les mêmes Clés Pivots (PF-*) et couples id2IAM / numSeq unissent compréhension 3D et actionnement 100 % ISO', { ton: 'n', taille: 'petit' });

    s.fleche('v1c', 'v2a', { par: 'd g', ton: 'v' });
    return s;
  },

  emboitementEtEffetsCollateraux() {
    const s = new Scene(620, 326);
    s.zone(8, 8, 604, 310, 'Emboîtement Architectural (.md ⊃ Clé/Objet ⊃ ID/Élément) & ses 6 Effets Collatéraux', { ton: 'n' });

    s.zone(18, 34, 280, 272, 'Architecture Emboîtée à 3 Niveaux', { ton: 'm' });
    s.boite('n1', 28, 62, 260, 64, '1. Hiérarchie des fichiers .md', 'Modélisation fidèle de l’architecture\n(1 boîte du schéma = 1 dossier / .md)', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('n2', 42, 138, 232, 64, '2. Clé / Objet (Pivot PF-*)', 'Ancrée AU PARAGRAPHE concerné\n(1..k clés exactes · pas en fin de section)', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('n3', 56, 214, 204, 78, '3. ID / Élément (2IAM)', 'Inclus dans sa Clé / Objet\nType · Attribut · Contrat de facto\nExceptions · Séquence 1..N (2M_)', { ton: 'v', plein: true, taille: 'petit' });

    s.zone(312, 34, 290, 272, '6 Effets Collatéraux sur la Plateforme', { ton: 'f' });
    s.boite('c1', 322, 60, 270, 34, '1. Architecture vivante & navigable', 'Schéma PDF ↔ Arborescence .md ↔ Code', { ton: 'f', taille: 'petit' });
    s.boite('c2', 322, 100, 270, 34, '2. Fin de la documentation morte', 'Sync certifiée paragraphe ↔ code (IA codeuse)', { ton: 'f', taille: 'petit' });
    s.boite('c3', 322, 140, 270, 34, '3. Standardisation & Codage par Exception', 'Contrats par (type, lieu) · 0 dérive silencieuse', { ton: 'f', taille: 'petit' });
    s.boite('c4', 322, 180, 270, 34, '4. Pilotage de masse & revue récursive', 'Excel ↔ .md ↔ Code · symétries validées', { ton: 'f', taille: 'petit' });
    s.boite('c5', 322, 220, 270, 34, '5. Génération de Corpus IA-First', 'Docs multi-scénarios produites par/pour IA', { ton: 'f', taille: 'petit' });
    s.boite('c6', 322, 260, 270, 36, '6. Analyse d’impact chirurgicale', '1 ID modifié → Objet, .md & paragraphes tracés', { ton: 'f', taille: 'petit' });

    s.fleche('n1', 'n2', { par: 'b h', ton: 'p' });
    s.fleche('n2', 'n3', { par: 'b h', ton: 'v' });
    s.fleche('n2', 'c2', { par: 'd g', ton: 'p' });
    s.fleche('n3', 'c3', { par: 'd g', ton: 'v' });
    return s;
  },

  doubleBoucle3dEtSousChub() {
    const s = new Scene(620, 364);
    s.zone(8, 8, 604, 348, 'Modélisation 3D · Double Boucle (Objets + Éléments/Écrans) & 2IAM en AMONT de CHUB', { ton: 'n' });

    s.zone(18, 34, 286, 140, 'BOUCLE 1 · Architecture 3D & Objets (2M8)', { ton: 'm' });
    s.boite('b1a', 28, 60, 266, 48, 'Hiérarchie .md (3D) ↔ Excel', 'Clé Pivot (idClé/Objet) · Miroir des boîtes archi', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('b1b', 28, 116, 266, 48, 'Doc PDF / IA-First & Plan du Site', '2M_DOC_sections_ia + sitemap-2iam.json (BFS)', { ton: 'p', plein: true, taille: 'petit' });

    s.zone(316, 34, 286, 140, 'BOUCLE 2 · Éléments Code & Écrans Annotés', { ton: 'v' });
    s.boite('b2a', 326, 60, 266, 48, 'SSOT "2IAM" : id2IAM / numSeq', 'Code hôte = séq. 1..N seule · Checksum Σ(seq)', { ton: 'v', plein: true, taille: 'petit' });
    s.boite('b2b', 326, 116, 266, 48, 'Écrans Annotés & Captures ISO', 'Reproduit 100 % ISO l’appel IHM (zéro verrue)', { ton: 'f', plein: true, taille: 'petit' });

    s.zone(18, 186, 584, 160, 'Positionnement Exact : 2IAM EN AMONT de CHUB (en parallèle de l’IHM)', { ton: 'p' });
    s.boite('haut', 28, 212, 266, 52, 'IHM Humaine Angular (Amont CHUB)', 'Interface visuelle · Capture ponctuelle IHM→CHUB', { ton: 'n', taille: 'petit' });
    s.boite('bas', 326, 212, 266, 52, 'Client Protocole 2IAM O(1) (Amont)', 'Envoie à CHUB la même demande ISO via seqCode', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('synth', 28, 272, 564, 66, 'Goulet CHUB (RBAC, AsyncLocalStorage & Anti-Boucle 422) → N2 & Moteurs', 'Zéro contournement ni verrue sous CHUB · Accès direct (seqCode) ou Plan du Site,\nparcours guidé à la volée ($etapes.*) ou libre, observation Front / Back / les deux.', { ton: 'v', taille: 'petit' });

    s.fleche('b1a', 'b2a', { par: 'd g', ton: 'v' });
    s.fleche('b1b', 'b2b', { par: 'd g', ton: 'f' });
    s.fleche('b2a', 'b2b', { par: 'b h', ton: 'f' });
    s.fleche('b2b', 'bas', { par: 'b h', ton: 'p' });
    return s;
  },

  continuiteCinqActeurs() {
    const s = new Scene(620, 240);
    s.zone(8, 8, 604, 224, 'Continuité d’Intermédiaire (GIAM V6 C.4) & Répartition des 5 Responsabilités', { ton: 'n' });

    s.boite('a1', 20, 38, 108, 74, '1. Utilisateur', 'Objectif métier\n3 crans latitude', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('a2', 138, 38, 108, 74, '2. IA choisie', 'Auto-instruction\nParcours volée', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('a3', 256, 38, 108, 74, '3. Couche 2IAM', 'Surface O(1)\nPreuve ISO 2M9', { ton: 'v', plein: true, taille: 'petit' });
    s.boite('a4', 374, 38, 108, 74, '4. App Hôte', 'CHUB & RBAC\nAnti-boucle 422', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('a5', 492, 38, 108, 74, '5. Moteurs', 'Droits, ACID\nIdempotence', { ton: 'n', taille: 'petit' });

    s.boite('ui', 20, 146, 580, 70, 'Interface Humaine Parallèle (toujours visible, simple et souveraine)', 'Symétrie absolue : une case inactive (est_actif = false) reste visible et lisible par l’IA,\nmais est refusée en écriture en 422 FORBIDDEN_BY_RULE (2M_EXT_4_surface_execution).', { ton: 'm', taille: 'petit' });

    s.fleche('a1', 'a2', { par: 'd g', ton: 'p' });
    s.fleche('a2', 'a3', { par: 'd g', ton: 'v' });
    s.fleche('a3', 'a4', { par: 'd g', ton: 'f' });
    s.fleche('a4', 'a5', { par: 'd g', ton: 'n' });
    s.fleche('a1', 'ui', { par: 'b h', ton: 'm' });
    s.fleche('ui', 'a4', { par: 'h b', ton: 'f' });
    return s;
  },

  surfaceO1EtPreuveIso() {
    const s = new Scene(620, 306);
    s.zone(8, 8, 604, 290, 'Chaîne Pure 2IAM v2.0 : Deux Versants (2M8) → Surface O(1) (2M9) → Preuve 100 % ISO & Couverture', { ton: 'n' });

    s.boite('v1', 20, 40, 182, 82, '1. Versant 1 (2M8)', 'Modélisation 3D (PF-*)\nPlan du Site (BFS #2)\nÉcrans Annotés JSON/MD/SVG', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('o1', 218, 40, 184, 82, '2. Surface O(1) (2M9)', '2M_EXT_4_surface_execution\n1 requête · méd. 1,79 ms\nUnitaire ou Parcours volée', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('iso', 418, 40, 182, 82, '3. Preuve 100 % ISO', 'Capture IHM ↔ Rejeu 2IAM\n4 classes #19 · 0 écart\nVerrou protocole.iso_strict', { ton: 'v', plein: true, taille: 'petit' });

    s.boite('g1', 20, 150, 182, 76, 'Symétrie Case Inactive', 'est_actif = false : lisible\nAction bloquée en 422\nIdentique à l’humain', { ton: 'f', taille: 'petit' });
    s.boite('g2', 218, 150, 184, 76, 'Couverture ISO (2-RTT)', '2M_EXT_5_couverture_iso\ntaux_couverture_contrats\ntaux_couverture_iso', { ton: 'v', taille: 'petit' });
    s.boite('g3', 418, 150, 182, 76, 'Audit Étage 6 (2M10)', '2M_EXT_6_audit_coherence\nBACK_SANS_CONTRAT_AMONT\n0 anomalie · 0 doublon', { ton: 'n', taille: 'petit' });

    s.boite('pur', 20, 240, 580, 46, 'Protocole 2IAM pur v2.0.0 : zéro Bassine ni Catalogue de Modes stockés dans le moteur', 'Mémorisation de recettes et capitalisation relèvent librement du consommateur IA, hors du protocole 2M_.', { ton: 'n', taille: 'petit' });

    s.fleche('v1', 'o1', { par: 'd g', ton: 'p' });
    s.fleche('o1', 'iso', { par: 'd g', ton: 'v' });
    s.fleche('v1', 'g1', { par: 'b h', ton: 'f' });
    s.fleche('o1', 'g2', { par: 'b h', ton: 'v' });
    s.fleche('iso', 'g3', { par: 'b h', ton: 'n' });
    return s;
  },
});
