// Schémas vectoriels de GIAM-FC-01 (GIAM Forecast · Méthode SI DSI issue de GIAM V6).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverGiamFc() {
  const iso = new Iso(540, 295, { ox: 235, oy: 220, echelle: 1.0 });
  const tL4 = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const tL3 = ['#60a5fa', '#2563eb', '#1d4ed8', '#dbeafe'];
  const tL2 = ['#a78bfa', '#7c3aed', '#5b21b6', '#ede9fe'];
  const tL1 = ['#fde68a', '#d97706', '#b45309', '#fef3c7'];

  // Niveau 4 : Incarnation RJS Forecast V2.0
  iso.volume(-120, -65, 0, 240, 130, 22, tL4);
  iso.texte('gauche', 0, 65, 11, 'Niveau 4 · RJS Forecast V2.0', { taille: 9.8 });

  // Niveau 3 : GIAM Forecast (Méthode SI DSI)
  iso.volume(-105, -55, 36, 210, 110, 26, tL3);
  iso.texte('gauche', 0, 55, 49, 'Niveau 3 · GIAM Forecast (SI DSI)', { taille: 9.8 });

  // Niveau 2 : Manuel de base GIAM V6
  iso.volume(-85, -45, 76, 170, 90, 22, tL2);
  iso.texte('gauche', 0, 45, 87, 'Niveau 2 · Manuel GIAM V6', { taille: 9.5 });

  // Niveau 1 : GIAM (Racine & 12 principes)
  iso.volume(-65, -35, 112, 130, 70, 22, tL1);
  iso.texte('gauche', 0, 35, 123, 'Niveau 1 · GIAM V6', { taille: 9.5 });

  iso.legende([65, -35, 124], 385, 55, 'GIAM V6 (Niveaux 1–2)', 'Juste Précision · 3 Faces · Réel', { couleur: '#fde68a', taille: 10 });
  iso.legende([105, -55, 50], 385, 120, 'GIAM Forecast (Niveau 3)', '1ère méthode SI DSI · 12 Lois', { couleur: '#93c5fd', taille: 10 });
  iso.legende([120, -65, 12], 385, 185, 'RJS Forecast V2.0 (Niveau 4)', 'Bi-CHUB · Cellules · Forge · 2IAM', { couleur: '#e2e8f0', taille: 10 });
  iso.legende([-120, 65, 12], 385, 245, 'Mouvement bidirectionnel', 'Descente + Remontée du Réel', { couleur: '#c4b5fd', taille: 10 });

  return iso.html();
}

export default () => ({
  boucleBidirectionnelle() {
    const s = new Scene(620, 260);
    s.zone(10, 10, 600, 240, 'Boucle Récursive GIAM V6 ↔ GIAM Forecast ↔ RJS Forecast V2.0', { ton: 'n' });
    s.boite('giam', 200, 32, 220, 44, 'GIAM V6 (Niveaux 1–2)', 'Méthode de création de méthodes · Juste précision', { ton: 'p', taille: 'petit' });
    s.boite('gfc', 200, 104, 220, 46, 'GIAM Forecast (Niveau 3 · Frame SI)', '12 Lois SI DSI · Nommage · Contrats · Liberté DSI', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('rjs', 200, 182, 220, 48, 'RJS Forecast V2.0 (Niveau 4 · Réel)', 'Bi-CHUB 4/4 · M_ / F_ / 2M_ · Pivot · Forge · CI', { ton: 'f', taille: 'petit' });

    s.boite('desc', 24, 104, 146, 52, 'Descente (Face 1)', 'Héritage · Spécialisation · Moules vivants', { ton: 'v', taille: 'petit' });
    s.boite('asc', 450, 104, 146, 52, 'Remontée (Part G)', 'Expérience · Preuves réelles · Révision', { ton: 'g', taille: 'petit' });

    s.fleche('giam', 'gfc', { par: 'b h', ton: 'm' });
    s.fleche('gfc', 'rjs', { par: 'b h', ton: 'm' });
    s.fleche('giam', 'desc', { par: 'g h', ton: 'v' });
    s.fleche('desc', 'rjs', { par: 'b g', ton: 'v' });
    s.fleche('rjs', 'asc', { par: 'd b', ton: 'g' });
    s.fleche('asc', 'giam', { par: 'h d', ton: 'g' });
    return s;
  },
  troisFacesForecast() {
    const s = new Scene(620, 235);
    s.boite('anc', 145, 16, 330, 42, 'Un Niveau Hérité Partagé (Moule GIAM Forecast)', 'Moteur M_ · Stratification N0–N3 · Contrat CHUB · Poupées Russes', { ton: 'm', plein: true, taille: 'petit' });

    s.boite('f1', 16, 98, 184, 118, 'Face 1 · Cohérence Verticale', 'Sens unique (P1) · Écriture unique (P2) · Vérité SQL · Frontière #1 · 0 texte en dur', { ton: 'v', taille: 'petit' });
    s.boite('f2', 218, 98, 184, 118, 'Face 2 · Réplication Moule', 'M_ #1/#2 · CHUB #1/#2 · Cellules 1k/10k/100k · Forge Forecast · 2IAM 3D', { ton: 'f', taille: 'petit' });
    s.boite('f3', 420, 98, 184, 118, 'Face 3 · Communication Miroir', 'Goulet CHUB unique · Loi Distance (M_ ≠ F_ ≠ 2M_ · Pivot) · Groupes N3', { ton: 'p', taille: 'petit' });

    s.fleche('anc', 'f1', { par: 'b0.2 h', ton: 'v' });
    s.fleche('anc', 'f2', { par: 'b0.5 h', ton: 'f' });
    s.fleche('anc', 'f3', { par: 'b0.8 h', ton: 'p' });
    return s;
  },
});
