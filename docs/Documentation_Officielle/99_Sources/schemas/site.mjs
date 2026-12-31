// Les schémas du manuel du Moteur du site (RJSF-MR-01).
import { Scene } from '../outils/scene.mjs';
import { anatomie, barre, chaine, colonnes, deuxCartographies, frise, machine, marches, organes, questions, sequence, t, TONS, voiture } from './miroir.mjs';

export default (fiche) => ({
  voiture: () => voiture(fiche.moteur),

  'deux-cartographies': () => deuxCartographies({
    ton: 'm',
    piece: '`m_capLevel`',
    cas: [
      { titre: 'Cartographie d’usine', programme: ['Seuils des jauges', '50, 75 et 90 %'], mesure: ['250 € sur 400 €', 'soit 62,5 %'], verdict: ['Niveau moyen', 'la jauge est bleue', 'm'] },
      { titre: 'Cartographie du site, modifiée', programme: ['Seuils des jauges', '40, 60 et 90 %'], mesure: ['250 € sur 400 €', 'soit 62,5 %'], verdict: ['Niveau haut', 'la jauge est jaune', 'p'] },
    ],
  }),

  'avant-apres': () => {
    const s = new Scene(627, 262);
    s.zone(0, 0, 300, 262, 'Chaque écran calcule de son côté', { ton: 'n' });
    s.zone(327, 0, 300, 262, 'Un seul endroit calcule', { ton: 'm' });
    const ecrans = ['Synthèse', 'Budget', 'Projets'];
    const valeurs = ['612 €', '598 €', '640 €'];
    ecrans.forEach((e, i) => {
      s.boite(`a${i}`, 12 + i * 95, 32, 86, 50, e, `reste ${valeurs[i]}`, { ton: i === 0 ? 'b' : 'r' });
      s.boite(`f${i}`, 12 + i * 95, 112, 86, 42, 'sa formule', 'écrite dans l’écran', { ton: 'n', taille: 'mini' });
      s.fleche(`f${i}`, `a${i}`, { par: 'h b' });
      s.fleche('base1', `f${i}`, { par: `h${0.18 + i * 0.32} b` });
    });
    s.boite('base1', 40, 196, 220, 52, 'Base de données', '', { ton: 'n', forme: 'base' });
    ecrans.forEach((e, i) => {
      s.boite(`e${i}`, 339 + i * 95, 32, 86, 50, e, 'reste 612 €', { ton: 'b' });
      s.fleche('moteur', `e${i}`, { par: `h${0.17 + i * 0.33} b`, ton: 'm' });
    });
    s.boite('moteur', 352, 112, 250, 42, 'Le Moteur', 'une formule, un résultat, gardé pour tous', { ton: 'm', plein: true });
    s.boite('base2', 367, 196, 220, 52, 'Base de données', '', { ton: 'n', forme: 'base' });
    s.fleche('base2', 'moteur', { par: 'h b', ton: 'm', double: true });
    return s;
  },

  'place-du-moteur': () => {
    const s = new Scene(627, 330);
    s.boite('ecrans', 0, 0, 420, 38, 'Écrans et applications', 'ce que la personne voit et touche', { ton: 'b' });
    s.boite('chub', 0, 56, 420, 38, 'CHUB', 'la porte unique entre les écrans et le serveur', { ton: 'o' });
    s.boite('modules', 0, 112, 420, 44, 'Modules du site', 'socle, noyau, middlewares et applications (niveaux 0 à 3)', { ton: 'n' });
    s.zone(0, 174, 420, 156, '', { ton: 'm' });
    s.boite('shell', 12, 186, 396, 40, 'm_shell', 'la couche JavaScript du Moteur : elle prépare, ouvre, range et transmet', { ton: 'm' });
    s.boite('objets', 12, 250, 254, 68, 'Objets `M_`', 'Moteur Général et Moteur Forecast, dans PostgreSQL', { ton: 'm', plein: true });
    s.boite('programme', 282, 250, 126, 68, 'Programme', '5 tables `REG_` et `SY_creation_requests`', { ton: 'p' });
    s.fleche('ecrans', 'chub', { par: 'b h', double: true });
    s.fleche('chub', 'modules', { par: 'b h', double: true });
    s.fleche('modules', 'shell', { par: 'b0.5 h0.5', double: true, ton: 'm' });
    s.fleche('shell', 'objets', { par: 'b0.32 h0.5', double: true, ton: 'm' });
    s.fleche('programme', 'objets', { par: 'g d', ton: 'p' });
    s.zone(446, 174, 181, 156, 'Ce que décrit ce manuel', { ton: 'b', tirets: true, sous: 'Les deux couches du Moteur et le programme qui règle sa conduite.' });
    s.zone(446, 0, 181, 156, 'Ce que décrivent les autres', { ton: 'b', tirets: true, sous: 'La plateforme : écrans, CHUB et modules (RJSF-DA-01).' });
    s.texte(457, 74, 160, 'Le Moteur de Financement, construit sur le même modèle, a son propre manuel (RJSF-MR-02).', { taille: 'petit' });
    s.texte(457, 252, 160, 'Le reste du site s’en sert sans jamais en reprendre les calculs.', { taille: 'petit' });
    return s;
  },

  'deux-couches': () => {
    const s = new Scene(627, 318);
    s.zone(0, 0, 268, 318, 'Le m_shell', { ton: 'm', sous: 'JavaScript, préfixe `m_`' });
    s.zone(359, 0, 268, 318, 'La base du Moteur', { ton: 'm', sous: 'PostgreSQL, préfixe `M_`' });
    s.boite('modules', 12, 44, 244, 96, 'Face tournée vers les modules', 'Elle leur donne des outils : écrire un objet, lire une lecture, demander un réglage, brancher une règle.', { ton: 'b' });
    s.boite('versbase', 12, 214, 244, 92, 'Face tournée vers la base', 'Elle installe, ouvre les connexions, garde les données en mémoire, prépare et confirme les écritures.', { ton: 'b' });
    s.boite('general', 371, 44, 244, 96, 'Moteur Général', 'Catalogues, réglages d’usine, formules, compteurs de version, procédures de calcul, journal.', { ton: 'm', plein: true });
    s.boite('forecast', 371, 156, 244, 72, 'Moteur Forecast', 'Temps, cycles et clôtures, enveloppes, plafonds, primitives.', { ton: 'v', plein: true });
    s.boite('programme', 371, 246, 244, 60, 'Programme du Moteur', '`REG_…` et `SY_creation_requests`, sans préfixe `M_`', { ton: 'p' });
    s.fleche('modules', 'versbase', { par: 'b h', double: true, ton: 'm' });
    s.fleche('versbase', 'general', { par: 'd0.18 g0.7', ton: 'm', via: 313, texte: 'demande' });
    s.fleche('forecast', 'versbase', { par: 'g d0.4', ton: 'v', via: 334, texte: 'résultat', dy: 14 });
    s.fleche('versbase', 'programme', { par: 'd0.72 g', ton: 'p', texte: 'règle' });
    return s;
  },

  'carte-organes': () => organes({
    parties: [{ titre: 'Moteur Général : le bloc', ton: 'm' }, { titre: 'Moteur Forecast : l’équipement', ton: 'v' }],
    tags: ['base', 'm_shell'],
    cartes: [
      { code: 'M1', titre: 'Noyau', sens: 'le registre des modules, leur périmètre, l’horloge, les erreurs', vit: [1, 1] },
      { code: 'M2', titre: 'Stockage', sens: 'les données par profil, les transactions, les compteurs de version', vit: [1, 1] },
      { code: 'M3', titre: 'Objets', sens: 'créer, modifier, tracer ; les états permis et leurs passages', vit: [1, 1] },
      { code: 'M4', titre: 'Calculs et réglages', sens: 'les formules, les procédures qui gardent leurs résultats, les droits', vit: [1, 1] },
      { code: 'M5', titre: 'Services', sens: 'le serveur, l’authentification, le direct, les textes, les pistons SQL', vit: [1, 1] },
      { code: 'M6', titre: 'Temps', sens: 'les dates, les répétitions, les périodes et le calendrier', vit: [1, 1] },
      { code: 'M7', titre: 'Cycles et clôtures', sens: 'le cycle ancré, sa clôture, les reports et les instantanés', vit: [1, 1] },
      { code: 'M8', titre: 'Enveloppes', sens: 'l’argent réservé : ce qui est dépensé, engagé, disponible', vit: [1, 1] },
      { code: 'M9', titre: 'Plafonds et primitives', sens: 'les limites, les catégories, les petits calculs communs', vit: [1, 1] },
      { code: 'M10', titre: 'Projection et signaux', sens: 'la hiérarchie, le simulateur, la météo et le parcours', vit: [0, 1] },
    ],
  }),

  'anatomie-nom': () => anatomie([
    [{ texte: 'M_', l: 54, ton: 'm', sens: 'appartient au Moteur', note: 62 }, { texte: 'FUNC_', l: 84, ton: 'p', sens: 'sorte : une fonction', note: 84 }, { texte: 'gauge_level', l: 158, ton: 'n', sens: 'ce qu’elle fait', note: 150 }],
    [{ texte: 'M_', l: 54, ton: 'm', sens: 'appartient au Moteur', note: 62 }, { texte: 'EXT_', l: 72, ton: 'o', sens: 'un piston de transmission', note: 74 }, { texte: '2_', l: 54, ton: 'v', sens: 'son étage, de 0 à 9', note: 56 }, { texte: 'envelopes', l: 138, ton: 'n', sens: 'ce qu’il transmet', note: 130 }],
    [{ texte: 'M_', l: 54, ton: 'm', sens: 'appartient au Moteur', note: 62 }, { texte: 'EXT_', l: 72, ton: 'o', sens: 'un piston de transmission', note: 74 }, { texte: 'L_', l: 54, ton: 'v', sens: 'sa famille : un levier', note: 56 }, { texte: 'close', l: 116, ton: 'n', sens: 'le geste qu’il actionne', note: 124 }],
  ]),

  frontiere: () => {
    const s = new Scene(627, 254);
    s.zone(0, 0, 214, 254, 'Le Moteur', { ton: 'm', sous: '`M_`, `m_`' });
    s.zone(254, 0, 119, 254, 'La transmission', { ton: 'o', sous: '`M_EXT_`', place: 'centre' });
    s.zone(413, 0, 214, 254, 'Le reste du site', { ton: 'n', sous: 'modules, métier, écrans' });
    s.boite('outils', 14, 50, 186, 50, 'Outils et services', 'écrire, lire, régler, compter le temps', { ton: 'b' });
    s.boite('calculs', 14, 120, 186, 50, 'Calculs de prévision', 'flux, enveloppes, points, plafonds', { ton: 'b' });
    s.boite('interne', 14, 190, 186, 46, 'Mécanique interne', 'transactions, empreintes, catalogues', { ton: 'b' });
    s.boite('ext', 266, 120, 95, 50, 'Pistons', 'emplacements nommés', { ton: 'o', plein: true });
    s.boite('modules', 427, 50, 186, 50, 'Les modules', 'appellent les outils du Moteur', { ton: 'b' });
    s.boite('donnees', 427, 120, 186, 50, 'Leurs données et leurs règles', 'branchées sur les pistons', { ton: 'b' });
    s.boite('noms', 427, 190, 186, 46, 'Leurs noms', 'jamais `M_` ni `m_`', { ton: 'b' });
    s.fleche('modules', 'outils', { par: 'g d', ton: 'g' });
    s.fleche('donnees', 'ext', { par: 'g d', ton: 'o' });
    s.fleche('ext', 'calculs', { par: 'g d', ton: 'o' });
    s.fleche('interne', 'noms', { par: 'd g', ton: 'r', tirets: true });
    s.brutDevant('<circle cx="313" cy="213" r="9" fill="#fff" stroke="#b91c1c" stroke-width="1.6"/><path d="M309 209 l8 8 M317 209 l-8 8" stroke="#b91c1c" stroke-width="1.8" stroke-linecap="round"/>');
    s.texte(262, 226, 103, 'le Moteur n’importe jamais un module', { taille: 'mini', align: 'centre', ton: 'r' });
    return s;
  },

  catalogues: () => colonnes({
    haut: 62,
    carte: 35,
    cols: [
      { titre: 'Où est rangée la donnée ?', sous: 'la structure', ton: 'm', items: [['`M_tables`', 'les tables gérées et leur sorte d’objet'], ['`M_entities`', 'leurs champs obligatoires'], ['`M_columns`', 'chaque champ et sa façon d’être rangé'], ['`M_relations`', 'quel champ désigne quel objet'], ['`M_details`', 'les listes rangées dans une autre table']] },
      { titre: 'Que veut dire cette valeur ?', sous: 'le sens', ton: 'p', items: [['`M_states`, `M_transitions`', 'les états et les passages permis'], ['`M_diagnostics`', 'les alertes : quand, où, quel ton'], ['`M_lists`', 'les listes de choix'], ['`M_formulas`', 'chaque calcul, en clair et en SQL'], ['`M_settings`', 'chaque réglage et sa valeur d’usine']] },
      { titre: 'Comment est fait ce chiffre ?', sous: 'les calculs', ton: 'v', items: [['`M_treatments`', 'le modèle de chaque calcul'], ['`M_procedures`', 'ce qu’il lit, ce qu’il écrit'], ['`M_readings`', 'les lectures nommées du serveur'], ['`M_sql_objects`', 'l’inventaire des objets installés'], ['`M_store`', 'la version installée']] },
    ],
  }),

  'ligne-objet': () => {
    const s = new Scene(627, 292);
    s.zone(0, 0, 222, 292, 'L’objet, tel qu’un module le voit', { ton: 'n' });
    const champs = [['id', 'env_7f3a…'], ['revision', '4'], ['kind', 'envelope'], ['amountCents', '60000'], ['status', 'active'], ['sources', '[ épargne, cycle ]'], ['lastChange', '{ commande, date }']];
    champs.forEach(([c, v], i) => s.boite(`c${i}`, 10, 30 + i * 36, 202, 29, `\`${c}\``, '', { ton: 'b', align: 'gauche', forme: 'plat', taille: 'mini', fond: true }).texte(112, 38 + i * 36, 96, v, { taille: 'mini', align: 'droite' }));
    const cibles = [
      ['tech', 'Technique', 'le numéro, la révision, le profil : tenus par le Moteur', 'm', 24, [0, 1]],
      ['cst', 'Constante', 'une table ne contient qu’une sorte d’objet : rien à écrire', 'n', 78, [2]],
      ['col', 'Colonne', 'une vraie colonne typée, contrôlée par la base', 'g', 132, [3, 4]],
      ['det', 'Détail', 'une liste rangée dans `M_envelope_sources`', 'v', 186, [5]],
      ['meta', 'Méta', 'l’origine et la dernière écriture, dans `M_object_meta`', 'p', 240, [6]],
    ];
    cibles.forEach(([n, a, b, ton, y]) => s.boite(n, 360, y, 267, 42, a, b, { ton, align: 'gauche' }));
    cibles.forEach(([n, , , ton, y, cs], k) => cs.forEach((i) => s.fleche(`c${i}`, n, { par: 'd g', ton: ton === 'n' ? 'n' : ton, via: 262 + k * 17 })));
    return s;
  },

  'trois-etages': () => marches({
    niveaux: [
      { t: '1. La préférence du profil', s: '`REG_profile_parameters`, pour les réglages personnels', ton: 'p', oui: 'réglée', non: 'vide ou réglage commun', r: 'Elle l’emporte', rs: 'pour cette personne seule' },
      { t: '2. La valeur du site', s: '`REG_parameters`, sauf si elle est revenue au défaut', ton: 'p', oui: 'changée', non: 'jamais changée', r: 'Elle s’applique à tous' },
      { t: '3. La valeur d’usine', s: '`M_settings`, livrée avec le Moteur', ton: 'm', oui: 'toujours là', r: 'Le Moteur a toujours une réponse' },
    ],
  }),

  'changer-reglage': () => chaine({
    parLigne: 4,
    etapes: [
      { t: 'A-t-on le droit ?', s: '`REG_settings_rights`, famille par famille', ton: 'p' },
      { t: 'Est-ce la bonne version ?', s: 'la révision lue doit être la dernière' },
      { t: 'La valeur est-elle permise ?', s: 'type, bornes, choix, règle propre' },
      { t: 'Écrire', s: '`REG_parameters`, révision suivante', ton: 'p' },
      { t: 'Noter', s: '`REG_settings_journal`, avant et après', ton: 'p' },
      { t: 'Compter', s: 'le compteur de version avance', ton: 'm' },
      { t: 'Recompiler', s: 'seulement si une formule a changé', ton: 'm' },
      { t: 'Prévenir les écrans', s: 'les pages ouvertes se remettent à jour', ton: 'g' },
    ],
  }),

  'formule-deux-langages': () => {
    const s = new Scene(627, 230);
    s.boite('f', 160, 0, 307, 44, '`plafond - paye - aPayer`', 'la formule, telle qu’elle est écrite dans les réglages', { ton: 'p' });
    s.boite('arbre', 215, 74, 197, 44, 'Un seul arbre', 'lu une fois, vérifié une fois', { ton: 'm', plein: true });
    s.boite('js', 0, 158, 262, 72, 'Dans le serveur', 'le m_shell parcourt l’arbre et calcule, pour les aperçus et les simulations', { ton: 'm' });
    s.boite('sql', 365, 158, 262, 72, 'Dans la base', 'l’arbre est traduit en SQL, rangé dans `M_formulas`, puis placé dans les calculs', { ton: 'm' });
    s.fleche('f', 'arbre', { par: 'b h', ton: 'p' });
    s.fleche('arbre', 'js', { par: 'b0.2 h', ton: 'm' });
    s.fleche('arbre', 'sql', { par: 'b0.8 h', ton: 'm' });
    s.fleche('js', 'sql', { par: 'd g', ton: 'g', double: true, texte: 'même résultat' });
    return s;
  },

  precompilateur: () => {
    const s = new Scene(627, 252);
    s.zone(0, 0, 196, 252, 'Le modèle', { ton: 'n', sous: '`M_treatments`' });
    s.texte(12, 44, 176, 'Une requête où les règles sont appelées par leur nom :', { taille: 'petit' });
    s.boite('modele', 10, 84, 176, 58, '`@formule(budget.marge …)`', 'au milieu d’une requête SQL', { ton: 'b', taille: 'mini' });
    s.boite('formules', 226, 0, 175, 46, '`M_formulas`', 'la règle d’usine, en SQL', { ton: 'm' });
    s.boite('reg', 226, 206, 175, 46, '`REG_parameters`', 'la règle choisie par le site', { ton: 'p' });
    s.boite('atelier', 226, 84, 175, 58, 'Le précompilateur', '`M_PROC_compile_treatments` met la règle à la place du nom', { ton: 'm', plein: true });
    s.zone(431, 0, 196, 252, 'La fonction prête', { ton: 'm', sous: '`FUNC_<SEC>_…`' });
    s.boite('pret', 441, 84, 176, 58, 'Une fonction ordinaire', 'plus aucun nom à chercher pendant le calcul', { ton: 'b' });
    s.texte(443, 156, 172, 'Elle garde l’empreinte des règles employées. Si rien n’a changé, elle n’est pas refaite.', { taille: 'petit', ton: 'm' });
    s.fleche('modele', 'atelier', { par: 'd g' });
    s.fleche('formules', 'atelier', { par: 'b h', ton: 'm' });
    s.fleche('reg', 'atelier', { par: 'h b', ton: 'p', texte: 'si elle a été changée' });
    s.fleche('atelier', 'pret', { par: 'd g', ton: 'm' });
    return s;
  },

  empreinte: () => {
    const s = new Scene(627, 246);
    s.zone(0, 0, 196, 246, 'Ce que le calcul lit', { ton: 'n', sous: 'compteurs de `M_versions`' });
    [['mouvements', '218', '**219**'], ['budgets', '12', '12'], ['réglages', '7', '7']].forEach(([n, a, b], i) => {
      s.boite(`t${i}`, 12, 50 + i * 46, 172, 36, n, '', { ton: i ? 'b' : 'o', align: 'gauche', fond: true });
      s.texte(104, 61 + i * 46, 72, i ? b : `${a} puis ${b}`, { align: 'droite', ton: i ? 'n' : 'o' });
    });
    s.texte(12, 196, 172, 'Léa vient d’enregistrer une course : un seul compteur a bougé.', { taille: 'petit' });
    s.boite('emp', 232, 92, 132, 62, 'Empreinte', 'du code, du jour et des compteurs', { ton: 'm', plein: true });
    s.boite('oui', 409, 10, 218, 58, 'La même qu’au dernier calcul', 'on relit le résultat gardé', { ton: 'g' });
    s.boite('non', 409, 178, 218, 58, 'Différente', 'on refait le calcul, et lui seul', { ton: 'o' });
    s.boite('garde', 409, 98, 218, 50, '`M_fingerprints`', 'l’empreinte du résultat gardé', { ton: 'm' });
    s.fleche('t1', 'emp', { par: 'd g', ton: 'm' });
    s.fleche('emp', 'garde', { par: 'd g', ton: 'm', texte: '=\u202f?' });
    s.fleche('garde', 'oui', { par: 'h b', ton: 'g' });
    s.fleche('garde', 'non', { par: 'b h', ton: 'o' });
    return s;
  },

  issues: () => questions({
    larg: 262, rep: 250,
    items: [
      { q: 'Ce calcul garde-t-il son résultat ?', s: '29 procédures sur 83 le font', oui: 'non', r: '`direct`', rs: 'calculé à chaque lecture', rton: 'n', non: 'oui' },
      { q: 'L’empreinte est-elle restée la même ?', oui: 'oui', r: '`reutilise`', rs: 'le résultat gardé est relu tel quel', rton: 'g' },
      { q: 'On calcule et on répond tout de suite', s: 'rien n’est encore écrit', oui: '', r: '`recalcule`', rs: 'la personne a sa réponse', rton: 'o', non: 'puis, une fois la réponse partie' },
      { q: 'Quelqu’un l’a-t-il déjà enregistré ?', oui: 'oui', r: '`deja_enregistre`', rs: 'rien à faire', rton: 'n' },
    ],
    fin: { t: '`enregistre`', s: 'le résultat et son empreinte sont gardés', ton: 'g' },
  }),

  'aller-retours': () => {
    const s = new Scene(627, 266);
    const panneau = (x, titre, sous, n, ton) => {
      s.zone(x, 0, 300, 266, titre, { ton: 'n', sous });
      s.boite(`s${x}`, x + 14, 46, 104, 28, 'Serveur', '', { ton: 'm' });
      s.boite(`b${x}`, x + 182, 46, 104, 28, 'Base', '', { ton: 'm', plein: true });
      s.brut(`<path d="M${x + 66} 74 V250 M${x + 234} 74 V250" stroke="#94b2f0" stroke-width="1.2" stroke-dasharray="3 3"/>`);
    };
    panneau(0, 'Un calcul à la fois', 'chaque lecture attend la précédente', 0, 'r');
    panneau(327, 'Tous ensemble', '`M_PROC_open_batches`', 0, 'g');
    for (let i = 0; i < 7; i += 1) {
      s.ligne([[66, 88 + i * 20], [234, 88 + i * 20]], { ton: 'r', sans: false, epais: 1.2 });
      s.ligne([[234, 97 + i * 20], [66, 97 + i * 20]], { ton: 'n', sans: false, epais: 1.2, tirets: true });
    }
    s.texte(100, 232, 100, '**83 allers-retours**', { align: 'centre', ton: 'r', taille: 'moyen' });
    s.ligne([[393, 100], [561, 100]], { ton: 'm', sans: false, texte: 'ouvre tout', dy: -8 });
    s.ligne([[561, 126], [393, 126]], { ton: 'n', sans: false, tirets: true, texte: '83 résultats prêts', dy: -8 });
    s.ligne([[393, 160], [561, 160]], { ton: 'm', sans: false, texte: 'donne tout', dy: -8 });
    s.ligne([[561, 186], [393, 186]], { ton: 'n', sans: false, tirets: true, texte: 'toutes les lignes', dy: -8 });
    s.texte(427, 232, 100, '**2 allers-retours**', { align: 'centre', ton: 'g', taille: 'moyen' });
    return s;
  },

  garanties: () => {
    const s = new Scene(627, 214);
    const portes = [
      ['Un vrai type', 'date, entier, oui ou non', 'une date « 31/02 »'],
      ['Une garde', '166 règles sur les valeurs', 'un montant négatif'],
      ['Un lien', '76 liens entre tables', 'un budget qui n’existe pas'],
      ['Un passage', '82 changements d’état permis', 'rouvrir une enveloppe clôturée'],
    ];
    s.boite('d', 0, 40, 70, 62, 'Une donnée', '', { ton: 'b' });
    portes.forEach(([a, b, c], i) => {
      const x = 96 + i * 116;
      s.boite(`p${i}`, x, 24, 96, 94, a, b, { ton: 'm', plein: i === 0 ? false : false });
      s.boite(`r${i}`, x, 158, 96, 54, c, '', { ton: 'r', taille: 'mini' });
      s.fleche(`p${i}`, `r${i}`, { par: 'b h', ton: 'r', texte: 'refusé' });
      s.fleche(i ? `p${i - 1}` : 'd', `p${i}`, { par: 'd g', ton: 'g' });
    });
    s.boite('ok', 560, 40, 67, 62, 'Écrite', '', { ton: 'g', plein: true });
    s.fleche('p3', 'ok', { par: 'd g', ton: 'g' });
    return s;
  },

  'cle-composite': () => {
    const s = new Scene(627, 204);
    s.zone(0, 0, 300, 204, 'Profil de Léa', { ton: 'm' });
    s.zone(327, 0, 300, 204, 'Profil de Marc', { ton: 'f' });
    s.boite('mv', 14, 36, 122, 54, 'Course du 12', 'profil Léa, budget A', { ton: 'b' });
    s.boite('ba', 164, 36, 122, 54, 'Budget A', 'profil Léa', { ton: 'm' });
    s.boite('bb', 341, 124, 122, 54, 'Budget B', 'profil Marc', { ton: 'f' });
    s.boite('mv2', 14, 124, 122, 54, 'Course du 14', 'profil Léa, budget B', { ton: 'b' });
    s.fleche('mv', 'ba', { par: 'd g', ton: 'g' });
    s.fleche('mv2', 'bb', { par: 'd g', ton: 'r', tirets: true });
    s.brutDevant('<circle cx="313" cy="151" r="10" fill="#fff" stroke="#b91c1c" stroke-width="1.6"/><path d="M308.6 146.6 l8.8 8.8 M317.4 146.6 l-8.8 8.8" stroke="#b91c1c" stroke-width="1.8" stroke-linecap="round"/>');
    s.texte(477, 36, 138, 'Le lien porte deux valeurs, le profil et le budget. Il ne peut donc désigner qu’un budget du même profil.', { taille: 'petit' });
    return s;
  },

  'machine-enveloppe': () => machine({
    h: 196,
    etats: [
      { nom: 'a', x: 236, y: 14, l: 156, h: 44, t: 'Active', s: '`active`, à la naissance', ton: 'g' },
      { nom: 'b', x: 0, y: 76, l: 156, h: 44, t: 'Abandonnée', s: '`abandoned`', ton: 'p' },
      { nom: 'l', x: 471, y: 76, l: 156, h: 44, t: 'Libérée', s: '`released`', ton: 'p' },
      { nom: 'c', x: 236, y: 146, l: 156, h: 44, t: 'Clôturée', s: '`closed`, pour toujours', ton: 'n', plein: true },
    ],
    passages: [
      ['a', 'b', { par: 'g0.3 h0.35', texte: 'abandonner', place: 0.45 }],
      ['b', 'a', { par: 'h0.75 g0.75', texte: 'reprendre', ton: 'g', place: 0.55 }],
      ['a', 'l', { par: 'd0.3 h0.65', texte: 'libérer', place: 0.45 }],
      ['l', 'a', { par: 'h0.25 d0.75', texte: 'reprendre', ton: 'g', place: 0.55 }],
      ['a', 'c', { par: 'b h', texte: 'clôturer' }],
      ['b', 'c', { par: 'b g', texte: 'clôturer' }],
      ['l', 'c', { par: 'b d', texte: 'clôturer' }],
    ],
  }),

  'serie-occurrences': () => frise({
    h: 108, axe: 62,
    points: ['31 oct.', '30 nov.', '31 déc.', '31 janv.', '28 févr.', '31 mars', '30 avr.'].map((d, i) => ({ x: 42 + i * 88, t: d, s: i === 0 ? 'première' : '', ton: [1, 4, 6].includes(i) ? 'o' : 'm', creux: i > 1 })),
    bandes: [],
  }).texte(0, 86, 627, 'En orange, les mois trop courts : l’échéance se replie sur le dernier jour, puis revient au 31 dès que le mois le permet.', { align: 'centre' }),

  flux: () => {
    const s = new Scene(627, 262);
    s.boite('mvt', 0, 0, 200, 58, 'Mouvements enregistrés', 'réglés ou prévus', { ton: 'b' });
    s.boite('ser', 427, 0, 200, 58, 'Séries', 'loyer le 31, paie le 25', { ton: 'b' });
    s.boite('flux', 214, 84, 199, 50, '`M_EXT_1_flows`', 'une seule liste, sans doublon', { ton: 'v', plein: true });
    s.fleche('mvt', 'flux', { par: 'b g', ton: 'v' });
    s.fleche('ser', 'flux', { par: 'b d', ton: 'v' });
    s.brut('<path d="M0 206 H619" stroke="#64748b" stroke-width="1.4"/><path d="M619 202 L627 206 L619 210 Z" fill="#64748b"/><path d="M270 168 V238" stroke="#b91c1c" stroke-width="1.4" stroke-dasharray="4 3"/>');
    s.texte(232, 152, 76, '**aujourd’hui**', { align: 'centre', ton: 'r' });
    const pt = (x, l1, l2, ton, plein, tirets) => {
      s.brut(`<circle cx="${x}" cy="206" r="6" fill="${plein ? TONS[ton].fort : '#fff'}" stroke="${TONS[ton].fort}" stroke-width="1.7" ${tirets ? 'stroke-dasharray="2.6 2"' : ''}/>`);
      s.texte(x - 41, 170, 82, l1, { align: 'centre', ton }).texte(x - 41, 217, 82, l2, { align: 'centre', taille: 'mini' });
    };
    pt(56, '**loyer** 900 €', 'réglé', 'g', true);
    pt(160, '**courses** 46 €', 'réglées', 'g', true);
    pt(362, '**courses** 60 €', 'prévues', 'm', false);
    pt(464, '**loyer** 900 €', 'à venir, déduit', 'v', false, true);
    pt(562, '**paie** 2 500 €', 'à venir, déduite', 'v', false, true);
    s.ligne([[313, 134], [313, 160]], { ton: 'v', sans: false });
    return s;
  },

  'periodes-rangs': () => {
    const s = new Scene(627, 150);
    const cycles = [['`SEP26_00001`', '25 sept. au 24 oct.', '2026-09', '24320'], ['`OCT26_00002`', '25 oct. au 24 nov.', '2026-10', '24321'], ['`NOV26_00003`', '25 nov. au 24 déc.', '2026-11', '24322'], ['`DEC26_00004`', '25 déc. au 24 janv.', '2026-12', '24323']];
    s.texte(0, 12, 70, '**Période**').texte(0, 66, 70, '**Clé**').texte(0, 92, 70, '**Rang**').texte(0, 118, 70, '**Identifiant**');
    cycles.forEach(([id, d, cle, r], i) => {
      const x = 74 + i * 139;
      s.boite(null, x, 0, 134, 44, `Cycle ${i + 1}`, d, { ton: i === 3 ? 'v' : 'm', plein: i === 3 });
      s.texte(x, 66, 134, `\`${cle}\``, { align: 'centre' }).texte(x, 92, 134, `\`${r}\``, { align: 'centre' }).texte(x, 118, 134, id, { align: 'centre' });
      s.brut(`<path d="M${x} 58 H${x + 134} M${x} 84 H${x + 134} M${x} 110 H${x + 134}" stroke="#dfe5ee" stroke-width="1"/>`);
    });
    return s;
  },

  'cycle-ancre': () => {
    const s = new Scene(627, 156);
    const mois = ['Octobre', 'Novembre', 'Décembre', 'Janvier'];
    const L = 150;
    mois.forEach((m, i) => s.zone(13 + i * L, 0, L, 34, m, { ton: 'n', place: 'milieu', rayon: 0 }));
    const d25 = (i) => 13 + i * L + L * (24 / 31);
    s.zone(d25(0) - L, 62, L, 40, 'Cycle 1', { ton: 'm', place: 'milieu', rayon: 4 });
    s.zone(d25(0), 62, L, 40, 'Cycle 2', { ton: 'm', place: 'milieu', rayon: 4 });
    s.zone(d25(1), 62, L, 40, 'Cycle 3', { ton: 'm', place: 'milieu', rayon: 4 });
    s.zone(d25(2), 62, L, 40, 'Cycle 4', { ton: 'v', place: 'milieu', rayon: 4, fort: true, sous: 'en cours' });
    s.brut([0, 1, 2, 3].map((i) => `<path d="M${d25(i)} 34 V62" stroke="#c2410c" stroke-width="1.5"/><circle cx="${d25(i)}" cy="48" r="3.6" fill="#c2410c"/>`).join(''));
    s.brut([0, 1, 2].map((i) => `<path d="M${13 + (i + 1) * L - 4} 102 V112" stroke="#334155" stroke-width="1.3"/>`).join(''));
    [0, 1, 2].forEach((i) => s.texte(13 + (i + 1) * L - 46, 114, 84, ['loyer du 31', 'loyer du 30', 'loyer du 31'][i], { align: 'centre', taille: 'mini' }));
    s.texte(0, 134, 627, 'En orange, la paie du 25. Le loyer de fin de mois tombe donc toujours au début du cycle, jamais à sa fin.', { align: 'centre' });
    return s;
  },

  cloture: () => {
    const s = new Scene(627, 236);
    s.zone(0, 0, 196, 236, '1. Le cycle est terminé', { ton: 'n', sous: '`phase = to_close`' });
    s.boite('p1', 12, 48, 172, 40, 'Électricité, prévue, non réglée', 'point ouvert', { ton: 'o', taille: 'mini' });
    s.boite('p2', 12, 96, 172, 40, 'Loyer réglé', 'point clos', { ton: 'g', taille: 'mini' });
    s.boite('p3', 12, 144, 172, 40, 'Demande d’argent sans réponse', 'point ouvert', { ton: 'o', taille: 'mini' });
    s.texte(12, 194, 172, 'La liste vient des modules, par le piston des points.', { taille: 'mini' });
    s.zone(216, 0, 196, 236, '2. On décide', { ton: 'p', sous: 'point par point' });
    s.boite('d1', 228, 48, 172, 40, 'Régler ou annuler', '', { ton: 'b', taille: 'mini' });
    s.boite('d3', 228, 144, 172, 40, 'Reporter au cycle suivant', '`M_EXT_L_carryOver`', { ton: 'b', taille: 'mini' });
    s.zone(432, 0, 195, 236, '3. On clôture', { ton: 'm', sous: '`M_EXT_L_close`' });
    s.boite('c1', 444, 48, 171, 40, 'Figer les chiffres', 'dans un instantané', { ton: 'm', taille: 'mini' });
    s.boite('c2', 444, 96, 171, 40, 'Porter ce qui est reporté', 'vers le cycle choisi', { ton: 'm', taille: 'mini' });
    s.boite('c3', 444, 144, 171, 40, 'Marquer les décisions appliquées', '', { ton: 'm', taille: 'mini' });
    s.texte(444, 194, 171, 'Les trois gestes se font ensemble, ou pas du tout.', { taille: 'mini' });
    s.fleche('p1', 'd1', { par: 'd g' });
    s.fleche('p3', 'd3', { par: 'd g' });
    s.fleche('d1', 'c1', { par: 'd g', ton: 'p' });
    s.fleche('d3', 'c2', { par: 'd g', ton: 'p' });
    return s;
  },

  'vivant-fige': () => {
    const s = new Scene(627, 170);
    s.boite('q', 214, 0, 199, 50, 'Ce cycle est-il clôturé ?', '`M_FUNC_is_frozen`', { ton: 'n' });
    s.boite('v', 0, 92, 296, 78, 'Non : les chiffres sont vivants', 'Ils sont calculés à partir des données du moment. Corriger une dépense les change aussitôt.', { ton: 'g' });
    s.boite('f', 331, 92, 296, 78, 'Oui : les chiffres sont figés', 'Ils sont relus dans `M_snapshots` et `M_snapshot_items`. Rien de ce qui se passe ensuite ne les modifie.', { ton: 'm' });
    s.fleche('q', 'v', { par: 'g h', ton: 'g' });
    s.fleche('q', 'f', { par: 'd h', ton: 'm' });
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
        { v: 600, t: 'Plafond : 600 €', s: 'le montant et les ajouts accordés', align: 'droite', l: 180 },
        { v: 200, bas: true, t: 'Reste à payer : 400 €', s: 'plafond moins payé', l: 130, ton: 'g' },
      ],
    });
    s.brut(`<rect x="0" y="146" width="365.75" height="44" fill="${TONS.m.fond}" stroke="${TONS.m.trait}" stroke-width="1.2"/><rect x="365.75" y="146" width="156.75" height="44" fill="${TONS.m.fond}" stroke="${TONS.m.trait}" stroke-width="1.2"/><rect x="522.5" y="146" width="104.5" height="44" fill="#fff" stroke="${TONS.m.fort}" stroke-width="1.4" stroke-dasharray="4 3"/>`);
    s.texte(4, 155, 357, '**Part du cadre**', { align: 'centre', ton: 'm' }).texte(4, 169, 357, '350 €', { align: 'centre', taille: 'mini', ton: 'm' });
    s.texte(370, 155, 148, '**Part des roues**', { align: 'centre', ton: 'm' }).texte(370, 169, 148, '150 €', { align: 'centre', taille: 'mini', ton: 'm' });
    s.texte(526, 155, 97, '**Disponible**', { align: 'centre', ton: 'm' }).texte(526, 169, 97, '100 €', { align: 'centre', taille: 'mini', ton: 'm' });
    s.texte(0, 129, 120, '**Les parts**', {});
    return s;
  },

  'enveloppe-sante': () => questions({
    larg: 262, rep: 250,
    items: [
      { q: 'A-t-elle un montant et une date ?', oui: 'non', r: 'Pas encore attribuée', rs: '`unallocated`', rton: 'n', non: 'oui' },
      { q: 'A-t-il fallu accorder un dépassement ?', oui: 'oui', r: 'En déficit', rs: '`deficit`', rton: 'r' },
      { q: 'Ce qui est engagé dépasse-t-il le plafond ?', oui: 'oui', r: 'À risque', rs: '`at-risk`', rton: 'o' },
    ],
    fin: { t: 'Tout va bien', s: '`ok`', ton: 'g' },
  }),

  jauge: () => {
    const s = new Scene(627, 150);
    const L = 560;
    const x = (pc) => 12 + (pc / 115) * L;
    const zones = [[0, 50, '#c9e7d3', 'bas'], [50, 75, '#cfe0fb', 'moyen'], [75, 90, '#fbe9ae', 'haut'], [90, 100, '#fbd0a8', 'proche'], [100, 115, '#f3b4b4', 'dépassé']];
    s.brut(zones.map(([a, b, c]) => `<rect x="${x(a)}" y="58" width="${x(b) - x(a)}" height="30" fill="${c}"/>`).join('') + `<rect x="${x(0)}" y="58" width="${x(115) - x(0)}" height="30" rx="4" fill="none" stroke="#94a3b8" stroke-width="1"/><path d="M${x(100)} 50 V96" stroke="#7f1d1d" stroke-width="2"/>`);
    zones.forEach(([a, b, , n]) => s.texte(x(a), 66, x(b) - x(a), `**${n}**`, { align: 'centre', taille: b - a < 11 ? 'mini' : 'petit' }));
    [[50, '50 %'], [75, '75 %'], [90, '90 %'], [100, '100 %']].forEach(([p, n], i) => s.texte(x(p) - 24, 98, 48, n, { align: 'centre', taille: 'mini' }));
    [[45, '180 €'], [62.5, '250 €'], [77.5, '310 €'], [90, '360 €'], [100.6, '400,01 €']].forEach(([p, n], i) => { s.brut(`<path d="M${x(p)} 40 V57" stroke="#334155" stroke-width="1.2"/><path d="M${x(p) - 3.6} 51 L${x(p)} 57.5 L${x(p) + 3.6} 51 Z" fill="#334155"/>`); s.texte(x(p) - 30 + (i === 4 ? 10 : 0), 26, 60, `**${n}**`, { align: 'centre' }); });
    s.texte(0, 4, 300, 'Courses de Léa, sur un plafond de 400 €', {});
    s.texte(0, 124, 627, 'À 360 € comme à 400 €, la réponse est « proche du plafond ». Elle ne devient « dépassé » qu’au premier centime de trop.', { align: 'centre' });
    return s;
  },

  etages: () => {
    const s = new Scene(627, 326);
    // Le titre de l’étage 0 est sous ses boîtes : les flèches montent sans le traverser.
    s.zone(0, 236, 627, 90, '', { ton: 'o' });
    s.texte(11, 288, 300, 'Étage 0 : l’admission', { taille: 'moyen', ton: 'o', gras: true });
    s.texte(11, 304, 300, 'sept vues, remplies par les modules', { ton: 'o' });
    s.zone(0, 122, 627, 74, 'Étage 1 : la projection', { ton: 'v' });
    s.zone(0, 0, 627, 82, 'Étage 2 : la synthèse', { ton: 'm' });
    const v0 = ['movements', 'series', 'envelope_ links', 'items', 'points', 'taxonomy', 'events'];
    v0.forEach((n, i) => s.boite(`z${i}`, 10 + i * 87.6, 245, 82, 38, `\`${n.replace(' ', '')}\``, '', { ton: 'b', taille: 'mini' }));
    s.boite('flux', 40, 146, 150, 38, '`M_EXT_1_flows`', '', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('taxo', 437, 146, 150, 38, '`M_EXT_1_taxonomy`', '', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('env', 122, 30, 150, 40, '`M_EXT_2_envelopes`', '', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('pts', 300, 30, 150, 40, '`M_EXT_2_points`', '', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('pla', 467, 30, 150, 40, '`M_EXT_2_caps`', '', { ton: 'm', plein: true, taille: 'mini' });
    s.fleche('z0', 'flux', { par: 'h b0.1', ton: 'o', via: 216 });
    s.fleche('z1', 'flux', { par: 'h0.3 b0.6', ton: 'o', via: 216 });
    s.fleche('z2', 'env', { par: 'h b0.62', ton: 'o', via: 208 });
    s.fleche('z3', 'env', { par: 'h b0.88', ton: 'o', via: 216 });
    s.fleche('z4', 'pts', { par: 'h b', ton: 'o', via: 208 });
    s.fleche('z5', 'taxo', { par: 'h b', ton: 'o', via: 216 });
    return s;
  },

  familles: () => {
    const s = new Scene(627, 236);
    const f = [
      ['C', 'Contrat', 'dit la forme attendue d’une donnée', '`M_EXT_C_schema`', 'm'],
      ['G', 'Garde', 'refuse une écriture qui ne respecte pas une règle', '`M_EXT_G_FrozenStartPoint`', 'r'],
      ['H', 'Suite', 'ajoute un geste après une écriture', '`M_EXT_H_SyncBudgetNameToProject`', 'g'],
      ['T', 'Traducteur', 'fait correspondre les mots du Moteur et ceux du site', '`M_EXT_T_envelope`', 'v'],
      ['L', 'Levier', 'actionne un geste du Moteur, d’un seul mouvement', '`M_EXT_L_close`', 'o'],
    ];
    f.forEach(([l, n, d, ex, ton], i) => {
      const y = i * 48;
      s.boite(null, 0, y, 42, 40, l, '', { ton, plein: true, taille: 'grand' });
      s.boite(null, 50, y, 330, 40, n, d, { ton, align: 'gauche' });
      s.boite(null, 388, y, 239, 40, ex, '', { ton: 'b', taille: 'mini' });
    });
    return s;
  },

  demarrage: () => chaine({
    h: 58, saut: 32,
    etapes: [
      { t: 'Lire les fiches', s: 'chaque module est vérifié' },
      { t: 'Ouvrir la base', s: 'même version ? sinon, arrêt', ton: 'm' },
      { t: 'Charger les catalogues', s: 'tables, états, formules', ton: 'm' },
      { t: 'Préparer le guichet', s: 'Object Management' },
      { t: 'Reconnaître les applications', s: 'signatures et profils' },
      { t: 'Brancher les lectures', s: 'soixante-quinze noms' },
      { t: 'Donner les portées', s: 'puis préparer chaque module', ton: 'm' },
      { t: 'Ouvrir la porte', s: 'le serveur répond', ton: 'g', plein: true },
    ],
  }),

  portees: () => {
    const s = new Scene(627, 250);
    s.zone(0, 0, 420, 250, 'Ce que voit le module Budget', { ton: 'm' });
    s.zone(447, 0, 180, 250, 'Ce qu’il ne voit pas', { ton: 'n', tirets: true });
    s.boite('budget', 135, 96, 150, 58, 'Budget', 'niveau 2', { ton: 'm', plein: true });
    s.boite('propres', 135, 34, 150, 40, 'Ses propres données', 'en lecture et en écriture', { ton: 'b', taille: 'mini' });
    s.boite('outils', 135, 194, 150, 44, 'Les outils du Moteur', 'écrire, lire, régler, dater', { ton: 'b', taille: 'mini' });
    s.boite('core', 12, 66, 98, 40, 'Core', 'déclaré', { ton: 'b', taille: 'mini' });
    s.boite('users', 12, 144, 98, 40, 'Users', 'déclaré', { ton: 'b', taille: 'mini' });
    s.boite('cycle', 310, 66, 98, 40, 'Cycle', 'déclaré', { ton: 'b', taille: 'mini' });
    s.boite('fn', 310, 144, 98, 40, 'Financement', 'déclaré', { ton: 'b', taille: 'mini' });
    s.fleche('budget', 'propres', { par: 'h b', ton: 'm' });
    s.fleche('budget', 'outils', { par: 'b h', ton: 'm' });
    s.fleche('budget', 'core', { par: 'g0.3 d', ton: 'm' });
    s.fleche('budget', 'users', { par: 'g0.7 d', ton: 'm' });
    s.fleche('budget', 'cycle', { par: 'd0.3 g', ton: 'm' });
    s.fleche('budget', 'fn', { par: 'd0.7 g', ton: 'm' });
    [['Patrimoine', 'même niveau, même rôle'], ['BPM, Budget Famille', 'au-dessus de lui'], ['La base', 'personne ne l’ouvre seul'], ['Les autres profils', 'une autre partition']].forEach(([a, b], i) => s.boite(null, 459, 36 + i * 52, 156, 42, a, b, { ton: 'n', taille: 'mini' }));
    return s;
  },

  partitions: () => {
    const s = new Scene(627, 296);
    s.zone(0, 0, 627, 150, 'La mémoire du serveur', { ton: 'm', sous: 'soixante-quatre partitions au plus' });
    s.zone(0, 196, 627, 100, '', { ton: 'n' });
    s.texte(330, 206, 285, '**La base** garde toutes les partitions, toujours', { align: 'droite' });
    s.boite('c', 12, 52, 140, 84, 'Partition commune', 'réglages du site, catalogues chargés une fois', { ton: 'p' });
    s.boite('l', 168, 52, 210, 84, 'Léa, révision 318', 'ses objets, son journal, et les chiffres déjà calculés', { ton: 'm', plein: true });
    s.boite('m', 394, 52, 130, 84, 'Marc, révision 57', 'servie il y a une minute', { ton: 'b' });
    s.boite('x', 540, 52, 75, 84, 'la place suivante', '', { ton: 'n', taille: 'mini' });
    ['commune', 'Léa', 'Marc', 'Nina', 'Paul', 'Zoé'].forEach((n, i) => s.boite(`b${i}`, 12 + i * 101.6, 240, 95, 42, n, '', { ton: i === 0 ? 'p' : i === 1 ? 'm' : 'b', forme: 'base', taille: 'mini' }));
    s.fleche('b0', 'c', { par: 'h b', ton: 'p', via: 173 });
    s.fleche('b1', 'l', { par: 'h b0.1', ton: 'm', via: 173 });
    s.fleche('b2', 'm', { par: 'h b', ton: 'n', via: 173, texte: 'lues à la demande' });
    return s;
  },

  transaction: () => {
    const s = new Scene(627, 268);
    s.zone(152, 92, 475, 78, '', { ton: 'm' });
    s.texte(162, 97, 300, '**Une seule transaction dans la base**', { ton: 'm', taille: 'mini' });
    const e = (n, x, y, l, h, t1, t2, o) => { s.boite(`e${n}`, x, y, l, h, t1, t2, o); s.pastille(x + 13, y, n, { ton: 'm' }); };
    e(1, 0, 10, 146, 56, 'Un brouillon', 'copie privée de la partition', { ton: 'b' });
    e(2, 172, 10, 200, 56, 'La commande travaille', 'elle vérifie et modifie le brouillon', { ton: 'b' });
    e(3, 398, 10, 229, 56, 'Les différences', 'seul ce qui a changé partira ; l’audit le contrôle', { ton: 'b' });
    e(4, 502, 118, 116, 44, 'La révision', 'n’a pas bougé ?', { ton: 'b', taille: 'mini' });
    e(5, 336, 118, 146, 44, 'Les lignes', 'gardes, liens, journal', { ton: 'b', taille: 'mini' });
    e(6, 162, 118, 154, 44, 'Les chiffres touchés', 'recalculés par la base', { ton: 'b', taille: 'mini' });
    e(7, 0, 115, 126, 50, 'Confirmée', 'ou tout est annulé', { ton: 'g', plein: true });
    e(8, 0, 206, 300, 56, 'La mémoire est mise à jour', 'la réponse part avec les nouveaux chiffres', { ton: 'b' });
    e(9, 327, 206, 300, 56, 'Les pages ouvertes sont prévenues', 'sur ce serveur et sur les autres', { ton: 'b' });
    s.fleche('e1', 'e2', { par: 'd g', ton: 'm' });
    s.fleche('e2', 'e3', { par: 'd g', ton: 'm' });
    s.fleche('e3', 'e4', { par: 'b0.70742 h0.5', ton: 'm' });
    s.fleche('e4', 'e5', { par: 'g d', ton: 'm' });
    s.fleche('e5', 'e6', { par: 'g d', ton: 'm' });
    s.fleche('e6', 'e7', { par: 'g d', ton: 'g' });
    s.fleche('e7', 'e8', { par: 'b h0.21', ton: 'm' });
    s.fleche('e8', 'e9', { par: 'd g', ton: 'm' });
    return s;
  },

  commande: () => chaine({
    h: 62, saut: 34,
    etapes: [
      { t: 'La demande arrive', s: 'avec sa clé ou sa révision' },
      { t: 'Déjà traitée ?', s: 'le carnet de reçus répond', ton: 'p' },
      { t: 'L’objet est à lui ?', s: 'sinon : introuvable' },
      { t: 'La bonne révision ?', s: 'sinon : `STALE_VERSION`' },
      { t: 'Les champs', s: 'type, bornes, listes, état permis' },
      { t: 'Les gardes', s: 'une seule peut refuser', ton: 'r' },
      { t: 'L’écriture', s: 'puis les suites', ton: 'm', plein: true },
      { t: 'La trace', s: 'reçu, journal, réponse', ton: 'g' },
    ],
  }),

  'lecture-nommee': () => sequence({
    acteurs: [{ nom: 'Module', sous: 'connaît un nom', ton: 'b' }, { nom: 'm_shell', sous: 'prépare la page', ton: 'm' }, { nom: 'Base du Moteur', sous: 'calcule ou ressert', ton: 'm', plein: true }],
    messages: [
      { chez: 1, t: 'La page demandée emploie six lectures', s: 'déjà en mémoire pour ce jour et cette révision ? sinon, on demande', l: 300, h: 42 },
      { de: 1, a: 2, texte: 'ouvre les six' },
      { chez: 2, t: 'Une empreinte par procédure', s: 'resservie telle quelle, ou recalculée', l: 200, h: 42 },
      { de: 2, a: 1, texte: 'toutes les lignes', retour: true },
      { de: 0, a: 1, texte: '`fnEnveloppes`, s’il te plaît' },
      { de: 1, a: 0, texte: 'les lignes, rangées par identifiant', retour: true },
    ],
  }),

  'appel-signe': () => {
    const s = new Scene(627, 250);
    s.zone(0, 0, 150, 250, 'Applications', { ton: 'n', sous: 'niveau 3' });
    s.zone(180, 0, 250, 250, 'Le m_shell', { ton: 'm', sous: 'contrôle et apporte les consignes' });
    s.zone(460, 0, 167, 250, 'Service', { ton: 'n', sous: 'niveau 2' });
    s.boite('bpm', 11, 62, 128, 52, 'BPM', 'signe ses appels', { ton: 'b' });
    s.boite('fam', 11, 170, 128, 52, 'Budget Famille', 'signe ses appels', { ton: 'b' });
    s.boite('ctl', 192, 104, 96, 74, 'Contrôle', 'signature connue ? active ? service déclaré ?', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('p1', 312, 54, 106, 62, 'Consignes de BPM', 'facturer : `cycle`', { ton: 'p', taille: 'mini' });
    s.boite('p2', 312, 166, 106, 62, 'Consignes de Famille', 'facturer : `none`', { ton: 'p', taille: 'mini' });
    s.boite('srv', 472, 104, 143, 74, 'Financement', 'un seul code, qui lit ses consignes', { ton: 'b' });
    s.fleche('bpm', 'ctl', { par: 'd g0.25', ton: 'n', via: 165 });
    s.fleche('fam', 'ctl', { par: 'd g0.75', ton: 'n', via: 165 });
    s.fleche('ctl', 'p1', { par: 'h0.5 g', ton: 'm' });
    s.fleche('ctl', 'p2', { par: 'b0.5 g', ton: 'm' });
    s.fleche('p1', 'srv', { par: 'd h', ton: 'p' });
    s.fleche('p2', 'srv', { par: 'd b', ton: 'p' });
    return s;
  },

  'porte-chub': () => {
    const s = new Scene(627, 306);
    s.boite('ecran', 0, 0, 627, 36, 'Un écran, quelle que soit l’interface', '', { ton: 'b' });
    s.zone(0, 64, 627, 178, 'Le serveur du Moteur', { ton: 'm' });
    s.boite('d', 12, 92, 186, 34, '`demande`', '', { ton: 'o', taille: 'mini' });
    s.boite('f', 220, 92, 186, 34, '`flux`', '', { ton: 'o', taille: 'mini' });
    s.boite('t', 428, 92, 186, 34, '`telecharger`', '', { ton: 'o', taille: 'mini' });
    const cases = [['garde', 'Garde', 'd’où vient-elle ?'], ['ident', 'Identité', 'qui demande ?'], ['bus', 'Bus CHUB', 'cette demande existe-t-elle ? est-elle complète ?'], ['droit', 'Droits', 'a-t-il le droit ?'], ['part', 'Partition', 'on se place chez le bon profil']];
    cases.forEach(([n, a, b], i) => { s.boite(n, 12 + i * 121.6, 160, 116, 66, a, b, { ton: n === 'bus' ? 'o' : 'b', taille: 'mini' }); s.pastille(12 + i * 121.6 + 13, 160, i + 1, { ton: 'm' }); });
    s.boite('module', 180, 270, 267, 36, 'Le module qui sait répondre', '', { ton: 'n' });
    s.fleche('ecran', 'd', { par: 'b0.168 h', double: true, ton: 'o' });
    s.fleche('f', 'ecran', { par: 'h b0.499', ton: 'o', tirets: true });
    s.fleche('ecran', 't', { par: 'b0.831 h', double: true, ton: 'o' });
    s.ligne([[105, 126], [105, 143], [70, 143], [70, 151]], { ton: 'm', sans: false });
    s.fleche('part', 'module', { par: 'b d', ton: 'm' });
    s.fleche('module', 'garde', { par: 'g b', ton: 'g', tirets: true, texte: 'la réponse, rangée', place: 0.42 });
    return s;
  },

  simulateur: () => {
    const nominal = [3000, 4290, 5618.7, 6987.26, 4067.15, 5389.16, 6750.83, 8153.35, 9597.95, 11085.89, 12618.47];
    const reel = [3000, 4205.88, 5400.52, 6584.25, 3757.42, 4881.13, 5994.54, 7097.98, 8191.76, 9276.18, 10351.54];
    const s = new Scene(627, 292);
    const X = (i) => 56 + i * 42.6;
    const Y = (v) => 250 - (v / 14000) * 226;
    const grille = [0, 4000, 8000, 12000].map((v) => `<path d="M56 ${Y(v)} H482" stroke="${v ? '#e2e8f0' : '#94a3b8'}" stroke-width="1"/>${t(48, Y(v) + 3.6, v ? `${v / 1000} 000 €` : '0 €', { taille: 9.6, ton: '#5b6779', ancre: 'end' })}`).join('');
    const axe = nominal.map((_, i) => t(X(i), 266, String(2026 + i), { taille: 9.6, ton: '#5b6779', ancre: 'middle' })).join('');
    const ligne = (d, ton, extra = '') => `<path d="${d.map((v, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(v)}`).join(' ')}" fill="none" stroke="${ton}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
    const points = (d, ton) => [0, 3, 4, 10].map((i) => `<circle cx="${X(i)}" cy="${Y(d[i])}" r="4" fill="${ton}" stroke="#fff" stroke-width="2"/>`).join('');
    s.brut(grille + axe + ligne(reel, '#c2410c') + ligne(nominal, '#5b21b6') + points(reel, '#c2410c') + points(nominal, '#5b21b6'));
    s.brut(`<path d="M${X(3.5)} 52 V${Y(6100)}" stroke="#64748b" stroke-width="1" stroke-dasharray="3 3"/>`);
    s.texte(X(3.5) - 78, 22, 156, '**2030, le voyage**', { align: 'centre' }).texte(X(3.5) - 78, 35, 156, '4 330 € quittent le compte', { align: 'centre', taille: 'mini' });
    s.texte(494, Y(12618) - 14, 133, '**12 618 €**', { taille: 'moyen' }).texte(494, Y(12618) + 2, 133, 'ce que montrera le compte', { taille: 'mini' });
    s.texte(494, Y(10351) - 6, 133, '**10 352 €**', { taille: 'moyen' }).texte(494, Y(10351) + 10, 133, 'ce que cela vaudra en euros de 2026', { taille: 'mini' });
    return s;
  },

  meteo: () => {
    const s = new Scene(627, 176);
    const soleil = (x, y, r = 11) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f5c542" stroke="#b7791f" stroke-width="1.2"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const [c, d] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]; return `<path d="M${x + c * (r + 4)} ${y + d * (r + 4)} L${x + c * (r + 9)} ${y + d * (r + 9)}" stroke="#b7791f" stroke-width="1.8" stroke-linecap="round"/>`; }).join('')}`;
    const nuage = (x, y, f = '#e2e8f0', c = '#64748b') => `<path d="M${x - 20} ${y + 10} a9 9 0 0 1 1 -18 a13 13 0 0 1 24 -5 a10 10 0 0 1 15 9 a7.4 7.4 0 0 1 -1 14 Z" fill="${f}" stroke="${c}" stroke-width="1.3" stroke-linejoin="round"/>`;
    const cas = [
      ['Orage', 'deux alertes ou plus', 'r', (x, y) => `${nuage(x, y - 5, '#94a3b8', '#334155')}<path d="M${x + 1} ${y + 7} l-7 11 h7 l-4 10 l12 -14 h-7 l4 -7 Z" fill="#f5c542" stroke="#b7791f" stroke-width="1"/>`],
      ['Nuages', 'une alerte', 'o', (x, y) => nuage(x, y, '#cbd5e1', '#475569')],
      ['Éclaircies', 'aucune alerte, mais un point à regarder ou inconnu', 'p', (x, y) => `${soleil(x + 9, y - 8, 9)}${nuage(x - 4, y + 3)}`],
      ['Soleil', 'tout va bien', 'g', (x, y) => soleil(x, y)],
    ];
    cas.forEach(([a, b, ton, dessin], i) => {
      const x = i * 159;
      s.zone(x, 0, 150, 176, '', { ton });
      s.brut(dessin(x + 75, 44));
      s.texte(x + 8, 84, 134, `**${a}**`, { align: 'centre', ton, taille: 'moyen' });
      s.texte(x + 12, 106, 126, b, { align: 'centre' });
    });
    return s;
  },

  'parcours-lecture': () => sequence({
    acteurs: [{ nom: 'Écran', sous: 'Budget de Léa', ton: 'b' }, { nom: 'm_shell', sous: 'accueille et prépare', ton: 'm' }, { nom: 'Module', sous: 'compose la vue', ton: 'b' }, { nom: 'Base', sous: 'calcule ou ressert', ton: 'm', plein: true }],
    messages: [
      { de: 0, a: 1, texte: 'la page demandée' },
      { chez: 1, t: 'Qui demande, pour quel profil ?', s: 'la révision en mémoire est-elle la bonne ?', l: 196, h: 38 },
      { de: 1, a: 3, texte: 'ouvre six lectures d’un coup' },
      { chez: 3, t: 'Six empreintes comparées', s: 'quatre resservies, deux recalculées', l: 176, h: 38 },
      { de: 3, a: 1, texte: 'toutes les lignes, d’un coup', retour: true },
      { de: 1, a: 2, texte: 'à lui de répondre' },
      { chez: 2, t: 'Lit par nom et compose', s: 'aucun calcul à refaire', l: 160, h: 38 },
      { de: 2, a: 1, texte: 'la vue', retour: true },
      { de: 1, a: 0, texte: 'la réponse, rangée' },
      { de: 1, a: 3, texte: 'range les deux résultats neufs' },
    ],
  }),

  'parcours-ecriture': () => sequence({
    acteurs: [{ nom: 'Écran', sous: 'le téléphone de Léa', ton: 'b' }, { nom: 'm_shell', sous: 'garde et transmet', ton: 'm' }, { nom: 'Module', sous: 'connaît la règle', ton: 'b' }, { nom: 'Base', sous: 'vérifie et confirme', ton: 'm', plein: true }],
    messages: [
      { de: 0, a: 1, texte: '`ENTREE.CREER`' },
      { chez: 1, t: 'Déjà traitée ?', s: 'le carnet de reçus répond non', l: 164, h: 38 },
      { de: 1, a: 2, texte: 'crée cette dépense' },
      { chez: 2, t: 'Travaille sur un brouillon', s: 'période ouverte ? argent permis ?', l: 172, h: 38 },
      { de: 2, a: 1, texte: 'ce qui change', retour: true },
      { de: 1, a: 3, texte: 'la dépense, le reçu, le journal' },
      { chez: 3, t: 'Garanties, compteurs, chiffres', s: 'les lectures touchées sont recalculées', l: 184, h: 38 },
      { de: 3, a: 1, texte: 'confirmé, avec les nouveaux chiffres', ton: 'g' },
      { de: 1, a: 0, texte: 'la réponse' },
      { chez: 1, t: 'Prévient les autres pages de Léa', l: 196, h: 26 },
    ],
  }),

  'parcours-formule': () => sequence({
    acteurs: [{ nom: 'Page des réglages', sous: 'un administrateur', ton: 'b' }, { nom: 'm_shell', sous: 'contrôle et traduit', ton: 'm' }, { nom: 'Base', sous: 'recompile', ton: 'm', plein: true }],
    messages: [
      { de: 0, a: 1, texte: 'la formule et la révision lue' },
      { chez: 1, t: 'A-t-il le droit ? La formule se lit-elle ?', s: 'ingrédients connus, puis traduction en SQL', l: 244, h: 38 },
      { de: 1, a: 2, texte: 'le réglage, le carnet, la traduction' },
      { chez: 2, t: '`M_PROC_compile_treatments`', s: 'seules les fonctions concernées sont refaites', l: 206, h: 38 },
      { chez: 2, t: 'Les compteurs avancent', s: 'les anciens résultats ne servent plus', l: 206, h: 38 },
      { de: 2, a: 1, texte: 'confirmé', ton: 'g' },
      { de: 1, a: 0, texte: 'la formule en vigueur' },
      { chez: 1, t: 'Prévient toutes les pages ouvertes', s: 'tous les profils sont concernés', l: 220, h: 38 },
    ],
  }),

  'parcours-cloture': () => sequence({
    acteurs: [{ nom: 'Écran', sous: 'Léa confirme', ton: 'b' }, { nom: 'm_shell', sous: 'garde et transmet', ton: 'm' }, { nom: 'Module', sous: 'connaît la règle', ton: 'b' }, { nom: 'Base', sous: 'fige et confirme', ton: 'm', plein: true }],
    messages: [
      { de: 0, a: 1, texte: 'le résultat lu' },
      { de: 1, a: 2, texte: 'clôture ce cycle' },
      { chez: 2, t: 'Tous les points traités ?', s: 'cohérent ? toujours le même résultat ?', l: 190, h: 38 },
      { de: 2, a: 1, texte: 'ce qui change', retour: true },
      { de: 1, a: 3, texte: 'cinq écritures, une transaction' },
      { chez: 3, t: 'Fige l’instantané', s: 'range le résultat, reporte, ouvre la suite', l: 192, h: 38 },
      { de: 3, a: 1, texte: 'confirmé', ton: 'g' },
      { de: 1, a: 0, texte: 'cycle clôturé' },
    ],
  }),

  installation: () => chaine({
    h: 60, saut: 32,
    etapes: [
      { t: 'Une base vide', s: 'sinon, refus' },
      { t: 'Les tables du Moteur', s: 'catalogues, journal, compteurs', ton: 'm' },
      { t: 'Les tables des modules', s: 'tirées de leurs déclarations' },
      { t: 'Les garanties', s: 'posées, puis vérifiées', ton: 'r' },
      { t: 'Les réglages d’usine', s: 'formules, listes, applications', ton: 'p' },
      { t: 'Les pièces du Moteur', s: 'noyau, étages, organes', ton: 'm' },
      { t: 'Les calculs des sections', s: 'procédures et résultats' },
      { t: 'La version', s: 'inscrite, puis tout est confirmé', ton: 'g', plein: true },
    ],
  }),

  rechargement: () => {
    const s = new Scene(627, 250);
    s.boite('sauve', 0, 8, 180, 40, 'Une sauvegarde', 'avant de commencer', { ton: 'b' });
    s.boite('old', 0, 84, 180, 86, 'La base actuelle', 'lue, jamais modifiée', { ton: 'n', forme: 'base' });
    s.boite('vide', 447, 8, 180, 40, 'Une base vide', 'à côté de la première', { ton: 'b' });
    s.boite('new', 447, 84, 180, 86, 'La base neuve', 'montée par l’installateur', { ton: 'm', forme: 'base' });
    s.boite('copie', 236, 84, 155, 38, 'Les données sont recopiées', '', { ton: 'b', taille: 'mini' });
    s.boite('cmp', 236, 132, 155, 38, 'Puis comparées', 'lignes et contenu', { ton: 'p', taille: 'mini' });
    s.boite('ech', 130, 206, 367, 44, 'Les noms sont échangés', 'la neuve sert le site, l’ancienne est gardée sous un nom daté', { ton: 'g', plein: true });
    s.fleche('old', 'sauve', { par: 'h b', ton: 'n' });
    s.fleche('vide', 'new', { par: 'b h', ton: 'm' });
    s.fleche('old', 'copie', { par: 'd0.22 g', ton: 'm' });
    s.fleche('copie', 'new', { par: 'd g0.22', ton: 'm' });
    s.fleche('cmp', 'old', { par: 'g d0.78', ton: 'p' });
    s.fleche('cmp', 'new', { par: 'd g0.78', ton: 'p' });
    s.fleche('cmp', 'ech', { par: 'b h', ton: 'g', texte: 'si tout concorde' });
    [[13, 8, 1], [460, 8, 2], [460, 88, 3], [249, 84, 4], [249, 132, 5], [143, 206, 6]].forEach(([x, y, n]) => s.pastille(x, y, n, { ton: 'm' }));
    return s;
  },

  'ajouter-module': () => {
    const s = new Scene(627, 226);
    s.zone(0, 0, 627, 84, 'Ce que l’on écrit', { ton: 'm' });
    s.zone(0, 104, 627, 72, 'Ce que le Moteur fait', { ton: 'n' });
    const c = [['La déclaration', 'ses objets, leurs champs, leurs liens', 'Tables, garanties, liens', 'et la validation des saisies'], ['Les calculs', 'une fonction par tableau', 'Procédures et empreintes', 'le résultat gardé, la lecture nommée'], ['Les branches', 'ce qu’il verse à l’étage 0', 'Échéancier, enveloppes…', 'qui le voient sans rien changer']];
    c.forEach(([a, b, d, e], i) => {
      s.boite(`a${i}`, 10 + i * 206, 30, 195, 44, a, b, { ton: 'm', plein: true });
      s.boite(`b${i}`, 10 + i * 206, 124, 195, 44, d, e, { ton: 'b' });
      s.fleche(`a${i}`, `b${i}`, { par: 'b0.86 h0.86', ton: 'm' });
    });
    s.boite('fin', 160, 196, 307, 30, 'Des chiffres à l’écran', '', { ton: 'g', plein: true });
    [0, 1, 2].forEach((i) => s.fleche(`b${i}`, 'fin', { par: i === 0 ? 'b g' : i === 1 ? 'b h' : 'b d', ton: 'g' }));
    return s;
  },

  'moteur-nu-branche': () => {
    const s = new Scene(627, 236);
    const col = [['Atelier de réparation', 'des clients, des tickets', false], ['Trésorerie', 'comptes, enveloppes, plafonds', true], ['RJS Forecast', 'budget, patrimoine, projets…', true]];
    col.forEach(([a, b, forecast], i) => {
      const x = i * 213;
      s.zone(x, 0, 201, 236, '', { ton: i === 2 ? 'm' : 'n' });
      s.boite(`t${i}`, x + 10, 10, 181, 50, a, b, { ton: i === 2 ? 'g' : 'o', plein: i === 2 });
      s.boite(`s${i}`, x + 10, 96, 181, 32, 'm_shell', '', { ton: 'm' });
      s.boite(`f${i}`, x + 10, 136, 181, 38, 'Moteur Forecast', forecast ? '' : 'présent, mais sans emploi', { ton: forecast ? 'm' : 'n', forme: forecast ? 'carte' : 'nu' });
      s.boite(`g${i}`, x + 10, 182, 181, 42, 'Moteur Général', '', { ton: 'm', plein: true });
      s.fleche(`t${i}`, `s${i}`, { par: 'b h', ton: 'n', double: true });
    });
    return s;
  },

  'garde-fous': () => colonnes({
    haut: 58, carte: 42,
    cols: [
      { titre: 'On écrit du code', sous: 'avant d’entrer dans le site', ton: 'm', items: [['Six règles du Moteur', 'noms, étages, imports'], ['Aucune structure touchée', 'dans le code du serveur'], ['164 fichiers de tests', 'sur des bases jetables']] },
      { titre: 'On installe', sous: 'dans la base', ton: 'v', items: [['Tout ou rien', 'une seule transaction'], ['242 garanties', 'vérifiées ligne par ligne'], ['Données comparées', 'table par table']] },
      { titre: 'On démarre', sous: 'à chaque lancement', ton: 'o', items: [['Même version ?', 'la base et le code'], ['Modules bien formés ?', 'niveaux et dépendances'], ['Sinon, arrêt', 'avec la commande à lancer']] },
      { titre: 'Chaque nuit', sous: 'pendant que tout dort', ton: 'g', items: [['Sauvegarde relue', 'dans une base jetable'], ['Intégrité', 'tous les profils'], ['Résultats refaits', 'et comparés']] },
    ],
  }),
});
