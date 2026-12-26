// Schémas du Guide pratique de développement et paramétrage (RJSF-MD-01).
// Chaque scène fait 627 px de large (166 mm) et respecte les contrôles géométriques automatisés.
import { Scene } from '../outils/scene.mjs';
import { Iso } from '../outils/iso.mjs';

/** Couverture isométrique du Guide pratique : chaîne Code → Paramétrage → Portes CI → Livraison. */
export function atelierEclate({ clair = false, avant = null } = {}) {
  const L = clair ? 390 : 794;
  const d = new Iso(L, clair ? 400 : 640, { ox: clair ? 142 : 244, oy: clair ? 228 : 352, echelle: clair ? 0.50 : 0.88 });
  const f = clair ? 0.50 : 0.88;
  const vif = (nom) => !avant || avant.includes(nom);
  const fil = clair ? 'rgba(69,26,3,' : 'rgba(255,255,255,';
  const pale = ['rgba(255,255,255,.72)', 'rgba(255,255,255,.52)', 'rgba(255,255,255,.38)', `${fil}.22)`];
  const ton = (nom, t) => (vif(nom) ? t : pale);
  const encre = (nom, o) => (vif(nom) ? `rgba(255,255,255,${o})` : `${fil}.28)`);

  // Socle CI & PostgreSQL 17.
  d.volume(-14, -14, -48, 348, 200, 18, ton('ci', ['#78350f', '#451a03', '#2e1102', '#f59e0b']), { epais: 1 });
  d.texte('gauche', 160, 186, -38, 'CI PG 17 · 30 portes', { taille: 15 * f, graisse: 700, couleur: encre('ci', 0.94) });

  // Étage 1 : Paramétrage dynamique (RJSF TM + M_reglages + M_interfaces).
  d.volume(0, 6, 10, 320, 160, 56, ton('param', ['#fcd34d', '#d97706', '#b45309', '#fef3c7']), { epais: 1 });
  d.texte('gauche', 160, 166, 38, 'Paramétrage · RJSF TM · /admin', { taille: 15.5 * f, graisse: 700, couleur: encre('param', 0.96) });

  // Étage 2 : Contrats & Générateurs (CHUB + OpenAPI + app:creer).
  d.volume(12, 16, 108, 296, 140, 54, ton('contrats', ['#fb923c', '#ea580c', '#c2410c', '#ffedd5']), { epais: 1 });
  d.texte('gauche', 160, 156, 135, 'app:creer · CHUB · OpenAPI 3.1', { taille: 15.5 * f, graisse: 700, couleur: encre('contrats', 0.98) });

  // Étage 3 : Nouvelles applications N3 & Écrans conformes.
  const blocs = ['SQL', 'N3', 'Angular'];
  const l = 320 / blocs.length;
  blocs.forEach((nom, i) => {
    d.volume(i * l + 4, 12, 204, l - 8, 148, 52, ton('dev', ['#fde68a', '#b45309', '#92400e', '#fffbeb']), { epais: 1 });
    d.texte('gauche', i * l + l / 2, 160, 230, nom, { taille: 17 * f, graisse: 700, couleur: encre('dev', 0.96) });
  });

  const cable = clair ? 'rgba(180,83,9,.55)' : 'rgba(255,255,255,.58)';
  for (const x of [96, 224]) {
    d.trait([[x, 86, -30], [x, 86, 10]], cable, { epais: 1.2 });
    d.trait([[x, 86, 66], [x, 86, 108]], cable, { epais: 1.2 });
    d.trait([[x, 86, 162], [x, 86, 204]], cable, { epais: 1.2 });
  }

  if (!clair) {
    const legendes = [
      { pt: [316, 86, 230], y: 112, titre: 'Développer', sous: 'SQL PROC_*, module N3 signé, Angular Frontière #1' },
      { pt: [308, 86, 135], y: 222, titre: 'Générer & Contracter', sous: 'Usine app:creer, contrats TS, JSON Schema / OpenAPI' },
      { pt: [320, 86, 38], y: 332, titre: 'Paramétrer sans coder', sous: 'RJSF TM, profils N2 par app, interfaces & groupes N3' },
      { pt: [334, 86, -38], y: 442, titre: 'Certifier & Livrer', sous: '30 portes CI, 1 782 tests, clean-room, déploiement Mac' },
    ];
    for (const lg of legendes) d.legende(lg.pt, 540, lg.y, lg.titre, lg.sous, { taille: 12.2 });
  }
  return d.html({ style: 'margin:0;' });
}

