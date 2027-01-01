// Du texte d'une note de version à l'arbre complet : calcul pur, sans base. Une note ne dit que les liens directs (mère, père,
// conjoint) ; les deux côtés de chaque relation sortent d'ici, d'un même calcul.

/** Chaque lien, son nom à lire, et ce que l'autre côté peut dire en retour. C'est aussi la table `GEN_liens`. */
export const LIENS = Object.freeze({
  mere: ['Mère', ['enfant']],
  pere: ['Père', ['enfant']],
  enfant: ['Enfant', ['mere', 'pere']],
  grand_mere: ['Grand-mère', ['petit_enfant']],
  grand_pere: ['Grand-père', ['petit_enfant']],
  petit_enfant: ['Petit-enfant', ['grand_mere', 'grand_pere']],
  aieul: ['Aïeul', ['descendant']],
  descendant: ['Descendant', ['aieul']],
  frere_aine: ['Frère aîné', ['frere', 'soeur']],
  soeur_ainee: ['Sœur aînée', ['frere', 'soeur']],
  frere: ['Frère', ['frere', 'soeur', 'frere_aine', 'soeur_ainee']],
  soeur: ['Sœur', ['frere', 'soeur', 'frere_aine', 'soeur_ainee']],
  demi_frere: ['Demi-frère', ['demi_frere', 'demi_soeur']],
  demi_soeur: ['Demi-sœur', ['demi_frere', 'demi_soeur']],
  oncle: ['Oncle', ['neveu', 'niece']],
  tante: ['Tante', ['neveu', 'niece']],
  neveu: ['Neveu', ['oncle', 'tante']],
  niece: ['Nièce', ['oncle', 'tante']],
  cousin: ['Cousin', ['cousin', 'cousine']],
  cousine: ['Cousine', ['cousin', 'cousine']],
  epoux: ['Époux', ['epoux', 'epouse']],
  epouse: ['Épouse', ['epoux', 'epouse']],
  autre_union: ['Autre union', ['autre_union']],
  belle_mere: ['Belle-mère', ['gendre', 'bru', 'bel_enfant']],
  beau_pere: ['Beau-père', ['gendre', 'bru', 'bel_enfant']],
  gendre: ['Gendre', ['belle_mere', 'beau_pere']],
  bru: ['Bru', ['belle_mere', 'beau_pere']],
  bel_enfant: ['Bel-enfant', ['belle_mere', 'beau_pere']],
  beau_frere: ['Beau-frère', ['beau_frere', 'belle_soeur']],
  belle_soeur: ['Belle-sœur', ['beau_frere', 'belle_soeur']],
  allie: ['Parent par alliance', ['allie']],
});

const ID = /^[a-z][a-z0-9_]{1,29}$/;
const CHAMPS = new Set(['id', 'prenom', 'nom', 'genre', 'mere', 'pere', 'conjoint', 'aine', 'application', 'ecran', 'codeOutil']);
/** L'identité ne change pas : une table garde son nom et son id d'une livraison à l'autre. */
const MODIFIABLES = new Set(['nom', 'application', 'ecran', 'codeOutil']);
const refuser = (message) => { throw new Error(`Généalogie : ${message}`); };

function verifierChamps(fiche, permis, note) {
  for (const champ of Object.keys(fiche)) {
    if (champ !== 'id' && !permis.has(champ)) refuser(`« ${champ} » n'est pas permis pour « ${fiche.id} » (note « ${note.titre} »).`);
  }
}

/** Lit les notes dans l'ordre et rend les personnes, contrôlées, avec leur niveau, leur parenté, leur rang et leur table. */
export function lirePersonnes(notes) {
  const personnes = new Map();
  for (const note of notes) {
    if (!note?.titre || !/^\d{4}-\d{2}-\d{2}$/.test(note.date ?? '')) refuser('une note de version porte un titre et une date (AAAA-MM-JJ).');
    for (const ne of note.naissances ?? []) {
      verifierChamps(ne, CHAMPS, note);
      if (!ID.test(ne.id ?? '')) refuser(`id « ${ne.id} » invalide (minuscules, chiffres et _ seulement).`);
      if (personnes.has(ne.id)) refuser(`« ${ne.id} » est déjà né : le compléter dans « changements ».`);
      if (!ne.prenom || !ne.nom || !['f', 'm'].includes(ne.genre)) refuser(`« ${ne.id} » doit avoir un prénom, un nom et un genre (f ou m).`);
      for (const lien of ['mere', 'pere', 'conjoint']) {
        if (ne[lien] && !personnes.has(ne[lien])) refuser(`« ${ne.id} » cite « ${ne[lien]} », qui n'est pas encore né.`);
      }
      const { mere = null, pere = null, conjoint = null } = ne;
      if (conjoint && (mere || pere)) refuser(`« ${ne.id} » entre par une union : ses propres parents ne se déclarent pas.`);
      if (!conjoint && !mere && !pere && personnes.size) refuser(`« ${ne.id} » n'est relié à personne.`);
      if (mere && personnes.get(mere).genre !== 'f') refuser(`la mère de « ${ne.id} » est déclarée avec le genre m.`);
      if (pere && personnes.get(pere).genre !== 'm') refuser(`le père de « ${ne.id} » est déclaré avec le genre f.`);
      if (mere && pere && personnes.get(mere).conjoint !== pere && personnes.get(pere).conjoint !== mere) refuser(`les parents de « ${ne.id} » ne sont pas unis.`);

      const parent = personnes.get(mere ?? pere);
      const niveau = conjoint ? personnes.get(conjoint).niveau : parent ? parent.niveau + 1 : 1;
      const fratrie = [...personnes.values()].filter((p) => (conjoint ? p.conjoint === conjoint : parent && !p.conjoint && p.mere === mere && p.pere === pere));
      const aine = Boolean(ne.aine);
      if (aine && (!parent || fratrie.some((p) => p.aine))) refuser(`« ${ne.id} » ne peut pas être l'aîné de cette fratrie.`);
      const feminin = ne.genre === 'f';
      const parente = conjoint ? 'union'
        : niveau === 1 ? (feminin ? 'mere' : 'pere')
          : niveau > 2 ? 'enfant'
            : aine ? (feminin ? 'soeur_ainee' : 'frere_aine') : feminin ? 'soeur' : 'frere';
      const table = `GEN_${niveau}_${parente}_${ne.id}`;
      // L'interface héritée : celle de la mère (à défaut du père) ; une union la reçoit de la famille où elle entre.
      const heriteDe = conjoint ? personnes.get(conjoint).heriteDe ?? conjoint : mere ?? pere;
      personnes.set(ne.id, {
        id: ne.id, prenom: ne.prenom, nom: ne.nom, genre: ne.genre, mere, pere, conjoint, aine, niveau, parente, table, heriteDe,
        ordre: fratrie.length + 1, application: ne.application ?? null, ecran: ne.ecran ?? null, codeOutil: ne.codeOutil ?? null,
        livraison: note.titre, neLe: note.date,
      });
    }
    for (const change of note.changements ?? []) {
      verifierChamps(change, MODIFIABLES, note);
      const personne = personnes.get(change.id) ?? refuser(`« ${change.id} » change mais n'est pas né.`);
      Object.assign(personne, change);
    }
  }
  if (!personnes.size) refuser('aucune naissance dans les notes de version.');
  return [...personnes.values()];
}

