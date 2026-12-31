// Schémas du Dossier d'architecture de la plateforme (RJSF-DA-01).
// Chaque scène fait exactement 627 px de large (166 mm imprimés) et respecte les contrôles géométriques de construire.mjs.
import { Scene } from '../outils/scene.mjs';
import { Iso } from '../outils/iso.mjs';

/** Couverture isométrique de la plateforme complète : les 6 strates S1 à S6. */
export function plateformeEclatee({ clair = false, avant = null } = {}) {
  const L = clair ? 390 : 794;
  const d = new Iso(L, clair ? 400 : 640, { ox: clair ? 142 : 244, oy: clair ? 232 : 356, echelle: clair ? 0.50 : 0.88 });
  const f = clair ? 0.50 : 0.88;
  const vif = (nom) => !avant || avant.includes(nom);
  const fil = clair ? 'rgba(30,27,75,' : 'rgba(255,255,255,';
  const pale = ['rgba(255,255,255,.72)', 'rgba(255,255,255,.52)', 'rgba(255,255,255,.38)', `${fil}.22)`];
  const ton = (nom, t) => (vif(nom) ? t : pale);
  const encre = (nom, o) => (vif(nom) ? `rgba(255,255,255,${o})` : `${fil}.28)`);

  // S1 : Socle PostgreSQL 17 — deux blocs moteurs séparés (M_ et F_).
  d.volume(-16, -16, -54, 352, 204, 16, ton('s1', ['#312e81', '#1e1b4b', '#17153b', '#6366f1']), { epais: 1 });
  d.volume(0, 0, -24, 198, 172, 52, ton('s1', ['#8fb0fa', '#4a74dd', '#3458bd', '#dbeafe']), { epais: 1 });
  d.texte('gauche', 99, 172, 2, 'M_ (public)', { taille: 17 * f, graisse: 700, couleur: encre('s1', 0.96) });
  d.volume(212, 0, -24, 108, 172, 52, ton('s1', ['#8fd5cb', '#2a9d8f', '#1f7f74', '#d8f3ee']), { epais: 1 });
  d.texte('gauche', 266, 172, 2, 'F_ (Fin.)', { taille: 16 * f, graisse: 700, couleur: encre('s1', 0.96) });

  // S2–S3 : Enveloppes JS + Couches N0 -> N3.
  d.volume(0, 8, 62, 320, 156, 46, ton('s3', ['#a5b4fc', '#6366f1', '#4f46e5', '#e0e7ff']), { epais: 1 });
  d.texte('gauche', 160, 164, 85, 'm_shell · f_ · Modules N0 → N3', { taille: 15.5 * f, graisse: 700, couleur: encre('s3', 0.96) });

  // S4 : Goulet CHUB (collier étroit centré).
  d.volume(48, 28, 146, 224, 116, 42, ton('s4', ['#fdba74', '#ea580c', '#c2410c', '#ffedd5']), { epais: 1 });
  d.texte('gauche', 160, 144, 167, 'CHUB · 320 demandes', { taille: 16.5 * f, graisse: 700, couleur: encre('s4', 0.98) });

  // S5 : Coquille neutre /forecast + Zone Tampon.
  d.volume(16, 14, 226, 288, 144, 34, ton('s5', ['#c4b5fd', '#7c3aed', '#6d28d9', '#ede9fe']), { epais: 1 });
  d.texte('gauche', 160, 158, 243, 'Coquille /forecast · Tampon', { taille: 15 * f, graisse: 700, couleur: encre('s5', 0.96) });

  // S6 : 3 Applications N3.
  const apps = ['MPV', 'Famille', 'Financ.'];
  const l = 320 / apps.length;
  apps.forEach((nom, i) => {
    d.volume(i * l + 4, 10, 294, l - 8, 152, 36, ton('s6', ['#e0e7ff', '#4338ca', '#312e81', '#ffffff']), { epais: 1 });
    d.texte('gauche', i * l + l / 2, 162, 312, nom, { taille: 15.5 * f, graisse: 700, couleur: encre('s6', 0.96) });
  });

  // Liaisons verticales entre strates.
  const cable = clair ? 'rgba(67,56,202,.55)' : 'rgba(255,255,255,.55)';
  for (const x of [96, 224]) {
    d.trait([[x, 86, 28], [x, 86, 62]], cable, { epais: 1.2 });
    d.trait([[x, 86, 108], [x, 86, 146]], cable, { epais: 1.2 });
    d.trait([[x, 86, 188], [x, 86, 226]], cable, { epais: 1.2 });
    d.trait([[x, 86, 260], [x, 86, 294]], cable, { epais: 1.2 });
  }

  if (!clair) {
    const legendes = [
      { pt: [316, 86, 312], y: 66, titre: 'S6 · Applications N3', sous: 'MPV, Budget Famille, Financement + 5 AA' },
      { pt: [304, 86, 243], y: 154, titre: 'S5 · Habitacle & Tampon', sous: 'Coquille /forecast et Frontière #1' },
      { pt: [272, 86, 167], y: 244, titre: 'S4 · Goulet CHUB', sous: '3 transports, 320 demandes, 0 fuite' },
      { pt: [320, 86, 85], y: 344, titre: 'S2–S3 · Serveur N0 → N3', sous: 'Enveloppes JS, relais N2 et signatures' },
      { pt: [320, 86, 2], y: 448, titre: 'S1 · Cœur PostgreSQL 17', sous: 'Moteur M_ (public) & Moteur F_ (Financement)' },
    ];
    for (const lg of legendes) d.legende(lg.pt, 540, lg.y, lg.titre, lg.sous, { taille: 12.2 });
  }
  return d.html({ style: 'margin:0;' });
}

