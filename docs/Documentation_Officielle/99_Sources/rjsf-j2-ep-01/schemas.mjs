// Schémas vectoriels de RJSF-J2-EP-01 (Suite d'Outils d'Exploitation · Architecture d'Ensemble Jambe 2 v0.1).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverJ2Ep01() {
  const iso = new Iso(540, 295, { ox: 192, oy: 210, echelle: 0.78 });
  const tSocle = ['#334155', '#1e293b', '#0f172a', '#64748b'];
  const tFin = ['#6ee7b7', '#059669', '#065f46', '#d1fae5'];
  const tPivot = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];
  const tFam1 = ['#93c5fd', '#2563eb', '#1d4ed8', '#dbeafe'];
  const tFam2 = ['#fcd34d', '#d97706', '#92400e', '#fef3c7'];
  const tFam3 = ['#fca5a5', '#dc2626', '#991b1b', '#fee2e2'];
  const tAtel = ['#c4b5fd', '#7c3aed', '#5b21b6', '#ede9fe'];

  // Dalle commune Moteur #2 + Pivot Autonome 2IAM (:3430)
  iso.volume(-142, -68, 0, 200, 136, 18, tSocle);
  iso.texte('gauche', -42, 68, 9, 'Moteur #2 · "Operations" (37)', { taille: 8.0, couleur: '#e2e8f0' });
  iso.volume(64, -68, 0, 76, 136, 18, tFin);
  iso.texte('gauche', 102, 68, 9, '2IAM :3430', { taille: 8.0 });

  // Couche Pivot 360° & Pool N2 #1 + *-sync
  iso.volume(-136, -60, 26, 270, 118, 22, tPivot);
  iso.texte('gauche', -1, 58, 37, 'EP_OUT_tool_states · Pool N2 #1 · *-sync', { taille: 8.1 });

  // Quatre blocs N3 : Familles 1, 2, 3 et Atelier Forge + 2IAM
  iso.volume(-132, -54, 58, 58, 102, 34, tFam1);
  iso.texte('gauche', -103, 48, 75, 'F1 MNT', { taille: 8.0 });

  iso.volume(-66, -54, 58, 58, 102, 34, tFam2);
  iso.texte('gauche', -37, 48, 75, 'F2 MCO', { taille: 8.0 });

  iso.volume(0, -54, 58, 58, 102, 34, tFam3);
  iso.texte('gauche', 29, 48, 75, 'F3 SUP', { taille: 8.0 });

  iso.volume(66, -54, 58, 66, 102, 34, tAtel);
  iso.texte('gauche', 99, 48, 75, 'Forge+2M', { taille: 8.0 });

  // Légendes droites calibrées dans 540x295 (échapper < > en XML/SVG !)
  iso.legende([132, -54, 82], 344, 54, '1 N3 par outil', 'F0 PRG · F1–F3 · Forge + 2IAM', { couleur: '#fff', taille: 9.0 });
  iso.legende([134, -10, 40], 344, 114, 'Standard EP_&lt;TRIG&gt;_*', '12 trigrammes · 12 EP_res_*', { couleur: '#99f6e4', taille: 9.0 });
  iso.legende([140, 20, 12], 344, 174, 'Topologie Bi-CHUB 4/4', ':3410/:3420 · 2IAM :3430 · F_ :3440', { couleur: '#a7f3d0', taille: 9.0 });
  iso.legende([-10, 58, 12], 344, 232, '9 Fiches EP-02..10', 'Renvoi complet & 5 boucles', { couleur: '#cbd5e1', taille: 9.0 });

  return iso.html();
}

