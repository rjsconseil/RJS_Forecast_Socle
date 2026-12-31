// Schémas vectoriels de RJSF-DE-01 v0.6 (Plateforme nue DSI — Deux jambes étanches, greffe N0–N2 & F_ symétrique).
// Chaque scène fait exactement 627 px de large (166 mm imprimés) et passe le contrôle Chrome 0 défaut.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const OFFICIELLE_OUTILS = path.resolve(ICI, '../outils');
const { Scene } = await import(pathToFileURL(path.join(OFFICIELLE_OUTILS, 'scene.mjs')).href);
const { Iso } = await import(pathToFileURL(path.join(OFFICIELLE_OUTILS, 'iso.mjs')).href);

/** Couverture isométrique 3D sur mesure : Plateforme nue à DEUX JAMBES étanches + F_ unique central symétrique. */
export function plateformeDeuxJambes({ clair = false, avant = null } = {}) {
  const L = clair ? 390 : 794;
  const d = new Iso(L, clair ? 400 : 640, { ox: clair ? 142 : 244, oy: clair ? 236 : 356, echelle: clair ? 0.49 : 0.86 });
  const f = clair ? 0.49 : 0.86;
  const vif = (nom) => !avant || avant.includes(nom);
  const fil = clair ? 'rgba(15,41,66,' : 'rgba(255,255,255,';
  const pale = ['rgba(255,255,255,.72)', 'rgba(255,255,255,.52)', 'rgba(255,255,255,.38)', `${fil}.22)`];
  const ton = (nom, t) => (vif(nom) ? t : pale);
  const encre = (nom, o) => (vif(nom) ? `rgba(255,255,255,${o})` : `${fil}.28)`);

  // Socle PostgreSQL 17 unique portant les 4 schémas isolés.
  d.volume(-16, -16, -56, 368, 210, 16, ton('j1', ['#164e63', '#0f2942', '#091d30', '#38bdf8']), { epais: 1 });

  // S1 — Jambe 1 (M_ #1 public) · Centre (F_ unique non dupliqué) · Jambe 2 (M_ #2 Program+Operations).
  d.volume(0, 0, -26, 114, 176, 50, ton('j1', ['#93c5fd', '#2563eb', '#1d4ed8', '#dbeafe']), { epais: 1 });
  d.texte('gauche', 57, 176, -1, 'M_ #1', { taille: 15.5 * f, graisse: 700, couleur: encre('j1', 0.96) });
  d.volume(124, 0, -26, 88, 176, 50, ton('j1', ['#99f6e4', '#0d9488', '#0f766e', '#ccfbf1']), { epais: 1 });
  d.texte('gauche', 168, 176, -1, 'F_ unique', { taille: 14.0 * f, graisse: 700, couleur: encre('j1', 0.98) });
  d.volume(222, 0, -26, 114, 176, 50, ton('j2', ['#67e8f9', '#0891b2', '#0e7490', '#cffafe']), { epais: 1 });
  d.texte('gauche', 279, 176, -1, 'M_ #2 Ops', { taille: 14.8 * f, graisse: 700, couleur: encre('j2', 0.98) });

  // S2–S3 — Deux jambes étanches : Jambe 1 nue (11 N0→N2) à gauche, Jambe 2 complète (11 N0→N2 + 6 ops) à droite.
  d.volume(0, 8, 60, 158, 160, 48, ton('j1', ['#a5b4fc', '#4f46e5', '#4338ca', '#e0e7ff']), { epais: 1 });
  d.texte('gauche', 79, 168, 84, 'J1 · N0→N2 nu', { taille: 13.8 * f, graisse: 700, couleur: encre('j1', 0.95) });
  d.volume(178, 8, 60, 158, 160, 48, ton('n2n3', ['#7dd3fc', '#0284c7', '#0369a1', '#e0f2fe']), { epais: 1 });
  d.texte('gauche', 257, 168, 84, 'J2 · N0→N2 + 6 ops', { taille: 13.2 * f, graisse: 700, couleur: encre('n2n3', 0.98) });

  // S4 — Goulet unique CHUB + Protocole RJSF-OPS-EVENT.
  d.volume(36, 26, 146, 264, 120, 42, ton('chub', ['#fdba74', '#ea580c', '#c2410c', '#ffedd5']), { epais: 1 });
  d.texte('gauche', 168, 146, 167, 'CHUB · Bus unique · OPS-EVENT', { taille: 14.0 * f, graisse: 700, couleur: encre('chub', 0.98) });

  // S5 — Habitacle : Coquille /forecast + Cadre 1 SuiteCadre.
  d.volume(12, 14, 224, 312, 146, 34, ton('ui', ['#c4b5fd', '#7c3aed', '#6d28d9', '#ede9fe']), { epais: 1 });
  d.texte('gauche', 168, 160, 241, 'Cadre 0 /forecast · Cadre 1 Suite', { taille: 14.0 * f, graisse: 700, couleur: encre('ui', 0.96) });

  // S6 — Emplacement DSI (Jambe 1 nue) + 4 familles de maintenance (Jambe 2).
  const fams = ['N3 DSI', '0·Prog', '1·Maint', '2·MCO', '3·Sup'];
  const l = 336 / fams.length;
  fams.forEach((nom, i) => {
    const estDsi = i === 0;
    const couleurs = estDsi
      ? ['#e0e7ff', '#4f46e5', '#3730a3', '#ffffff']
      : ['#cffafe', '#0e7490', '#155e75', '#ffffff'];
    d.volume(i * l + 3, 10, 294, l - 6, 152, 36, ton('ui', couleurs), { epais: 1 });
    d.texte('gauche', i * l + l / 2, 162, 312, nom, { taille: 12.4 * f, graisse: 700, couleur: encre('ui', 0.96) });
  });

  // Liaisons verticales entre strates + accouplement symétrique de F_ vers J1 et J2.
  const cable = clair ? 'rgba(14,116,144,.52)' : 'rgba(255,255,255,.55)';
  d.trait([[57, 88, 24], [79, 88, 60]], cable, { epais: 1.2 });
  d.trait([[168, 88, 24], [116, 88, 60]], cable, { epais: 1.2 });
  d.trait([[168, 88, 24], [220, 88, 60]], cable, { epais: 1.2 });
  d.trait([[279, 88, 24], [257, 88, 60]], cable, { epais: 1.2 });
  for (const x of [79, 257]) {
    d.trait([[x, 88, 108], [x, 88, 146]], cable, { epais: 1.2 });
    d.trait([[x, 88, 188], [x, 88, 224]], cable, { epais: 1.2 });
    d.trait([[x, 88, 258], [x, 88, 294]], cable, { epais: 1.2 });
  }

  if (!clair) {
    const legendes = [
      { pt: [332, 88, 312], y: 66, titre: 'S6 · Plateforme nue DSI', sous: 'Slot N3 DSI (J1) · 4 Familles Ops (J2)' },
      { pt: [324, 88, 241], y: 152, titre: 'S5 · Poupées russes UI', sous: 'Cadre 0 /forecast · Cadre 1 Suite · Frontière #1' },
      { pt: [300, 88, 167], y: 242, titre: 'S4 · CHUB & OPS-EVENT', sous: 'Bus unique · SSO · sortie normalisée outils & IA' },
      { pt: [336, 88, 84], y: 344, titre: 'S2–S3 · Deux jambes étanches', sous: 'J1 nue (11 N0–N2) · J2 greffée (+ 6 ops N2)' },
      { pt: [336, 88, -1], y: 448, titre: 'S1 · 3 Moteurs · 4 Schémas', sous: 'M_ #1 (public) · F_ unique (sym.) · M_ #2 (Ops)' },
    ];
    for (const lg of legendes) d.legende(lg.pt, 540, lg.y, lg.titre, lg.sous, { taille: 12 });
  }
  return d.html({ style: 'margin:0;' });
}