export default () => ({
  'architecture-six-couches': () => {
    const s = new Scene(627, 376);
    s.boite('s6', 0, 0, 445, 48, 'S6 · Interfaces actives (Angular 22 · PWA)', 'Mon projet de vie · Budget Famille · Financement · 5 espaces autonomes', { ton: 'v' });
    s.boite('s5', 0, 64, 445, 48, 'S5 · Coquille neutre `/forecast` & Zone Tampon', 'Sélection en base (`M_interfaces`) · Frontière #1 (`*.relais.ts`) · 0 HTTP en vue', { ton: 'v', plein: true });
    s.boite('s4', 44, 128, 357, 48, 'S4 · Goulet unique CHUB (320 demandes · 3 transports)', '`POST /api/chub/demande` · `GET /api/chub/flux` · `POST /api/chub/telecharger`', { ton: 'o', plein: true });
    s.boite('s3', 0, 192, 445, 48, 'S3 · Modules serveur N0 → N3 (14 modules)', 'Socle N0 · Noyau N1 · Middlewares N2 (dont relais Financement) · Applications N3', { ton: 'n' });
    s.boite('s2', 0, 256, 445, 48, 'S2 · Enveloppes JS Moteur (`m_shell` & `f_`)', 'Pistons `M_EXT_*` (27) et `F_EXT_*` · 0 calcul métier en JavaScript', { ton: 'm' });
    s.boite('s1m', 0, 320, 252, 56, 'S1 · Moteur `M_` (schéma `public`)', '128 tables · 84 `PROC_*` · 16 triggers', { ton: 'm', plein: true, forme: 'base' });
    s.boite('s1f', 268, 320, 177, 56, 'S1 · Moteur `F_` (`Financement`)', 'Enveloppes · 14 indicateurs', { ton: 'f', plein: true, forme: 'base' });

    s.fleche('s6', 's5', { par: 'b h', double: true, ton: 'v' });
    s.fleche('s5', 's4', { par: 'b h', double: true, ton: 'o' });
    s.fleche('s4', 's3', { par: 'b h', double: true, ton: 'o' });
    s.fleche('s3', 's2', { par: 'b h', double: true, ton: 'm' });
    s.fleche('s2', 's1m', { par: 'b0.28 h', double: true, ton: 'm' });
    s.fleche('s2', 's1f', { par: 'b0.8 h', double: true, ton: 'f' });

    s.zone(464, 0, 163, 112, 'Habitacle', { ton: 'v', tirets: true, sous: '100 % OnPush · 0 NgZone · 0 texte en dur' });
    s.zone(464, 128, 163, 48, 'Point de passage', { ton: 'o', tirets: true, sous: 'Routes directes 404' });
    s.zone(464, 192, 163, 184, 'Cœur & Services', { ton: 'm', tirets: true, sous: 'Deux moteurs séparés, zéro code mutualisé, 100 % PostgreSQL 17' });
    return s;
  },

  'bi-moteur-hermetique': () => {
    const s = new Scene(627, 250);
    s.zone(0, 0, 294, 250, 'Moteur du site `M_` (RJSF-MR-01)', { ton: 'm' });
    s.boite('mshell', 14, 38, 266, 46, 'Enveloppe `m_shell` (`m_moteur/api/`)', '76 fichiers JS · 27 pistons `M_EXT_*`', { ton: 'b' });
    s.boite('mgen', 14, 102, 126, 62, 'Moteur Général', 'Organes M1 à M5', { ton: 'm', plein: true });
    s.boite('mfc', 154, 102, 126, 62, 'Moteur Forecast', 'Organes M6 à M9', { ton: 'v', plein: true });
    s.boite('mpg', 14, 182, 266, 54, 'PostgreSQL · schéma `public`', 'Tables `M_*`, `REG_*`, `SY_*` · 16 triggers', { ton: 'm', forme: 'base' });
    s.fleche('mshell', 'mgen', { par: 'b0.25 h', ton: 'm' });
    s.fleche('mshell', 'mfc', { par: 'b0.75 h', ton: 'v' });
    s.fleche('mgen', 'mpg', { par: 'b h0.25', ton: 'm' });
    s.fleche('mfc', 'mpg', { par: 'b h0.75', ton: 'v' });

    s.zone(333, 0, 294, 250, 'Moteur de Financement `F_` (RJSF-MR-02)', { ton: 'f' });
    s.boite('fshell', 347, 38, 266, 46, 'Code `f_` + relais N2 `financement`', '65 fichiers · 11 pistons `F_EXT_*`', { ton: 'b' });
    s.boite('fgen', 347, 102, 126, 62, 'Partie générale', 'Organes F1 à F5', { ton: 'f', plein: true });
    s.boite('ffc', 487, 102, 126, 62, 'Orienté Forecast', 'Organes F6 à F10', { ton: 'v', plein: true });
    s.boite('fpg', 347, 182, 266, 54, 'PostgreSQL · schéma `"Financement"`', 'Tables `F_*` · `F_setting_history`', { ton: 'f', forme: 'base' });
    s.fleche('fshell', 'fgen', { par: 'b0.25 h', ton: 'f' });
    s.fleche('fshell', 'ffc', { par: 'b0.75 h', ton: 'v' });
    s.fleche('fgen', 'fpg', { par: 'b h0.25', ton: 'f' });
    s.fleche('ffc', 'fpg', { par: 'b h0.75', ton: 'v' });

    s.texte(296, 114, 35, '0 lien', { taille: 'mini', align: 'centre', ton: 'r', gras: true, fort: true });
    return s;
  },

  'couches-n0-n3-dependances': () => {
    const s = new Scene(627, 294);
    s.zone(0, 0, 422, 68, 'Niveau N3 · Applications souveraines (signent leurs appels)', { ton: 'v' });
    s.boite('mpv', 12, 26, 124, 34, 'Mon projet de vie', '91 routes', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('fam', 148, 26, 124, 34, 'Budget Famille', '72 routes', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('finapp', 284, 26, 124, 34, 'Financement', '12 routes', { ton: 'v', plein: true, taille: 'mini' });

    s.zone(0, 88, 422, 64, 'Niveau N2 · Middlewares métier & transverses (services)', { ton: 'm' });
    s.boite('mw1', 12, 112, 92, 32, 'Budget', 'MB_*', { ton: 'b', taille: 'mini' });
    s.boite('mw2', 114, 112, 92, 32, 'Patrimoine', 'PT_*', { ton: 'b', taille: 'mini' });
    s.boite('mw3', 216, 112, 92, 32, 'Relais Fin.', 'F_ / FN_*', { ton: 'f', taille: 'mini' });
    s.boite('mw4', 318, 112, 92, 32, 'Cycle / Cal.', 'CL_* / Nav', { ton: 'b', taille: 'mini' });

    s.boite('n1', 0, 172, 422, 44, 'Niveau N1 · Noyau Projets & Tâches (`core`)', 'Objets génériques `MP_core_projects`, `MP_tasks` · sans logique financière', { ton: 'n' });
    s.boite('n0', 0, 236, 422, 50, 'Niveau N0 · Socle transverse (`users`, `administration`, `object-management`)', 'Identité, sessions, RBAC, réglages `REG_*`, inspecteur OM', { ton: 'p' });

    s.fleche('mpv', 'mw1', { par: 'b h', ton: 'v' });
    s.fleche('fam', 'mw2', { par: 'b h', ton: 'v' });
    s.fleche('finapp', 'mw3', { par: 'b h', ton: 'f' });
    s.fleche('mw1', 'n1', { par: 'b h0.15', ton: 'm' });
    s.fleche('mw2', 'n1', { par: 'b h0.38', ton: 'm' });
    s.fleche('mw3', 'n1', { par: 'b h0.62', ton: 'f' });
    s.fleche('mw4', 'n1', { par: 'b h0.85', ton: 'm' });
    s.fleche('n1', 'n0', { par: 'b h', ton: 'p' });

    s.zone(442, 0, 185, 152, 'Verrous hors modules', { ton: 'p', tirets: true });
    s.boite('sig', 454, 34, 161, 46, '`M_app_signatures`', 'Signature N3 + profils `M_app_module_params`', { ton: 'b', taille: 'mini' });
    s.boite('grp', 454, 94, 161, 46, '`M_app_groups`', 'Autorise les appels N3 ↔ N3 par groupe', { ton: 'b', taille: 'mini' });

    s.zone(442, 172, 185, 114, 'Règle de sens unique', { ton: 'r', tirets: true, sous: 'Un niveau n’importe jamais le dessus (AST + CI).' });
    return s;
  },

  'goulet-chub': () => {
    const s = new Scene(627, 240);
    s.zone(0, 0, 162, 240, 'Clients & Écrans', { ton: 'v' });
    s.boite('cli1', 12, 36, 138, 44, '`ChubClient`', 'Angular (681 fichiers)', { ton: 'b', taille: 'mini' });
    s.boite('cli2', 12, 98, 138, 44, 'Tests & Bancs', '`m_chub_client.mjs`', { ton: 'b', taille: 'mini' });
    s.boite('cli3', 12, 160, 138, 52, 'SDK & OpenAPI', '`chub-openapi.json` (3.1)', { ton: 'b', taille: 'mini' });

    s.zone(202, 0, 224, 240, 'Goulet CHUB · 320 demandes', { ton: 'o' });
    s.boite('t1', 214, 36, 200, 48, '`POST /api/chub/demande`', 'JSON Schema · rate-limit `429`', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('t2', 214, 100, 200, 48, '`GET /api/chub/flux`', 'SSE temps réel (`LISTEN/NOTIFY`)', { ton: 'b', taille: 'mini' });
    s.boite('t3', 214, 164, 200, 48, '`POST /api/chub/telecharger`', 'Exports binaires CSV / ZIP', { ton: 'b', taille: 'mini' });

    s.zone(466, 0, 161, 240, 'Back-office N0 → N3', { ton: 'm' });
    s.boite('bo1', 478, 36, 137, 54, '304 routes modules', 'Résolution catalogue', { ton: 'b', taille: 'mini' });
    s.boite('bo2', 478, 106, 137, 50, '14 routes HTTP', 'Auth, 2FA, flux, santé', { ton: 'b', taille: 'mini' });
    s.boite('bo3', 478, 172, 137, 44, 'Directes `/api/*`', 'Fermées en `404`', { ton: 'r', taille: 'mini' });

    s.fleche('cli1', 't1', { par: 'd g', ton: 'o' });
    s.fleche('cli2', 't2', { par: 'd g', ton: 'o' });
    s.fleche('cli3', 't3', { par: 'd g', ton: 'o' });
    s.fleche('t1', 'bo1', { par: 'd g', ton: 'm' });
    s.fleche('t2', 'bo2', { par: 'd g', ton: 'm' });
    s.fleche('t3', 'bo1', { par: 'd0.5 g0.8', ton: 'm', via: 446 });
    return s;
  },

  'coquille-frontiere-1': () => {
    const s = new Scene(627, 232);
    s.boite('porte', 0, 12, 152, 66, 'Porte `/forecast`', 'Coquille neutre · lit `M_interfaces`', { ton: 'v', plein: true });
    s.zone(184, 0, 260, 232, 'Frontière #1 · Isolation stricte', { ton: 'm', tirets: true });
    s.boite('vue', 198, 32, 232, 48, 'Présentation pure (`@Component`)', '100 % `OnPush` · Signals · RJSF TM', { ton: 'b', taille: 'mini' });
    s.boite('relais', 198, 100, 232, 48, 'Zone Tampon (`*.relais.ts`)', 'Erreurs normalisées · états · zéro calcul', { ton: 'm', taille: 'mini' });
    s.boite('chub', 198, 168, 232, 48, 'Connecteur `ChubClient`', 'Contrat TS (`320` demandes) + file IDB', { ton: 'o', plein: true, taille: 'mini' });

    s.zone(476, 0, 151, 232, 'Chunks paresseux', { ton: 'g' });
    s.boite('c1', 488, 34, 127, 42, 'MPV', 'Routes chargées à la volée', { ton: 'b', taille: 'mini' });
    s.boite('c2', 488, 92, 127, 42, 'Budget Famille', 'Chunk `famille-cadre`', { ton: 'b', taille: 'mini' });
    s.boite('c3', 488, 150, 127, 42, 'Financement', 'Chunk `financer-page`', { ton: 'b', taille: 'mini' });

    s.boite('pwa', 0, 118, 152, 98, 'PWA & Mobile', '`manifest.webmanifest` · `sw.js` statique sûr · 0 cache `/api/*`', { ton: 'g', taille: 'mini' });

    s.fleche('porte', 'vue', { par: 'd g', ton: 'v' });
    s.fleche('vue', 'relais', { par: 'b h', double: true, ton: 'm' });
    s.fleche('relais', 'chub', { par: 'b h', double: true, ton: 'o' });
    s.fleche('vue', 'c1', { par: 'd g', ton: 'g' });
    s.fleche('relais', 'c2', { par: 'd g', ton: 'g' });
    s.fleche('chub', 'c3', { par: 'd g', ton: 'g' });
    return s;
  },

  'cycle-vie-requete': () => {
    const s = new Scene(627, 210);
    s.boite('e1', 0, 14, 108, 60, '1. Geste UI', 'Bouton / modale 2 gestes', { ton: 'v', taille: 'mini' });
    s.boite('e2', 130, 14, 108, 60, '2. Tampon', 'Idempotence `requestKey`', { ton: 'm', taille: 'mini' });
    s.boite('e3', 260, 14, 108, 60, '3. CHUB', 'Auth + RBAC + catalogue', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('e4', 390, 14, 108, 60, '4. N3 → N2', 'Signature + profils N2', { ton: 'm', taille: 'mini' });
    s.boite('e5', 520, 14, 107, 60, '5. OM & SQL', 'Transaction + triggers', { ton: 'f', plein: true, taille: 'mini' });

    s.boite('r1', 390, 128, 237, 62, '6. Recalcul sélectif & Notification', '`planRelecture` (graphe vivant) + `NOTIFY` PostgreSQL', { ton: 'm', taille: 'mini' });
    s.boite('r2', 130, 128, 238, 62, '7. Diffusion temps réel SSE', '`GET /api/chub/flux` prévient tous les onglets ouverts', { ton: 'o', taille: 'mini' });
    s.boite('r3', 0, 128, 108, 62, '8. Écran à jour', 'Signaux rafraîchis', { ton: 'g', plein: true, taille: 'mini' });

    s.fleche('e1', 'e2', { par: 'd g', ton: 'v' });
    s.fleche('e2', 'e3', { par: 'd g', ton: 'o' });
    s.fleche('e3', 'e4', { par: 'd g', ton: 'm' });
    s.fleche('e4', 'e5', { par: 'd g', ton: 'f' });
    s.fleche('e5', 'r1', { par: 'b h0.78', ton: 'm' });
    s.fleche('r1', 'r2', { par: 'g d', ton: 'o' });
    s.fleche('r2', 'r3', { par: 'g d', ton: 'g' });
    return s;
  },

  'securite-exploitation': () => {
    const s = new Scene(627, 238);
    s.zone(0, 0, 300, 238, 'Défense en profondeur (Sécurité)', { ton: 'r' });
    s.boite('sec1', 14, 34, 272, 42, 'Navigateur · CSP nonce par requête', '0 style inline sans nonce · `sw.js` sans `/api/*`', { ton: 'b', taille: 'mini' });
    s.boite('sec2', 14, 88, 272, 42, 'Session · Cookie HttpOnly HMAC-SHA256', '`scrypt` asynchrone · révocation multi-appareils', { ton: 'b', taille: 'mini' });
    s.boite('sec3', 14, 142, 272, 42, 'Autorisations · RBAC & Cloisonnement', 'Matrice 4 rôles · partition par `user_id`', { ton: 'b', taille: 'mini' });
    s.boite('sec4', 14, 192, 272, 34, 'Base · 203 CHECK + 16 triggers `M_transitions`', '', { ton: 'r', plein: true, taille: 'mini' });

    s.zone(327, 0, 300, 238, 'Exploitation & Chaîne CI (PG 17)', { ton: 'g' });
    s.boite('ops1', 341, 34, 272, 42, 'CI GitHub · 12 jobs bloquants sur PG 17', '33 portes · SBOM · corpus PDF · E2E `a11y`', { ton: 'b', taille: 'mini' });
    s.boite('ops2', 341, 88, 272, 42, 'Certification clean-room boîte noire', 'Archive Git · base vierge · boot `required`', { ton: 'b', taille: 'mini' });
    s.boite('ops3', 341, 142, 272, 42, 'Déploiement Mac atomique (`livrer:deployer`)', 'Backup SQL préalable · sonde post-démarrage', { ton: 'b', taille: 'mini' });
    s.boite('ops4', 341, 192, 272, 34, 'Travail de nuit (`nuit.mjs`) & Prometheus', '', { ton: 'g', plein: true, taille: 'mini' });
    return s;
  },
});
