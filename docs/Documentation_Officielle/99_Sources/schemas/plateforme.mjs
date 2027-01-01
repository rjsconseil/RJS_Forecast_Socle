// Schémas de l'architecture de la plateforme (RJSF-DA-01). Chaque scène fait 627 px de large au plus (166 mm imprimés).
import { Scene } from '../outils/scene.mjs';

export default () => ({
  'six-couches': () => {
    const s = new Scene(627, 360);
    s.boite('s6', 0, 0, 445, 46, 'Applications', 'Les écrans, chargés à la demande', { ton: 'v' });
    s.boite('s5', 0, 62, 445, 46, 'Coquille du site', 'Choisit l’interface active · relais entre écrans et CHUB', { ton: 'v', plein: true });
    s.boite('s4', 44, 124, 357, 46, 'CHUB', 'Le passage unique : 564 demandes, trois adresses', { ton: 'o', plein: true });
    s.boite('s3', 0, 186, 445, 46, 'Modules N0 à N3', 'Socle, noyau, services, applications', { ton: 'n' });
    s.boite('s2', 0, 248, 445, 46, 'm_shell', 'Le code du moteur du site : mémoire, écriture, lecture', { ton: 'm' });
    s.boite('s1m', 0, 310, 252, 50, 'Moteur du site', 'Tables et calculs', { ton: 'm', plein: true, forme: 'base' });
    s.boite('s1f', 268, 310, 177, 50, 'Moteur de Financement', 'Enveloppes', { ton: 'f', plein: true, forme: 'base' });
    s.fleche('s6', 's5', { par: 'b h', double: true, ton: 'v' });
    s.fleche('s5', 's4', { par: 'b h', double: true, ton: 'o' });
    s.fleche('s4', 's3', { par: 'b h', double: true, ton: 'o' });
    s.fleche('s3', 's2', { par: 'b h', double: true, ton: 'm' });
    s.fleche('s2', 's1m', { par: 'b0.28 h', double: true, ton: 'm' });
    s.fleche('s2', 's1f', { par: 'b0.8 h', double: true, ton: 'f' });
    s.zone(464, 0, 163, 108, 'Navigateur', { ton: 'v', tirets: true, sous: 'Affiche, ne calcule pas' });
    s.zone(464, 124, 163, 46, 'Contrôle', { ton: 'o', tirets: true, sous: 'Qui, quoi, combien' });
    s.zone(464, 186, 163, 108, 'Serveur', { ton: 'n', tirets: true, sous: 'Assemble et protège, ne calcule pas' });
    s.zone(464, 310, 163, 50, 'PostgreSQL 17', { ton: 'm', tirets: true, sous: 'Calcule et garde' });
    return s;
  },

  'plateforme-en-service': () => {
    const s = new Scene(627, 372);
    s.boite('nav', 214, 0, 199, 36, 'Navigateur', '', { ton: 'b' });
    s.boite('fac', 114, 64, 399, 46, 'Façade', 'Choisit le CHUB, puis le service · 4300 ou 3400', { ton: 'o', plein: true });
    s.zone(0, 146, 310, 122, 'Des CHUB, côte à côte', { ton: 'm', tirets: true });
    s.boite('chub', 12, 178, 138, 78, 'CHUB principal', '3410 · Vie, Famille, Financement', { ton: 'm', plein: true });
    s.boite('chubn', 160, 178, 138, 78, 'CHUB ajoutés', 'Un port, un lot et une pile chacun', { ton: 'm' });
    s.zone(326, 146, 301, 122, 'Services communs', { ton: 'n', tirets: true });
    s.boite('j2', 338, 178, 132, 78, 'Jambe 2', '3420 · Programme, Exploitation, Forge', { ton: 'n' });
    s.boite('ia', 480, 178, 135, 34, 'Moteur 2IAM', '3430', { ton: 'v', taille: 'mini' });
    s.boite('fin', 480, 222, 135, 34, 'Moteur Financement', '3440, un par CHUB', { ton: 'f', taille: 'mini' });
    s.boite('bd', 0, 312, 627, 60, 'PostgreSQL 17', '`public` · `Financement` · `chub_…` · `Program` · `Operations` · `2IAM`', { ton: 'm', forme: 'base' });
    s.fleche('nav', 'fac', { par: 'b h', double: true, ton: 'o' });
    s.fleche('fac', 'chub', { par: 'b0.1 h', ton: 'm' });
    s.fleche('fac', 'chubn', { par: 'b0.3 h', ton: 'm' });
    s.fleche('fac', 'j2', { par: 'b0.7 h', ton: 'n' });
    s.fleche('fac', 'ia', { par: 'b0.95 h', ton: 'v' });
    s.fleche('chub', 'bd', { par: 'b h0.129', double: true, ton: 'm' });
    s.fleche('chubn', 'bd', { par: 'b h0.365', double: true, ton: 'm' });
    s.fleche('j2', 'bd', { par: 'b h0.644', double: true, ton: 'n' });
    s.fleche('fin', 'bd', { par: 'b h0.873', double: true, ton: 'f' });
    return s;
  },

  'trois-moteurs': () => {
    const s = new Scene(627, 236);
    const bloc = (x, ton, nom, general, metier, base, code) => {
      s.zone(x, 0, 197, 236, nom, { ton });
      s.boite(`${ton}g`, x + 12, 36, 173, 42, 'Partie générale', general, { ton, plein: true });
      s.boite(`${ton}m`, x + 12, 90, 173, 42, 'Partie spécialisée', metier, { ton: 'b' });
      s.boite(`${ton}p`, x + 12, 144, 173, 28, code, '', { ton: 'b', taille: 'mini' });
      s.boite(`${ton}b`, x + 12, 184, 173, 42, base, '', { ton, forme: 'base' });
    };
    bloc(0, 'm', 'Moteur du site', 'M1 à M5', 'M6 à M9 · prévision', 'Schéma de son CHUB', 'Prises `M_EXT_*`');
    bloc(215, 'f', 'Moteur de Financement', 'F1 à F5', 'F6 à F10 · enveloppes', 'Schéma `Financement`', 'Prises `F_EXT_*`');
    bloc(430, 'v', 'Moteur 2IAM', '2M1 à 2M5', '2M6 à 2M10 · protocole', 'Schéma `2IAM`', 'Prises `2M_EXT_*`');
    return s;
  },

  niveaux: () => {
    const s = new Scene(627, 270);
    s.zone(0, 0, 422, 66, 'N3 · Applications', { ton: 'v' });
    s.boite('a1', 12, 26, 124, 32, 'Mon projet de vie', '', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('a2', 148, 26, 124, 32, 'Budget Famille', '', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('a3', 284, 26, 124, 32, 'Financement', '', { ton: 'v', plein: true, taille: 'mini' });
    s.zone(0, 86, 422, 62, 'N2 · Services', { ton: 'm' });
    ['Budget', 'Patrimoine', 'Financement', 'Cycle, calendrier'].forEach((n, i) => s.boite(`b${i}`, 12 + i * 102, 110, 92, 30, n, '', { ton: i === 2 ? 'f' : 'b', taille: 'mini' }));
    s.boite('n1', 0, 168, 422, 42, 'N1 · Noyau', 'Projets et tâches, sans argent', { ton: 'n' });
    s.boite('n0', 0, 228, 422, 42, 'N0 · Socle', 'Comptes, réglages, inspection', { ton: 'p' });
    s.fleche('a1', 'b0', { par: 'b h', ton: 'v' });
    s.fleche('a2', 'b1', { par: 'b h', ton: 'v' });
    s.fleche('a3', 'b2', { par: 'b h', ton: 'f' });
    s.fleche('b1', 'n1', { par: 'b h0.38', ton: 'm' });
    s.fleche('b2', 'n1', { par: 'b h0.62', ton: 'f' });
    s.fleche('n1', 'n0', { par: 'b h', ton: 'p' });
    s.zone(442, 0, 185, 148, 'Réglé en base', { ton: 'p', tirets: true });
    s.boite('sig', 454, 32, 161, 48, '`M_app_signatures`', 'Qui appelle', { ton: 'b', taille: 'mini' });
    s.boite('grp', 454, 90, 161, 48, '`M_app_groups`', 'Qui peut appeler qui', { ton: 'b', taille: 'mini' });
    s.zone(442, 168, 185, 102, 'Un seul sens', { ton: 'r', tirets: true, sous: 'Un niveau n’appelle jamais le dessus. Le registre le refuse au démarrage.' });
    return s;
  },

  'goulet-chub': () => {
    const s = new Scene(627, 222);
    s.zone(0, 0, 150, 222, 'Qui demande', { ton: 'v' });
    s.boite('c1', 12, 34, 126, 46, 'Le site', '`ChubClient`', { ton: 'b', taille: 'mini' });
    s.boite('c2', 12, 94, 126, 46, 'Un programme', 'Client `forecast-chub-sdk`', { ton: 'b', taille: 'mini' });
    s.boite('c3', 12, 154, 126, 46, 'Une IA', 'Par le moteur 2IAM', { ton: 'b', taille: 'mini' });
    s.boite('fac', 186, 34, 76, 166, 'Façade', 'Quel CHUB ?', { ton: 'o' });
    s.zone(298, 0, 164, 222, 'Bus CHUB', { ton: 'o' });
    s.boite('b1', 310, 34, 140, 46, 'Qui ?', 'Session, droits, débit', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('b2', 310, 94, 140, 46, 'Quoi ?', 'Catalogue, schéma', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('b3', 310, 154, 140, 46, 'Déjà fait ?', 'Clé et version', { ton: 'o', plein: true, taille: 'mini' });
    s.boite('mod', 498, 34, 129, 106, 'Module', 'N0 à N3, dans une transaction', { ton: 'm' });
    s.boite('dir', 498, 154, 129, 46, 'Routes directes', 'Fermées : 404', { ton: 'r', taille: 'mini' });
    s.fleche('c1', 'fac', { par: 'd g0.139', ton: 'o' });
    s.fleche('c2', 'fac', { par: 'd g0.5', ton: 'o' });
    s.fleche('c3', 'fac', { par: 'd g0.861', ton: 'o' });
    s.fleche('fac', 'b1', { par: 'd0.139 g', ton: 'o' });
    s.fleche('b1', 'b2', { par: 'b h', ton: 'o' });
    s.fleche('b2', 'b3', { par: 'b h', ton: 'o' });
    s.fleche('b3', 'mod', { par: 'd g', ton: 'm' });
    return s;
  },

  'vie-d-une-demande': () => {
    const s = new Scene(627, 196);
    const h = (n, x, t, u, o) => s.boite(n, x, 0, 112, 62, t, u, { taille: 'mini', ...o });
    h('e1', 0, '1. Le geste', 'Un bouton', { ton: 'v' });
    h('e2', 129, '2. Le relais', 'Pose la clé', { ton: 'v' });
    h('e3', 258, '3. CHUB', 'Contrôle', { ton: 'o', plein: true });
    h('e4', 387, '4. Le module', 'Vérifie la règle', { ton: 'n' });
    h('e5', 515, '5. La base', 'Écrit, d’un bloc', { ton: 'm', plein: true });
    s.boite('r1', 387, 124, 240, 62, '6. Relecture ciblée', 'Seuls les résultats touchés, puis une annonce', { ton: 'm', taille: 'mini' });
    s.boite('r2', 129, 124, 241, 62, '7. Le flux en direct', 'Prévient tous les onglets, sur toutes les répliques', { ton: 'o', taille: 'mini' });
    s.boite('r3', 0, 124, 112, 62, '8. L’écran', 'À jour', { ton: 'g', plein: true, taille: 'mini' });
    for (const [a, b, ton] of [['e1', 'e2', 'v'], ['e2', 'e3', 'o'], ['e3', 'e4', 'n'], ['e4', 'e5', 'm']]) s.fleche(a, b, { par: 'd g', ton });
    s.fleche('e5', 'r1', { par: 'b h0.767', ton: 'm' });
    s.fleche('r1', 'r2', { par: 'g d', ton: 'o' });
    s.fleche('r2', 'r3', { par: 'g d', ton: 'g' });
    return s;
  },

  coquille: () => {
    const s = new Scene(627, 216);
    s.boite('porte', 0, 30, 148, 70, '`/forecast`', 'Lit l’interface active en base', { ton: 'v', plein: true });
    s.boite('sw', 0, 130, 148, 70, 'Mode installé', 'File des saisies hors connexion', { ton: 'g' });
    s.zone(184, 0, 250, 216, 'Frontière n° 1', { ton: 'm', tirets: true });
    s.boite('vue', 198, 30, 222, 46, 'Le composant', 'Affiche', { ton: 'b' });
    s.boite('relais', 198, 92, 222, 46, 'Le relais', 'Demande, traduit, met à jour', { ton: 'm' });
    s.boite('cli', 198, 154, 222, 46, '`ChubClient`', 'Seul à connaître CHUB', { ton: 'o', plein: true });
    s.zone(470, 0, 157, 216, 'Chargées à la demande', { ton: 'g' });
    ['Mon projet de vie', 'Budget Famille', 'Financement', 'Outils de la jambe 2'].forEach((n, i) => s.boite(`i${i}`, 482, 30 + i * 46, 133, 34, n, '', { ton: 'b', taille: 'mini' }));
    s.fleche('porte', 'vue', { par: 'd g', ton: 'v' });
    s.fleche('vue', 'relais', { par: 'b h', double: true, ton: 'm' });
    s.fleche('relais', 'cli', { par: 'b h', double: true, ton: 'o' });
    return s;
  },

  'poupees-russes': () => {
    const s = new Scene(627, 300);
    const poupees = [
      ['Plateforme', 'connexion, thème, menu du site', 'n'],
      ['Suite', 'le cadre commun à toutes les applications', 'v'],
      ['Application', 'Programme, Exploitation, Forge', 'm'],
      ['Famille', 'Maintenance, MCO, Supervision…', 'o'],
      ['Outil', 'un écran, par exemple OUT-SUP-01', 'g'],
    ];
    poupees.forEach(([nom, , ton], i) => s.zone(i * 16, i * 32, 400 - i * 32, 300 - i * 44, `${i + 1} · ${nom}`, { ton }));
    s.boite('bloc', 96, 194, 208, 46, '6 · Bloc', 'panneau, tableau, tiroir', { ton: 'b', plein: true });
    poupees.forEach(([nom, role], i) => {
      s.texte(430, 4 + i * 48, 197, nom, { gras: true });
      s.texte(430, 20 + i * 48, 197, role);
    });
    s.texte(430, 244, 197, 'Bloc', { gras: true });
    s.texte(430, 260, 197, 'ce qui s’affiche, sans connaître d’application');
    return s;
  },

  'quatre-barrieres': () => {
    const s = new Scene(627, 150);
    const b = [['Navigateur', 'Jeton de page, même origine', 'v'], ['Connexion', 'Mot de passe, second facteur, session signée', 'o'], ['Serveur', 'Droits, partition du compte, schéma', 'n'], ['Base', 'Clés, contraintes, états autorisés', 'm']];
    b.forEach(([t, u, ton], i) => {
      s.boite(`k${i}`, i * 162, 22, 141, 88, t, u, { ton, plein: i === 3 });
      if (i) s.fleche(`k${i - 1}`, `k${i}`, { par: 'd g', ton });
    });
    s.texte(0, 124, 627, 'Une demande traverse les quatre. Aucune ne suppose que la précédente a bien fait son travail.', { align: 'centre' });
    return s;
  },
});