export default () => ({
  // Figure 1 · Chapitre 1 — Architecture de la Plateforme nue (2 jambes étanches + F_ unique symétrique)
  'deux-jambes-plateforme': () => {
    const s = new Scene(627, 404);
    s.boite('s6', 0, 0, 627, 46, 'S6 · Habitacle unifié Angular 22 / PWA — Zéro application bi-jambe', 'Jambe 1 : emplacement vierge pour les N3 de la DSI  ·  Jambe 2 : 4 familles de maintenance (`Pilotage`, `Maintenance`, `MCO`, `Supervision`)', { ton: 'v' });
    s.boite('s5', 0, 58, 627, 42, 'S5 · Coquille neutre `/forecast` (`M_interfaces`) & Cadre 1 `suite-cadre` (Frontière #1)', '100 % `OnPush` · Zone Tampon `*.relais.ts` · RJSF TM (0 texte en dur) · 0 appel HTTP hors CHUB', { ton: 'v', plein: true });
    s.boite('s4', 44, 112, 539, 44, 'S4 · Goulet unique CHUB (3 transports) & SSE unifié (`m_http.mjs`)', 'SSO unique Moteur #1 → routage strict par `fiche.moteur` (`principal` OU `exploitation`) · JSON Schema 2020-12', { ton: 'o', plein: true });

    s.zone(0, 170, 304, 156, 'Jambe 1 · Châssis nu DSI (RJSF-DA-01)', { ton: 'm' });
    s.boite('j1mod', 12, 200, 280, 48, 'S2–S3 · `m_shell` #1 + 11 modules `N0`–`N2`', '0 app N3 métier embarquée · prêt pour `app:creer` DSI', { ton: 'b', taille: 'mini' });
    s.boite('j1m', 12, 260, 280, 54, 'Moteur `M_ #1` (`public`)', '128 tables · 362 routines · SSO unique & 76 FK', { ton: 'm', plein: true, forme: 'base', taille: 'mini' });

    s.zone(323, 170, 304, 156, 'Jambe 2 · Suite de Maintenance (RJSF-DE-01)', { ton: 'f' });
    s.boite('j2mod', 335, 200, 280, 48, 'S2–S3 · `m_shell` #2 + 11 `N0`–`N2` greffés + 6 `ops-*`', '4 familles N3 (10 produits) · groupe `grp_suite_exploitation`', { ton: 'b', taille: 'mini' });
    s.boite('j2p', 335, 260, 134, 54, 'Moteur `M_ #2`', '`"Program"` (120 t.)', { ton: 'f', plein: true, forme: 'base', taille: 'mini' });
    s.boite('j2o', 479, 260, 136, 54, 'Données Ops', '`"Operations"` (28 t.)', { ton: 'p', forme: 'base', taille: 'mini' });

    s.boite('funiq', 76, 344, 475, 58, '2 PIVOTS AUTONOMES HORS-JAMBE (`2IAM` `:3430` & `F_` `:3440`)', '`F_` (`"Financement"`, `31` t., `45` rout., J1 seule, J2 détachée) · `2IAM` (`"2IAM"`, `31` t., BPM+Forge)', { ton: 'f', plein: true, forme: 'base', taille: 'mini' });

    s.fleche('s6', 's5', { par: 'b h', double: true, ton: 'v' });
    s.fleche('s5', 's4', { par: 'b h', double: true, ton: 'o' });
    s.fleche('s4', 'j1mod', { par: 'b0.22 h', double: true, ton: 'm' });
    s.fleche('s4', 'j2mod', { par: 'b0.78 h', double: true, ton: 'f' });
    s.fleche('j1mod', 'j1m', { par: 'b h', double: true, ton: 'm' });
    s.fleche('j2mod', 'j2p', { par: 'b0.24 h', double: true, ton: 'f' });
    s.fleche('j2p', 'j2o', { par: 'd g', double: true, ton: 'p' });
    s.fleche('j1m', 'funiq', { par: 'b0.58 h0.24', double: true, ton: 'f' });
    s.fleche('j2p', 'funiq', { par: 'b0.50 h0.72', double: true, ton: 'f' });
    return s;
  },

  // Figure 2 · Chapitre 2 — Topologie du Moteur #2 multi-schéma, greffe N0–N2 et accès symétrique F_
  'topologie-moteur-2-multi-schema': () => {
    const s = new Scene(627, 342);
    s.boite('http', 0, 0, 627, 46, 'Serveur unique `m_http.mjs` — Bus CHUB + Flux temps réel `GET /api/chub/flux`', '1. Authentifie session & 2FA sur Moteur #1 (`public`)  →  2. Projette profil SSO sans secret  →  3. Route selon `fiche.moteur`', { ton: 'o', plein: true });

    s.zone(0, 62, 214, 198, 'Jambe 1 · Moteur #1', { ton: 'm' });
    s.boite('auth', 12, 92, 190, 48, 'SSO unique & 11 `N0`–`N2`', 'Comptes, 2FA TOTP, HMAC, `financement` (nu)', { ton: 'b', taille: 'mini' });
    s.boite('pg1', 12, 154, 190, 92, 'PostgreSQL · `public`', '128 tables · 362 routines · 76 FK · Pool & Cache #1 · 0 app N3 imposée', { ton: 'm', forme: 'base', taille: 'mini' });

    s.zone(236, 62, 391, 198, 'Jambe 2 · Moteur #2 (`exploitation`)', { ton: 'f' });
    s.boite('sh2', 248, 92, 367, 48, '`m_shell` #2 (`m_sgbd.mjs` multi-schéma + 11 `N0`–`N2` greffés)', 'Projection `assurerProfilSso` (0 secret) · `M_tables.schema_name` · Pool #2', { ton: 'b', taille: 'mini' });
    s.boite('prg', 248, 154, 174, 92, 'Schéma `"Program"`', 'Bloc `M_*` + N0–N2 greffés + 5 détails + 12 `PRG_*` · 42 lectures SQL', { ton: 'f', plein: true, forme: 'base', taille: 'mini' });
    s.boite('ops', 441, 154, 174, 92, 'Schéma `"Operations"`', '37 tables `EP_*` · Déplaçable via `SOCLE_PG_URL_EXP`', { ton: 'p', forme: 'base', taille: 'mini' });

    s.boite('fbase', 54, 280, 519, 60, 'Pivot Autonome `"Financement"` (`:3440` · 31 tables · 45 routines · `F_VIEW_integrity = 0`)', 'Option 3A : alimenté par `public` (Jambe 1) · **Jambe 2 détachée** (`jambe2Detachee: true`, zéro `j2::`) · `0` dép. SQL externe', { ton: 'f', plein: true, forme: 'base', taille: 'mini' });

    s.fleche('http', 'auth', { par: 'b0.30 h0.92', ton: 'm' });
    s.fleche('auth', 'pg1', { par: 'b h', double: true, ton: 'm' });
    s.fleche('http', 'sh2', { par: 'b0.92 h0.90', double: true, ton: 'f' });
    s.fleche('auth', 'sh2', { par: 'd g', ton: 'o', tirets: true });
    s.fleche('sh2', 'prg', { par: 'b0.24 h', double: true, ton: 'f' });
    s.fleche('sh2', 'ops', { par: 'b0.76 h', double: true, ton: 'p' });
    s.fleche('prg', 'ops', { par: 'd g', ton: 'f' });
    s.fleche('pg1', 'fbase', { par: 'b0.50 h0.15', double: true, ton: 'f' });
    s.fleche('prg', 'fbase', { par: 'b0.50 h0.55', double: true, ton: 'f' });
    return s;
  },

  // Figure 3 · Chapitre 3 — Les trois boucles de Pilotage_Programme_Core
  'boucle-pilotage-programme': () => {
    const s = new Scene(627, 254);
    s.boite('hub', 176, 86, 275, 82, '`Pilotage_Programme_Core` (N3 Maître)', 'Application principale `/programme` · 9 blocs `FP-01`..`FP-09` · 8 écrans propres · Portail des outils', { ton: 'f', plein: true });

    s.boite('b1', 0, 0, 294, 56, 'Boucle 1 · Constitution & Gouvernance', 'Vagues V0–V5 · Projets · Tâches/Gantt · Chemin critique · Risques 5×5 · Livrables L0–L4 · Porte 8/8', { ton: 'm', taille: 'mini' });
    s.boite('b2', 333, 0, 294, 56, 'Boucle 2 · Coordination des Outils Ops', 'Portail 1-clic (3 familles) · Ordonnanceur MCO · Tickets unifiés · Base KB vivante · Synchro SHA-256', { ton: 'o', taille: 'mini' });
    s.boite('b3', 114, 196, 399, 56, 'Boucle 3 · Auto-suivi réflexif (Self-Hosting & IA)', 'Suit ses propres bugs, ses 43 évolutions vers la V1, sa matrice `PRG_gaps` et les tickets ouverts par les agents IA', { ton: 'v', taille: 'mini' });

    s.fleche('b1', 'hub', { par: 'b0.74 h0.24', double: true, ton: 'm' });
    s.fleche('b2', 'hub', { par: 'b0.26 h0.76', double: true, ton: 'o' });
    s.fleche('hub', 'b3', { par: 'b h', double: true, ton: 'v' });
    return s;
  },

  // Figure 4 · Chapitre 4 — Protocole de sortie normalisée RJSF-OPS-EVENT v1.0 & boucle IA
  'protocole-enveloppe-ia': () => {
    const s = new Scene(627, 266);
    s.zone(0, 0, 174, 266, 'Émetteurs hétérogènes', { ton: 'n' });
    s.boite('em1', 10, 32, 154, 46, 'Outils N3 Ops', 'Maintenance, MCO, Supervision (`OUT-*`)', { ton: 'f', taille: 'mini' });
    s.boite('em2', 10, 90, 154, 46, 'Crons, CLI & CI', '`nuit.mjs`, sondes `OBS-04`, jobs GitHub', { ton: 'p', taille: 'mini' });
    s.boite('em3', 10, 148, 154, 46, 'Agents IA Codeurs', 'Audit, tests, détection bugs & évolutions', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('em4', 10, 206, 154, 48, '`Pilotage_Programme`', 'Auto-suivi : ses propres bugs & demandes', { ton: 'm', taille: 'mini' });

    s.zone(204, 0, 198, 266, 'Sortie normalisée unique', { ton: 'o' });
    s.boite('env', 214, 34, 178, 86, '`RJSF-OPS-EVENT v1.0`', 'JSON Schema 2020-12 · `emetteur`, `nature`, `severite`, `cible`, `cleDeduplication`', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('guichet', 214, 142, 178, 108, 'Guichet `CHUB.OPS.EMETTRE`', 'Validation stricte · Déduplication idempotente · Routage par `actionsDemandees` (0 contournement)', { ton: 'b', taille: 'mini' });

    s.zone(432, 0, 195, 266, 'Consommateurs coordonnés', { ton: 'f' });
    s.boite('co1', 442, 32, 175, 48, 'Tickets Unifiés (`ops-tickets`)', 'Crée ou enrichit `TCK-*` + SLA', { ton: 'b', taille: 'mini' });
    s.boite('co2', 442, 92, 175, 48, 'Gouvernance (`ops-gouvernance`)', 'Attache preuve L0–L4 · MAJ projet', { ton: 'b', taille: 'mini' });
    s.boite('co3', 442, 152, 175, 48, 'Base KB (`ops-savoir`)', 'Propose fiche runbook / post-mortem', { ton: 'b', taille: 'mini' });
    s.boite('co4', 442, 212, 175, 42, 'Portail & Cockpit Live', 'Météo instantanée par outil', { ton: 'g', taille: 'mini' });

    s.fleche('em1', 'env', { par: 'd g0.25', ton: 'f', via: 190 });
    s.fleche('em2', 'env', { par: 'd g0.72', ton: 'p', via: 194 });
    s.fleche('em3', 'guichet', { par: 'd g0.32', ton: 'v', via: 190 });
    s.fleche('em4', 'guichet', { par: 'd g0.78', ton: 'm', via: 194 });
    s.fleche('env', 'guichet', { par: 'b h', ton: 'o' });
    s.fleche('guichet', 'co1', { par: 'd0.18 g', ton: 'o', via: 414 });
    s.fleche('guichet', 'co2', { par: 'd0.42 g', ton: 'm', via: 418 });
    s.fleche('guichet', 'co3', { par: 'd0.66 g', ton: 'f', via: 422 });
    s.fleche('guichet', 'co4', { par: 'd0.88 g', ton: 'g', via: 414 });
    return s;
  },

  // Figure 5 · Chapitre 5 — Les 4 familles de maintenance N3 (Jambe 2) + Emplacement vierge DSI (Jambe 1)
  'cartographie-cinq-familles-n3': () => {
    const s = new Scene(627, 336);
    s.zone(0, 0, 627, 66, 'Famille 0 · `Pilotage_Programme` (Application principale — Jambe 2 · Moteur #2 + `F_` unique)', { ton: 'v' });
    s.boite('f0', 12, 26, 603, 32, '`Pilotage_Programme_Core` (`PRG-00` · `/programme`) — Gouvernance, Projets, Livrables L0–L4, Portail & Auto-suivi', '', { ton: 'v', plein: true, taille: 'mini' });

    s.zone(0, 78, 201, 174, 'Famille 1 · `Maintenance`', { ton: 'm' });
    s.boite('f1a', 10, 104, 181, 44, '`Maintenance_Ope`', 'Parc, topologie, YAML, M1–M6', { ton: 'b', taille: 'mini' });
    s.boite('f1b', 10, 154, 181, 44, '`Maintenance_Distrib`', 'Paquets N3, matrice, 2BP01', { ton: 'b', taille: 'mini' });
    s.boite('f1c', 10, 204, 181, 44, '`Maintenance_Admin`', 'Console multi-moteurs `/admin`', { ton: 'b', taille: 'mini' });

    s.zone(213, 78, 201, 174, 'Famille 2 · `MCO`', { ton: 'p' });
    s.boite('f2a', 223, 104, 181, 44, '`MCO_Continuite`', 'Nuits, 3-2-1, rituels, secrets', { ton: 'b', taille: 'mini' });
    s.boite('f2b', 223, 154, 181, 44, '`MCO_Incidents`', 'Tickets, 12 runbooks, Game Day', { ton: 'b', taille: 'mini' });
    s.boite('f2c', 223, 204, 181, 44, '`MCO_Ordonnanceur`', 'Cron autonome, whitelist, fenêtres', { ton: 'b', taille: 'mini' });

    s.zone(426, 78, 201, 174, 'Famille 3 · `Supervision`', { ton: 'f' });
    s.boite('f3a', 436, 104, 181, 44, '`Supervision_Et_Monitoring_TempsReel`', '29 métriques, 12 alertes, OBS', { ton: 'b', taille: 'mini' });
    s.boite('f3b', 436, 154, 181, 44, '`Supervision_Et_Monitoring_Disponibilite`', '5 sondes, SLO, Error Budget', { ton: 'b', taille: 'mini' });
    s.boite('f3c', 436, 204, 181, 44, '`Supervision_Et_Monitoring_Performances`', '5 baselines, PG 17, T1–T4', { ton: 'b', taille: 'mini' });

    s.zone(0, 264, 627, 72, 'Jambe 1 · Livraison nue DSI (Moteur #1 `public` + `F_` unique · 0 application historique embarquée)', { ton: 'n', tirets: true });
    s.boite('dsi', 12, 290, 603, 36, 'Emplacement vierge pour les applications métier N3 souveraines de la DSI', 'Créées via `npm run app:creer` · 11 `N0`–`N2` prêts sur `M_ #1` · étanchéité stricte Jambe 1 (0 app bi-jambe)', { ton: 'b', taille: 'mini' });
    return s;
  },

  // Figure 6 · Chapitre 6 — Double socle N2 de la Jambe 2 (7 N2 historiques greffés + 6 ops-* N2)
  'architecture-n0-n3-exploitation': () => {
    const s = new Scene(627, 404);
    s.zone(0, 0, 444, 62, 'Niveau N3 · 4 Familles de maintenance (10 produits · Jambe 2 uniquement)', { ton: 'v' });
    s.boite('a0', 10, 25, 102, 29, 'Famille 0 (1)', '`Pilotage_*`', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('a1', 118, 25, 102, 29, 'Famille 1 (3)', '`Maintenance_*`', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('a2', 226, 25, 102, 29, 'Famille 2 (3)', '`MCO_*`', { ton: 'p', plein: true, taille: 'mini' });
    s.boite('a3', 334, 25, 100, 29, 'Famille 3 (3)', '`Supervision_*`', { ton: 'f', plein: true, taille: 'mini' });

    s.zone(0, 74, 444, 128, 'Pilier B · 6 N2 `ops-*` (P6)', { ton: 'f', place: 'bas' });
    s.boite('m1', 10, 84, 100, 42, '`ops-gouvernance`', 'Métier · PRG_*', { ton: 'b', taille: 'mini' });
    s.boite('m2', 118, 84, 100, 42, '`ops-tickets`', 'Métier · OPS-EVENT', { ton: 'b', taille: 'mini' });
    s.boite('m3', 226, 84, 100, 42, '`ops-mco`', 'Métier · Cron/321', { ton: 'b', taille: 'mini' });
    s.boite('m4', 334, 84, 100, 42, '`ops-2iam`', 'Pont `:3430`', { ton: 'b', taille: 'mini' });
    s.boite('t1', 10, 136, 208, 38, '`ops-etats-outils` (Pivot 360°)', '`EP_OUT_tool_states`, directives, bascule', { ton: 'm', taille: 'mini' });
    s.boite('t2', 226, 136, 208, 38, '`ops-savoir` (N2 Transverse)', 'KB `tsvector`, SHA-256, PDF, `Cmd+K`', { ton: 'p', taille: 'mini' });

    s.zone(0, 214, 444, 80, 'Pilier A · 7 N2 greffés (v0.6)', { ton: 'g' });
    s.boite('hmet', 10, 240, 272, 44, '`budget`, `patrimoine`, `cycle`, `calendar`', '`navigation`, `applications` · 27 lectures SQL', { ton: 'g', taille: 'mini' });
    s.boite('hfin', 292, 240, 142, 44, '`F_` détaché J2', 'Exclu (`filtrerModules`)', { ton: 'f', plein: true, taille: 'mini' });

    s.boite('n1', 0, 306, 444, 40, 'Niveau N1 · Noyau standard `core` greffé (`MP_core_projects`, `MP_tasks`)', 'Schéma `"Program"` · 100 % standard · réutilisé tel quel sur la Jambe 2', { ton: 'n', taille: 'mini' });
    s.boite('n0', 0, 356, 444, 48, 'Niveau N0 · Socle transverse greffé (`users` SSO paresseux, `administration`, `object-management`)', 'Identité Moteur #1 (0 secret copié) · `REG_*` · Guichet OM · Triggers `M_transitions`', { ton: 'p', taille: 'mini' });

    s.fleche('a0', 'm1', { par: 'b h', ton: 'v' });
    s.fleche('a1', 'm2', { par: 'b h', ton: 'm' });
    s.fleche('a2', 'm3', { par: 'b h', ton: 'p' });
    s.fleche('a3', 'm4', { par: 'b h', ton: 'f' });
    s.fleche('m1', 't1', { par: 'b h0.25', ton: 'm' });
    s.fleche('m2', 't1', { par: 'b h0.75', ton: 'm' });
    s.fleche('m3', 't2', { par: 'b h0.25', ton: 'p' });
    s.fleche('m4', 't2', { par: 'b h0.75', ton: 'p' });
    s.fleche('t1', 'hmet', { par: 'b0.96 h0.74', ton: 'g' });
    s.fleche('t2', 'hfin', { par: 'b0.66 h', ton: 'f' });
    s.fleche('hmet', 'n1', { par: 'b0.50 h0.33', ton: 'n' });
    s.fleche('n1', 'n0', { par: 'b h', ton: 'p' });

    s.zone(462, 0, 165, 202, 'Verrous & Modularité', { ton: 'p', tirets: true });
    s.boite('v1', 472, 30, 145, 48, '`M_app_signatures`', '10 signatures N3 + profils `M_app_module_params`', { ton: 'b', taille: 'mini' });
    s.boite('v2', 472, 86, 145, 48, '`M_app_groups`', 'Groupe `grp_suite_exploitation` (N3 ↔ N3)', { ton: 'b', taille: 'mini' });
    s.boite('v3', 472, 142, 145, 48, 'Règle P6 stricte', '0 lien croisé entre les 4 N2 `ops-*` métier', { ton: 'r', taille: 'mini' });

    s.zone(462, 214, 165, 190, 'Étanchéité Jambe 2', { ton: 'f', tirets: true });
    s.boite('vf', 472, 240, 145, 68, 'Pivots `:3430`/`:3440`', '`2IAM` `:3430` · `F_` `:3440` (J2 détachée)', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('vs', 472, 322, 145, 68, '0 appel vers `M_ #1`', 'Toute la Jambe 2 tourne exclusivement sur `M_ #2` + `F_`', { ton: 'g', taille: 'mini' });
    s.fleche('hfin', 'vf', { par: 'd g0.32', double: true, ton: 'f' });
    return s;
  },

  // Figure 7 · Chapitre 6 — Synthèse visuelle des synergies N3 → Double socle N2
  'matrice-synergies-n3-n2': () => {
    const s = new Scene(627, 336);
    s.zone(0, 0, 198, 336, '4 Familles N3 (10 produits · J2)', { ton: 'v' });
    s.boite('g0', 10, 36, 178, 62, '0 · `Pilotage_Programme`', '1 produit · Gouvernance, Portail & Auto-suivi', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('g1', 10, 108, 178, 62, '1 · `Maintenance`', '3 produits · Ope, Distrib, Admin', { ton: 'm', taille: 'mini' });
    s.boite('g2', 10, 180, 178, 62, '2 · `MCO`', '3 produits · Continuité, Incidents, Cron', { ton: 'p', taille: 'mini' });
    s.boite('g3', 10, 252, 178, 68, '3 · `Supervision`', '3 produits · TempsReel, Dispo, Perf', { ton: 'f', taille: 'mini' });

    s.boite('bus', 218, 36, 70, 284, 'Appels signés', 'profils N3 → N2 · 0 nom en dur', { ton: 'o', plein: true, taille: 'mini' });

    s.zone(308, 0, 319, 336, 'Double socle N2 sur Moteur #2 (0 duplication)', { ton: 'f' });
    s.boite('n2h', 318, 30, 299, 44, 'Pilier A · 4 N2 socle filtrés (`filtrerModulesJambe2`)', '`cycle`, `calendar`, `navigation`, `applications` (`financement`/`budget`/`patrimoine` exclus)', { ton: 'g', taille: 'mini' });
    s.boite('n2a', 318, 82, 299, 36, '`ops-gouvernance` *(Métier)*', 'Projets, Gantt, Risques 5×5, L0–L4, Porte 8/8', { ton: 'b', taille: 'mini' });
    s.boite('n2b', 318, 124, 299, 36, '`ops-savoir` *(Transverse)*', 'KB `tsvector`, SHA-256, PDF, `Cmd+K`, Notifs', { ton: 'p', taille: 'mini' });
    s.boite('n2c', 318, 166, 299, 36, '`ops-etats-outils` *(Pivot 360°)*', '`EP_OUT_tool_states`, capacités, bascule réel', { ton: 'm', taille: 'mini' });
    s.boite('n2d', 318, 208, 299, 36, '`ops-tickets` *(Métier)*', 'Tickets+Incidents unifiés, 12 Runbooks, `OPS-EVENT`', { ton: 'o', taille: 'mini' });
    s.boite('n2e', 318, 250, 299, 36, '`ops-mco` *(Métier)*', 'Cron autonome, Nuits, 3-2-1, Secrets, Fenêtres', { ton: 'b', taille: 'mini' });
    s.boite('n2f', 318, 292, 299, 36, '`ops-2iam` + `8 dev-*` *(Forge)*', 'Pont Pivot `2IAM` `:3430` + Bassin Forge', { ton: 'b', taille: 'mini' });

    s.fleche('g0', 'bus', { par: 'd g0.11', ton: 'v' });
    s.fleche('g1', 'bus', { par: 'd g0.36', ton: 'm' });
    s.fleche('g2', 'bus', { par: 'd g0.62', ton: 'p' });
    s.fleche('g3', 'bus', { par: 'd g0.88', ton: 'f' });

    s.fleche('bus', 'n2h', { par: 'd0.06 g', ton: 'g' });
    s.fleche('bus', 'n2a', { par: 'd0.22 g', ton: 'f' });
    s.fleche('bus', 'n2b', { par: 'd0.37 g', ton: 'p' });
    s.fleche('bus', 'n2c', { par: 'd0.52 g', ton: 'm' });
    s.fleche('bus', 'n2d', { par: 'd0.67 g', ton: 'o' });
    s.fleche('bus', 'n2e', { par: 'd0.81 g', ton: 'f' });
    s.fleche('bus', 'n2f', { par: 'd0.95 g', ton: 'f' });
    return s;
  },

  // Figure 8 · Chapitre 7 — Architecture d'interface en poupées russes (Cadre 0 → Cadre 2.x)
  'poupees-russes-interfaces': () => {
    const s = new Scene(627, 272);
    s.zone(0, 0, 627, 272, 'Cadre 0 · Coquille `/forecast` (`M_interfaces` · aiguille Jambe 1 DSI ou Jambe 2 Ops)', { ton: 'n' });
    s.zone(14, 34, 599, 224, 'Cadre 1 · Coquille `web/src/app/suite-cadre/` (style Forecast · navigation souveraine)', { ton: 'v' });

    s.boite('ui1', 28, 66, 184, 72, 'Navigation & Structure', 'Volet gauche numéroté · Bandeau 5 teintes · Barre collante · Rail droit outils · Badges santé', { ton: 'b', taille: 'mini' });
    s.boite('ui2', 224, 66, 184, 72, '11 Briques livrées (Pré-V1)', '`kpi-strip`, `drawer`, `toolbar`, `badge`, `gauge`, `sparkline`, `timeline`, `markdown-view`, `uptime-bar`', { ton: 'g', taille: 'mini' });
    s.boite('ui3', 420, 66, 180, 72, 'Briques V2.0 livrées (`suite-cadre`)', '`gantt-view`, `command-palette`, `ops-report-button`, `rjs-2iam.directive` (`13` comp.)', { ton: 'p', taille: 'mini' });

    s.boite('c2a', 28, 158, 134, 46, 'Cadre 2 · Famille 0', '`/programme/*` (8 vues)', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('c2b', 174, 158, 134, 46, 'Cadre 2 · Famille 1', '`Maintenance_*`', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('c2c', 320, 158, 134, 46, 'Cadre 2 · Famille 2', '`MCO_*`', { ton: 'p', plein: true, taille: 'mini' });
    s.boite('c2d', 466, 158, 134, 46, 'Cadre 2 · Famille 3', '`Supervision_*`', { ton: 'f', plein: true, taille: 'mini' });

    s.boite('tampon', 28, 214, 572, 34, 'Frontière #1 : Zones Tampons (`*.relais.ts`) → `ChubClient` (Jambe 2) · 0 HTTP en vue · 0 texte en dur', '', { ton: 'o', plein: true, taille: 'mini' });

    s.fleche('c2a', 'tampon', { par: 'b h0.12', double: true, ton: 'o' });
    s.fleche('c2b', 'tampon', { par: 'b h0.37', double: true, ton: 'o' });
    s.fleche('c2c', 'tampon', { par: 'b h0.63', double: true, ton: 'o' });
    s.fleche('c2d', 'tampon', { par: 'b h0.88', double: true, ton: 'o' });
    return s;
  },

  // Figure 9 · Chapitre 8 — Trajectoire v0.6 → V1.0 Plateforme nue officielle
  'trajectoire-pre-v1-vers-v1': () => {
    const s = new Scene(627, 166);
    s.boite('j0', 0, 8, 142, 92, 'Socle V2.0 (accompli)', '30 déc. 2026 · Bi-CHUB 4/4 · `8` N0–N2 + `14` N2 · `F_` détaché `:3440` · `2IAM` `:3430`', { ton: 'p', taille: 'mini' });
    s.boite('j1', 162, 8, 142, 92, 'V1-Alpha · Socle `ops`', '6 `ops-*` N2 + `RJSF-OPS-EVENT` + Unification Tickets/Incidents + Cron', { ton: 'm', taille: 'mini' });
    s.boite('j2', 324, 8, 142, 92, 'V1-Beta · Pilotage', 'Gantt SVG + Budget (`F_`) + `Cmd+K` + PDF + KB `tsvector` + RBAC 4 rôles', { ton: 'f', taille: 'mini' });
    s.boite('j3', 486, 8, 141, 92, 'V1.0 · Plateforme nue', 'Profil nu DSI + Terrain VPS/3-2-1/OBS + 12 Game Days + Porte 8/8', { ton: 'g', plein: true, taille: 'mini' });

    s.boite('bar', 0, 122, 627, 40, 'Gouverné en boucle fermée par `Pilotage_Programme_Core` & `RJSF-OPS-EVENT v1.0`', 'Chaque lot met à jour les preuves terrain, les contrats CHUB, le classeur de cartographie et les chapitres de `RJSF-DE-01`', { ton: 'v', taille: 'mini' });

    s.fleche('j0', 'j1', { par: 'd g', ton: 'm' });
    s.fleche('j1', 'j2', { par: 'd g', ton: 'f' });
    s.fleche('j2', 'j3', { par: 'd g', ton: 'g' });
    s.fleche('j1', 'bar', { par: 'b h0.37', double: true, ton: 'v', tirets: true });
    s.fleche('j2', 'bar', { par: 'b h0.63', double: true, ton: 'v', tirets: true });
    return s;
  },
});
