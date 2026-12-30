// Schémas vectoriels de RJSF-DE-02 v0.1 (Jambe 2 autonome, anatomie Jambe 1 et choix du mode de raccrochage).
// Chaque scène fait exactement 627 px de large (166 mm imprimés) et passe le contrôle Chrome 0 défaut.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const OFFICIELLE_OUTILS = path.resolve(ICI, '../outils');
const { Scene } = await import(pathToFileURL(path.join(OFFICIELLE_OUTILS, 'scene.mjs')).href);
const { Iso } = await import(pathToFileURL(path.join(OFFICIELLE_OUTILS, 'iso.mjs')).href);

/** Couverture isométrique 3D : Jambe 2 vivante + F_ unique actifs ; Jambe 1 en fantôme (coupée temporairement). */
export function jambe2AutonomeCover({ clair = false, avant = null } = {}) {
  const L = clair ? 390 : 794;
  const d = new Iso(L, clair ? 400 : 640, { ox: clair ? 142 : 244, oy: clair ? 236 : 356, echelle: clair ? 0.49 : 0.86 });
  const f = clair ? 0.49 : 0.86;
  const vif = (nom) => !avant || avant.includes(nom);
  const fil = clair ? 'rgba(15,41,66,' : 'rgba(255,255,255,';
  const fantome = clair
    ? ['rgba(203,213,225,.45)', 'rgba(148,163,184,.30)', 'rgba(100,116,139,.22)', 'rgba(100,116,139,.48)']
    : ['rgba(255,255,255,.16)', 'rgba(255,255,255,.10)', 'rgba(255,255,255,.07)', 'rgba(148,163,184,.46)'];
  const pale = ['rgba(255,255,255,.72)', 'rgba(255,255,255,.52)', 'rgba(255,255,255,.38)', `${fil}.22)`];
  const ton = (nom, t) => (vif(nom) ? t : pale);
  const encre = (nom, o) => (vif(nom) ? `rgba(255,255,255,${o})` : `${fil}.28)`);
  const encreFantome = clair ? 'rgba(71,85,105,.72)' : 'rgba(226,232,240,.52)';

  // Socle PostgreSQL 17 (seuls 3 schémas actifs : Program, Operations, Financement).
  d.volume(-16, -16, -56, 368, 210, 16, ton('j2', ['#115e59', '#0f2942', '#091d30', '#2dd4bf']), { epais: 1 });

  // Jambe 1 en fantôme (coupée et en attente à gauche) — active uniquement dans les parties II/III qui la mettent en avant.
  const j1Actif = avant && avant.includes('j1');
  const tonJ1 = j1Actif ? ['#93c5fd', '#2563eb', '#1d4ed8', '#dbeafe'] : fantome;
  const txtJ1 = j1Actif ? 'rgba(255,255,255,.95)' : encreFantome;

  d.volume(0, 0, -26, 98, 176, 50, tonJ1, { epais: 1 });
  d.texte('gauche', 49, 176, -1, 'J1 (:3410)', { taille: 12.2 * f, graisse: 600, couleur: txtJ1 });

  // S1 actif : F_ unique ("Financement", j2::) + M_ #2 ("Program" + "Operations").
  d.volume(114, 0, -26, 94, 176, 50, ton('fin', ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1']), { epais: 1 });
  d.texte('gauche', 161, 176, -1, '2IAM :3430', { taille: 11.4 * f, graisse: 700, couleur: encre('fin', 0.98) });

  d.volume(218, 0, -26, 118, 176, 50, ton('j2', ['#67e8f9', '#0891b2', '#0e7490', '#cffafe']), { epais: 1 });
  d.texte('gauche', 277, 176, -1, 'M_ #2 Ops', { taille: 14.8 * f, graisse: 700, couleur: encre('j2', 0.98) });

  // S2–S3 : Jambe 1 en attente (fantôme) à gauche ; Jambe 2 complète (11 N0–N2 + 6 ops-*) à droite.
  d.volume(0, 8, 60, 98, 160, 48, tonJ1, { epais: 1 });
  d.texte('gauche', 49, 168, 84, 'En attente', { taille: 11.8 * f, graisse: 600, couleur: txtJ1 });

  d.volume(114, 8, 60, 222, 160, 48, ton('j2', ['#38bdf8', '#0284c7', '#0369a1', '#e0f2fe']), { epais: 1 });
  d.texte('gauche', 225, 168, 84, 'J2 · 11 N0–N2 + 6 ops-* N2', { taille: 13.6 * f, graisse: 700, couleur: encre('j2', 0.98) });

  // S4 — CHUB autonome Jambe 2 + Auth locale dans "Program".
  d.volume(114, 24, 146, 222, 124, 42, ton('chub', ['#fdba74', '#ea580c', '#c2410c', '#ffedd5']), { epais: 1 });
  d.texte('gauche', 225, 148, 167, 'CHUB autonome · Auth locale', { taille: 13.2 * f, graisse: 700, couleur: encre('chub', 0.98) });

  // S5 — Habitacle : Coquille /forecast (/programme) + Cadre 1 SuiteCadre.
  d.volume(114, 14, 224, 222, 146, 34, ton('ui', ['#c4b5fd', '#7c3aed', '#6d28d9', '#ede9fe']), { epais: 1 });
  d.texte('gauche', 225, 160, 241, 'Cadre 0 (/programme) · Cadre 1', { taille: 12.6 * f, graisse: 700, couleur: encre('ui', 0.96) });

  // S6 — Les 4 familles de maintenance N3 seules vivantes.
  const fams = ['0·Prog', '1·Maint', '2·MCO', '3·Sup'];
  const l = 222 / fams.length;
  fams.forEach((nom, i) => {
    d.volume(114 + i * l + 2, 10, 294, l - 4, 152, 36, ton('ui', ['#99f6e4', '#0f766e', '#115e59', '#ffffff']), { epais: 1 });
    d.texte('gauche', 114 + i * l + l / 2, 162, 312, nom, { taille: 12.0 * f, graisse: 700, couleur: encre('ui', 0.98) });
  });

  // Liaisons actives côté Jambe 2 uniquement.
  const cable = clair ? 'rgba(15,118,110,.55)' : 'rgba(255,255,255,.58)';
  d.trait([[161, 88, 24], [180, 88, 60]], cable, { epais: 1.3 });
  d.trait([[277, 88, 24], [268, 88, 60]], cable, { epais: 1.3 });
  d.trait([[225, 88, 108], [225, 88, 146]], cable, { epais: 1.3 });
  d.trait([[225, 88, 188], [225, 88, 224]], cable, { epais: 1.3 });
  d.trait([[225, 88, 258], [225, 88, 294]], cable, { epais: 1.3 });

  if (!clair) {
    const legendes = [
      { pt: [332, 88, 312], y: 66, titre: 'S6 · 4 Familles Maintenance', sous: 'Seul organe vivant · 10 produits N3' },
      { pt: [336, 88, 241], y: 152, titre: 'S5 · Habitacle autonome', sous: '/forecast → /programme · Cadre 1 Suite' },
      { pt: [336, 88, 167], y: 242, titre: 'S4 · Bi-CHUB 4/4 / Autonome', sous: 'Nominal bi-jambe · option jambe2-seule' },
      { pt: [336, 88, 84], y: 344, titre: 'S2–S3 · Double socle N2', sous: '11 N0–N2 actifs + 6 ops-* · 0 appel J1' },
      { pt: [336, 88, -1], y: 448, titre: 'S1 · 2 Schémas J2 + Pivots', sous: 'Program + Operations · F_ détaché (:3440)' },
    ];
    for (const lg of legendes) d.legende(lg.pt, 540, lg.y, lg.titre, lg.sous, { taille: 12 });
  }
  return d.html({ style: 'margin:0;' });
}

export default () => ({
  // Figure 1 · Chapitre 1 — Architecture complète de la Jambe 2 seule (coupée de la Jambe 1)
  'jambe2-autonome-architecture': () => {
    const s = new Scene(627, 370);
    s.boite('s6', 0, 0, 444, 46, 'S6 · 4 Familles de Maintenance N3 (seul organe vivant)', '`Pilotage_Programme` · `Maintenance` · `MCO` · `Supervision_Et_Monitoring`', { ton: 'v' });
    s.boite('s5', 0, 58, 444, 42, 'S5 · Coquille `/forecast` → `/programme` (`M_interfaces` local)', 'Frontière #1 · `Cadre 1 suite-cadre` · `RJSF TM` (0 texte en dur)', { ton: 'v', plein: true });
    s.boite('s4', 0, 112, 444, 48, 'S4 · Bus CHUB autonome (`SOCLE_MODE=jambe2-seule`)', 'Auth/2FA/RBAC locaux dans `"Program"` · `/api/health` = `exploitation-autonome`', { ton: 'o', plein: true });
    s.boite('s3', 0, 174, 444, 52, 'S2–S3 · `m_shell` #2 + `filtrerModulesJambe2()` (`25` modules)', '8 `N0`–`N2` filtrés (sans `F_`) + 14 N2 (`6 ops-*` + `8 dev-*`) + 3 N3', { ton: 'b', taille: 'mini' });

    s.boite('prg', 0, 244, 140, 62, '`"Program"`', 'Moteur `M_ #2` · 120 t. · 42 lectures', { ton: 'f', plein: true, forme: 'base', taille: 'mini' });
    s.boite('ops', 152, 244, 140, 62, '`"Operations"`', '37 tables `EP_*` · Exploit. & Forge', { ton: 'p', forme: 'base', taille: 'mini' });
    s.boite('fin', 304, 244, 140, 62, 'Pivot `"2IAM"` `:3430`', '31 tables `2M_*` (`F_` détaché `:3440`)', { ton: 'f', plein: true, forme: 'base', taille: 'mini' });

    s.boite('proof', 0, 324, 444, 44, 'Preuve PG 17 + HTTP sans Jambe 1 (`0` table `public` · `anomalies = 0`)', '`api/test/jambe2-autonome-sans-jambe1.test.mjs` · `npm run api:jambe2`', { ton: 'g', taille: 'mini' });

    s.zone(462, 0, 165, 368, 'Jambe 1 (mode isolé)', { ton: 'n', tirets: true });
    s.boite('j1a', 472, 34, 145, 76, 'Hors circuit actif', 'Non montée dans `server.mjs` · Demandes N3 J1 rejetées en `404`', { ton: 'r', taille: 'mini' });
    s.boite('j1b', 472, 126, 145, 88, 'Intacte dans le dépôt', '`public` + `SOCLE_MODULES` + `76` FK préservés sans modification', { ton: 'n', taille: 'mini' });
    s.boite('j1c', 472, 230, 145, 124, 'Raccrochage différé', 'Indispensable à terme pour les apps clientes DSI · Mode (A/B/C/D) choisi à maturité Jambe 2', { ton: 'm', taille: 'mini' });

    s.fleche('s6', 's5', { par: 'b h', double: true, ton: 'v' });
    s.fleche('s5', 's4', { par: 'b h', double: true, ton: 'o' });
    s.fleche('s4', 's3', { par: 'b h', double: true, ton: 'f' });
    s.fleche('s3', 'prg', { par: 'b0.16 h', double: true, ton: 'f' });
    s.fleche('s3', 'ops', { par: 'b0.50 h', double: true, ton: 'p' });
    s.fleche('s3', 'fin', { par: 'b0.84 h', double: true, ton: 'f' });
    s.fleche('prg', 'ops', { par: 'd g', double: true, ton: 'p' });
    s.fleche('prg', 'fin', { par: 'b0.82 b0.18', ton: 'f', tirets: true });
    return s;
  },

  // Figure 2 · Chapitre 2 — Lien fort Jambe 2 ↔ Unique Moteur de Financement F_ (conservation j2::)
  'jambe2-lien-fort-financement': () => {
    const s = new Scene(627, 276);
    s.zone(0, 0, 294, 276, 'Jambe 2 · Schéma `"Program"` (Moteur `M_ #2`)', { ton: 'f' });
    s.boite('n3', 12, 32, 270, 44, 'Applications N3 Maintenance & `Pilotage_Programme`', 'Appels signés (`M_app_signatures` + `M_app_module_params`)', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('n2f', 12, 88, 270, 50, 'Relais N2 `financement` + `budget` + `patrimoine`', 'Tables `M_envelopes*`, `FN_envelope_rules`, `MB_*`, `PT_*`', { ton: 'b', taille: 'mini' });
    s.boite('trig', 12, 150, 270, 50, 'Détachement total J2 (`Option 3A`)', '`base:detacher-financement-jambe2` · zéro `j2::`', { ton: 'o', taille: 'mini' });
    s.boite('adapt', 12, 212, 270, 52, 'Filtrage `filtrerModulesJambe2()`', '`financement`, `budget`, `patrimoine` exclus de J2', { ton: 'g', taille: 'mini' });

    s.zone(333, 0, 294, 276, 'UNIQUE Schéma `"Financement"` (Moteur `F_`)', { ton: 'f' });
    s.boite('f0', 345, 34, 270, 54, 'Pivot Autonome `F_` (`:3440` · Option 3A)', 'Alimenté par `public` (Jambe 1) · `6` demandes `CHUB.MOTEUR_FINANCEMENT.*`', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('ftab', 345, 102, 270, 54, '31 Tables `F_*` · 8 vues · 45 routines', '`externalViewDeps = 0` · `F_VIEW_integrity = 0` · hermétique', { ton: 'b', taille: 'mini' });
    s.boite('fpist', 345, 170, 270, 46, '11 Pistons compilés (`F_EXT_4_envelopes`…)', '10 organes `F1`–`F10` · 14 indicateurs · `0` édit dans `f_moteur/`', { ton: 'm', taille: 'mini' });
    s.boite('fint', 345, 228, 270, 36, 'Contrôle d’intégrité : `F_VIEW_integrity = 0`', 'Vérifié sans aucun schéma `public` dans la base', { ton: 'g', taille: 'mini' });

    s.fleche('n3', 'n2f', { par: 'b h', double: true, ton: 'v' });
    s.fleche('n2f', 'trig', { par: 'b h', ton: 'o' });
    s.fleche('trig', 'ftab', { par: 'd g', ton: 'o', via: 312 });
    s.fleche('n2f', 'f0', { par: 'd0.25 g', ton: 'f', via: 316 });
    s.fleche('f0', 'ftab', { par: 'b h', ton: 'f' });
    s.fleche('ftab', 'fpist', { par: 'b h', ton: 'm' });
    s.fleche('fpist', 'adapt', { par: 'g d', ton: 'g', via: 314 });
    return s;
  },

  // Figure 3 · Chapitre 3 — Ce qui se passe quand la Jambe 1 est en autonomie complète
  'jambe1-autonome-miroir': () => {
    const s = new Scene(627, 290);
    s.zone(0, 0, 304, 290, 'Jambe 1 seule — Ce qui fonctionne à 100 %', { ton: 'm' });
    s.boite('c1', 12, 32, 280, 48, 'Applications clientes N3 (DSI)', 'Créées via `app:creer` · servies sur `M_ #1` (`principal`)', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('c2', 12, 92, 280, 48, 'SSO, 2FA TOTP, RBAC & CHUB `principal`', 'Comptes `SY_users`, cookies HMAC, Frontière #1, `RJSF TM`', { ton: 'b', taille: 'mini' });
    s.boite('c3', 12, 152, 280, 48, '11 Modules `N0`–`N2` standards (`public`)', '`128` tables · `362` routines · `76` FK vérifiées (`bible:chiffres`)', { ton: 'b', taille: 'mini' });
    s.boite('c4', 12, 212, 280, 64, 'Moteur `M_ #1` + Unique `F_` (sans préfixe)', 'Calculs 100 % PG 17 · Cache 2-RTT `< 18 ms` · Enveloppes & actifs', { ton: 'f', plein: true, taille: 'mini' });

    s.zone(323, 0, 304, 290, 'Jambe 1 seule — Angles morts sans Jambe 2', { ton: 'r', tirets: true });
    s.boite('m1', 335, 32, 280, 52, 'Aucune gouvernance ni auto-suivi', 'Pas de `Pilotage_Programme`, pas de Porte 8/8, pas de boucle IA `RJSF-OPS-EVENT`', { ton: 'r', taille: 'mini' });
    s.boite('m2', 335, 96, 280, 52, 'Maintenance manuelle uniquement', 'Pas d’inventaire parc, pas d’éditeur YAML, pas de catalogue paquets N3 (`2BP01`)', { ton: 'p', taille: 'mini' });
    s.boite('m3', 335, 160, 280, 52, 'MCO & Incidents non outillés', 'Pas d’ordonnanceur cron, pas de triage runbooks `I-01..I-12`, pas de suivi 3-2-1/secrets', { ton: 'p', taille: 'mini' });
    s.boite('m4', 335, 224, 280, 54, 'Observabilité aveugle en UI', 'Pas de cockpit 29 métriques, pas de sondes SLO `OBS-04`, pas de comparateur baselines PG 17', { ton: 'r', taille: 'mini' });
    return s;
  },

  // Figure 4 · Chapitre 4 — Les 5 surfaces de divergence pendant la séparation
  'surfaces-divergence-coupure': () => {
    const s = new Scene(627, 298);
    s.boite('j1', 0, 0, 148, 298, 'Jambe 1 autonome', '`public` · Moteur `M_ #1` · Apps clientes DSI · En attente', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('j2', 479, 0, 148, 298, 'Jambe 2 autonome', '`"Program"` + `"Operations"` · Moteur `M_ #2` · Suite Ops active', { ton: 'f', plein: true, taille: 'mini' });

    s.boite('d1', 176, 6, 275, 48, '1 · Identités & SSO (`SY_users` / `SY_credentials`)', 'Risque ÉLEVÉ : doublons d’emails ou UUIDs différents · À réconcilier avant fusion', { ton: 'r', taille: 'mini' });
    s.boite('d2', 176, 66, 275, 48, '2 · Données financières `F_` (`:3440`)', 'Risque NUL : Financement détaché de J2 (Option 3A, zéro `j2::`)', { ton: 'g', taille: 'mini' });
    s.boite('d3', 176, 126, 275, 48, '3 · Routes `N0`–`N2`, CHUB & `M_interfaces`', 'Risque MODÉRÉ : arbitrage bus unique vs fédéré et interface active `/forecast`', { ton: 'p', taille: 'mini' });
    s.boite('d4', 176, 186, 275, 48, '4 · Versions `M_` / `F_` & `REG_parameters`', 'Risque MODÉRÉ : aligner `@rjs/moteur-site`, formules et textes `RJSF TM`', { ton: 'p', taille: 'mini' });
    s.boite('d5', 176, 246, 275, 48, '5 · Rôles RBAC, signatures & `M_app_groups`', 'Risque FAIBLE : préserver les signatures N3 et la matrice 4 rôles par jambe', { ton: 'b', taille: 'mini' });

    for (const [id, y] of [['d1', 0.10], ['d2', 0.30], ['d3', 0.50], ['d4', 0.70], ['d5', 0.90]]) {
      s.fleche('j1', id, { par: `d${y} g`, double: true, ton: id === 'd2' ? 'g' : id === 'd1' ? 'r' : 'p' });
      s.fleche(id, 'j2', { par: `d g${y}`, double: true, ton: id === 'd2' ? 'g' : id === 'd1' ? 'r' : 'p' });
    }
    return s;
  },

  // Figure 5 · Chapitre 5 — Les 4 modes de raccrochage envisageables (à arbitrer à maturité)
  'quatre-modes-raccrochage': () => {
    const s = new Scene(627, 292);
    s.zone(0, 0, 304, 138, 'Mode A · Mono-instance PG 17 (Standard `DE-01`)', { ton: 'm' });
    s.boite('ma', 12, 30, 280, 96, 'Mode nominal `bi-jambe` · 4/4 upstreams', '`:3410` J1 + `:3420` J2 + `:3430` 2IAM + `:3440` `F_` · SSO zéro-secret · 5 schémas PG 17 · `F_` détaché de J2', { ton: 'b', taille: 'mini' });

    s.zone(323, 0, 304, 138, 'Mode B · Sharding physique (`SOCLE_PG_URL_EXP`)', { ton: 'f' });
    s.boite('mb', 335, 30, 280, 96, '1 Bus CHUB · 2 Serveurs PG 17 distincts', 'PG #1 porte Jambe 1 + `F_` ; PG #2 porte `"Program"` + `"Operations"` · Isolation CPU/RAM/IOPS totale · Idéal forte charge d’observabilité', { ton: 'b', taille: 'mini' });

    s.zone(0, 154, 304, 138, 'Mode C · Plateforme nue DSI (Jambe 1 neuve)', { ton: 'g' });
    s.boite('mc', 12, 184, 280, 96, 'Raccrochage sur Jambe 1 vierge (`0` historique)', 'Jambe 1 neuve sans données à fusionner · Copie directe des comptes admin J2 → J1 sans conflit d’email · Scénario produit DSI le plus propre', { ton: 'g', taille: 'mini' });

    s.zone(323, 154, 304, 138, 'Mode D · Fédération multi-instances (OIDC DSI)', { ton: 'v' });
    s.boite('md', 335, 184, 280, 96, 'Jambe 2 reste un serveur autonome dédié', 'Pilote 1 ou N Jambes 1 clientes distantes via `CHUB` / `RJSF-OPS-EVENT` et SSO OIDC/Keycloak DSI · Idéal parc DSI multi-sites', { ton: 'p', taille: 'mini' });
    return s;
  },

  // Figure 6 · Chapitre 6 — Séquence non destructive de raccrochage en 7 étapes
  'sequence-raccrochage-7-etapes': () => {
    const s = new Scene(627, 232);
    s.boite('e1', 0, 0, 146, 76, '1 · Gel & 3-2-1', 'Arrêt écritures · dumps `.dump` + SHA-256 des 2 jambes', { ton: 'p', taille: 'mini' });
    s.boite('e2', 160, 0, 146, 76, '2 · Alignement', 'Même version `M_`, `F_`, `REG_*` et textes `RJSF TM`', { ton: 'b', taille: 'mini' });
    s.boite('e3', 320, 0, 146, 76, '3 · Socle Jambe 1', 'Installer ou vérifier `public` (`76` FK, 0 app si nu)', { ton: 'm', taille: 'mini' });
    s.boite('e4', 480, 0, 147, 76, '4 · Identités SSO', 'Réconcilier `SY_users` (UUIDs) · purger secrets dans `Program`', { ton: 'r', taille: 'mini' });

    s.boite('e5', 0, 108, 198, 76, '5 · Pivots `:3430` & `:3440`', 'Détachement `F_` J2 + `base:installer:{2iam,financement}`', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('e6', 214, 108, 198, 76, '6 · Fichier JSON serveur', 'Éditer `plateforme-topologie.json` (mode & capacités) + redémarrer', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('e7', 428, 108, 199, 76, '7 · Certification 5 schémas', '`/healthz` 4/4 · `F_VIEW_integrity = 0` · `2M_VIEW_integrite = 0`', { ton: 'g', plein: true, taille: 'mini' });

    s.boite('ret', 0, 198, 627, 32, 'Retour vérifié vers l’architecture bi-jambe cible `RJSF-DE-01` — 100 % de l’historique Jambe 2 et `F_` préservé', '', { ton: 'v', taille: 'mini' });

    s.fleche('e1', 'e2', { par: 'd g', ton: 'p' });
    s.fleche('e2', 'e3', { par: 'd g', ton: 'm' });
    s.fleche('e3', 'e4', { par: 'd g', ton: 'r' });
    s.fleche('e4', 'e5', { par: 'b h0.85', ton: 'f', tirets: true });
    s.fleche('e5', 'e6', { par: 'd g', ton: 'o' });
    s.fleche('e6', 'e7', { par: 'd g', ton: 'g' });
    s.fleche('e7', 'ret', { par: 'b h0.84', ton: 'v' });
    return s;
  },
});
