// Schémas vectoriels de RJSF-ST-01 (Standardisation du Nommage : Forecast → Objets → Contexte 1–2 lettres → Variables).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverSt01() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tVar = ['#06b6d4', '#0891b2', '#164e63', '#cffafe'];
  const tCtx = ['#3b82f6', '#2563eb', '#1e3a8a', '#dbeafe'];
  const tObj = ['#6366f1', '#4338ca', '#312e81', '#e0e7ff'];
  const tFrc = ['#fbbf24', '#d97706', '#78350f', '#fef3c7'];

  iso.volume(-120, -60, 0, 240, 120, 24, tVar);
  iso.texte('gauche', 0, 60, 12, 'Variables Structurantes & Const.', { taille: 8.8 });

  iso.volume(-100, -52, 38, 200, 104, 24, tCtx);
  iso.texte('gauche', 0, 52, 50, 'Préfixe Contexte Objet (1–2 l.)', { taille: 8.8 });

  iso.volume(-80, -44, 76, 160, 88, 24, tObj);
  iso.texte('gauche', 0, 44, 88, 'Espace Standardisé des Objets', { taille: 8.8 });

  iso.volume(-62, -34, 114, 124, 68, 22, tFrc);
  iso.texte('gauche', 0, 34, 125, 'Sommet · Espace Forecast', { taille: 8.8 });

  iso.legende([62, -34, 125], 368, 74, 'Niveau 0 · Forecast', 'Technologie mère & concepts GIAM', { couleur: '#fde68a', taille: 9.6 });
  iso.legende([80, -44, 88], 368, 134, 'Niveau 1 · Objets (.md)', 'Strates, M_/F_/2M_, N0–N3, CHUB', { couleur: '#c7d2fe', taille: 9.6 });
  iso.legende([100, -52, 50], 368, 194, 'Niveau 2 · Contexte (1–2 l.)', 'Héritage direct du contexte objet', { couleur: '#93c5fd', taille: 9.6 });
  iso.legende([120, -60, 12], 368, 254, 'Niveau 3 · Granularité Saine', 'Structurantes vs Const. vs i local', { couleur: '#a5f3fc', taille: 9.6 });

  return iso.html();
}

export default () => ({
  pyramideNommage() {
    const s = new Scene(620, 285);
    s.zone(8, 8, 604, 269, 'Pyramide Fractale de l’Espace de Nommage RJS Forecast (du global jusqu’à la variable)', { ton: 'n' });

    s.boite('n0', 140, 34, 340, 42, 'Niveau 0 · Espace Global « Forecast »', 'Technologies internes & transverses nommées via GIAM', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('n1', 90, 92, 440, 46, 'Niveau 1 · Standardisation du Nom des OBJETS', 'Moteurs M_/F_/2M_ · Pivot · m_shell · CHUB · Apps N3 · N2 · UI', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('n2', 40, 154, 540, 44, 'Niveau 2 · Marqueur de Contexte d’Objet (1 ou 2 lettres)', 'Conserve le 1er niveau de nommage : sitôt la variable lue, son contexte objet est connu', { ton: 'v', taille: 'petit' });

    s.boite('v1', 22, 214, 182, 50, 'Variables Structurantes', 'Cycle, Moteur Financement F_, contrats & pivots (strict)', { ton: 'f', taille: 'petit' });
    s.boite('v2', 219, 214, 182, 50, 'Constantes (MAJUSCULES)', 'UPPER_SNAKE + marqueur de hauteur d’action (G/MOD/L)', { ton: 'm', taille: 'petit' });
    s.boite('v3', 416, 214, 182, 50, 'Variables Locales Simples', 'Boucles (i, j), temporaires : hors enjeu de contexte', { ton: 'g', taille: 'petit' });

    s.fleche('n0', 'n1', { par: 'b h', ton: 'p' });
    s.fleche('n1', 'n2', { par: 'b h', ton: 'm' });
    s.fleche('n2', 'v1', { par: 'b0.18 h', ton: 'f' });
    s.fleche('n2', 'v2', { par: 'b0.5 h', ton: 'm' });
    s.fleche('n2', 'v3', { par: 'b0.82 h', ton: 'g' });
    return s;
  },

  generationMotsCles() {
    const s = new Scene(620, 225);
    s.zone(8, 8, 604, 209, 'Génération par Mots-Clés dans Forge Forecast (structure invariante répliquée objet par objet)', { ton: 'n' });

    s.boite('kw', 22, 46, 160, 146, 'Déclaration Mots-Clés', 'Espace (N3/N2) · Trigramme · Domaine métier · Rôle (Ligne vs Transv.) · Contexte 1–2 l.', { ton: 'p', taille: 'petit' });
    s.boite('gram', 214, 46, 174, 146, 'Grammaire Invariante (Forge)', 'Ne redéfinit jamais la structure : applique la règle unique à chaque objet', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('out', 420, 46, 178, 146, 'Artefacts Nommés Auto', 'Tables SQL · Routines · CHUB · Services N2 · Composants · Variables · IDs 2IAM', { ton: 'f', taille: 'petit' });

    s.fleche('kw', 'gram', { par: 'd g', ton: 'p' });
    s.fleche('gram', 'out', { par: 'd g', ton: 'm' });
    return s;
  },
});
