// Schémas vectoriels de RJSF-DEV-01 (Forge Forecast — 1 N3 + 6 Transverses + 12 Fabriques + Console CHUB + 2IAM).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverForge() {
  const iso = new Iso(540, 360, { ox: 205, oy: 268, echelle: 0.83 });
  const tPg = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const tTr = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];
  const tFab = ['#818cf8', '#4f46e5', '#3730a3', '#c7d2fe'];
  const tN3 = ['#c4b5fd', '#7c3aed', '#5b21b6', '#ede9fe'];
  const tCh = ['#38bdf8', '#0284c7', '#0369a1', '#e0f2fe'];

  iso.volume(-145, -65, 0, 290, 130, 18, tPg);
  iso.texte('gauche', 0, 65, 9, 'PG 17 · "Operations" (EP_FID/IAM) + "2IAM" (:3430)', { taille: 8.6 });

  iso.volume(-140, -58, 26, 280, 116, 22, tTr);
  iso.texte('gauche', 0, 58, 37, '4 Transverses V1 (INT · GEN · VCI · ops-2iam) → 6 cible', { taille: 8.2 });

  iso.volume(-136, -54, 56, 272, 108, 26, tFab);
  iso.texte('gauche', 0, 54, 69, '5 Lignes N2 V1 (FAP..FCH) → 12 Fabriques cible', { taille: 8.2 });

  iso.volume(-130, -48, 90, 260, 96, 24, tN3);
  iso.texte('gauche', 0, 48, 102, 'Unique Application N3 · Forge Forecast', { taille: 9.4 });

  iso.volume(-124, -42, 122, 248, 84, 18, tCh);
  iso.texte('gauche', 0, 42, 131, 'CHUB #2 + 2IAM Forecast (Humain & IA)', { taille: 9.0 });

  iso.legende([124, -42, 131], 362, 116, 'CHUB #2 & 2IAM Forecast', 'Console CHUB · Pilotage IA', { couleur: '#bae6fd', taille: 9.5 });
  iso.legende([130, -48, 102], 362, 172, '1 Unique N3 : Forge', '1 page/activité · 0 couplage J1', { couleur: '#ddd6fe', taille: 9.5 });
  iso.legende([136, -54, 69], 362, 228, '12 Fabriques N2', 'Toutes les briques Forecast', { couleur: '#c7d2fe', taille: 9.5 });
  iso.legende([140, -58, 37], 362, 284, '6 Transverses d’Usine', 'Blueprints · Dry-Run · CI · 2IAM', { couleur: '#99f6e4', taille: 9.5 });

  return iso.html();
}

export default () => ({
  architectureForgeBassin() {
    const s = new Scene(620, 328);
    s.boite('chub', 16, 12, 588, 32, 'CHUB #2 (:3420 · 24 CHUB.DEV.*) + Pivot 2IAM (:3430 · 13 CHUB.2IAM.*) — Humain & IA', '', { ton: 'm', plein: true, taille: 'petit' });

    s.boite('n3', 16, 62, 588, 36, 'Unique Application N3 : forge (Forge Forecast — Jambe 2)', 'Route chaque activité vers ses 5 Lignes N2 V1 (FAP..FCH) et sa Console CHUB /forge/chub (livrée V1)', { ton: 'v', taille: 'petit' });

    s.zone(16, 114, 588, 104, 'Rangée Supérieure N2 · 5 Lignes livrées V1 → 12 Fabriques cible V2/V3 (P6)', { ton: 'm' });
    s.boite('b1', 28, 136, 132, 70, 'V1 Livrée · Apps & IDs', 'FAP · FLG · FID · FMI (cible : SQL, N2, N3, Textes)', { ton: 'b', taille: 'petit' });
    s.boite('b2', 172, 136, 132, 70, 'V1 Livrée · CHUB', 'FCH dev-fab-chub (/forge/chub) · cible : topologie', { ton: 'p', taille: 'petit' });
    s.boite('b3', 316, 136, 132, 70, 'Cible V2 · Moteurs', 'moteur-site M_ · Pivot F_ (:3440 J1) · socle N0–N1', { ton: 'f', taille: 'petit' });
    s.boite('b4', 460, 136, 132, 70, 'Cible V3 · UI & Clone', 'coquille-ui · ci-docs · bootstrap (A à Z)', { ton: 'v', taille: 'petit' });

    s.zone(16, 232, 588, 84, 'Rangée Inférieure N2 · 4 Transverses livrés V1 (+ 3 cible V2/V3 · P6)', { ton: 'f' });
    s.boite('tr', 28, 254, 564, 52, 'V1 : dev-introspection · dev-generateur · dev-val-coherence-ids · ops-2iam (:3430) | Cible : modele · certif · sync', 'Respect absolu P1/P2/P6 · Gel Jambe 1 (1 381 SHA-256) · Exécution Dry-Run → Atomique → Vérifié', { ton: 'b', taille: 'petit' });

    s.fleche('chub', 'n3', { par: 'b h', ton: 'm' });
    s.fleche('n3', 'b1', { par: 'b0.15 h', ton: 'v' });
    s.fleche('n3', 'b2', { par: 'b0.38 h', ton: 'v' });
    s.fleche('n3', 'b3', { par: 'b0.62 h', ton: 'v' });
    s.fleche('n3', 'b4', { par: 'b0.85 h', ton: 'v' });
    s.fleche('b1', 'tr', { par: 'b h0.15', ton: 'f' });
    s.fleche('b2', 'tr', { par: 'b h0.38', ton: 'f' });
    s.fleche('b3', 'tr', { par: 'b h0.62', ton: 'f' });
    s.fleche('b4', 'tr', { par: 'b h0.85', ton: 'f' });
    return s;
  },
  consoleParametresChub() {
    const s = new Scene(620, 245);
    s.zone(10, 10, 600, 225, 'Page Console & Registre Paramètres CHUB — Vue Amont → CHUB (Multi-Instances) → Aval', { ton: 'n' });
    s.boite('am', 24, 40, 152, 118, 'AMONT (Émetteurs)', 'Coquille Angular · Zone Tampon · IA (2IAM) · plateforme-topologie.json · env · CLI', { ton: 'p', taille: 'petit' });
    s.boite('ch', 210, 40, 200, 118, 'CHUB (Paramètres Techniques)', 'multiInstances · nbInstances J1/J2 · Cellules 1k/10k/100k · Ports · Rate-Limit · SSE · SSO · Timeouts', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('av', 444, 40, 152, 118, 'AVAL (Routés en dessous)', 'CHUB #1..#N · Apps N3 · Middlewares N2 · M_ / F_ · REG_parameters · M_formulas · M_app_module_params', { ton: 'f', taille: 'petit' });

    s.boite('tbl', 24, 174, 572, 46, 'Table Canonique Unifiée (4 Colonnes) : [ Amont ]  |  [ Aval ]  |  [ Nom du paramètre ]  |  [ Valeur active ]', 'Masquage *** secrets · Origine (usine/json/bdd/env) · Simulation Dry-Run · Codes 2IAM forge.chub.params.*', { ton: 'b', taille: 'petit' });

    s.fleche('am', 'ch', { par: 'd g', ton: 'p' });
    s.fleche('ch', 'av', { par: 'd g', ton: 'f' });
    s.fleche('ch', 'tbl', { par: 'b h', ton: 'm', double: true });
    return s;
  },
});
