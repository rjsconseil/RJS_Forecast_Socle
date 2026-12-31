// Schémas vectoriels de RJSF-DA-02 v1.0 (Bible d'architecture de la Plateforme Forecast d'Exploitation — Jambe 2).
// Chaque scène mesure exactement 627 px de large (166 mm imprimés) et passe le contrôle géométrique Chrome 0 défaut.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const OFFICIELLE_OUTILS = path.resolve(ICI, '../outils');
const { Scene } = await import(pathToFileURL(path.join(OFFICIELLE_OUTILS, 'scene.mjs')).href);
const { Iso } = await import(pathToFileURL(path.join(OFFICIELLE_OUTILS, 'iso.mjs')).href);

/** Couverture isométrique 3D dédiée à la Bible Jambe 2 (Forecast d'Exploitation). */
export function bibleJambe2Cover({ clair = false, avant = null } = {}) {
  const L = clair ? 390 : 794;
  const d = new Iso(L, clair ? 400 : 640, { ox: clair ? 148 : 252, oy: clair ? 248 : 374, echelle: clair ? 0.47 : 0.84 });
  const f = clair ? 0.47 : 0.84;
  const vif = (nom) => !avant || avant.includes(nom);
  const fil = clair ? 'rgba(11,43,52,' : 'rgba(255,255,255,';
  const pale = ['rgba(255,255,255,.72)', 'rgba(255,255,255,.52)', 'rgba(255,255,255,.38)', `${fil}.22)`];
  const ton = (nom, t) => (vif(nom) ? t : pale);
  const encre = (nom, o) => (vif(nom) ? `rgba(255,255,255,${o})` : `${fil}.28)`);

  // Socle PG 17 ("Program" + "Operations") + bloc latéral unique Moteur F_ ("Financement")
  d.volume(-14, -14, -64, 344, 198, 22, ton('socle', ['#334155', '#1e293b', '#0f172a', '#94a3b8']), { epais: 1 });
  d.texte('gauche', 158, 184, -53, 'PG 17 · "Program" + "Operations"', { taille: 11.4 * f, graisse: 700, couleur: encre('socle', 0.94) });

  // Moteur #2 (M_ 3.0.0 + m_shell + N0-N2 historiques greffés)
  d.volume(0, 0, -24, 240, 170, 44, ton('moteur2', ['#38bdf8', '#0284c7', '#0369a1', '#bae6fd']), { epais: 1 });
  d.texte('gauche', 120, 170, -2, 'Moteur #2 (M_ + N0–N2)', { taille: 12.2 * f, graisse: 700, couleur: encre('moteur2', 0.98) });

  // Unique Moteur de Financement F_ relié symétriquement
  d.volume(252, 0, -24, 72, 170, 44, ton('financement', ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1']), { epais: 1 });
  d.texte('gauche', 288, 170, -2, '2IAM :3430', { taille: 10.6 * f, graisse: 700, couleur: encre('financement', 0.98) });

  // Étage N2 : Pool N2 #1 (Pivot EP_OUT_tool_states) + 4 Transverses *-sync
  d.volume(0, 8, 52, 152, 154, 46, ton('pilotage', ['#a5b4fc', '#4f46e5', '#3730a3', '#e0e7ff']), { epais: 1.1 });
  d.texte('gauche', 76, 162, 75, 'Pool N2 #1 + Pivot', { taille: 11.6 * f, graisse: 700, couleur: encre('pilotage', 0.99) });
  d.volume(162, 8, 52, 162, 154, 46, ton('syncs', ['#34d399', '#059669', '#047857', '#d1fae5']), { epais: 1.1 });
  d.texte('gauche', 243, 162, 75, '8 dev-* + *-sync', { taille: 11.2 * f, graisse: 700, couleur: encre('syncs', 0.99) });

  // Étage N3 : 1 Outil = 1 N3 regroupés en 5 Groupes M_app_groups
  const groupes = ['PRG-00', 'MNT×3', 'MCO×3', 'SUP×3'];
  const wg = 324 / groupes.length;
  groupes.forEach((nom, i) => {
    const pal = i === 0
      ? ['#c4b5fd', '#7c3aed', '#6d28d9', '#ede9fe']
      : ['#fdba74', '#ea580c', '#c2410c', '#ffedd5'];
    d.volume(i * wg + 2, 14, 130, wg - 4, 142, 42, ton(i === 0 ? 'pilotage' : 'groupes', pal), { epais: 1 });
    d.texte('gauche', i * wg + wg / 2, 156, 151, nom, { taille: 11.6 * f, graisse: 700, couleur: encre(i === 0 ? 'pilotage' : 'groupes', 0.98) });
  });

  // Étage CHUB dédié Jambe 2
  d.volume(18, 22, 204, 288, 126, 30, ton('chub', ['#67e8f9', '#0891b2', '#0e7490', '#cffafe']), { epais: 1 });
  d.texte('gauche', 162, 148, 219, 'Goulet CHUB · Jambe 2', { taille: 12.2 * f, graisse: 700, couleur: encre('chub', 0.98) });

  // Habitacle Angular Poupées russes
  d.volume(38, 28, 266, 248, 114, 34, ton('ui', ['#cbd5e1', '#475569', '#1e293b', '#f1f5f9']), { epais: 1 });
  d.texte('gauche', 162, 142, 283, 'Habitacle Poupées Russes', { taille: 12.0 * f, graisse: 700, couleur: encre('ui', 0.98) });

  // Câbles verticaux
  const cable = clair ? 'rgba(15,118,110,.55)' : 'rgba(255,255,255,.65)';
  d.trait([[240, 85, -2], [252, 85, -2]], cable, { epais: 1.5 });
  d.trait([[76, 85, 20], [76, 85, 52]], cable, { epais: 1.2 });
  d.trait([[243, 85, 20], [243, 85, 52]], cable, { epais: 1.2 });
  d.trait([[152, 85, 75], [162, 85, 75]], cable, { epais: 1.6 });
  for (let i = 0; i < 4; i += 1) {
    const cx = i * wg + wg / 2;
    d.trait([[cx, 85, 98], [cx, 85, 130]], cable, { epais: 1.1 });
    d.trait([[cx, 85, 172], [cx, 85, 204]], cable, { epais: 1.1 });
  }
  d.trait([[162, 85, 234], [162, 85, 266]], cable, { epais: 1.3 });

  if (!clair) {
    const legendes = [
      { pt: [286, 85, 283], y: 66, titre: 'Habitacle Angular (S5–S6)', sous: 'Cadre 0 → 1 → 2 → 2.x · Poupées russes' },
      { pt: [306, 85, 219], y: 144, titre: 'Multi-CHUB 4/4 (:3420)', sous: '564 demandes · SSE unifié · RBAC 5 rôles' },
      { pt: [324, 85, 151], y: 224, titre: '1 Outil = 1 N3 · 5 Groupes', sous: 'M_app_groups · Coopération inter-N3' },
      { pt: [324, 85, 75], y: 312, titre: 'Bassin N2 & Pivot 360°', sous: 'Pool #1 + EP_OUT_tool_states + 4 *-sync' },
      { pt: [324, 85, -2], y: 400, titre: 'Moteur #2 + Pivot 2IAM', sous: '8 N0–N2 filtrés · F_ détaché (:3440)' },
      { pt: [330, 85, -53], y: 484, titre: 'PostgreSQL 17 · 2+2 schémas', sous: 'Program · Operations (+ 2IAM :3430)' },
    ];
    for (const lg of legendes) d.legende(lg.pt, 540, lg.y, lg.titre, lg.sous, { taille: 12 });
  }
  return d.html({ style: 'margin:0;' });
}

export default () => ({
  // Figure 1 · Chapitre 1 — Différence fondamentale Jambe 1 (nue + démos) vs Jambe 2 (livrée complète)
  'difference-jambe1-vs-jambe2': () => {
    const s = new Scene(627, 326);
    s.zone(0, 0, 272, 234, 'Jambe 1 · Plateforme Forecast (RJSF-DA-01)', { ton: 'm' });
    s.boite('j1a', 12, 32, 248, 56, 'Livrée NUE aux DSI', '0 application métier imposée (3 apps démo hors livraison DSI)', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('j1b', 12, 100, 248, 54, 'Socle N0–N2 + Moteur #1 (`public`)', 'Prêt pour les applications N3 propres à la DSI (`app:creer`)', { ton: 'b', taille: 'mini' });
    s.boite('j1c', 12, 166, 248, 54, 'Active (`:3410`) · Gel optionnel (`1 384`)', 'Mode nominal `bi-jambe` · Garde-fou SHA-256 rescellable', { ton: 'p', taille: 'mini' });

    s.zone(355, 0, 272, 234, 'Jambe 2 · Exploitation (`RJSF-DA-02`)', { ton: 'f' });
    s.boite('j2a', 367, 32, 248, 56, 'Livrée COMPLÈTE d’usine (`:3420`)', '`3` N3 livrées (`programme`, `exp`, `forge`) · cible `5` familles', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('j2b', 367, 100, 248, 54, '`14` N2 (`6 ops-*` + `8 dev-*`) + `8` N0–N2', 'Moteur #2 (`"Program"` + `"Operations"`), `F_` détaché', { ton: 'g', taille: 'mini' });
    s.boite('j2c', 367, 166, 248, 54, 'Écosystème normé (6 sens · 9 critères)', 'Règles `M_app_groups`, `EP_OUT_tool_states`, `RJSF-OPS-EVENT`', { ton: 'v', taille: 'mini' });

    s.boite('fin', 110, 258, 407, 68, '2 PIVOTS AUTONOMES HORS-JAMBE (`:3430` & `:3440`)', '`2IAM` `:3430` (`"2IAM"`, BPM+Forge) · `F_` `:3440` (`"Financement"`, J1 seule, J2 détachée)', { ton: 'g', plein: true, taille: 'mini' });

    s.fleche('j1c', 'fin', { par: 'b h0.25', double: true, ton: 'm' });
    s.fleche('j2c', 'fin', { par: 'b h0.75', double: true, ton: 'f' });
    s.fleche('j1b', 'j2b', { par: 'd g', double: true, ton: 'p', tirets: true });
    s.texte(276, 106, 75, 'JSON `DE-02`', { taille: 'mini', align: 'centre', ton: 'p', gras: true });
    return s;
  },

  // Figure 2 · Chapitre 2 — Empilement complet S1–S6 de la Jambe 2
  'architecture-six-strates-jambe2': () => {
    const s = new Scene(627, 372);
    s.boite('s6', 0, 0, 627, 46, 'S6 · Habitacle Angular — Poupées russes (Cadre 0 → Cadre 1 Pilotage → Cadre 2 Familles → 2.x Outils)', 'Frontière #1 stricte (Présentation → Zone Tampon) · 0 texte en dur (`RJSF TM`) · 0 calcul en template', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('s5', 0, 62, 627, 44, 'S5 · Goulet Unique CHUB Jambe 2 (`m_chub_bus.mjs` · `/api/chub/*` · SSE `/api/chub/flux`)', 'Contrat TS, JSON Schema 2020-12, OpenAPI 3.1, SDK · RBAC 5 rôles · Mode `jambe2-seule` ou raccroché', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('s4', 0, 122, 627, 50, 'S4 · Applications N3 autonomes (1 outil = 1 N3) fédérées par 5 Groupes `M_app_groups`', '`grp_pilotage` (`PRG-00`) · `grp_maintenance` (`OUT-MNT-01..03`) · `grp_mco` (`OUT-MCO-01..03`) · `grp_supervision` (`OUT-SUP-01..03`) · `grp_metier`', { ton: 'o', taille: 'mini' });
    s.boite('s3', 0, 188, 627, 56, 'S3 · Socle N2 filtré sous règle P6 (`filtrerModulesJambe2`)', '`14` N2 livrés (`6 ops-*` Pool #1 + `8 dev-*` Forge) + `4` N2 socle (`cycle`, `calendar`, `navigation`, `applications` · `financement`/`budget`/`patrimoine` exclus) + cible `*-sync`', { ton: 'g', taille: 'mini' });
    s.boite('s2', 0, 260, 627, 44, 'S2 · Moteur du site `#2` (`M_` 3.0.0 + `m_shell`) + N0/N1 greffés (`users`, `administration`, `object-management`, `core`)', '100 % standard · Zéro fourche du moteur · Signatures `M_app_signatures` · Profils `M_app_module_params` · Triggers `M_transitions`', { ton: 'b', taille: 'mini' });
    s.boite('s1', 0, 320, 627, 52, 'S1 · PostgreSQL 17 — 2 schémas dédiés J2 (sur 5 schémas plateforme)', '`"Program"` (`98` t., `154` rout.) · `"Operations"` (`37` t. `EP_*`) · Pivots hors-jambe `"2IAM"` (`:3430`) & `"Financement"` (`:3440`, J2 détachée)', { ton: 'f', plein: true, taille: 'mini' });

    s.fleche('s6', 's5', { par: 'b h', double: true, ton: 'v' });
    s.fleche('s5', 's4', { par: 'b h', double: true, ton: 'm' });
    s.fleche('s4', 's3', { par: 'b h', double: true, ton: 'o' });
    s.fleche('s3', 's2', { par: 'b h', double: true, ton: 'g' });
    s.fleche('s2', 's1', { par: 'b h', double: true, ton: 'f' });
    return s;
  },

  // Figure 3 · Chapitre 3 — Anatomie de l'outil maître PRG-00 & Pool N2 #1 + boucle IA
  'outil-maitre-pool-n2-pivot': () => {
    const s = new Scene(627, 356);
    s.zone(0, 0, 627, 108, 'Outil Maître · Pilotage du Programme et des Outils d’Exploitation (`PRG-00` · `grp_pilotage`)', { ton: 'v' });
    s.boite('n3m', 14, 30, 380, 64, 'Application N3 `Pilotage_Programme_Core` (`/programme`)', 'Cockpit multi-programmes · Portefeuille · Risques 5×5 · Porte 8/8 · Portail des outils · Auto-suivi de ses propres bugs & évolutions', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('ia', 410, 30, 203, 64, 'Agents IA & Opérateurs', 'Rôle `agent_ia` · Ouvre bugs, évolutions & preuves via `RJSF-OPS-EVENT` · Zéro promotion souveraine', { ton: 'p', taille: 'mini' });

    s.zone(0, 128, 627, 228, 'Pool N2 #1 (`6 ops-*` dont `ops-2iam` → `:3430` + `8 dev-*` Forge = `14` N2 · `98` CHUB)', { ton: 'f', place: 'bas' });
    s.boite('piv', 160, 142, 307, 68, 'PIVOT · `ops-etats-outils` (N2 `transverse`)', 'Propriétaire P2 de `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `EP_OUT_tool_state_history` · `16` demandes CHUB · `3` SQL 360°', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('p1', 12, 232, 144, 86, '`ops-savoir` (transv.)', 'RBAC 5 rôles · Base KB · SHA-256 · Portail · `Cmd+K` · Alertes (`31` CHUB)', { ton: 'b', taille: 'mini' });
    s.boite('p2', 165, 232, 144, 86, '`ops-gouvernance`', 'Projets, Gantt, Risques, Livrables L0–L4, Gaps, ADR, pont `F_` (`16` CHUB)', { ton: 'b', taille: 'mini' });
    s.boite('p3', 318, 232, 144, 86, '`ops-tickets`', 'Tickets/Incidents, SLA, `M_transitions`, bus `RJSF-OPS-EVENT` (`12` CHUB)', { ton: 'b', taille: 'mini' });
    s.boite('p4', 471, 232, 144, 86, '`ops-mco`', 'Ordonnanceur cron PG, `pg_try_advisory_lock`, whitelist, sondes (`10` CHUB)', { ton: 'b', taille: 'mini' });

    s.fleche('n3m', 'piv', { par: 'b h', double: true, ton: 'v' });
    s.fleche('ia', 'n3m', { par: 'g d', double: true, ton: 'p' });
    s.fleche('piv', 'p1', { par: 'b0.12 h', double: true, ton: 'f' });
    s.fleche('piv', 'p2', { par: 'b0.37 h', double: true, ton: 'f' });
    s.fleche('piv', 'p3', { par: 'b0.63 h', double: true, ton: 'f' });
    s.fleche('piv', 'p4', { par: 'b0.88 h', double: true, ton: 'f' });
    return s;
  },

  // Figure 4 · Chapitre 4 — Cartographie complète des 5 familles (1 outil = 1 N3 + M_app_groups + *-sync + N2 métier)
  'cartographie-5-familles-n3-groupes': () => {
    const s = new Scene(627, 366);
    s.boite('g0', 0, 0, 117, 366, 'Famille 0 · Pilotage', 'Groupe `grp_pilotage`\n—\nN3 : `PRG-00`\n—\nTransv. : `ops-etats-outils`\n—\nN2 : Pool #1 (`5`)\n—\n`8` `familyMetrics`', { ton: 'v', taille: 'mini' });
    s.boite('g1', 127, 0, 117, 366, 'Famille 1 · Maintenance', 'Groupe `grp_maintenance`\n—\n3 N3 : `OUT-MNT-01`, `02`, `03`\n—\nTransv. : `mnt-sync`\n—\n3 N2 : déploiement, distrib-n3, admin-socle\n—\n`10` `familyMetrics`', { ton: 'm', taille: 'mini' });
    s.boite('g2', 255, 0, 117, 366, 'Famille 2 · MCO', 'Groupe `grp_mco`\n—\n3 N3 : `OUT-MCO-01`, `02`, `03`\n—\nTransv. : `mco-sync`\n—\n3 N2 : sauvegardes, incidents, `ops-mco`\n—\n`13` `familyMetrics`', { ton: 'o', taille: 'mini' });
    s.boite('g3', 382, 0, 117, 366, 'Famille 3 · Supervision', 'Groupe `grp_supervision`\n—\n3 N3 : `OUT-SUP-01`, `02`, `03`\n—\nTransv. : `sup-sync`\n—\n3 N2 : prometheus, sondes-slo, perf\n—\n`12` `familyMetrics`', { ton: 'g', taille: 'mini' });
    s.boite('g4', 510, 0, 117, 366, 'Famille 4 · Métier', 'Groupe `grp_metier`\n—\nN3 : `APP-METIER-*` (Jambe 1)\n—\nTransv. : `metier-sync` *(cible)*\n—\nLecture Bi-CHUB J1 + `F_` `:3440`\n—\n`5` `familyMetrics`', { ton: 'p', taille: 'mini' });
    return s;
  },

  // Figure 5 · Chapitre 5 — Matrice visuelle des 6 sens de communication (tous les sens possibles et imaginables)
  'matrice-6-sens-communication': () => {
    const s = new Scene(627, 424);

    // Sommet : Pilotage Programme (Sens 1 & Sens 4)
    s.boite('prg', 130, 0, 367, 66, 'ORCHESTRATEUR · `PRG-00` & Pool N2 #1 (Sens ④ : Maillage 360° anti-boucles)', 'Propriétaire P2 du Pivot `ops-etats-outils` (`EP_OUT_tool_states`) & du bus `RJSF-OPS-EVENT` (`ops-tickets`)', { ton: 'v', plein: true, taille: 'mini' });

    // Milieu : Les deux canaux normalisés inter-versants et inter-familles
    s.boite('piv', 14, 98, 286, 60, 'CANAL A · Table Pivot `EP_OUT_tool_states`', 'Sens ① : Montant `*-sync` → Pivot · Descendant `DIRECTIVES.LIRE` · Consolidation 360°', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('bus', 327, 98, 286, 60, 'CANAL B · Bus `RJSF-OPS-EVENT v1.0`', 'Sens ③ : Événements inter-familles (`bug`, `alerte`, `incident`, `preuve`, `IA`) → `CHUB.OPS.EMETTRE`', { ton: 'o', plein: true, taille: 'mini' });

    // Bas-gauche : Famille A (ex. Maintenance)
    s.zone(0, 186, 296, 152, 'Famille A (ex. `grp_maintenance`)', { ton: 'm', place: 'bas' });
    s.boite('fa_s', 12, 198, 272, 42, 'Unique N2 Transverse `mnt-sync`', 'Seul écrivain vers Pivot · Seul lecteur `DIRECTIVES.LIRE`', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('fa_n1', 12, 254, 128, 56, 'N3 `OUT-MNT-01` + N2 `mnt-deploiement`', 'Sens ② : appel signé N3', { ton: 'm', taille: 'mini' });
    s.boite('fa_n2', 156, 254, 128, 56, 'N3 `OUT-MNT-02` + N2 `mnt-distrib`', 'Groupe `grp_maintenance`', { ton: 'm', taille: 'mini' });

    // Bas-droite : Famille B (ex. MCO)
    s.zone(331, 186, 296, 152, 'Famille B (ex. `grp_mco`)', { ton: 'p', place: 'bas' });
    s.boite('fb_s', 343, 198, 272, 42, 'Unique N2 Transverse `mco-sync`', 'Seul écrivain vers Pivot · Seul lecteur `DIRECTIVES.LIRE`', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('fb_n1', 343, 254, 128, 56, 'N3 `OUT-MCO-01` + N2 `mco-sauvegardes`', 'Sens ② : appel signé N3', { ton: 'p', taille: 'mini' });
    s.boite('fb_n2', 487, 254, 128, 56, 'N3 `OUT-MCO-02` + N2 `mco-incidents`', 'Groupe `grp_mco`', { ton: 'p', taille: 'mini' });

    // Barre basse : Sens 5 & Sens 6
    s.boite('s56', 0, 358, 627, 66, 'Sens ⑤ Frontière #1 (Angular ↔ Bi-CHUB 4/4 : `:3420` / `:3430` / `:3440`)  ·  Sens ⑥ Inter-Jambes (`plateforme-topologie.json`)', 'Interdit : N3 Famille A → N3 Famille B en direct (bloqué `M_app_groups`) · N2 métier → N2 métier (bloqué P6) · écriture directe `EP_OUT_tool_states` (bloqué P2)', { ton: 'r', taille: 'mini' });

    // Flèches propres
    s.fleche('prg', 'piv', { par: 'b0.25 h', double: true, ton: 'f' });
    s.fleche('prg', 'bus', { par: 'b0.75 h', double: true, ton: 'o' });
    s.fleche('fa_s', 'piv', { par: 'h b0.50', double: true, ton: 'g' });
    s.fleche('fb_s', 'bus', { par: 'h b0.50', double: true, ton: 'o' });
    s.fleche('fa_n1', 'fa_n2', { par: 'd g', double: true, ton: 'm' });
    s.fleche('fb_n1', 'fb_n2', { par: 'd g', double: true, ton: 'p' });
    s.fleche('fa_n1', 'fa_s', { par: 'h b0.25', ton: 'g' });
    s.fleche('fa_n2', 'fa_s', { par: 'h b0.75', ton: 'g' });
    s.fleche('fb_n1', 'fb_s', { par: 'h b0.25', ton: 'g' });
    s.fleche('fb_n2', 'fb_s', { par: 'h b0.75', ton: 'g' });
    return s;
  },

  // Figure 6 · Chapitre 6 — Deux contrats complémentaires : RJSF-TOOL-EXCHANGE-1.0 & RJSF-OPS-EVENT v1.0
  'protocoles-echanges-table-pivot-event': () => {
    const s = new Scene(627, 290);
    s.zone(0, 0, 304, 290, 'Contrat d’État · `RJSF-TOOL-EXCHANGE-1.0`', { ton: 'f' });
    s.boite('c1a', 12, 32, 280, 74, 'Table Pivot `EP_OUT_tool_states` (7 blocs)', 'Identité, Pilotage Programme, Conformité, Santé/SLO, `48` `familyMetrics`, Directives descendantes, Réconciliation SQL 360°', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('c1b', 12, 118, 280, 68, 'Satellites `EP_OUT_tool_capabilities` & `_history`', 'Avancement fin par capacité N2 · Journal append-only des bascules `simule → reel`', { ton: 'g', taille: 'mini' });
    s.boite('c1c', 12, 198, 280, 78, 'Cycle `simule → reel` & Verrouillage', 'Simulateur 3 scénarios (`11` outils) · Bascule automatique au 1er push réel · Protection `ignoresReels` · `16` demandes CHUB', { ton: 'b', taille: 'mini' });

    s.zone(323, 0, 304, 290, 'Contrat d’Événement · `RJSF-OPS-EVENT v1.0`', { ton: 'o' });
    s.boite('c2a', 335, 32, 280, 74, 'Guichet universel `CHUB.OPS.EMETTRE`', 'Enveloppe JSON standardisée portée par `ops-tickets` (`onOpsEvent`) pour humains, outils N3/N2 et agents IA', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('c2b', 335, 118, 280, 68, 'Sept natures normalisées', '`bug`, `evolution`, `incident`, `alerte`, `rapport_execution`, `preuve_terrain`, `connaissance`', { ton: 'p', taille: 'mini' });
    s.boite('c2c', 335, 198, 280, 78, 'Convergence automatique vers le Pivot', 'Chaque événement met à jour `lastEventNature`/`At` dans `EP_OUT_tool_states` et crée/déduplique ticket, preuve ou article KB', { ton: 'b', taille: 'mini' });

    s.fleche('c2a', 'c1a', { par: 'g d', double: true, ton: 'v' });
    return s;
  },

  // Figure 7 · Chapitre 7 — Habitacle Angular en poupées russes (Cadre 0 → 1 → 2 → 2.x)
  'poupeees-russes-interfaces-jambe2': () => {
    const s = new Scene(627, 292);
    s.zone(0, 0, 627, 292, 'Cadre 0 · Coquille Forecast (Sélecteur Jambe 1 / Jambe 2 · Authentification · Thème · Frontière #1 CHUB)', { ton: 'm' });
    s.zone(14, 34, 599, 244, 'Cadre 1 · Poste de Commandement Jambe 2 (Style MPV · rail gauche + onglets + Cmd+K)', { ton: 'v' });
    s.boite('c20', 28, 70, 178, 192, 'Cadre 2.0 · Pilotage (`PRG-00`)', 'Cockpit 360° · Projets & Gantt · Livrables & Porte 8/8 · Risques 5×5 · Tickets/IA · Base KB · **Portail des Outils**', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('c21', 220, 70, 124, 192, 'Cadre 2.1 · Maintenance', '3 écrans N3 :\n• `OUT-MNT-01` Parc/YAML\n• `OUT-MNT-02` Catalogue N3\n• `OUT-MNT-03` Admin Socle', { ton: 'm', taille: 'mini' });
    s.boite('c22', 354, 70, 124, 192, 'Cadre 2.2 · MCO', '3 écrans N3 :\n• `OUT-MCO-01` Nuits & 3-2-1\n• `OUT-MCO-02` Runbooks I-01..12\n• `OUT-MCO-03` Ordonnanceur', { ton: 'o', taille: 'mini' });
    s.boite('c23', 488, 70, 113, 192, 'Cadre 2.3 · Sup.', '3 écrans N3 :\n• `OUT-SUP-01` 29 Métriques\n• `OUT-SUP-02` Sondes/SLO\n• `OUT-SUP-03` Perfs PG 17', { ton: 'g', taille: 'mini' });
    return s;
  },

  // Figure 8 · Chapitre 8 — Cycle de vie, certification 9 critères et raccrochage JSON
  'cycle-vie-certification-livraison-jambe2': () => {
    const s = new Scene(627, 294);
    s.zone(0, 0, 627, 94, 'Cycle de vie verrouillé en base PostgreSQL 17 (`M_transitions` · `SQLSTATE 23514`)', { ton: 'f' });
    s.boite('l1', 12, 30, 88, 50, '`non_demarre`', 'L0 Concept', { ton: 'b', taille: 'mini' });
    s.boite('l2', 112, 30, 88, 50, '`conception`', 'L1 Spécifié', { ton: 'b', taille: 'mini' });
    s.boite('l3', 212, 30, 96, 50, '`developpement`', 'Code N2/N3', { ton: 'p', taille: 'mini' });
    s.boite('l4', 320, 30, 90, 50, '`integration`', 'L2 Proto', { ton: 'p', taille: 'mini' });
    s.boite('l5', 422, 30, 92, 50, '`qualification`', '9 Critères', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('l6', 526, 30, 89, 50, '`operationnel`', 'L3 `reel`', { ton: 'g', plein: true, taille: 'mini' });

    s.zone(0, 112, 627, 182, 'Porte de Certification (9 critères) → Packaging `.rjs-app.tgz` → Raccrochage JSON `DE-02`', { ton: 'm' });
    s.boite('p1', 12, 144, 194, 134, 'Porte 9 Critères (`N2-C1..C8` + `N3-G1`)', '1 transverse/famille · P1–P6 · Gel Jambe 1 (`1 384`) · 0 calcul JS · 100 % `requisL3` · Bijection CHUB · Groupe `M_app_groups`', { ton: 'f', taille: 'mini' });
    s.boite('p2', 216, 144, 195, 134, 'Distribution `.rjs-app.tgz`', 'Manifeste SHA-256 · Anti-collision SQL · Déploiement indépendant outil par outil · Purge 2 temps `RESTRICT 2BP01`', { ton: 'v', taille: 'mini' });
    s.boite('p3', 421, 144, 194, 134, 'Topologie JSON `plateforme-topologie.json`', 'Mode nominal `bi-jambe` (`4/4` : `:3410/:3420/:3430/:3440`) · modes `jambe2-seule` · `jambe1-seule` · `federe`', { ton: 'm', plein: true, taille: 'mini' });

    s.fleche('l1', 'l2', { par: 'd g', ton: 'f' });
    s.fleche('l2', 'l3', { par: 'd g', ton: 'f' });
    s.fleche('l3', 'l4', { par: 'd g', ton: 'p' });
    s.fleche('l4', 'l5', { par: 'd g', ton: 'o' });
    s.fleche('l5', 'l6', { par: 'd g', ton: 'g' });
    s.fleche('p1', 'p2', { par: 'd g', ton: 'v' });
    s.fleche('p2', 'p3', { par: 'd g', ton: 'm' });
    return s;
  },
});