export default () => ({
  'parcours-nouvelle-app-n3': () => {
    const s = new Scene(627, 232);
    s.boite('cmd', 0, 12, 186, 62, '1. `npm run app:creer`', '`--id --libelle --prefix --services`', { ton: 'p', plein: true, taille: 'mini' });
    s.boite('fiche', 220, 12, 186, 62, '2. Fiche d’inscription', '`shared/applications/<id>.json`', { ton: 'm', taille: 'mini' });
    s.boite('gen', 440, 12, 187, 62, '3. Contrats générés', '`chub:contrats` + `textes:site`', { ton: 'o', taille: 'mini' });

    s.zone(0, 102, 627, 130, 'Squelette 100 % conforme produit automatiquement', { ton: 'n' });
    s.boite('sql', 14, 138, 138, 78, 'SQL & États', '`objets/<n>-<id>.sql` + `etats-<id>.mjs`', { ton: 'f', taille: 'mini' });
    s.boite('srv', 166, 138, 140, 78, 'Module N3 signé', '`modules/<id>/{index, demandes,champs}.mjs`', { ton: 'm', taille: 'mini' });
    s.boite('tm', 320, 138, 138, 78, 'Textes RJSF TM', '`contenus/<id>/ textes-du-site.json`', { ton: 'p', taille: 'mini' });
    s.boite('web', 472, 138, 141, 78, 'Angular Frontière #1', '`<id>.application.ts`, `tampon/`, `pages/`', { ton: 'v', taille: 'mini' });

    s.fleche('cmd', 'fiche', { par: 'd g', ton: 'p' });
    s.fleche('fiche', 'gen', { par: 'd g', ton: 'o' });
    s.fleche('cmd', 'sql', { par: 'b0.44 h', ton: 'f' });
    s.fleche('fiche', 'srv', { par: 'b0.12 h', ton: 'm' });
    s.fleche('fiche', 'tm', { par: 'b0.88 h', ton: 'p' });
    s.fleche('gen', 'web', { par: 'b0.55 h', ton: 'v' });
    return s;
  },

  'anatomie-demande-chub': () => {
    const s = new Scene(627, 214);
    s.boite('b1', 0, 16, 142, 62, '1. Procédure SQL', '`PROC_<SEC>_*` + `M_lectures`', { ton: 'm', taille: 'mini' });
    s.boite('b2', 162, 16, 142, 62, '2. Route module', '`modules/<id>/routes.mjs`', { ton: 'n', taille: 'mini' });
    s.boite('b3', 324, 16, 142, 62, '3. Catalogue CHUB', '`chub-catalogue.mjs`', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('b4', 486, 16, 141, 62, '4. Photo contrat', '`contrat -- --maj`', { ton: 'p', taille: 'mini' });

    s.boite('b5', 486, 128, 141, 68, '5. Schémas OpenAPI', '`chub:schemas -- --maj`', { ton: 'p', taille: 'mini' });
    s.boite('b6', 244, 128, 222, 68, '6. Contrat TypeScript', '`chub:contrats -- --maj` (`chub-contrats.gen.ts`)', { ton: 'o', taille: 'mini' });
    s.boite('b7', 0, 128, 224, 68, '7. Zone Tampon Angular', 'Appel typé dans `*.relais.ts` (0 appel dans `@Component`)', { ton: 'v', plein: true, taille: 'mini' });

    s.fleche('b1', 'b2', { par: 'd g', ton: 'm' });
    s.fleche('b2', 'b3', { par: 'd g', ton: 'o' });
    s.fleche('b3', 'b4', { par: 'd g', ton: 'p' });
    s.fleche('b4', 'b5', { par: 'b h', ton: 'p' });
    s.fleche('b5', 'b6', { par: 'g d', ton: 'o' });
    s.fleche('b6', 'b7', { par: 'g d', ton: 'v' });
    return s;
  },

  'flux-parametrage-rjsf': () => {
    const s = new Scene(627, 234);
    s.zone(0, 0, 198, 234, '1. Modules N2 & Profils N3', { ton: 'm' });
    s.boite('p1a', 12, 36, 174, 58, '`/admin/<Module>`', 'Affiche les réglages du module et chaque application servie', { ton: 'b', taille: 'mini' });
    s.boite('p1b', 12, 114, 174, 102, '`REG_parameters` & `M_app_module_params`', 'Effet immédiat sans redéploiement · historique réversible', { ton: 'm', plein: true, taille: 'mini' });
    s.fleche('p1a', 'p1b', { par: 'b h', ton: 'm' });

    s.zone(214, 0, 199, 234, '2. Textes & Seuils RJSF TM', { ton: 'p' });
    s.boite('p2a', 226, 36, 175, 58, '`/reglages/textes` & `/reglages/parametres`', 'Textes, termes, formats, seuils (`seuil.jauges`)', { ton: 'b', taille: 'mini' });
    s.boite('p2b', 226, 114, 175, 102, 'Catalogues JSON & `M_reglages`', 'Propagation sur les 84 pages reliées par la carte (`0` orphelin)', { ton: 'p', plein: true, taille: 'mini' });
    s.fleche('p2a', 'p2b', { par: 'b h', ton: 'p' });

    s.zone(429, 0, 198, 234, '3. Interfaces & Groupes N3', { ton: 'v' });
    s.boite('p3a', 441, 36, 174, 58, '`/admin/interfaces`', 'Choix `id = 1..3`, verrouillage des interfaces inactives', { ton: 'b', taille: 'mini' });
    s.boite('p3b', 441, 114, 174, 102, '`M_interfaces` & `M_app_groups`', 'Pilote `/forecast` et les appels autorisés N3 ↔ N3', { ton: 'v', plein: true, taille: 'mini' });
    s.fleche('p3a', 'p3b', { par: 'b h', ton: 'v' });
    return s;
  },

  'matrice-portes-ci': () => {
    const s = new Scene(627, 240);
    s.boite('m1', 0, 10, 144, 62, '1. Mode & Sécurité', '`mode-pr`, `certifier --securite`, `livrer:version`', { ton: 'p', taille: 'mini' });
    s.boite('m2', 161, 10, 144, 62, '2. Base PG 17', '`base:installer`, `base:verifier`, `base:champs`', { ton: 'm', taille: 'mini' });
    s.boite('m3', 322, 10, 144, 62, '3. 20 Contrôles AST', '`moteur`, `chub`, `calculs`, `textes`, `carte`, `styles`', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('m4', 483, 10, 144, 62, '4. Tests API (3 lots)', '835 tests PG 17 · couverture LCOV fusionnée', { ton: 'm', taille: 'mini' });

    s.boite('m5', 483, 148, 144, 72, '5. Site & Budgets', '`lint`, 947 tests Angular (`84 %+`), `build`, `build:budgets`', { ton: 'v', taille: 'mini' });
    s.boite('m6', 242, 148, 224, 72, '6. E2E Chromium (2 lots)', '`auth`, `ecrans` (20×2), `a11y` (13×2), `chub`, `famille`, `projets`', { ton: 'g', taille: 'mini' });
    s.boite('m7', 0, 148, 224, 72, '7. Clean-room boîte noire', 'Archive Git vierge · migration témoin · boot `required` · attestation SHA-256', { ton: 'g', plein: true, taille: 'mini' });

    s.fleche('m1', 'm2', { par: 'd g', ton: 'p' });
    s.fleche('m2', 'm3', { par: 'd g', ton: 'm' });
    s.fleche('m3', 'm4', { par: 'd g', ton: 'o' });
    s.fleche('m4', 'm5', { par: 'b h', ton: 'm' });
    s.fleche('m5', 'm6', { par: 'g d', ton: 'v' });
    s.fleche('m6', 'm7', { par: 'g d', ton: 'g' });
    return s;
  },

  'rituel-livraison': () => {
    const s = new Scene(627, 118);
    s.boite('l1', 0, 18, 110, 82, '1. Branche', 'Dédiée au lot (`socle/` ou `app/`)', { ton: 'n', taille: 'mini' });
    s.boite('l2', 129, 18, 110, 82, '2. Local 100 %', 'Portes + `lint` + `test:web` + `build` + `test`', { ton: 'p', taille: 'mini' });
    s.boite('l3', 258, 18, 110, 82, '3. PR & CI', '11/11 checks verts sur PG 17', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('l4', 387, 18, 110, 82, '4. Fusion', '`squash` sur `main` + `pull --ff-only`', { ton: 'm', taille: 'mini' });
    s.boite('l5', 516, 18, 111, 82, '5. Déploiement', '`livrer:deployer` + sonde santé & SQL', { ton: 'g', plein: true, taille: 'mini' });

    s.fleche('l1', 'l2', { par: 'd g', ton: 'n' });
    s.fleche('l2', 'l3', { par: 'd g', ton: 'p' });
    s.fleche('l3', 'l4', { par: 'd g', ton: 'o' });
    s.fleche('l4', 'l5', { par: 'd g', ton: 'g' });
    return s;
  },
});
