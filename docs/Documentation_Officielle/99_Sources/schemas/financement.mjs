// Les schémas du manuel du Moteur de Financement (RJSF-MR-02).
import { Scene } from '../outils/scene.mjs';
import { anatomie, barre, chaine, colonnes, deuxCartographies, frise, machine, marches, organes, questions, sequence, TONS, voiture } from './miroir.mjs';

export default (fiche) => ({
  // ---------- I. Faire connaissance ----------

  'module-puis-moteur': () => {
    const s = new Scene(627, 262);
    s.zone(0, 0, 300, 262, 'Avant : un module qui fait tout', { ton: 'n' });
    s.zone(327, 0, 300, 262, 'Maintenant : un moteur et son relais', { ton: 'f' });
    s.boite('a1', 14, 34, 272, 36, 'Budget, Mon projet de vie, Famille', '', { ton: 'b' });
    s.boite('m1', 14, 102, 272, 74, 'Module Financement', 'ses adresses, ses règles, ses calculs et ses objets, mêlés à ceux du site', { ton: 'o' });
    s.boite('d1', 60, 206, 180, 46, 'La base du site', '', { ton: 'n', forme: 'base' });
    s.fleche('a1', 'm1', { par: 'b h', double: true });
    s.fleche('m1', 'd1', { par: 'b h', double: true });
    s.boite('a2', 341, 34, 272, 36, 'Budget, Mon projet de vie, Famille', '', { ton: 'b' });
    s.boite('m2', 341, 102, 272, 42, 'Module Financement', 'branche le moteur et lui transmet', { ton: 'b' });
    s.boite('f2', 341, 176, 272, 74, 'Moteur de Financement', 'les règles, les gestes et les calculs, dans leur dossier et leur schéma', { ton: 'f', plein: true });
    s.fleche('a2', 'm2', { par: 'b h', double: true });
    s.fleche('m2', 'f2', { par: 'b h', double: true, ton: 'f' });
    return s;
  },

  'place-du-moteur': () => {
    const s = new Scene(627, 332);
    s.boite('ecrans', 0, 0, 627, 34, 'Écrans et applications', 'ce que la personne voit et touche', { ton: 'b' });
    s.boite('chub', 0, 52, 627, 34, 'CHUB', 'la porte unique entre les écrans et le serveur', { ton: 'o' });
    s.zone(0, 104, 627, 86, 'Les modules du site', { ton: 'n' });
    s.boite('apps', 12, 132, 160, 46, 'Applications', 'Mon projet de vie, Famille…', { ton: 'b' });
    s.boite('serv', 190, 132, 150, 46, 'Services', 'Budget, Patrimoine, Cycle…', { ton: 'b' });
    s.zone(372, 124, 249, 208, '', { ton: 'f', tirets: true });
    s.boite('n2', 384, 132, 225, 46, 'Module Financement (N2)', 'le relais', { ton: 'f' });
    s.zone(0, 214, 340, 110, 'Moteur du site', { ton: 'm' });
    s.boite('mshell', 12, 242, 150, 70, 'm_shell', 'le JavaScript qui l’entoure', { ton: 'm' });
    s.boite('mbase', 178, 242, 150, 70, 'Objets `M_`', 'dans PostgreSQL', { ton: 'm', plein: true });
    s.boite('fcode', 384, 214, 225, 44, 'Code `f_`', 'les gestes et leurs règles', { ton: 'f' });
    s.boite('fbase', 384, 278, 225, 44, 'Objets `F_`', 'le schéma `Financement`', { ton: 'f', plein: true });
    s.fleche('ecrans', 'chub', { par: 'b h', double: true });
    s.ligne([[313, 86], [313, 104]], { sans: false, double: true });
    s.fleche('apps', 'mshell', { par: 'b0.85 h0.90667', double: true, ton: 'm' });
    s.fleche('serv', 'n2', { par: 'd g', double: true, ton: 'f' });
    s.fleche('mshell', 'mbase', { par: 'd g', double: true, ton: 'm' });
    s.fleche('n2', 'fcode', { par: 'b h', double: true, ton: 'f' });
    s.fleche('fcode', 'fbase', { par: 'b h', double: true, ton: 'f' });
    return s;
  },

  voiture: () => voiture(fiche.moteur),

  'deux-cartographies': () => deuxCartographies({
    ton: 'f',
    piece: '`F_EXT_3_balances`',
    cas: [
      { titre: 'Cartographie d’usine', programme: ['Un sous-élément réserve', 'sa part : `declared`'], mesure: ['180 € prévus', 'pour une part de 150 €'], verdict: ['100 € à attribuer', 'on suit la décision', 'g'] },
      { titre: 'Cartographie modifiée', programme: ['Un sous-élément réserve', 'son besoin : `covered`'], mesure: ['180 € prévus', 'pour une part de 150 €'], verdict: ['70 € à attribuer', 'on suit le prévu', 'p'] },
    ],
  }),

  'banc-et-voiture': () => {
    const s = new Scene(627, 236);
    s.zone(0, 0, 300, 236, 'Sur un banc : seul', { ton: 'n' });
    s.zone(327, 0, 300, 236, 'Dans une voiture : branché', { ton: 'n' });
    const pieces = [['Les objets', 'Ses tables', 'Ceux du site'], ['Les lectures', 'Ses pistons', 'Celles du site'], ['Les réglages', 'Les siens', 'Ceux du site']];
    s.boite('ma', 14, 34, 272, 48, 'Le Moteur de Financement', 'ses règles et ses gestes', { ton: 'f', plein: true });
    s.boite('mb', 341, 34, 272, 48, 'Le Moteur de Financement', 'les mêmes règles, les mêmes gestes', { ton: 'f', plein: true });
    pieces.forEach(([a, b, c], i) => {
      s.boite(`a${i}`, 14 + i * 93, 122, 86, 52, a, b, { ton: 'f', taille: 'mini' });
      s.boite(`b${i}`, 341 + i * 93, 122, 86, 52, a, c, { ton: 'm', taille: 'mini' });
      s.fleche(`a${i}`, 'ma', { par: `h b${0.158 + i * 0.342}`, ton: 'f' });
      s.fleche(`b${i}`, 'mb', { par: `h b${0.158 + i * 0.342}`, ton: 'o' });
    });
    s.texte(14, 188, 272, 'On lui donne une connexion à PostgreSQL. Il apporte tout le reste.', { align: 'centre' });
    s.texte(341, 188, 272, 'Chaque chose de l’hôte est branchée sur une prise, en orange. Le moteur garde ses règles.', { align: 'centre' });
    return s;
  },

  'deux-couches': () => {
    const s = new Scene(627, 318);
    s.zone(0, 0, 268, 318, 'La couche JavaScript', { ton: 'f', sous: 'deux étages' });
    s.zone(359, 0, 268, 318, 'La base du moteur', { ton: 'f', sous: 'PostgreSQL, préfixe `F_`' });
    s.boite('n2', 12, 44, 244, 88, 'Module Financement (N2)', 'Il appartient au site. Il branche Forecast sur les prises et transmet les demandes des autres modules.', { ton: 'b' });
    s.boite('code', 12, 198, 244, 108, 'Code `f_`', 'Il est livré avec le moteur. Il ouvre, pèse, accorde, facture et arrête, sans connaître son hôte.', { ton: 'f' });
    s.boite('general', 371, 44, 244, 88, 'Partie générale', 'Registre, versions, reçus, réglages et formules d’usine, lectures gardées.', { ton: 'f', plein: true });
    s.boite('forecast', 371, 150, 244, 76, 'Partie orientée Forecast', 'Échéances, enveloppes, parts, dépassements, abandons.', { ton: 'v', plein: true });
    s.boite('programme', 371, 244, 244, 62, 'Son programme', 'réglages et formules changés, règles gardées par enveloppe, deux carnets', { ton: 'p' });
    s.fleche('n2', 'code', { par: 'b h', double: true, ton: 'f', texte: 'prises et leviers' });
    s.fleche('code', 'general', { par: 'd0.18 g0.6', ton: 'f', via: 313, texte: 'demande' });
    s.fleche('forecast', 'code', { par: 'g d0.42', ton: 'v', via: 334, texte: 'chiffres', dy: 14 });
    s.fleche('code', 'programme', { par: 'd0.75 g', ton: 'p', texte: 'règle' });
    return s;
  },

  'carte-organes': () => organes({
    parties: [{ titre: 'Partie générale : le bloc', ton: 'f' }, { titre: 'Orientée Forecast : l’équipement', ton: 'v' }],
    tags: ['base', 'code f_'],
    cartes: [
      { code: 'F1', titre: 'Registre', sens: 'les pièces installées, les listes, les messages et les erreurs', vit: [1, 1] },
      { code: 'F2', titre: 'Stockage', sens: 'les connexions, les transactions, les versions, les reçus', vit: [1, 1] },
      { code: 'F3', titre: 'Objets', sens: 'l’hôte, le chemin d’une écriture, les gardes', vit: [0, 1] },
      { code: 'F4', titre: 'Calculs', sens: 'les réglages, les formules, les lectures gardées', vit: [1, 1] },
      { code: 'F5', titre: 'Services', sens: 'les adresses des leviers, la description, le contrôle', vit: [0, 1] },
      { code: 'F6', titre: 'Temps et flux', sens: 'les mouvements, les répétitions, la période de l’hôte', vit: [1, 1] },
      { code: 'F7', titre: 'Enveloppes', sens: 'l’ouverture, le plafond, le disponible, la santé', vit: [1, 1] },
      { code: 'F8', titre: 'Répartition', sens: 'les parts, les sources, l’avancement, l’étalement', vit: [1, 1] },
      { code: 'F9', titre: 'Décisions', sens: 'les demandes, les dépassements, leur facturation', vit: [1, 1] },
      { code: 'F10', titre: 'Cycle de vie', sens: 'les retours, l’abandon, la reprise, la clôture', vit: [1, 1] },
    ],
  }),

  'anatomie-nom': () => anatomie([
    [{ texte: 'F_', l: 54, ton: 'f', sens: 'appartient à ce moteur', note: 66 }, { texte: 'FUNC_', l: 84, ton: 'p', sens: 'sorte : une fonction', note: 84 }, { texte: 'occurrences', l: 148, ton: 'n', sens: 'ce qu’elle calcule', note: 140 }],
    [{ texte: 'F_', l: 54, ton: 'f', sens: 'appartient à ce moteur', note: 66 }, { texte: 'EXT_', l: 72, ton: 'o', sens: 'un piston de transmission', note: 74 }, { texte: '4_', l: 54, ton: 'v', sens: 'son étage, de 0 à 9', note: 56 }, { texte: 'envelopes', l: 126, ton: 'n', sens: 'ce qu’il transmet', note: 120 }],
    [{ texte: 'F_', l: 54, ton: 'f', sens: 'appartient à ce moteur', note: 66 }, { texte: 'EXT_', l: 72, ton: 'o', sens: 'un piston de transmission', note: 74 }, { texte: 'L_', l: 54, ton: 'v', sens: 'sa famille : un levier', note: 56 }, { texte: 'createEnvelope', l: 182, ton: 'n', sens: 'le geste qu’il actionne', note: 150 }],
  ]),

  frontiere: () => {
    const s = new Scene(627, 254);
    s.zone(0, 0, 214, 254, 'Le Moteur de Financement', { ton: 'f', sous: '`f_moteur/` et son schéma' });
    s.zone(254, 0, 119, 254, 'Les passages', { ton: 'o', place: 'centre' });
    s.zone(413, 0, 214, 254, 'Le site', { ton: 'n', sous: 'son hôte' });
    s.boite('leviers', 14, 50, 186, 50, 'Ses leviers', 'ce qu’on peut lui demander', { ton: 'b' });
    s.boite('prises', 14, 120, 186, 50, 'Ses prises `F_EXT_`', 'ce qu’on peut lui brancher', { ton: 'b' });
    s.boite('interne', 14, 190, 186, 46, 'Ses imports', 'lui-même et Node, rien d’autre', { ton: 'b' });
    s.boite('relais', 266, 50, 95, 120, 'Le relais', 'le module N2, et le pont du côté de la base', { ton: 'o', plein: true });
    s.boite('modules', 427, 50, 186, 50, 'Les autres modules', 'passent par le relais', { ton: 'b' });
    s.boite('donnees', 427, 120, 186, 50, 'Ce que Forecast prête', 'objets, lectures, réglages, cycle', { ton: 'b' });
    s.boite('noms', 427, 190, 186, 46, 'Ses noms', 'jamais `F_` ni `f_`', { ton: 'b' });
    s.fleche('modules', 'relais', { par: 'g d0.208', ton: 'g' });
    s.fleche('relais', 'leviers', { par: 'g0.208 d', ton: 'g' });
    s.fleche('donnees', 'relais', { par: 'g d0.792', ton: 'o' });
    s.fleche('relais', 'prises', { par: 'g0.792 d', ton: 'o' });
    s.fleche('interne', 'noms', { par: 'd g', ton: 'r', tirets: true });
    s.brutDevant('<circle cx="313" cy="213" r="9" fill="#fff" stroke="#b91c1c" stroke-width="1.6"/><path d="M309 209 l8 8 M317 209 l-8 8" stroke="#b91c1c" stroke-width="1.8" stroke-linecap="round"/>');
    s.texte(262, 226, 103, 'aucun autre chemin', { taille: 'mini', align: 'centre', ton: 'r' });
    return s;
  },

  // ---------- II. La base ----------

  'fiche-organe': () => {
    const s = new Scene(627, 268);
    s.zone(0, 0, 268, 268, 'La fiche de F9, « Décisions »', { ton: 'v', sous: '`f_organs/f_decisions.mjs`' });
    const rub = [['requires', 'la répartition, F8'], ['kinds', 'dépassement, demande'], ['lists', 'les états et leurs passages'], ['settings', 'trois réglages'], ['formulas', 'trois formules'], ['pistons, readings', 'deux pistons, une lecture'], ['guards, levers', 'une garde, cinq leviers'], ['messages', 'treize phrases']];
    rub.forEach(([a, b], i) => {
      s.boite(`r${i}`, 10, 44 + i * 27, 248, 23, '', '', { ton: 'b', taille: 'mini', fond: true });
      s.texte(18, 49 + i * 27, 110, `\`${a}\``, { taille: 'mini' }).texte(120, 49 + i * 27, 132, b, { taille: 'mini', align: 'droite' });
    });
    const sorties = [
      ['base', 'La base', 'deux tables, leurs garanties, leurs états', 'f', 0, [1, 2]],
      ['calcul', 'Les calculs', 'des fonctions compilées, une lecture', 'f', 70, [4, 5]],
      ['code', 'Le code', 'les leviers et leurs adresses, la garde', 'f', 140, [6]],
      ['doc', 'La description', 'ce que montre la page Financement', 'g', 210, [7]],
    ];
    sorties.forEach(([n, a, b, ton, y]) => s.boite(n, 372, y, 255, 58, a, b, { ton }));
    sorties.forEach(([n, , , ton, , rs], k) => rs.forEach((r, j) => s.fleche(`r${r}`, n, { par: `d g${rs.length > 1 ? 0.35 + j * 0.3 : 0.5}`, ton, via: 292 + k * 18 + j * 8 })));
    return s;
  },

  'trois-etages': () => marches({
    niveaux: [
      { t: '1. La valeur du profil', s: '`F_setting_values`, au nom du profil', ton: 'p', oui: 'présente', non: 'absente', r: 'Elle l’emporte', rs: 'pour ce profil seul' },
      { t: '2. La valeur pour tous', s: '`F_setting_values`, au nom de `*`', ton: 'p', oui: 'présente', non: 'absente', r: 'Elle s’applique à tous' },
      { t: '3. La valeur d’usine', s: '`F_settings`, livrée avec le moteur', ton: 'f', oui: 'toujours là', r: 'Il y a toujours une réponse' },
    ],
  }),

  'regles-naissance': () => {
    const s = frise({
      h: 204, axe: 60, l2: 627,
      points: [
        { x: 60, t: '25 nov.', s: 'Vélo ouvert', ton: 'f', l: 90 },
        { x: 320, t: '10 janv.', s: 'le réglage change', ton: 'p', l: 110 },
        { x: 410, t: '11 janv.', s: 'Casque ouvert', ton: 'f', l: 78 },
        { x: 530, t: '24 janv.', s: 'fin de période', ton: 'n', l: 90 },
      ],
    });
    s.boite(null, 60, 84, 260, 28, 'Réglage : facturer en fin de période', '', { ton: 'p', taille: 'mini' });
    s.boite(null, 324, 84, 303, 28, 'Réglage : acquis tout de suite', '', { ton: 'p', plein: true, taille: 'mini' });
    s.boite(null, 60, 124, 567, 32, 'L’enveloppe du vélo garde « en fin de période » jusqu’à sa clôture', '', { ton: 'f', taille: 'mini' });
    s.boite(null, 410, 166, 217, 34, 'Celle du casque naît avec « acquis tout de suite »', '', { ton: 'f', taille: 'mini' });
    return s;
  },

  'formule-deux-langages': () => {
    const s = new Scene(627, 230);
    s.boite('f', 150, 0, 327, 44, '`ceiling - reserved - outsideItems`', 'la formule, telle qu’elle est écrite dans la fiche', { ton: 'p' });
    s.boite('arbre', 215, 74, 197, 44, 'Un seul arbre', 'lu une fois, vérifié une fois', { ton: 'f', plein: true });
    s.boite('js', 0, 158, 262, 72, 'Dans le serveur', 'le code `f_` parcourt l’arbre et calcule, pour les exemples et les aperçus', { ton: 'f' });
    s.boite('sql', 365, 158, 262, 72, 'Dans la base', 'l’arbre est traduit en SQL, rangé dans `F_formulas`, puis placé dans les pistons', { ton: 'f' });
    s.fleche('f', 'arbre', { par: 'b h', ton: 'p' });
    s.fleche('arbre', 'js', { par: 'b0.2 h', ton: 'f' });
    s.fleche('arbre', 'sql', { par: 'b0.8 h', ton: 'f' });
    s.fleche('js', 'sql', { par: 'd g', ton: 'g', double: true, texte: 'même résultat' });
    return s;
  },

  precompilateur: () => {
    const s = new Scene(627, 252);
    s.zone(0, 0, 196, 252, 'Le modèle', { ton: 'n', sous: '`F_treatments`' });
    s.texte(12, 44, 176, 'Un piston où les règles sont appelées par leur nom :', { taille: 'petit' });
    s.boite('modele', 10, 84, 176, 58, '`@formula(envelopes…)`', 'devenu un repère numéroté', { ton: 'b', taille: 'mini' });
    s.boite('formules', 226, 0, 175, 46, '`F_formulas`', 'la règle d’usine, en SQL', { ton: 'f' });
    s.boite('reg', 226, 206, 175, 46, '`F_formula_values`', 'la règle changée', { ton: 'p' });
    s.boite('atelier', 226, 84, 175, 58, 'Le précompilateur', '`F_PROC_compile_treatments` met la règle au repère', { ton: 'f', plein: true });
    s.zone(431, 0, 196, 252, 'La fonction prête', { ton: 'f', sous: '`F_EXT_1_…` à `F_EXT_5_…`' });
    s.boite('pret', 441, 84, 176, 58, 'Une fonction ordinaire', 'plus aucun nom à chercher pendant le calcul', { ton: 'b' });
    s.texte(443, 156, 172, 'Son empreinte entre dans celle des lectures : si elle change, leurs résultats sont refaits.', { taille: 'petit', ton: 'f' });
    s.fleche('modele', 'atelier', { par: 'd g' });
    s.fleche('formules', 'atelier', { par: 'b h', ton: 'f' });
    s.fleche('reg', 'atelier', { par: 'h b', ton: 'p', texte: 'si elle existe' });
    s.fleche('atelier', 'pret', { par: 'd g', ton: 'f' });
    return s;
  },

  empreinte: () => {
    const s = new Scene(627, 246);
    s.zone(0, 0, 196, 246, 'Ce qui entre', { ton: 'n' });
    [['e0', 'La version du moteur', '`1.0.0+c9ac…`'], ['e1', 'Le jour', '25 décembre 2026'], ['e2', 'Chaque table lue', 'son compteur, dans `F_versions`'], ['e3', 'Chaque piston employé', 'l’empreinte de sa fonction']].forEach(([n, a, b], i) => s.boite(n, 12, 32 + i * 52, 172, 44, a, b, { ton: i === 3 ? 'f' : 'b', align: 'gauche' }));
    s.boite('emp', 232, 92, 132, 62, 'Empreinte', 'un code court', { ton: 'f', plein: true });
    s.boite('oui', 409, 10, 218, 58, 'La même qu’au dernier calcul', 'on relit les lignes gardées', { ton: 'g' });
    s.boite('garde', 409, 98, 218, 50, '`F_fingerprints`', 'l’empreinte du résultat gardé', { ton: 'f' });
    s.boite('non', 409, 178, 218, 58, 'Différente', 'on refait cette lecture, et elle seule', { ton: 'o' });
    ['e0', 'e1', 'e2', 'e3'].forEach((n, i) => s.fleche(n, 'emp', { par: `d g${0.2 + i * 0.2}`, ton: 'f', via: [206, 212, 212, 206][i] }));
    s.fleche('emp', 'garde', { par: 'd g', ton: 'f', texte: '= ?' });
    s.fleche('garde', 'oui', { par: 'h b', ton: 'g' });
    s.fleche('garde', 'non', { par: 'b h', ton: 'o' });
    return s;
  },

  issues: () => {
    const s = new Scene(627, 236);
    s.texte(0, 0, 170, '**Qui demande, et comment**').texte(212, 0, 190, '**L’empreinte est la même**', { align: 'centre' }).texte(434, 0, 193, '**Elle a changé**', { align: 'centre' });
    const rangs = [
      ['q0', 'Une commande', 'mode `full`', '`reused`', 'le résultat gardé est relu', '`computed`', 'calculé et rendu, pas gardé'],
      ['q1', 'Un écran', 'mode `store`', '`already_stored`', 'le résultat gardé est relu', '`stored`', 'calculé, gardé, puis rendu'],
    ];
    rangs.forEach(([n, a, b, c, d, e, f], i) => {
      const y = 24 + i * 76;
      s.boite(n, 0, y, 170, 58, a, b, { ton: 'b' });
      s.boite(`${n}o`, 212, y, 193, 58, c, d, { ton: 'g' });
      s.boite(`${n}n`, 434, y, 193, 58, e, f, { ton: 'o' });
      s.fleche(n, `${n}o`, { par: 'd g', ton: 'n' });
    });
    s.boite('q2', 0, 176, 170, 58, 'Quelqu’un qui cherche', 'mode `inputs`', { ton: 'b' });
    s.boite('q2o', 212, 176, 415, 58, '`inputs`', 'rien n’est calculé : la liste des tables, des pistons et de leurs compteurs', { ton: 'n' });
    s.fleche('q2', 'q2o', { par: 'd g', ton: 'n' });
    return s;
  },

  garanties: () => {
    const s = new Scene(627, 206);
    s.boite('ligne', 0, 72, 212, 62, '`amountCents: \'bigint>=0\'`', 'une ligne dans la fiche', { ton: 'f', plein: true, taille: 'mini' });
    const c = [['col', 'La colonne', 'un entier de centimes, dans la table', 'b', 0], ['garde', 'La garantie', 'la base refuse un montant négatif', 'm', 74], ['ctl', 'Le contrôle avant l’écriture', 'le serveur l’explique en une phrase', 'g', 148]];
    c.forEach(([n, a, b, ton, y]) => s.boite(n, 300, y, 212, 58, a, b, { ton: n === 'garde' ? 'f' : ton }));
    c.forEach(([n], i) => s.fleche('ligne', n, { par: `d${0.25 + i * 0.25} g`, ton: 'f', via: 256 }));
    s.texte(526, 14, 101, '« 12,5 » n’y entre pas', { taille: 'mini' }).texte(526, 86, 101, '« −30 » est refusé, quoi que dise le code', { taille: 'mini' }).texte(526, 162, 101, '« montant attendu, zéro ou plus »', { taille: 'mini' });
    return s;
  },

  machines: () => {
    const s = machine({
      h: 246,
      etats: [
        { nom: 'p', x: 12, y: 36, l: 122, h: 42, t: 'À valider', s: '`pending`', ton: 'p' },
        { nom: 'w', x: 168, y: 36, l: 122, h: 42, t: 'Chez le financeur', s: '`awaitingFunder`', ton: 'o' },
        { nom: 'a', x: 78, y: 122, l: 146, h: 42, t: 'Accordée', s: '`approved`', ton: 'g', plein: true },
        { nom: 'r', x: 60, y: 196, l: 182, h: 42, t: 'Refusée ou annulée', s: '`refused`, `cancelled`', ton: 'n', plein: true },
        { nom: 'dp', x: 339, y: 36, l: 126, h: 42, t: 'En attente', s: '`pending`', ton: 'p' },
        { nom: 'da', x: 339, y: 122, l: 126, h: 42, t: 'Accordé', s: '`approved`', ton: 'g' },
        { nom: 'db', x: 339, y: 196, l: 126, h: 42, t: 'Facturé', s: '`billed`', ton: 'n', plein: true },
        { nom: 'dr', x: 497, y: 122, l: 122, h: 42, t: 'Refusé, annulé', s: '`refused`, `cancelled`', ton: 'n', plein: true },
      ],
      passages: [
        ['p', 'w', { par: 'd0.3 g0.3' }],
        ['w', 'p', { par: 'g0.72 d0.72', tirets: true }],
        ['p', 'a', { par: 'b0.75 h0.17', ton: 'g' }],
        ['w', 'a', { par: 'b0.25 h0.83', ton: 'g' }],
        ['p', 'r', { par: 'b0.18 g' }],
        ['w', 'r', { par: 'b0.82 d' }],
        ['dp', 'da', { par: 'b h', ton: 'g', texte: 'accorder' }],
        ['da', 'db', { par: 'b h', ton: 'g', texte: 'facturer' }],
        ['dp', 'dr', { par: 'd h', texte: 'refuser' }],
        ['da', 'dr', { par: 'd g' }],
      ],
    });
    s.texte(12, 6, 278, '**Une demande**', { align: 'centre', ton: 'f', taille: 'moyen' }).texte(339, 6, 280, '**Un dépassement**', { align: 'centre', ton: 'f', taille: 'moyen' });
    s.brut('<path d="M313 0 V246" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="3 3"/>');
    s.texte(497, 196, 124, 'Un dépassement accordé peut encore être annulé, tant qu’il n’est pas facturé.', { taille: 'mini' });
    return s;
  },

  'cas-mouvement': () => {
    const s = new Scene(627, 266);
    const rangs = [
      ['Un acompte versé', 'une dépense, réglée', 'Payé, et donc engagé', '200 € de plus dans les deux', 'g'],
      ['Un achat prévu', 'une dépense, pas encore réglée', 'Engagé seulement', '150 € promis, rien de sorti', 'p'],
      ['Une pièce rendue', 'une rentrée sur une dépense', 'Payé en moins', '40 € retirés du payé', 'm'],
      ['Un versement dans une cagnotte', 'une alimentation, réglée', 'Versé', 'compté à part des dépenses', 'v'],
      ['Un achat fait avant l’enveloppe', 'daté d’avant l’attribution', 'Trop tôt', 'montré, mais hors des soldes', 'n'],
    ];
    rangs.forEach(([a, b, c, d, ton], i) => {
      const y = i * 54;
      s.boite(`a${i}`, 0, y, 270, 44, a, b, { ton: 'b' });
      s.boite(`b${i}`, 357, y, 270, 44, c, d, { ton: ton === 'm' ? 'f' : ton });
      s.fleche(`a${i}`, `b${i}`, { par: 'd g', ton: ton === 'm' ? 'f' : ton });
    });
    return s;
  },

  flux: () => {
    const s = new Scene(627, 262);
    s.boite('mvt', 0, 0, 200, 58, 'Mouvements de l’hôte', 'réglés ou prévus', { ton: 'b' });
    s.boite('ser', 427, 0, 200, 58, 'Séries de l’hôte', 'l’atelier, 15 € par mois', { ton: 'b' });
    s.boite('flux', 214, 84, 199, 50, '`F_EXT_2_flows`', 'une seule liste, sans doublon', { ton: 'v', plein: true });
    s.fleche('mvt', 'flux', { par: 'b g', ton: 'v' });
    s.fleche('ser', 'flux', { par: 'b d', ton: 'v' });
    s.brut('<path d="M0 206 H619" stroke="#64748b" stroke-width="1.4"/><path d="M619 202 L627 206 L619 210 Z" fill="#64748b"/><path d="M230 168 V238" stroke="#b91c1c" stroke-width="1.4" stroke-dasharray="4 3"/>');
    s.texte(192, 152, 76, '**aujourd’hui**', { align: 'centre', ton: 'r' });
    const pt = (x, l1, l2, ton, plein, tirets) => {
      s.brut(`<circle cx="${x}" cy="206" r="6" fill="${plein ? TONS[ton].fort : '#fff'}" stroke="${TONS[ton].fort}" stroke-width="1.7" ${tirets ? 'stroke-dasharray="2.6 2"' : ''}/>`);
      s.texte(x - 44, 170, 88, l1, { align: 'centre', ton }).texte(x - 44, 217, 88, l2, { align: 'centre', taille: 'mini' });
    };
    pt(56, '**acompte** 200 €', 'réglé', 'g', true);
    pt(158, '**atelier** 15 €', 'réglé', 'g', true);
    pt(306, '**cadre** 130 €', 'prévu', 'f', false);
    pt(400, '**atelier** 15 €', 'à venir, déduit', 'v', false, true);
    pt(490, '**roues** 150 €', 'prévu', 'f', false);
    pt(580, '**atelier** 15 €', 'à venir, déduit', 'v', false, true);
    s.ligne([[313, 134], [313, 160]], { ton: 'v', sans: false });
    return s;
  },

  'periode-pretee': () => {
    const s = new Scene(627, 244);
    s.boite('q', 128, 0, 371, 42, '« Dans quelle période tombe le 27 décembre ? »', 'le moteur, à travers `F_EXT_T_period`', { ton: 'f', plein: true });
    const c = [
      ['Forecast', 'un cycle ancré sur la paie', '`2026-12`', 'du 25 décembre au 24 janvier', 'le 24 janvier', 'v'],
      ['Un atelier', 'compte au mois', '`2026-12`', 'du 1er au 31 décembre', 'le 31 décembre', 'v'],
      ['Un hôte sans période', 'la prise reste vide', 'rien', '', 'tout de suite', 'n'],
    ];
    c.forEach(([a, b, d, e, f, ton], i) => {
      const x = i * 214;
      s.boite(`h${i}`, x, 78, 199, 44, a, b, { ton: 'b' });
      s.boite(`r${i}`, x, 144, 199, 40, d, e, { ton });
      s.boite(`f${i}`, x, 206, 199, 38, `Facturable ${f}`, '', { ton: 'g' });
      s.fleche('q', `h${i}`, { par: `b${0.12 + i * 0.38} h`, ton: 'f' });
      s.fleche(`h${i}`, `r${i}`, { par: 'b h' });
      s.fleche(`r${i}`, `f${i}`, { par: 'b h', ton: 'g' });
    });
    return s;
  },

  'enveloppe-remplissage': () => {
    const s = barre({
      h: 196, y: 44, haut: 44, max: 600,
      parts: [
        { v: 200, t: 'Payé', s: '200 €', ton: 'g' },
        { v: 280, t: 'Engagé, pas encore payé', s: '280 €', ton: 'p' },
        { v: 120, t: 'Rien de prévu', s: '120 €', ton: 'b' },
      ],
      reperes: [
        { v: 0, t: 'L’argent', align: 'gauche', l: 80 },
        { v: 600, t: 'Plafond : 600 €', s: 'le montant et les dépassements accordés', align: 'droite', l: 200 },
        { v: 200, bas: true, t: 'Reste : 400 €', s: 'plafond moins payé', l: 130, ton: 'g' },
      ],
    });
    s.brut(`<rect x="0" y="146" width="365.75" height="44" fill="${TONS.f.fond}" stroke="${TONS.f.trait}" stroke-width="1.2"/><rect x="365.75" y="146" width="156.75" height="44" fill="${TONS.f.fond}" stroke="${TONS.f.trait}" stroke-width="1.2"/><rect x="522.5" y="146" width="104.5" height="44" fill="#fff" stroke="${TONS.f.fort}" stroke-width="1.4" stroke-dasharray="4 3"/>`);
    s.texte(4, 155, 357, '**Part du cadre**', { align: 'centre', ton: 'f' }).texte(4, 169, 357, '350 €', { align: 'centre', taille: 'mini', ton: 'f' });
    s.texte(370, 155, 148, '**Part des roues**', { align: 'centre', ton: 'f' }).texte(370, 169, 148, '150 €', { align: 'centre', taille: 'mini', ton: 'f' });
    s.texte(526, 155, 97, '**Disponible**', { align: 'centre', ton: 'f' }).texte(526, 169, 97, '100 €', { align: 'centre', taille: 'mini', ton: 'f' });
    s.texte(0, 129, 120, '**Les parts**', {});
    return s;
  },

  'enveloppe-sante': () => questions({
    larg: 276, rep: 250,
    items: [
      { q: 'A-t-elle un montant et une date ?', oui: 'non', r: 'Sans montant attribué', rs: '`unallocated`', rton: 'n', non: 'oui' },
      { q: 'Un dépassement accordé reste-t-il à facturer ?', oui: 'oui', r: 'Dépassement accordé à facturer', rs: '`deficit`', rton: 'r' },
      { q: 'L’engagé dépasse-t-il le plafond ?', oui: 'oui', r: 'Plus engagé que le plafond', rs: '`at-risk`', rton: 'o' },
    ],
    fin: { t: 'Saine', s: '`ok`', ton: 'g' },
  }),

  'part-sous-element': () => {
    const s = new Scene(627, 214);
    const px = 627 / 600;
    const ligne = (y, titre, sous, roues, dispo, ton) => {
      s.texte(0, y, 627, `**${titre}** ${sous}`);
      const [a, b] = [350 * px, roues * px];
      const c = TONS[ton];
      s.brut(`<rect x="0.6" y="${y + 20}" width="${a}" height="44" fill="${TONS.f.fond}" stroke="${TONS.f.trait}" stroke-width="1.2"/><rect x="${a}" y="${y + 20}" width="${b}" height="44" fill="${c.fond}" stroke="${c.fort}" stroke-width="1.4"/><rect x="${a + b}" y="${y + 20}" width="${626.4 - a - b}" height="44" fill="#fff" stroke="${TONS.f.fort}" stroke-width="1.4" stroke-dasharray="4 3"/>`);
      s.texte(4, y + 29, a - 8, '**Le cadre**', { align: 'centre', ton: 'f' }).texte(4, y + 43, a - 8, '350 €', { align: 'centre', taille: 'mini', ton: 'f' });
      s.texte(a + 4, y + 29, b - 8, '**Les roues**', { align: 'centre', ton }).texte(a + 4, y + 43, b - 8, `${roues} €`, { align: 'centre', taille: 'mini', ton });
      s.texte(a + b + 2, y + 29, 622 - a - b, '**Disponible**', { align: 'centre', ton: 'f', taille: 'petit' }).texte(a + b + 2, y + 43, 622 - a - b, `${dispo} €`, { align: 'centre', taille: 'mini', ton: 'f' });
    };
    ligne(0, 'La part déclarée', '(`declared`) : les roues réservent ce que Léa a décidé, 150 €', 150, 100, 'f');
    ligne(92, 'La part couverte', '(`covered`) : elles réservent ce qu’elles vont coûter, 180 €', 180, 70, 'p');
    s.texte(0, 184, 627, 'Rien n’a changé dans la répartition : seule la règle de réserve est différente. Le total reste de 600 €.', { align: 'centre' });
    return s;
  },

  sources: () => {
    const s = new Scene(627, 210);
    s.boite('c', 0, 14, 170, 62, 'Le budget du cycle', 'promet 400 €', { ton: 'b' });
    s.boite('e', 0, 134, 170, 62, 'L’épargne', 'promet 200 €', { ton: 'b' });
    s.boite('env', 238, 64, 150, 82, 'Enveloppe du vélo', '600 €, la somme des deux', { ton: 'f', plein: true });
    s.fleche('c', 'env', { par: 'd h', ton: 'f' });
    s.fleche('e', 'env', { par: 'd b', ton: 'f' });
    s.boite('cc', 456, 14, 171, 62, 'Compte du cycle', 'payé 200 €, reste 200 €', { ton: 'g' });
    s.boite('ee', 456, 134, 171, 62, 'Compte de l’épargne', 'payé 0 €, reste 200 €', { ton: 'g' });
    s.fleche('env', 'cc', { par: 'd0.25 g', ton: 'g' });
    s.fleche('env', 'ee', { par: 'd0.75 g', ton: 'g' });
    return s;
  },

  etalement: () => {
    const s = new Scene(627, 222);
    const [y0, H] = [176, 140];
    const mois = ['déc.', 'janv.', 'févr.', 'mars', 'avr.', 'mai'];
    s.brut(`<path d="M40 ${y0} H627" stroke="#64748b" stroke-width="1.3"/><path d="M40 ${y0 - H} H627" stroke="${TONS.f.fort}" stroke-width="1.3" stroke-dasharray="5 3"/>`);
    s.texte(0, y0 - H - 7, 38, '600 €', { taille: 'mini', align: 'droite' }).texte(0, y0 - 7, 38, '0 €', { taille: 'mini', align: 'droite' });
    mois.forEach((m, i) => {
      const x = 56 + i * 96;
      const h1 = (H / 6) * i;
      const h2 = H / 6;
      const fait = i < 3;
      s.brut(`${i ? `<rect x="${x}" y="${y0 - h1}" width="76" height="${h1}" fill="${TONS.f.fond}" stroke="${TONS.f.trait}" stroke-width="1"/>` : ''}<rect x="${x}" y="${y0 - h1 - h2}" width="76" height="${h2}" fill="${fait ? TONS.f.trait : '#fff'}" stroke="${TONS.f.fort}" stroke-width="1.3" ${fait ? '' : 'stroke-dasharray="4 3"'}/>`);
      s.texte(x, y0 - h1 - h2 / 2 - 7, 76, '+ 100 €', { align: 'centre', taille: 'mini', ton: 'f' });
      s.texte(x - 8, y0 + 6, 92, `**${m}**`, { align: 'centre' });
    });
    s.texte(40, 204, 280, 'Après trois périodes : 300 € affectés.', { taille: 'mini' });
    s.texte(330, 204, 290, 'En pointillé, les périodes à venir.', { taille: 'mini', align: 'droite' });
    s.texte(40, 0, 300, 'Objectif : le plafond de l’enveloppe', { ton: 'f' });
    return s;
  },

  prises: () => {
    const rangs = [
      ['F_EXT_C_host', 'Qui tient les objets ?', 'L’hôte natif, dans sa propre base', 'm'],
      ['F_EXT_C_readings', 'Qui donne les chiffres ?', 'Ses pistons et ses résultats gardés', 'm'],
      ['F_EXT_C_settings', 'Qui tient les réglages ?', 'Ses tables de réglages', 'm'],
      ['F_EXT_C_schema', 'Des champs à ajouter ?', 'Ses champs, sans ajout', 'm'],
      ['F_EXT_C_targets', 'Que sais-tu dire de tes cibles ?', 'Une cible reste un type et un numéro', 'm'],
      ['F_EXT_sql', 'Où sont tes dépenses ?', 'Sa boîte d’entrée', 'o'],
      ['F_EXT_T_period', 'Quelle est la période en cours ?', 'Aucune attente : facturable tout de suite', 'v'],
      ['F_EXT_T_vocabulary', 'Quels sont tes codes ?', 'Les siens', 'v'],
      ['F_EXT_T_messages', 'D’autres phrases ?', 'Ses phrases, en français ou en anglais', 'v'],
      ['F_EXT_T_format', 'Comment écris-tu un montant, une date ?', 'Les formats de la langue choisie', 'v'],
      ['F_EXT_T_error', 'Quelle forme ont tes erreurs ?', 'La sienne, avec un code et des détails', 'v'],
    ];
    const s = new Scene(627, 24 + rangs.length * 34);
    s.texte(0, 0, 170, '**La prise**').texte(186, 0, 210, '**Ce qu’elle demande à l’hôte**').texte(412, 0, 215, '**Si elle est vide**');
    rangs.forEach(([a, b, c, ton], i) => {
      const y = 22 + i * 34;
      s.boite(null, 0, y, 174, 28, `\`${a}\``, '', { ton: ton === 'm' ? 'f' : ton, taille: 'mini' });
      s.boite(null, 184, y, 218, 28, b, '', { ton: 'b', taille: 'mini' });
      s.boite(null, 412, y, 215, 28, c, '', { ton: 'n', taille: 'mini' });
    });
    return s;
  },

  etages: () => {
    const s = new Scene(627, 366);
    const niveaux = [
      ['Étages 6 à 9', 'laissés à l’hôte', [], 'n', 0, 40],
      ['Étage 5', 'ce qui dépend de l’enveloppe', ['items', 'abandonment', 'settlements'], 'f', 50, 52],
      ['Étage 4', 'l’enveloppe et ses sources', ['envelopes', 'item_balances', 'sources'], 'f', 112, 52],
      ['Étage 3', 'les soldes et les décisions', ['balances', 'decisions', 'returns'], 'v', 174, 52],
      ['Étage 2', 'le rattachement', ['flows'], 'v', 236, 52],
      ['Étage 1', 'la mise en forme', ['movements', 'rules'], 'v', 298, 0],
    ];
    niveaux.slice(0, 5).forEach(([a, b, , ton, y, h]) => { s.zone(0, y, 627, h, '', { ton, tirets: ton === 'n' }); s.texte(10, y + h / 2 - 14, 150, `**${a}**`, { ton }).texte(10, y + h / 2, 160, b, { taille: 'mini' }); });
    niveaux.slice(1, 5).forEach(([, , ps, ton, y], k) => ps.forEach((p, i) => s.boite(null, 176 + i * 150, y + 9, 140, 34, `\`F_EXT_${5 - k}_${p}\``, '', { ton, plein: true, taille: 'mini' })));
    s.texte(176, 12, 440, 'un hôte peut y poser ses propres pistons, soumis aux mêmes contrôles', { taille: 'mini' });
    s.zone(0, 298, 306, 68, '', { ton: 'v' });
    s.texte(10, 303, 200, '**Étage 1** : la mise en forme', { ton: 'v', taille: 'mini' });
    ['movements', 'rules'].forEach((p, i) => s.boite(null, 10 + i * 146, 322, 140, 34, `\`F_EXT_1_${p}\``, '', { ton: 'v', plein: true, taille: 'mini' }));
    s.zone(320, 298, 307, 68, '', { ton: 'o' });
    s.texte(330, 303, 290, '**Étage 0** : sept prises, remplies par l’hôte ou le moteur', { ton: 'o', taille: 'mini' });
    ['movements', 'series', 'links', 'items', 'settings', 'formulas', 'versions'].forEach((p, i) => s.boite(null, 328 + (i % 4) * 74, 319 + Math.floor(i / 4) * 22, 70, 19, `\`${p}\``, '', { ton: 'b', forme: 'tag', taille: 'mini' }));
    s.ligne([[320, 339], [308, 339]], { ton: 'o', sans: false });
    return s;
  },

  // ---------- III. Le code et son relais ----------

  assemblage: () => {
    const s = new Scene(627, 236);
    s.boite('fiches', 0, 20, 170, 74, 'Les dix fiches', 'champs, listes, réglages, formules, leviers, phrases', { ton: 'f' });
    s.boite('hote', 0, 142, 170, 74, 'Les fournisseurs', 'ce que l’hôte branche sur les prises', { ton: 'b' });
    s.boite('asm', 224, 76, 160, 84, '`f_assemble`', 'lit, contrôle et réunit, sans toucher à la base', { ton: 'f', plein: true });
    s.boite('inst', 440, 20, 187, 74, 'L’installation', 'en tire le script, puis une version', { ton: 'v' });
    s.boite('srv', 440, 142, 187, 74, 'Le serveur', 'en tire ses organes, et la même version', { ton: 'v' });
    s.fleche('fiches', 'asm', { par: 'd h', ton: 'f' });
    s.fleche('hote', 'asm', { par: 'd b', ton: 'o' });
    s.fleche('asm', 'inst', { par: 'd0.3 g', ton: 'v' });
    s.fleche('asm', 'srv', { par: 'd0.7 g', ton: 'v' });
    s.fleche('inst', 'srv', { par: 'b h', ton: 'g', double: true, texte: 'même version, ou refus' });
    return s;
  },

  'deux-hotes': () => {
    const s = new Scene(627, 278);
    s.boite('g', 164, 0, 299, 44, 'Ouvrir une enveloppe', 'un seul code, dans l’organe F7', { ton: 'f', plein: true });
    s.boite('p', 214, 70, 199, 36, '`F_EXT_C_host`', 'dix fonctions attendues', { ton: 'o' });
    s.fleche('g', 'p', { par: 'b h', ton: 'f' });
    s.zone(0, 128, 300, 150, 'Chez Forecast', { ton: 'm' });
    s.zone(327, 128, 300, 150, 'Seul', { ton: 'f' });
    s.boite('a1', 14, 156, 272, 48, 'Object Management', 'ses droits, ses reçus, son journal, sa mémoire', { ton: 'm' });
    s.boite('a2', 60, 224, 180, 46, 'Tables `M_envelopes…`', '', { ton: 'm', forme: 'base' });
    s.boite('b1', 341, 156, 272, 48, 'L’hôte natif', 'sans mémoire : tout est lu quand il le faut', { ton: 'f' });
    s.boite('b2', 387, 224, 180, 46, 'Tables `F_envelopes…`', '', { ton: 'f', forme: 'base' });
    s.fleche('p', 'a1', { par: 'g h', ton: 'm' });
    s.fleche('p', 'b1', { par: 'd h', ton: 'f' });
    s.fleche('a1', 'a2', { par: 'b h', ton: 'm', double: true });
    s.fleche('b1', 'b2', { par: 'b h', ton: 'f', double: true });
    return s;
  },

  'hote-natif': () => sequence({
    acteurs: [{ nom: 'Le geste', sous: 'du code, sans attente', ton: 'f' }, { nom: 'L’hôte natif', sous: 'cherche ce qui manque', ton: 'f', plein: true }, { nom: 'La base', sous: 'une transaction', ton: 'n' }],
    messages: [
      { de: 0, a: 1, texte: 'donne-moi l’enveloppe' },
      { chez: 1, t: 'Pas encore lue : le geste est interrompu', l: 236, h: 26 },
      { de: 1, a: 2, texte: 'lis cette enveloppe' },
      { de: 2, a: 1, texte: 'la ligne', retour: true },
      { chez: 0, t: 'Il repart du début', s: 'même heure, mêmes identifiants', l: 170, h: 38, dx: 4 },
      { de: 0, a: 1, texte: 'écris le nouveau montant' },
      { de: 1, a: 2, texte: 'l’écriture, le reçu, le journal' },
      { de: 2, a: 1, texte: 'confirmé', ton: 'g' },
    ],
  }),

  mutate: () => chaine({
    h: 62, saut: 34, ton: 'f',
    etapes: [
      { t: 'Trouver l’objet', s: 'existe-t-il, et est-il à ce profil ?' },
      { t: 'Comparer la version', s: 'sinon : `STALE_VERSION`' },
      { t: 'Décider des champs', s: 'rien à écrire ? on s’arrête là', ton: 'p' },
      { t: 'Les gardes', s: 'une seule peut refuser', ton: 'r' },
      { t: 'L’écriture', s: 'par l’hôte', ton: 'f', plein: true },
      { t: 'Les suites', s: 'ce qui doit suivre, tout de suite' },
      { t: 'Prévenir la cible', s: 'dans la même commande' },
      { t: 'La trace', s: 'reçu, journal, réponse', ton: 'g' },
    ],
  }),

  leviers: () => {
    const cols = [
      ['L’enveloppe', 'cinq leviers', 'f', 121, ['createEnvelope', 'readEnvelope', 'updateEnvelope', 'listEnvelopes', 'listTargets']],
      ['Les décisions', 'cinq leviers', 'v', 116, ['createRequest', 'decideRequest', 'createOverrun', 'decideOverrun', 'billOverruns']],
      ['La suite et la fin', 'six leviers', 'o', 129, ['setReturn', 'triggerReturn', 'abandonEnvelope', 'releaseEnvelope', 'resumeEnvelope', 'closeEnvelope']],
      ['Régler, calculer', 'sept leviers', 'p', 116, ['listSettings', 'changeSetting', 'listFormulas', 'changeFormula', 'compute', 'readResults', 'readResult']],
      ['Le moteur', 'cinq leviers', 'n', 105, ['feed', 'feedBatch', 'describe', 'inspect', 'mutate']],
    ];
    const s = new Scene(627, 259);
    let x = 0;
    cols.forEach(([titre, sous, ton, large, noms], i) => {
      s.zone(x, 0, large, 259, titre, { ton, sous });
      noms.forEach((n, k) => s.boite(`${i}-${k}`, x + 8, 48 + k * 29, large - 16, 24, `\`${n}\``, '', { ton: 'b', align: 'gauche', taille: 'mini' }));
      x += large + 10;
    });
    return s;
  },

  relais: () => {
    const s = new Scene(627, 292);
    s.zone(0, 0, 150, 292, 'Ceux qui demandent', { ton: 'n' });
    s.zone(180, 0, 214, 292, 'Le module Financement', { ton: 'o' });
    s.zone(424, 0, 203, 292, 'Le Moteur de Financement', { ton: 'f' });
    ['Budget', 'Mon projet de vie', 'Budget Famille', 'Financer'].forEach((n, i) => s.boite(`c${i}`, 12, 32 + i * 34, 126, 28, n, '', { ton: 'b', taille: 'mini' }));
    s.boite('prete', 12, 196, 126, 84, 'Ce que Forecast prête', 'objets, lectures, réglages, cycle', { ton: 'm', taille: 'mini' });
    s.boite('tr', 192, 62, 190, 66, 'Transmet', '13 actions, 12 gestes, 6 lectures, 9 accès à un objet', { ton: 'b' });
    s.boite('br', 192, 206, 190, 64, 'Branche', 'huit prises, une seule fois', { ton: 'b' });
    s.boite('site', 192, 142, 190, 50, 'Garde ce qui est au site', 'contrôle FN-01, adresses, page de réglages', { ton: 'n', taille: 'mini' });
    s.boite('lev', 436, 62, 179, 66, 'Ses fonctions', 'ouvrir, décider, facturer, arrêter', { ton: 'f', plein: true });
    s.boite('pri', 436, 206, 179, 64, 'Ses prises', '`F_EXT_C_…`, `F_EXT_T_…`', { ton: 'f' });
    [0, 1, 2, 3].forEach((i) => s.fleche(`c${i}`, 'tr', { par: `d g${0.2 + i * 0.2}`, ton: 'n', via: 165 }));
    s.fleche('tr', 'lev', { par: 'd g', ton: 'f' });
    s.fleche('prete', 'br', { par: 'd g', ton: 'm' });
    s.fleche('br', 'pri', { par: 'd g', ton: 'o' });
    return s;
  },

  clients: () => {
    const s = new Scene(627, 232);
    const c = [
      ['Mon projet de vie', 'le budget d’une personne', ['un seul dépassement en attente', 'facturé à la fin du cycle', 'enveloppe à 0 € refusée']],
      ['Budget Famille', 'le budget d’un foyer', ['plusieurs dépassements en attente', 'acquis dès l’accord', 'enveloppe à 0 € permise']],
      ['Financer', 'le poste de pilotage du moteur', ['décrit le moteur', 'décide, facture, clôture', 'n’ouvre aucune enveloppe']],
    ];
    c.forEach(([a, b, l], i) => {
      const x = i * 214;
      s.boite(`a${i}`, x, 0, 199, 44, a, b, { ton: 'b' });
      s.boite(`p${i}`, x, 74, 199, 70, 'Ses consignes', l.join(', '), { ton: i === 2 ? 'n' : 'p' });
      s.fleche(`a${i}`, `p${i}`, { par: 'b h', ton: 'n' });
      s.fleche(`p${i}`, 'm', { par: `b h${0.16 + i * 0.341}`, ton: i === 2 ? 'n' : 'p' });
    });
    s.boite('m', 0, 178, 627, 52, 'Un seul service, un seul moteur', 'il lit les consignes de celle qui l’appelle, et n’en connaît aucune par son nom', { ton: 'f', plein: true });
    return s;
  },

  'demande-depassement': () => {
    const s = new Scene(627, 268);
    s.boite('d', 0, 0, 180, 50, 'Une demande', '130 € pour l’éclairage', { ton: 'b' });
    s.boite('q', 226, 0, 190, 50, 'Tient-elle sous le plafond ?', '100 € disponibles', { ton: 'f', plein: true });
    s.boite('ok', 462, 0, 165, 50, 'Accordée', 'la cible est prévenue', { ton: 'g' });
    s.boite('dep', 226, 98, 190, 50, 'Un dépassement de 30 €', 'exactement ce qui manque', { ton: 'o' });
    s.boite('fin', 0, 98, 180, 50, 'Le financeur répond', 'la demande attend', { ton: 'b' });
    s.fleche('d', 'q', { par: 'd g' });
    s.fleche('q', 'ok', { par: 'd g', ton: 'g', texte: 'oui' });
    s.fleche('q', 'dep', { par: 'b h', ton: 'o', texte: 'non' });
    s.fleche('dep', 'fin', { par: 'g d', ton: 'o' });
    s.boite('r1', 0, 206, 196, 60, 'Dépassement accordé', 'la demande l’est aussi, si cela suffit toujours', { ton: 'g' });
    s.boite('r2', 215, 206, 196, 60, 'L’enveloppe a changé', 'la demande revient « à valider »', { ton: 'p' });
    s.boite('r3', 431, 206, 196, 60, 'Refusé ou annulé', 'la demande suit', { ton: 'n' });
    s.fleche('fin', 'r1', { par: 'b0.3 h0.2755', ton: 'g' });
    s.fleche('fin', 'r2', { par: 'b0.55 h', ton: 'p', via: 182 });
    s.fleche('fin', 'r3', { par: 'b0.8 h', ton: 'n', via: 170 });
    return s;
  },

  facturation: () => {
    const s = new Scene(627, 210);
    const px = 500 / 630;
    const lignes = [
      ['Avant', 'le 25 décembre', [[600, 'Montant de l’enveloppe : 600 €', 'f', true]], 'Plafond 600 €'],
      ['Accordé', 'le 27 décembre', [[600, 'Montant de l’enveloppe : 600 €', 'f', true], [30, '', 'o', false]], 'Plafond 630 €'],
      ['Facturé', 'le 24 janvier', [[630, 'Montant de l’enveloppe : 630 €', 'f', true]], 'Plafond 630 €'],
    ];
    lignes.forEach(([a, b, parts, fin], i) => {
      const y = 6 + i * 62;
      s.texte(0, y + 4, 86, `**${a}**`).texte(0, y + 18, 86, b, { taille: 'mini' });
      let x = 90;
      parts.forEach(([v, nom, ton]) => {
        const l = v * px * 0.86;
        const c = TONS[ton];
        s.brut(`<rect x="${x}" y="${y}" width="${l}" height="38" fill="${ton === 'o' ? '#fff' : c.fond}" stroke="${c.fort}" stroke-width="1.3" ${ton === 'o' ? 'stroke-dasharray="4 3"' : ''}/>`);
        if (nom) s.texte(x + 4, y + 12, l - 8, `**${nom}**`, { align: 'centre', ton });
        x += l;
      });
      s.texte(536, y + 12, 91, `**${fin}**`, { align: 'droite', ton: 'f' });
    });
    s.texte(90, 188, 537, 'En pointillé orange, les 30 € accordés : réservés, mais pas encore payés par le financeur.');
    return s;
  },

  arreter: () => colonnes({
    haut: 44, carte: 52, ecart: 6,
    cols: [
      { titre: 'Abandonner', ton: 'o', items: [['Elle garde le payé', 'le reste retourne à sa source'], ['Tout ce qui attend tombe', 'demandes, dépassements, retours'], ['On peut reprendre', 'avec ce qui reste']] },
      { titre: 'Libérer', ton: 'p', items: [['Elle ne reçoit plus rien', 'l’objet est terminé'], ['L’argent est rendu', 'si la règle le prévoit'], ['On peut reprendre', '']] },
      { titre: 'Reprendre', ton: 'g', items: [['Elle redevient active', ''], ['Avec son montant du moment', 'souvent réduit après un abandon'], ['Le motif d’arrêt s’efface', '']] },
      { titre: 'Clôturer', ton: 'n', items: [['Refusé s’il reste', 'un dépassement à facturer'], ['Tout ce qui attend tombe', 'demandes, dépassements, retours'], ['Définitif', 'aucun retour possible', { ton: 'r' }]] },
    ],
  }),

  // ---------- IV. Tout ensemble ----------

  'parcours-ouvrir': () => sequence({
    acteurs: [{ nom: 'Écran', sous: 'Léa crée son projet', ton: 'b' }, { nom: 'Moteur', sous: 'F7, enveloppes', ton: 'f', plein: true }, { nom: 'Hôte', sous: 'tient les objets', ton: 'b' }, { nom: 'Base', sous: 'calcule', ton: 'f' }],
    messages: [
      { de: 0, a: 1, texte: '600 €, une clé' },
      { chez: 1, t: 'Montant, date et source valides ?', s: 'lit les règles du moment', l: 190, h: 38 },
      { de: 1, a: 2, texte: 'crée, avec ses règles' },
      { chez: 2, t: 'Reçu, gardes, écriture', s: 'une seule transaction', l: 160, h: 38 },
      { de: 2, a: 1, texte: 'enregistrée', retour: true },
      { de: 1, a: 3, texte: 'les chiffres de cette enveloppe' },
      { chez: 3, t: 'Lecture `envelopes`', s: 'plafond 600 €, disponible 600 €', l: 176, h: 38 },
      { de: 3, a: 1, texte: 'la ligne', retour: true },
      { de: 1, a: 0, texte: 'l’enveloppe', ton: 'g' },
    ],
  }),

  'parcours-demander': () => sequence({
    acteurs: [{ nom: 'Écran', sous: 'Léa', ton: 'b' }, { nom: 'Moteur', sous: 'F9, décisions', ton: 'f', plein: true }, { nom: 'Base', sous: 'calcule', ton: 'f' }, { nom: 'Financeur', sous: 'celui qui paie', ton: 'b' }],
    messages: [
      { de: 0, a: 1, texte: 'demande 130 €' },
      { chez: 1, t: 'La demande est ouverte', s: 'elle ne réserve rien', l: 160, h: 38 },
      { de: 0, a: 1, texte: 'accorde-la' },
      { de: 1, a: 2, texte: 'que manque-t-il ?' },
      { chez: 2, t: '`F_EXT_5_items`', s: '130 € demandés, 100 € libres', l: 172, h: 38 },
      { de: 2, a: 1, texte: '30 €', retour: true },
      { de: 1, a: 3, texte: 'un dépassement de 30 € à accorder' },
      { de: 3, a: 1, texte: 'accordé', ton: 'g' },
      { chez: 1, t: 'La demande suit', s: 'plafond 630 €, part de 130 €', l: 172, h: 38 },
      { de: 1, a: 0, texte: 'accordée', ton: 'g' },
    ],
  }),

  'parcours-facturer': () => sequence({
    acteurs: [{ nom: 'Écran', sous: 'Léa', ton: 'b' }, { nom: 'Moteur', sous: 'F9, décisions', ton: 'f', plein: true }, { nom: 'Hôte', sous: 'tient les objets', ton: 'b' }, { nom: 'Base', sous: 'calcule', ton: 'f' }],
    messages: [
      { de: 0, a: 1, texte: 'facture, le 10' },
      { chez: 1, t: 'Échu ? Non', s: 'fin de la période : le 24 janvier', l: 178, h: 38 },
      { de: 1, a: 0, texte: 'refus daté', ton: 'r' },
      { de: 0, a: 1, texte: 'facture, le 24' },
      { chez: 1, t: 'Échu : 30 €', s: 'le montant passe à 630 €', l: 160, h: 38 },
      { de: 1, a: 2, texte: 'écris les deux' },
      { chez: 2, t: 'Enveloppe et dépassement', s: 'une seule transaction', l: 166, h: 38 },
      { de: 1, a: 3, texte: 'les nouveaux chiffres' },
      { chez: 3, t: 'Plafond 630 €', s: 'santé : saine', l: 130, h: 38 },
      { de: 1, a: 0, texte: 'facturé', ton: 'g' },
    ],
  }),

  'parcours-abandonner': () => sequence({
    acteurs: [{ nom: 'Écran', sous: 'Léa', ton: 'b' }, { nom: 'Moteur', sous: 'F10, cycle de vie', ton: 'f', plein: true }, { nom: 'Hôte', sous: 'tient les objets', ton: 'b' }, { nom: 'Cible', sous: 'le projet', ton: 'b' }],
    messages: [
      { de: 0, a: 1, texte: 'et si je renonce ?' },
      { chez: 1, t: 'Un plan, rien d’écrit', s: '200 € gardés, 430 € rendus', l: 170, h: 38 },
      { de: 1, a: 0, texte: 'l’aperçu', retour: true },
      { de: 0, a: 1, texte: 'je confirme' },
      { chez: 1, t: 'Le même plan, relu', s: 'sur l’état du moment', l: 160, h: 38 },
      { de: 1, a: 2, texte: 'l’applique, d’un bloc' },
      { de: 1, a: 3, texte: 'l’enveloppe est abandonnée' },
      { chez: 3, t: 'Le projet se met à jour', s: 'dans la même transaction', l: 154, h: 38 },
      { de: 1, a: 0, texte: 'le bilan', ton: 'g' },
    ],
  }),

  // ---------- V. Faire vivre le moteur ----------

  installation: () => chaine({
    h: 50, saut: 26, ton: 'f',
    etapes: [
      { t: 'Le schéma', s: 'créé s’il n’existe pas' },
      { t: 'Le registre', s: '`F_objects`' },
      { t: 'L’ancienne version', s: 'retirée, sans les données', ton: 'o' },
      { t: 'F1, le registre', s: 'états, vue d’intégrité', ton: 'f' },
      { t: 'F2, le stockage', s: 'versions, reçus, journal', ton: 'f' },
      { t: 'F4, les catalogues', s: 'réglages, formules', ton: 'f' },
      { t: 'Les tables', s: 'objets, liens, garanties', ton: 'f' },
      { t: 'Les valeurs d’usine', s: 'écrites dans les catalogues', ton: 'p' },
      { t: 'Les prises', s: 'sept vues, étage 0', ton: 'o' },
      { t: 'F4, le cœur', s: 'empreintes, lectures', ton: 'f' },
      { t: 'F6, le temps', s: 'les occurrences', ton: 'v' },
      { t: 'Les filtres', s: 'un par groupe d’états', ton: 'v' },
      { t: 'Les pistons', s: 'douze, compilés', ton: 'v' },
      { t: 'Les lectures', s: 'six procédures', ton: 'v' },
      { t: 'Les capteurs', s: 'sur les tables lues', ton: 'o' },
      { t: 'L’inscription', s: 'puis le contrôle final', ton: 'g', plein: true },
    ],
  }),

  'mise-a-jour': () => {
    const s = new Scene(627, 262);
    s.zone(0, 0, 300, 262, 'Moteur du site : on échange', { ton: 'm' });
    s.zone(327, 0, 300, 262, 'Moteur de Financement : sur place', { ton: 'f' });
    s.boite('old', 14, 48, 116, 74, 'La base', 'laissée intacte', { ton: 'n', forme: 'base' });
    s.boite('new', 170, 48, 116, 74, 'La neuve', 'construite à côté', { ton: 'm', forme: 'base' });
    s.fleche('old', 'new', { par: 'd g', ton: 'm' });
    s.texte(14, 132, 204, 'Les données sont copiées, puis comparées.');
    s.boite('ech', 14, 170, 272, 44, 'Les noms sont échangés', 'l’ancienne est gardée', { ton: 'g' });
    s.fleche('new', 'ech', { par: 'b h0.78696', ton: 'g' });
    s.boite('don', 341, 40, 272, 44, 'Les tables de données', 'restent, avec leurs lignes', { ton: 'g' });
    s.boite('cal', 341, 102, 126, 62, 'Les autres pièces', 'retirées, d’après le registre', { ton: 'o', taille: 'mini' });
    s.boite('neuf', 487, 102, 126, 62, 'Refaites à neuf', 'vues, calculs, résultats', { ton: 'f', plein: true, taille: 'mini' });
    s.fleche('cal', 'neuf', { par: 'd g', ton: 'f' });
    s.boite('ver', 341, 182, 272, 44, 'Le registre et la base concordent', 'sinon, rien n’est confirmé', { ton: 'g' });
    s.fleche('neuf', 'ver', { par: 'b h0.7684', ton: 'g' });
    s.texte(14, 232, 272, 'Possible quand la base est à soi.', { align: 'centre', taille: 'mini' });
    s.texte(341, 236, 272, 'Nécessaire quand on est chez un autre.', { align: 'centre', taille: 'mini' });
    return s;
  },

  'seul-ou-branche': () => {
    const s = new Scene(627, 266);
    const cols = [['Seul', 'il apporte tout', [1, 1, 1, 1, 1]], ['Sur les tables d’un hôte', 'il lit ses dépenses', [1, 1, 1, 1, 0]], ['À côté d’un hôte', 'il calcule sur une copie', [1, 1, 0, 0, 0]]];
    const rangs = ['Règles et gestes', 'Calculs', 'Enveloppes', 'Réglages', 'Dépenses'];
    cols.forEach(([a, b, qui], i) => {
      const x = i * 213;
      s.zone(x, 0, 201, 240, a, { ton: i === 2 ? 'm' : 'n', sous: b });
      rangs.forEach((r, k) => s.boite(null, x + 10, 48 + k * 38, 181, 32, r, '', { ton: qui[k] ? 'f' : 'b', plein: Boolean(qui[k]), taille: 'mini' }));
    });
    s.boite(null, 0, 248, 14, 12, '', '', { ton: 'f', plein: true, forme: 'plat' });
    s.texte(20, 247, 170, 'apporté par le moteur', { taille: 'mini' });
    s.boite(null, 213, 248, 14, 12, '', '', { ton: 'b', forme: 'plat' });
    s.texte(233, 247, 180, 'apporté par l’hôte', { taille: 'mini' });
    s.texte(426, 247, 201, 'Le montage de Forecast aujourd’hui', { taille: 'mini', align: 'centre', ton: 'm' });
    return s;
  },

  'trajet-chiffre': () => {
    const s = new Scene(627, 306);
    s.zone(0, 0, 254, 306, 'Le site', { ton: 'm', sous: 'il garde les objets' });
    s.zone(373, 0, 254, 306, 'Le moteur', { ton: 'f', sous: 'il compte, dans le schéma `Financement`' });
    s.boite('ecrit', 14, 50, 226, 62, 'Le site écrit', 'une dépense, une enveloppe, un réglage', { ton: 'b' });
    s.boite('copie', 387, 50, 226, 62, 'Les copies', 'tables `F_envelope…`, quatre boîtes d’entrée, formules', { ton: 'b' });
    s.boite('pistons', 387, 144, 226, 50, 'Les douze pistons', 'les seuls à calculer', { ton: 'f', plein: true });
    s.boite('res', 387, 226, 226, 62, 'Les résultats gardés', 'six tables `F_res_…`', { ton: 'f' });
    s.boite('relit', 14, 226, 226, 62, 'Le site relit', 'par `PROC_FN_…`, sans rien calculer', { ton: 'b' });
    s.boite('ecran', 14, 144, 226, 50, 'L’écran', 'montre le nouveau reste', { ton: 'm' });
    s.fleche('ecrit', 'copie', { par: 'd g', ton: 'o', texte: 'le pont recopie' });
    s.fleche('copie', 'pistons', { par: 'b h', ton: 'f' });
    s.fleche('pistons', 'res', { par: 'b h', ton: 'f' });
    s.fleche('res', 'relit', { par: 'g d', ton: 'f', texte: 'les lignes' });
    s.fleche('relit', 'ecran', { par: 'h b', ton: 'm' });
    s.texte(260, 134, 107, '**Une seule transaction** pour les temps 1, 2 et 3', { taille: 'mini', align: 'centre' });
    [[14, 50, 1, 'm'], [387, 50, 2, 'o'], [387, 144, 3, 'f'], [14, 226, 4, 'm']].forEach(([x, y, n, ton]) => s.pastille(x, y, n, { ton }));
    return s;
  },

  'garde-fous': () => colonnes({
    haut: 58, carte: 42,
    cols: [
      { titre: 'On écrit du code', sous: 'avant d’entrer dans le site', ton: 'f', items: [['Sept règles', 'noms, imports, étages'], ['Rien ne tourne à vide', 'ni formule, ni phrase'], ['33 tests', 'sur des bases jetables']] },
      { titre: 'On installe', sous: 'dans la base', ton: 'v', items: [['Fiches contrôlées', 'à l’assemblage'], ['Tout ou rien', 'une seule transaction'], ['Aucun intrus', 'registre et base comparés']] },
      { titre: 'On démarre', sous: 'à la première connexion', ton: 'o', items: [['Même version ?', 'la base et le code'], ['Hôte complet ?', 'ses dix fonctions'], ['Sinon, refus', 'avec les deux versions']] },
      { titre: 'Il tourne', sous: 'à chaque demande', ton: 'g', items: [['Trois gardes', 'champs, liens, passages'], ['Les garanties', 'la base a le dernier mot'], ['`inspect`', 'un contrôle à la demande']] },
    ],
  }),
});
