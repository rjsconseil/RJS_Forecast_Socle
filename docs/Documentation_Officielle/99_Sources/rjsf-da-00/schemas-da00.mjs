// 11 Planches architecturales vectorielles + Couverture 3D bi-jambe de RJSF-DA-00 (Document Chapeau Démonstratif).
// Chaque scène mesure exactement 627 px de large (166 mm) et passe le contrôle géométrique Chrome 0 défaut.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const OFFICIELLE_OUTILS = path.resolve(ICI, '../outils');
const { Scene } = await import(pathToFileURL(path.join(OFFICIELLE_OUTILS, 'scene.mjs')).href);
const { Iso } = await import(pathToFileURL(path.join(OFFICIELLE_OUTILS, 'iso.mjs')).href);

/** Couverture isométrique 3D monumentale : Les deux tours jumelles (Jambe 1 Nue + Jambe 2 Exploitation) + Unique F_ central. */
export function plateformeGlobale3D({ clair = false, avant = null } = {}) {
  const L = clair ? 390 : 794;
  const d = new Iso(L, clair ? 400 : 640, { ox: clair ? 148 : 254, oy: clair ? 248 : 374, echelle: clair ? 0.45 : 0.80 });
  const f = clair ? 0.45 : 0.80;
  const vif = (nom) => !avant || avant.includes(nom);
  const fil = clair ? 'rgba(15,23,42,' : 'rgba(255,255,255,';
  const pale = ['rgba(255,255,255,.72)', 'rgba(255,255,255,.52)', 'rgba(255,255,255,.38)', `${fil}.22)`];
  const ton = (nom, t) => (vif(nom) ? t : pale);
  const encre = (nom, o) => (vif(nom) ? `rgba(255,255,255,${o})` : `${fil}.28)`);

  // Socle PostgreSQL 17 (5 schémas : public, "Financement", "Program", "Operations", "2IAM")
  d.volume(-14, -14, -64, 380, 198, 22, ton('socle', ['#334155', '#1e293b', '#0f172a', '#94a3b8']), { epais: 1 });
  d.texte('gauche', 176, 184, -53, 'PostgreSQL 17 · 5 schémas cloisonnés', { taille: 11.4 * f, graisse: 700, couleur: encre('socle', 0.94) });

  // PIVOTS AUTONOMES HORS-JAMBE au centre-bas (2IAM :3430 & Financement F_ :3440)
  d.volume(126, 20, -24, 100, 130, 48, ton('fin', ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1']), { epais: 1.2 });
  d.texte('gauche', 176, 150, 0, '2IAM + F_ Pivots', { taille: 11.0 * f, graisse: 700, couleur: encre('fin', 0.99) });

  // TOUR GAUCHE : JAMBE 1 (Plateforme Forecast Nue + Démos)
  d.volume(0, 6, -24, 114, 158, 48, ton('j1', ['#93c5fd', '#2563eb', '#1d4ed8', '#dbeafe']), { epais: 1 });
  d.texte('gauche', 57, 164, 0, 'M_ #1 · public', { taille: 11.0 * f, graisse: 700, couleur: encre('j1', 0.98) });

  d.volume(0, 10, 56, 114, 150, 50, ton('j1', ['#60a5fa', '#1d4ed8', '#1e3a8a', '#bfdbfe']), { epais: 1 });
  d.texte('gauche', 57, 160, 81, 'N0–N2 Standards', { taille: 10.6 * f, graisse: 700, couleur: encre('j1', 0.98) });

  d.volume(0, 14, 136, 114, 142, 48, ton('j1', ['#fde68a', '#d97706', '#92400e', '#fef3c7']), { epais: 1 });
  d.texte('gauche', 57, 156, 160, 'J1 · Apps DSI', { taille: 11.2 * f, graisse: 700, couleur: encre('j1', 0.99) });

  // TOUR DROITE : JAMBE 2 (Plateforme Forecast d'Exploitation Complète)
  d.volume(238, 6, -24, 114, 158, 48, ton('j2', ['#6ee7b7', '#059669', '#047857', '#d1fae5']), { epais: 1 });
  d.texte('gauche', 295, 164, 0, 'M_ #2 · Prg/Ops', { taille: 10.8 * f, graisse: 700, couleur: encre('j2', 0.98) });

  d.volume(238, 10, 56, 114, 150, 50, ton('j2', ['#34d399', '#047857', '#065f46', '#a7f3d0']), { epais: 1 });
  d.texte('gauche', 295, 160, 81, 'Pool #1 + *-sync', { taille: 10.6 * f, graisse: 700, couleur: encre('j2', 0.98) });

  d.volume(238, 14, 136, 114, 142, 48, ton('j2', ['#c4b5fd', '#7c3aed', '#5b21b6', '#ede9fe']), { epais: 1 });
  d.texte('gauche', 295, 156, 160, 'J2 · PRG + 10 N3', { taille: 10.8 * f, graisse: 700, couleur: encre('j2', 0.99) });

  // PONT CHUB + HABITACLE CADRE 0 AU SOMMET (unifié par topologie JSON)
  d.volume(12, 22, 214, 328, 126, 32, ton('chub', ['#67e8f9', '#0891b2', '#0e7490', '#cffafe']), { epais: 1.1 });
  d.texte('gauche', 176, 148, 230, 'Goulet CHUB (J1 / J2) + JSON DE-02', { taille: 11.4 * f, graisse: 700, couleur: encre('chub', 0.99) });

  d.volume(34, 28, 274, 284, 114, 34, ton('chub', ['#e2e8f0', '#475569', '#1e293b', '#f8fafc']), { epais: 1 });
  d.texte('gauche', 176, 142, 291, 'Coquille Forecast · Poupées Russes', { taille: 11.4 * f, graisse: 700, couleur: encre('chub', 0.99) });

  // Liaisons symétriques
  const cable = clair ? 'rgba(146,64,14,.55)' : 'rgba(255,255,255,.68)';
  d.trait([[114, 85, 0], [126, 85, 0]], cable, { epais: 1.6 });
  d.trait([[226, 85, 0], [238, 85, 0]], cable, { epais: 1.6 });
  d.trait([[57, 85, 24], [57, 85, 56]], cable, { epais: 1.2 });
  d.trait([[57, 85, 106], [57, 85, 136]], cable, { epais: 1.2 });
  d.trait([[57, 85, 184], [57, 85, 214]], cable, { epais: 1.2 });
  d.trait([[295, 85, 24], [295, 85, 56]], cable, { epais: 1.2 });
  d.trait([[295, 85, 106], [295, 85, 136]], cable, { epais: 1.2 });
  d.trait([[295, 85, 184], [295, 85, 214]], cable, { epais: 1.2 });
  d.trait([[176, 85, 246], [176, 85, 274]], cable, { epais: 1.4 });

  if (!clair) {
    const legendes = [
      { pt: [318, 85, 291], y: 66, titre: 'Cadre 0 · Habitacle Unifié', sous: 'Bascule Jambe 1 (DSI) ↔ Jambe 2 (Exploit.)' },
      { pt: [340, 85, 230], y: 146, titre: 'Goulet CHUB & Topologie JSON', sous: 'Autonome ou raccroché (4 modes DE-02)' },
      { pt: [352, 85, 160], y: 230, titre: 'Étage N3 · Deux Vocations', sous: 'J1 Nue (Apps DSI) · J2 Complète (PRG + 10 N3)' },
      { pt: [352, 85, 81], y: 318, titre: 'Étage N2 · Middlewares P6', sous: 'J1 N0–N2 · J2 Pool #1 + Pivot + 4 *-sync' },
      { pt: [352, 85, 0], y: 406, titre: 'Moteurs M_ + Pivots :3430 / :3440', sous: '2IAM hors-jambe · F_ autonome (J2 détachée)' },
      { pt: [366, 85, -53], y: 486, titre: 'PostgreSQL 17 · 5 Schémas', sous: 'public · Financement · Program · Operations · 2IAM' },
    ];
    for (const lg of legendes) d.legende(lg.pt, 540, lg.y, lg.titre, lg.sous, { taille: 12 });
  }
  return d.html({ style: 'margin:0;' });
}

export default () => ({
  // Planche 1 · Panorama Bi-Jambe complet
  'panorama-bi-jambe-complet': () => {
    const s = new Scene(627, 344);
    s.boite('top', 72, 0, 483, 44, 'PLATEFORME RJS FORECAST GLOBALE · Bi-CHUB 4/4 Upstreams', 'Deux jambes actives (`:3410`, `:3420`) + Deux Pivots Autonomes hors-jambe (`2IAM` `:3430` & `F_` `:3440`)', { ton: 'p', plein: true, taille: 'mini' });

    s.zone(0, 56, 276, 206, 'JAMBE 1 · Forecast (`RJSF-DA-01` · `:3410`)', { ton: 'm' });
    s.boite('j1t', 12, 88, 252, 46, 'LIVRÉE NUE AUX DSI', 'Châssis vierge prêt pour les applications métier souveraines de la DSI (`3` démos hors livraison DSI)', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('j1m', 12, 146, 252, 44, 'Moteur `#1` (`public`) + `11` modules `N0`–`N2`', 'CHUB Jambe 1 · Mode nominal actif · Gel optionnel (`1 381`)', { ton: 'b', taille: 'mini' });
    s.boite('j1b', 12, 202, 252, 46, 'Rôle : Faire tourner le métier du client', 'Rattachée à `F_` (`:3440`) et consomme `2IAM` (`:3430`, BPM)', { ton: 'b', taille: 'mini' });

    s.zone(351, 56, 276, 206, 'JAMBE 2 · Exploitation (`RJSF-DA-02` · `:3420`)', { ton: 'f' });
    s.boite('j2t', 363, 88, 252, 46, 'LIVRÉE COMPLÈTE D’USINE', '`3` N3 livrées (`programme`, `exp`, `forge`) + `14` N2 (`6 ops-*` + `8 dev-*`) + Pivot `EP_OUT_tool_states`', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('j2m', 363, 146, 252, 44, 'Moteur `#2` (`"Program"`+`"Operations"`)', 'CHUB Jambe 2 · `8` N0–N2 filtrés · **Détachée de `F_`**', { ton: 'g', taille: 'mini' });
    s.boite('j2b', 363, 202, 252, 46, 'Rôle : Piloter, maintenir, forger & superviser', 'MCO 3-2-1, 12 Runbooks, 29 Métriques, Forge & `2IAM` `:3430`', { ton: 'g', taille: 'mini' });

    s.boite('fin', 112, 282, 403, 62, 'DEUX PIVOTS AUTONOMES HORS-JAMBE (`:3430` & `:3440`)', '`2IAM` `:3430` (`"2IAM"`, `31` t., BPM+Forge) · `F_` `:3440` (`"Financement"`, `31` t., Option 3A, J1 seule)', { ton: 'g', plein: true, taille: 'mini' });

    s.fleche('j1b', 'fin', { par: 'b h0.25', double: true, ton: 'm' });
    s.fleche('j2b', 'fin', { par: 'b h0.75', double: true, ton: 'f' });
    s.fleche('j1m', 'j2m', { par: 'd g', double: true, ton: 'p', tirets: true });
    s.texte(278, 146, 71, 'JSON `DE-02`', { taille: 'mini', align: 'centre', ton: 'p', gras: true });
    return s;
  },

  // Planche 2 · Coupe verticale en 6 strates identiques (Jambe 1 vs Jambe 2)
  'coupe-verticale-six-strates': () => {
    const s = new Scene(627, 368);
    const strates = [
      ['S6 · Habitacle', 'Apps métier DSI (ou 3 démos) · Frontière #1', 'Poupées russes : Pilotage `PRG-00` + `10` outils', 'v'],
      ['S5 · Goulet CHUB', 'CHUB Jambe 1 · Contrats TS / OpenAPI / SDK', 'CHUB Jambe 2 · SSE unifié · `85+` demandes OPS', 'm'],
      ['S4 · Étage N3', 'Vierge (apps DSI `app:creer`) · `M_app_groups`', '1 outil = 1 N3 · `5` groupes `M_app_groups`', 'o'],
      ['S3 · Étage N2', '`7` middlewares métier/transverses (`P6`)', '`8` N0–N2 filtrés + `14` N2 (`6 ops-*` + `8 dev-*`)', 'g'],
      ['S2 · Moteurs', 'Moteur `#1` (`M_`) + Pivots `F_` `:3440` & `2IAM` `:3430`', 'Moteur `#2` (`M_`) + Pivot `2IAM` `:3430` (`F_` détaché)', 'f'],
      ['S1 · PG 17', 'Schéma `public` + `"Financement"` + `"2IAM"`', 'Schémas `"Program"` + `"Operations"` + `"2IAM"`', 'p'],
    ];
    s.boite('h0', 0, 0, 114, 28, 'Strate', '', { ton: 'n', plein: true, taille: 'mini' });
    s.boite('h1', 124, 0, 246, 28, 'Jambe 1 · Forecast (`RJSF-DA-01`)', '', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('h2', 381, 0, 246, 28, 'Jambe 2 · Exploitation (`RJSF-DA-02`)', '', { ton: 'f', plein: true, taille: 'mini' });
    strates.forEach(([nom, j1, j2, t], i) => {
      const y = 38 + i * 56;
      s.boite(`l${i}`, 0, y, 114, 46, nom, '', { ton: t, plein: true, taille: 'mini' });
      s.boite(`a${i}`, 124, y, 246, 46, j1, '', { ton: 'b', taille: 'mini' });
      s.boite(`b${i}`, 381, y, 246, 46, j2, '', { ton: t, taille: 'mini' });
    });
    return s;
  },

  // Planche 3 · Modèle produit Livraison Nue DSI (Jour 1 → Production DSI)
  'modele-livraison-nue-dsi': () => {
    const s = new Scene(627, 290);
    s.zone(0, 0, 198, 290, '1 · Colis livré à la DSI (Jour 1)', { ton: 'p' });
    s.boite('d1', 12, 34, 174, 72, 'Jambe 1 · Châssis NU', 'Moteur `#1` + `11` N0–N2 + Usine `app:creer` · `0` app imposée', { ton: 'm', taille: 'mini' });
    s.boite('d2', 12, 118, 174, 72, 'Jambe 2 · COMPLÈTE', '`PRG-00` + `10` outils N3 prêts (Install, MCO, Supervision)', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('d3', 12, 202, 174, 72, 'Pivots `F_` & `2IAM`', 'Autonomes `:3440` & `:3430` (`0` dép. SQL externe)', { ton: 'g', taille: 'mini' });

    s.zone(218, 0, 192, 290, '2 · La DSI crée ses N3', { ton: 'm' });
    s.boite('c1', 230, 34, 168, 66, 'Apps Métier DSI', 'ERP, Budget, Projets, RH… générés par `app:creer`', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('c2', 230, 116, 168, 68, 'Empaquetés `.rjs-app.tgz`', 'Distribués sur Jambe 1 via `OUT-MNT-02` (`Maintenance_Distrib`)', { ton: 'v', taille: 'mini' });
    s.boite('c3', 230, 200, 168, 74, 'Conformité automatique', 'CHUB, SQL PG 17, P1–P6, zéro texte dur, `M_app_groups`', { ton: 'b', taille: 'mini' });

    s.zone(430, 0, 197, 290, '3 · La Jambe 2 exploite tout', { ton: 'f' });
    s.boite('e1', 442, 34, 173, 72, 'Supervision & SLO live', '`29` métriques, `5` sondes, Error Budget sur Jambe 1 & 2', { ton: 'g', taille: 'mini' });
    s.boite('e2', 442, 118, 173, 72, 'MCO, 3-2-1 & Runbooks', 'Sauvegardes prouvées, 12 runbooks `I-01..12`, Game Day', { ton: 'o', taille: 'mini' });
    s.boite('e3', 442, 202, 173, 72, 'Pilotage 360° & IA', 'Tickets, évolutions, `EP_OUT_tool_states`, Forge & `2IAM`', { ton: 'v', plein: true, taille: 'mini' });

    s.fleche('d1', 'c1', { par: 'd g', ton: 'm' });
    s.fleche('d2', 'c2', { par: 'd g', ton: 'f' });
    s.fleche('c1', 'e1', { par: 'd g', ton: 'g' });
    s.fleche('c2', 'e2', { par: 'd g', ton: 'o' });
    s.fleche('c3', 'e3', { par: 'd g', ton: 'v' });
    return s;
  },

  // Planche 4 · Expérience utilisateur en poupées russes (Coquille Cadre 0 → J1 ou J2)
  'poupees-russes-ux-bi-jambe': () => {
    const s = new Scene(627, 274);
    s.zone(0, 0, 627, 274, 'Cadre 0 · Coquille Forecast Angular (SSO unique · Sélecteur d’interface · Frontière #1 · Client CHUB unique)', { ton: 'p' });
    s.zone(14, 36, 224, 222, 'Versant Métier (Jambe 1)', { ton: 'm' });
    s.boite('u1', 26, 70, 200, 80, 'Applications DSI (N3)', 'Interfaces métier libres respectant Frontière #1, `RJSF TM` & CHUB', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('u2', 26, 162, 200, 82, 'Démos de référence (hors DSI)', '*Mon projet de vie*, *Budget Famille*, *Financement* (style de référence)', { ton: 'b', taille: 'mini' });

    s.zone(254, 36, 359, 222, 'Cadre 1 · Poste de Commandement Jambe 2 (Style MPV)', { ton: 'f' });
    s.boite('u3', 266, 70, 158, 174, 'Cadre 2.0 · `PRG-00`\nPilotage Programme', 'Cockpit 360° · Projets · Risques · Tickets/IA · Base KB · **Portail des Outils** (`Cmd+K`)', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('u4', 436, 70, 165, 50, 'Cadre 2.1 · Maintenance', '`OUT-MNT-01`, `02`, `03`', { ton: 'm', taille: 'mini' });
    s.boite('u5', 436, 132, 165, 50, 'Cadre 2.2 · MCO', '`OUT-MCO-01`, `02`, `03`', { ton: 'o', taille: 'mini' });
    s.boite('u6', 436, 194, 165, 50, 'Cadre 2.3 · Supervision', '`OUT-SUP-01`, `02`, `03`', { ton: 'g', taille: 'mini' });

    s.fleche('u3', 'u4', { par: 'd0.20 g', ton: 'm' });
    s.fleche('u3', 'u5', { par: 'd0.50 g', ton: 'o' });
    s.fleche('u3', 'u6', { par: 'd0.80 g', ton: 'g' });
    return s;
  },

  // Planche 5 · Carte synthétique Jambe 1 (renvoi RJSF-DA-01)
  'carte-jambe1-synthese': () => {
    const s = new Scene(627, 250);
    s.zone(0, 0, 627, 250, 'JAMBE 1 · Plateforme Forecast (`RJSF-DA-01` · Active `:3410` · Gel SHA-256 optionnel : `1 381` fichiers)', { ton: 'm' });
    s.boite('a1', 14, 34, 190, 82, 'Démos de référence (N3)', '*Mon projet de vie* · *Budget Famille* · *Financement* *(hors livraison nue DSI)*', { ton: 'p', taille: 'mini' });
    s.boite('a2', 218, 34, 190, 82, 'Emplacement DSI (N3)', 'Applications souveraines créées via `npm run app:creer` + `M_app_groups`', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('a3', 422, 34, 191, 82, 'Goulet CHUB Jambe 1', 'Contrats TS, OpenAPI 3.1, JSON Schema, SDK, SSE `/api/chub/flux`', { ton: 'b', taille: 'mini' });

    s.boite('b1', 14, 134, 190, 100, 'Socle `N0`–`N1` (`4`)', '`users` (SSO/2FA), `administration`, `object-management`, `core` (`MP_*`)', { ton: 'b', taille: 'mini' });
    s.boite('b2', 218, 134, 190, 100, 'Middlewares `N2` (`7`)', '`cycle`, `calendar`, `navigation`, `budget`, `patrimoine`, `applications`, relais `financement`', { ton: 'g', taille: 'mini' });
    s.boite('b3', 422, 134, 191, 100, 'Moteur `#1` + Pivot `F_`', '`M_` (`public` : `128` t., `390` rout.) + `F_` `:3440` (`31` t., `45` rout.)', { ton: 'f', plein: true, taille: 'mini' });
    return s;
  },

  // Planche 6 · Carte synthétique Jambe 2 (renvoi RJSF-DA-02)
  'carte-jambe2-synthese': () => {
    const s = new Scene(627, 270);
    s.zone(0, 0, 627, 270, 'JAMBE 2 · Plateforme Forecast d’Exploitation (Détail complet dans la Bible `RJSF-DA-02` & `RJSF-DE-03`)', { ton: 'f' });
    s.boite('p0', 14, 32, 240, 62, 'Outil Maître `PRG-00` (`grp_pilotage`)', 'Pilotage Programme, Portail, Auto-suivi & Boucle IA (`85` demandes `CHUB.OPS.*`)', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('p1', 268, 32, 345, 62, 'Pool N2 #1 & Forge (`14` N2 : `6 ops-*` + `8 dev-*`)', '`ops-etats-outils` (Pivot) · `ops-savoir` · `ops-2iam` · `ops-gouvernance` · `ops-tickets` · `ops-mco` + `8 dev-*`', { ton: 'f', plein: true, taille: 'mini' });

    s.boite('q1', 14, 112, 144, 70, '`grp_maintenance`', '3 N3 (`OUT-MNT-01..03`)\n`mnt-sync` · `10` champs', { ton: 'm', taille: 'mini' });
    s.boite('q2', 166, 112, 144, 70, '`grp_mco`', '3 N3 (`OUT-MCO-01..03`)\n`mco-sync` · `13` champs', { ton: 'o', taille: 'mini' });
    s.boite('q3', 318, 112, 144, 70, '`grp_supervision`', '3 N3 (`OUT-SUP-01..03`)\n`sup-sync` · `12` champs', { ton: 'g', taille: 'mini' });
    s.boite('q4', 470, 112, 143, 70, '`grp_metier`', '`APP-METIER-*`\n`metier-sync` · `5` champs', { ton: 'p', taille: 'mini' });

    s.boite('r0', 14, 200, 599, 54, 'Moteur `#2` (`"Program"` `98` t. + `"Operations"` `37` t.) + `8` N0–N2 filtrés (`F_` détaché) + Pivot `2IAM` `:3430`', 'Table Pivot `"Operations"."EP_OUT_tool_states"` · Bus `RJSF-OPS-EVENT v1.0` · `9` critères de certification', { ton: 'b', taille: 'mini' });

    s.fleche('p0', 'p1', { par: 'd g', double: true, ton: 'v' });
    s.fleche('q1', 'r0', { par: 'b h0.12', double: true, ton: 'm' });
    s.fleche('q2', 'r0', { par: 'b h0.37', double: true, ton: 'o' });
    s.fleche('q3', 'r0', { par: 'b h0.63', double: true, ton: 'g' });
    s.fleche('q4', 'r0', { par: 'b h0.88', double: true, ton: 'p' });
    return s;
  },

  // Planche 7 · Moteurs extractibles en boîte noire & passage à l'échelle par sharding
  'moteurs-extractibles-et-sharding': () => {
    const s = new Scene(627, 290);
    s.zone(0, 0, 412, 290, 'Duplication `M_` (`@rjs/moteur-site` `3.0` · 0 partage `F_`)', { ton: 'm' });
    s.boite('m1', 12, 34, 122, 114, 'Moteur `#1`\nJambe 1', 'Schéma `public`\nPool & cache LRU dédiés\nApps DSI', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('m2', 146, 34, 122, 114, 'Moteur `#2`\nJambe 2', '`"Program"` +\n`"Operations"`\nSuite Exploitation', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('mn', 280, 34, 120, 114, 'Moteur `#N`\n*(Futur sharding)*', 'Autre suite massive\nURL dédiée\n`SOCLE_PG_URL_*`', { ton: 'v', taille: 'mini' });
    s.boite('sh', 12, 168, 388, 108, 'Sharding fonctionnel natif sans changer CHUB ni Angular', 'Chaque moteur `M_` est 100 % extractible en boîte noire (`RJSF-MR-01`) avec son propre pool PG 17, ses propres tables `M_*` et zéro contention avec les autres suites.', { ton: 'b', taille: 'mini' });

    s.zone(430, 0, 197, 290, '2 Pivots Autonomes Hors-Jambe', { ton: 'g' });
    s.boite('fu', 442, 34, 173, 114, 'Pivot `F_` (`:3440`)\n`"Financement"`', '31 tables · 8 vues\n32 f. · 13 p. · Option 3A\nRattaché J1 (J2 détachée)', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('fs', 442, 168, 173, 108, 'Pivot `2IAM` (`:3430`)\n`"2IAM"` (Option B)', '31 tables `2M_*` · 14 vues\nBPM (`115`) + Forge (`94`)\n`2M_VIEW_integrite = 0`', { ton: 'v', plein: true, taille: 'mini' });

    s.fleche('m1', 'sh', { par: 'b h0.18', ton: 'm' });
    s.fleche('m2', 'sh', { par: 'b h0.50', ton: 'f' });
    s.fleche('mn', 'sh', { par: 'b h0.82', ton: 'v' });
    s.fleche('fu', 'fs', { par: 'b h', double: true, ton: 'g' });
    return s;
  },

  // Planche 8 · Circulation des flux dans les 6 sens (autorisés vs bloqués)
  'circulation-flux-6-sens': () => {
    const s = new Scene(627, 286);
    s.zone(0, 0, 412, 286, 'Les 6 couloirs de communication sanctionnés (`RJSF-DA-02`, chap. 5)', { ton: 'f' });
    s.boite('c1', 12, 32, 188, 72, '① Pilotage ↔ Familles', 'Montant `*-sync` → `EP_OUT_tool_states` · Descendant `DIRECTIVES.LIRE`', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('c2', 212, 32, 188, 72, '② Intra-Famille (N3)', 'Appels signés N3 autorisés par le groupe `M_app_groups` de la famille', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('c3', 12, 116, 188, 72, '③ Inter-Familles', 'Via **Pivot `EP_OUT_tool_states`**, bus **`RJSF-OPS-EVENT`** ou ADR', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('c4', 212, 116, 188, 72, '④ Intra-Pool #1 (360°)', 'Maillage bidirectionnel autour d’`ops-etats-outils` + 3 anti-boucles', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('c5', 12, 200, 188, 72, '⑤ UI ↔ Bi-CHUB 4/4', 'Frontière #1 · `:3410/:3420/:3430/:3440` · SSE · RBAC `5` rôles', { ton: 'g', taille: 'mini' });
    s.boite('c6', 212, 200, 188, 72, '⑥ Bi-CHUB ↔ Pivots', 'Aiguillage prioritaire `:3430` (`2IAM`) & `:3440` (`F_`, J2 détachée)', { ton: 'p', taille: 'mini' });

    s.zone(430, 0, 197, 286, '3 raccourcis bloqués', { ton: 'r' });
    s.boite('x1', 442, 34, 173, 70, '✖ N3 Famille A → Famille B', 'Rejeté par `verifierHabilitation` (`M_app_groups`)', { ton: 'r', taille: 'mini' });
    s.boite('x2', 442, 118, 173, 70, '✖ N2 métier → N2 métier', 'Rejeté au démarrage par `P6` (`m_registre.mjs`)', { ton: 'r', taille: 'mini' });
    s.boite('x3', 442, 202, 173, 70, '✖ Écriture directe Pivot / J1', 'Rejeté par `P2` (`WRITE_OUTSIDE_DOMAIN`) & gel SHA-256', { ton: 'r', taille: 'mini' });
    return s;
  },

  // Planche 9 · Les 4 modes JSON de raccrochage & la bascule simulé → réel
  'dynamique-4-modes-raccrochage': () => {
    const s = new Scene(627, 274);
    s.zone(0, 0, 627, 134, 'Raccrochage progressif Jambe 2 ↔ Jambe 1 par fichier déclaratif `plateforme-topologie.json` (`RJSF-DE-02`)', { ton: 'm' });
    s.boite('t1', 12, 32, 142, 88, 'Mode `bi-jambe`', '*(Nominal V2.0)* · `4/4` upstreams actifs (`:3410/:3420/:3430/:3440`)', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('t2', 166, 32, 142, 88, 'Mode `jambe2-seule`', 'Jambe 2 autonome (`:3420`) + `2IAM` (`:3430`), sans Jambe 1', { ton: 'm', taille: 'mini' });
    s.boite('t3', 318, 32, 142, 88, 'Mode `jambe1-seule`', 'Jambe 1 métier (`:3410`) + Pivot `F_` (`:3440`) + `2IAM` (`:3430`)', { ton: 'v', taille: 'mini' });
    s.boite('t4', 470, 32, 145, 88, 'Mode `federe`', 'Serveurs physiques séparés · `SOCLE_PG_URL_EXP` · CHUB signé', { ton: 'p', plein: true, taille: 'mini' });

    s.zone(0, 152, 627, 122, 'En parallèle sur la Jambe 2 : montée progressive des outils (`simule` → `reel` sans coupure)', { ton: 'g' });
    s.boite('s1', 12, 184, 188, 76, '1 · Conception simulée', '`SIMULER` alimente les `11` outils (`dataOrigin = simule`) · `0` pollution ticket/alerte', { ton: 'o', taille: 'mini' });
    s.boite('s2', 219, 184, 189, 76, '2 · Bascule famille par famille', '1er push réel de `*-sync` → `basculeVersReel = true` · liens Programme préservés', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('s3', 427, 184, 188, 76, '3 · Protection permanente', 'Outils réels protégés (`ignoresReels`) contre toute re-simulation ultérieure', { ton: 'f', taille: 'mini' });

    s.fleche('t1', 't2', { par: 'd g', ton: 'm' });
    s.fleche('t2', 't3', { par: 'd g', ton: 'v' });
    s.fleche('t3', 't4', { par: 'd g', ton: 'p' });
    s.fleche('s1', 's2', { par: 'd g', ton: 'g' });
    s.fleche('s2', 's3', { par: 'd g', ton: 'f' });
    return s;
  },

  // Planche 10 · Boucle fermée Humain / Agent IA → Qualification 9 critères → Packaging → Production
  'boucle-fermee-ia-et-qualite': () => {
    const s = new Scene(627, 232);
    s.zone(0, 0, 627, 232, 'Boucle fermée d’ingénierie continue (Humains, Outils d’Exploitation & Agents IA sur Jambe 2)', { ton: 'v' });
    s.boite('k1', 12, 36, 138, 122, '1 · Détection & Émission', 'Outils N3, Exploitants ou **Agents IA** (`agent_ia`) ouvrent bugs, évolutions & preuves via `RJSF-OPS-EVENT`', { ton: 'p', taille: 'mini' });
    s.boite('k2', 166, 36, 138, 122, '2 · Pilotage & Arbitrage', '`PRG-00` suit le ticket, priorise les vagues et verrouille les phases SQL `M_transitions` (`23514`)', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('k3', 320, 36, 138, 122, '3 · Certification 9 Critères', 'Unicité `*-sync` · `P1–P6` · Gel J1 · `0` JS · `100 %` `requisL3` · CHUB · `M_app_groups`', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('k4', 474, 36, 141, 122, '4 · Paquet `.rjs-app.tgz`', 'Déploiement autonome outil par outil via `OUT-MNT-02` + bascule `simule → reel`', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('kb', 12, 174, 603, 44, 'Mémoire vivante & auto-amélioration continue : Base KB (`ops-savoir`) + Historique `EP_OUT_tool_state_history` + Auto-suivi de `PRG-00`', '', { ton: 'b', taille: 'mini' });

    s.fleche('k1', 'k2', { par: 'd g', ton: 'v' });
    s.fleche('k2', 'k3', { par: 'd g', ton: 'f' });
    s.fleche('k3', 'k4', { par: 'd g', ton: 'g' });
    s.fleche('k4', 'kb', { par: 'b h0.88', ton: 'g' });
    s.fleche('kb', 'k1', { par: 'h0.12 b', ton: 'p' });
    return s;
  },

  // Planche 11 · La Pyramide Documentaire Complète (Niveaux 0, 1, 2 et 3)
  'pyramide-documentaire-complete': () => {
    const s = new Scene(627, 364);
    // Niveau 0 : Chapeau
    s.boite('n0', 112, 0, 403, 60, 'NIVEAU 0 · DOCUMENT CHAPEAU DÉMONSTRATIF — `RJSF-DA-00` *(ce document)*', 'Vision globale Bi-CHUB 4/4 (`:3410/:3420/:3430/:3440`) · 11 planches · Oriente vers les Bibles', { ton: 'p', plein: true, taille: 'mini' });

    // Niveau 1 : Les deux Bibles
    s.boite('n1a', 14, 86, 290, 74, 'NIVEAU 1A · BIBLE JAMBE 1 — `RJSF-DA-01`', 'Plateforme Forecast livrée nue + démonstrations · `docs/Documentation_Officielle/` *(v1.1)*', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('n1b', 323, 86, 290, 74, 'NIVEAU 1B · BIBLE JAMBE 2 — `RJSF-DA-02`', 'Plateforme Forecast d’Exploitation livrée complète · Pilotage, 5 familles, 6 sens de flux *(v1.0)*', { ton: 'f', plein: true, taille: 'mini' });

    // Niveau 2 : Manuels moteurs & Spécifications détaillées
    s.boite('n2a', 0, 186, 198, 78, 'Manuels Officiels (Socle)', '`RJSF-MR-01` (Moteur `M_`)\n`RJSF-MR-02` (Moteur `F_`)\n`RJSF-MD-01` (Guide Dev)', { ton: 'm', taille: 'mini' });
    s.boite('n2b', 214, 186, 199, 78, 'Spécifications Jambe 2', '`RJSF-DE-01` (Plateforme nue)\n`RJSF-DE-02` (Autonomie & JSON)\n`RJSF-DE-03` (48 champs & 16 CHUB)', { ton: 'f', taille: 'mini' });
    s.boite('n2c', 429, 186, 198, 78, 'Pilotage & Cartographies', '`00_FEUILLE-DE-ROUTE.pdf`\n`00_CARTOGRAPHIE…xlsx`\n`01_CARTOGRAPHIE…xlsx`', { ton: 'v', taille: 'mini' });

    // Niveau 3 : Manuels opérationnels & fiches d'outils
    s.boite('n3', 0, 288, 627, 76, 'NIVEAU 3 · CORPUS OPÉRATIONNEL & FICHES SPÉCIALISÉES PAR OUTIL', 'Manuels d’installation, maintenance, MCO (3-2-1, 12 Runbooks `I-01..12`), supervision (`29` métriques, SLO) & performances (`docs/Documentation_Exploitation/1_Corpus_Exploitation/`) + Catalogue des `10` outils (`docs/Documentation_Outils/`)', { ton: 'b', taille: 'mini' });

    s.fleche('n0', 'n1a', { par: 'b0.25 h', ton: 'm' });
    s.fleche('n0', 'n1b', { par: 'b0.75 h', ton: 'f' });
    s.fleche('n1a', 'n2a', { par: 'b0.35 h', ton: 'm' });
    s.fleche('n1b', 'n2b', { par: 'b0.35 h', ton: 'f' });
    s.fleche('n1b', 'n2c', { par: 'b0.82 h', ton: 'v' });
    s.fleche('n2a', 'n3', { par: 'b h0.16', ton: 'm' });
    s.fleche('n2b', 'n3', { par: 'b h0.50', ton: 'f' });
    s.fleche('n2c', 'n3', { par: 'b h0.84', ton: 'v' });
    return s;
  },
});