export default () => ({
  /** Figure 1 : Symétrie du socle Jambe 1 vs Jambe 2 et 2 Pivots Autonomes (:3430 2IAM & :3440 Financement Option 3A). */
  symetrieBiJambe() {
    const s = new Scene(620, 336);
    s.zone(8, 8, 286, 224, 'Jambe 1 · Plateforme Forecast (Active)', { ton: 'm' });
    s.boite('j1App', 20, 32, 262, 46, 'Apps Métier N3 (BPM · Budget · Patr.)', 'Mode nominal bi-jambe · Gel optionnel 1 381 fich.', { ton: 'b', taille: 'petit' });
    s.boite('j1Chub', 20, 92, 262, 32, 'CHUB #1 (Port 3410) · Auth native', '', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('j1Soc', 20, 138, 262, 40, 'Socle N0–N2 (11 mod.) + `m_shell`', 'Même noyau JS · mêmes contrats P1–P6', { ton: 'b', taille: 'petit' });
    s.boite('j1Pg', 20, 190, 262, 32, 'Moteur `M_` #1 — "public" (128 tables)', '', { ton: 'm', taille: 'petit' });

    s.zone(326, 8, 286, 224, 'Jambe 2 · Forecast d’Exploitation', { ton: 'f' });
    s.boite('j2App', 338, 32, 262, 46, 'Suite Exploitation + Forge (EP-00..10)', '`PRG_*` · `EP_<TRIG>_*` · `dev-fab-*`', { ton: 'v', taille: 'petit' });
    s.boite('j2Chub', 338, 92, 262, 32, 'CHUB #2 (Port 3420) · SSO zéro-secret', '', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('j2Soc', 338, 138, 262, 40, 'Socle N0–N2 filtré (8 mod.) + `m_shell`', 'Sans Fin./Budget/Patr. · Pool N2 #1 + Forge', { ton: 'b', taille: 'petit' });
    s.boite('j2Pg', 338, 190, 262, 32, 'Moteur `M_` #2 — "Program" (98) + "Operations" (37)', '', { ton: 'f', taille: 'petit' });

    s.boite('fin', 20, 262, 262, 60, 'Pivot Financement F_ (:3440 · Option 3A)', 'Schéma "Financement" (31t) · Rattaché Jambe 1\nDétaché Jambe 2 (jambe2Detachee: true)', { ton: 'g', plein: true, taille: 'petit' });
    s.boite('iam', 338, 262, 262, 60, 'Pivot Autonome 2IAM (:3430 · Option B)', 'Schéma "2IAM" (31t · 209 séq. : 115 BPM + 94 Forge)\nHors-jambe · 0 dépendance externe', { ton: 'm', plein: true, taille: 'petit' });

    s.fleche('j1App', 'j1Chub', { par: 'b h', ton: 'm' });
    s.fleche('j1Chub', 'j1Soc', { par: 'b h', ton: 'm' });
    s.fleche('j1Soc', 'j1Pg', { par: 'b h', ton: 'm' });
    s.fleche('j2App', 'j2Chub', { par: 'b h', ton: 'f' });
    s.fleche('j2Chub', 'j2Soc', { par: 'b h', ton: 'f' });
    s.fleche('j2Soc', 'j2Pg', { par: 'b h', ton: 'f' });
    s.fleche('j1Pg', 'fin', { par: 'b0.35 h0.35', ton: 'g' });
    s.fleche('j1Pg', 'iam', { par: 'b0.75 h0.25', via: 244, ton: 'm' });
    s.fleche('j2Pg', 'iam', { par: 'b0.65 h0.65', ton: 'm' });
    return s;
  },

  /** Figure 2 : Découpage modulaire en 1 N3 par outil regroupé par famille et discipline N2. */
  cartographieFamillesN3N2() {
    const s = new Scene(620, 354);
    s.zone(8, 8, 604, 96, 'Strate N3 — 1 Application N3 par Outil, regroupée fonctionnellement par Famille', { ton: 'v' });
    s.boite('f0', 18, 30, 112, 64, 'Famille 0', 'EP-00 PRG-00 · Programme & Ticketing', { ton: 'v', taille: 'petit' });
    s.boite('f1', 138, 30, 112, 64, 'Famille 1 · MNT', 'EP-02 EXP · EP-03 INS · EP-04 DST', { ton: 'm', taille: 'petit' });
    s.boite('f2', 258, 30, 112, 64, 'Famille 2 · MCO', 'EP-05 MCO · EP-06 INC · Runbooks', { ton: 'p', taille: 'petit' });
    s.boite('f3', 378, 30, 112, 64, 'Fam. 3 & Transv.', 'EP-07 SUP · EP-08 PRF · EP-09 OUT/NTF', { ton: 'r', taille: 'petit' });
    s.boite('fa', 498, 30, 104, 64, 'Atelier & 2IAM', 'EP-10 Forge N3FRG · Pivot 2IAM :3430', { ton: 'f', taille: 'petit' });

    s.zone(8, 126, 604, 122, '', { ton: 'f' });
    s.boite('pool', 18, 136, 178, 84, 'Pool N2 #1 (85 OPS)', 'Transverses : `ops-savoir`, `ops-etats-outils` · Métiers : gouv · tickets · mco', { ton: 'v', taille: 'petit' });
    s.boite('sync', 214, 136, 206, 84, '1 Transverse `*-sync` / Famille', '`mnt-sync` · `mco-sync` · `sup-sync` · `metier-sync` · 48 `familyMetrics` → Pivot', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('bassin', 438, 136, 164, 84, 'Bassin Forge & 2IAM', '`dev-fab-*` (5 lignes N2) · `dev-introspection` · `ops-2iam` → `:3430`', { ton: 'm', taille: 'petit' });
    s.texte(124, 227, 175, 'Strate N2 · 1 Ligne = 1 N2', { taille: 'petit', ton: 'f', gras: true });
    s.texte(336, 227, 170, '1 seul `*-sync` / famille', { taille: 'petit', ton: 'f', gras: true });

    s.boite('bdd', 18, 274, 584, 68, 'PostgreSQL 17 — "Program" (98t / 15 `PRG_*`) + "Operations" (37t : 35 `EP_*` + 2 seq) + "2IAM" (31t `2M_*`)', '12 tables résultats `EP_res_<TRIG>_*` · 12 lectures `ep<Trig>*` · 0 calcul métier en JS · `M_transitions` SQLSTATE 23514', { ton: 'n', taille: 'petit' });

    s.fleche('f0', 'pool', { par: 'b h0.40', ton: 'v' });
    s.fleche('f1', 'sync', { par: 'b h0.18', via: 114, ton: 'm' });
    s.fleche('f2', 'sync', { par: 'b h0.50', ton: 'p' });
    s.fleche('f3', 'sync', { par: 'b h0.82', via: 114, ton: 'r' });
    s.fleche('fa', 'bassin', { par: 'b h0.65', ton: 'f' });
    s.fleche('sync', 'pool', { par: 'g d', ton: 'f', double: true });
    s.fleche('pool', 'bdd', { par: 'b h0.18', ton: 'v' });
    s.fleche('sync', 'bdd', { par: 'b h0.52', ton: 'f' });
    s.fleche('bassin', 'bdd', { par: 'b h0.85', ton: 'm' });
    return s;
  },

  /** Figure 3 : Matrice des 5 grandes boucles de flux inter-outils sur Jambe 2. */
  matriceFluxInterOutils() {
    const s = new Scene(620, 342);
    s.boite('prg', 20, 12, 240, 54, 'Famille 0 · Programme (`PRG_*`)', 'Portefeuille · Porte C1–C8 · Directives', { ton: 'v', plein: true, taille: 'petit' });
    s.boite('iam', 360, 12, 240, 54, 'Pivot 2IAM (:3430 · "2IAM") & Forge', 'Graphe `PF-*` ↔ ID · `2M_EXT_3_graphe_360`', { ton: 'm', plein: true, taille: 'petit' });

    s.zone(8, 90, 604, 134, '', { ton: 'f' });
    s.boite('piv', 20, 100, 178, 94, '1 · Pivot 360°', '`EP_OUT_tool_states` · 48 `familyMetrics` · Directives `PILOTER`', { ton: 'f', taille: 'petit' });
    s.boite('tck', 220, 100, 180, 94, '2 · Ticketing Unifié', '`EP_TCK_tickets` ↔ `EP_INC` · `RJSF-OPS-EVENT` · SLA `EP_res_TCK`', { ton: 'r', taille: 'petit' });
    s.boite('kb', 422, 100, 178, 94, '3 · Base de Savoir', '`PRG_kb_articles` & rev · Capitalisation 1-clic · `EP_NTF_*`', { ton: 'g', taille: 'petit' });
    s.texte(124, 201, 174, 'Cœur d’Échanges Découplé', { taille: 'petit', ton: 'f', gras: true });
    s.texte(324, 201, 174, '0 couplage N3 → N3 (CHUB #2)', { taille: 'petit', ton: 'f' });

    s.zone(8, 250, 604, 84, '4 · Boucle Inter-Familles (Maintenance ↔ MCO ↔ Supervision via `*-sync` & contrats partagés)', { ton: 'p', place: 'bas' });
    s.boite('mnt', 20, 262, 178, 44, 'Fam. 1 · Maintenance', 'EXP · INS · DST · YAML', { ton: 'm', taille: 'petit' });
    s.boite('mco', 220, 262, 180, 44, 'Fam. 2 · MCO', 'MCO 3-2-1 · INC · Cron', { ton: 'p', taille: 'petit' });
    s.boite('sup', 422, 262, 178, 44, 'Fam. 3 · Supervision', 'SUP 29 mét. · SLO · PRF T1–T4', { ton: 'o', taille: 'petit' });

    s.fleche('prg', 'piv', { par: 'b0.42 h', ton: 'v', double: true });
    s.fleche('prg', 'tck', { par: 'b0.88 h0.25', via: 78, ton: 'r' });
    s.fleche('iam', 'tck', { par: 'b0.15 h0.75', via: 78, ton: 'm' });
    s.fleche('iam', 'kb', { par: 'b0.62 h', ton: 'g', double: true });
    s.fleche('piv', 'tck', { par: 'd g', ton: 'r' });
    s.fleche('tck', 'kb', { par: 'd g', ton: 'g' });
    s.fleche('mnt', 'piv', { par: 'h b', ton: 'f' });
    s.fleche('mco', 'tck', { par: 'h b', ton: 'r', double: true });
    s.fleche('sup', 'kb', { par: 'h b', ton: 'o', tirets: true });
    s.fleche('mnt', 'mco', { par: 'd g', ton: 'p', double: true });
    s.fleche('mco', 'sup', { par: 'd g', ton: 'p', double: true });
    return s;
  },
});