/** Rend la fonction qui dit, pour deux personnes, ce que la seconde est pour la première. */
function creerLien(personnes) {
  const par = new Map(personnes.map((p) => [p.id, p]));
  const parents = (p) => [p.mere, p.pere].filter(Boolean).map((id) => par.get(id));
  const unis = (a, b) => a.conjoint === b.id || b.conjoint === a.id;
  const conjoints = (p) => personnes.filter((autre) => unis(p, autre));
  const memo = new Map();
  /** Ses ascendants et elle-même, avec le nombre de générations qui les sépare. */
  const ascendants = (p) => {
    if (!memo.has(p.id)) {
      const distances = new Map([[p.id, 0]]);
      for (const parent of parents(p)) {
        for (const [id, n] of ascendants(parent)) distances.set(id, Math.min(distances.get(id) ?? Infinity, n + 1));
      }
      memo.set(p.id, distances);
    }
    return memo.get(p.id);
  };
  const selon = (p, feminin, masculin) => (p.genre === 'f' ? feminin : masculin);

  const sang = (moi, autre) => {
    const miens = ascendants(moi);
    const siens = ascendants(autre);
    let proche = null;
    for (const [id, a] of miens) {
      const b = siens.get(id);
      if (b !== undefined && (!proche || a + b < proche[0] + proche[1])) proche = [a, b];
    }
    if (!proche) return null;
    const [a, b] = proche;
    if (b === 0) return a === 1 ? selon(autre, 'mere', 'pere') : a === 2 ? selon(autre, 'grand_mere', 'grand_pere') : 'aieul';
    if (a === 0) return b === 1 ? 'enfant' : b === 2 ? 'petit_enfant' : 'descendant';
    if (a === 1 && b === 1) {
      if (moi.mere !== autre.mere || moi.pere !== autre.pere) return selon(autre, 'demi_soeur', 'demi_frere');
      return autre.aine ? selon(autre, 'soeur_ainee', 'frere_aine') : selon(autre, 'soeur', 'frere');
    }
    if (b === 1) return selon(autre, 'tante', 'oncle');
    if (a === 1) return selon(autre, 'niece', 'neveu');
    return selon(autre, 'cousine', 'cousin');
  };

  const estFratrie = (lien) => /^(demi_)?(frere|soeur)/.test(lien ?? '');
  const alliance = (moi, autre) => {
    if (unis(moi, autre)) return selon(autre, 'epouse', 'epoux');
    const miens = conjoints(moi);
    const siens = conjoints(autre);
    if (miens.some((c) => siens.includes(c))) return 'autre_union';
    const parMoi = miens.map((c) => sang(c, autre));
    const parLui = siens.map((c) => sang(moi, c));
    if (parMoi.some((l) => l === 'mere' || l === 'pere')) return selon(autre, 'belle_mere', 'beau_pere');
    if (parLui.includes('enfant')) return selon(autre, 'bru', 'gendre');
    if (parLui.some((l) => l === 'mere' || l === 'pere')) return selon(autre, 'belle_mere', 'beau_pere');
    if (parMoi.includes('enfant')) return 'bel_enfant';
    if (parMoi.some(estFratrie) || parLui.some(estFratrie)) return selon(autre, 'belle_soeur', 'beau_frere');
    if (parLui.some((l) => l === 'oncle' || l === 'tante')) return selon(autre, 'tante', 'oncle');
    if (parMoi.some((l) => l === 'neveu' || l === 'niece')) return selon(autre, 'niece', 'neveu');
    return 'allie';
  };
  return (moi, autre) => sang(moi, autre) ?? alliance(moi, autre);
}

/** L'arbre entier : chaque personne et, pour chacune, une relation par autre membre de la famille. */
export function dresserArbre(notes) {
  const personnes = lirePersonnes(notes);
  const lien = creerLien(personnes);
  return personnes.map((moi) => ({
    ...moi,
    relations: personnes.filter((autre) => autre !== moi).map((autre) => ({ relationId: autre.id, lien: lien(moi, autre) })),
  }));
}
