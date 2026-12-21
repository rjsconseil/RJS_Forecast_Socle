// Moteur pur des machines à états, listes fermées et transitions autorisées (M1/M3/M5).
// Zéro donnée produit ici : les catalogues métier sont enregistrés par le produit via `m_enregistrerCatalogueEtats`.

export const CATALOGUE_ETATS = [];
export const CATALOGUE_TRANSITIONS = [];
export const LISTES_ETATS = {};
export const ETATS = {};

const cleCode = (code) => code.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

/** Crée une entrée d'état normalisée et figée. */
export const m_etat = (code, libelle, { groupes = [], initial = false, terminal = false } = {}) =>
  Object.freeze({ code, libelle, groupes: Object.freeze([...groupes]), initial, terminal });

/** Validation à la compilation du catalogue : aucune machine incomplète, aucun départ depuis un état terminal. */
export function indexerTransitions(etats, transitions) {
  const champs = new Map();
  for (const def of etats) {
    const codes = new Map(def.valeurs.map((v) => [v.code, v]));
    if (!codes.size || codes.size !== def.valeurs.length) throw new Error('M_etats : codes absents ou dupliqués dans ' + def.cleListe);
    for (const { table, champ } of def.tables) {
      const cle = table + '.' + champ;
      if (champs.has(cle)) throw new Error('M_etats : champ dupliqué ' + cle);
      champs.set(cle, codes);
    }
  }
  const index = new Map();
  for (const { table, champ, depuis, vers } of transitions) {
    const cle = table + '.' + champ;
    const codes = champs.get(cle);
    const trajet = cle + ' ' + depuis + ' → ' + vers;
    if (!codes?.has(depuis) || !codes.has(vers)) throw new Error('M_transitions : état inconnu ' + trajet);
    if (codes.get(depuis).terminal) throw new Error('M_transitions : départ terminal ' + trajet);
    if (!index.has(cle)) index.set(cle, new Map());
    const sorties = index.get(cle);
    if (!sorties.has(depuis)) sorties.set(depuis, new Set());
    if (depuis === vers || sorties.get(depuis).has(vers)) throw new Error('M_transitions : transition redondante ' + trajet);
    sorties.get(depuis).add(vers);
  }
  for (const [cle, sorties] of index) {
    const codes = champs.get(cle);
    const visites = new Set([...codes.values()].filter((v) => v.initial).map((v) => v.code));
    for (const depuis of visites) {
      for (const vers of sorties.get(depuis) ?? []) visites.add(vers);
    }
    for (const code of codes.keys()) {
      if (!visites.has(code)) throw new Error('M_transitions : état inaccessible ' + cle + ' ' + code);
      if (!sorties.has(code) && !codes.get(code).terminal) throw new Error('M_transitions : état sans issue ' + cle + ' ' + code);
    }
  }
  return index;
}

/** Construit les index en mémoire figés à partir des lignes PostgreSQL `M_etats` et `M_transitions`. */
export function construireIndexEtats(lignesEtats, lignesTransitions) {
  const ordonnees = [...lignesEtats].sort(
    (a, b) => a.table.localeCompare(b.table) || a.champ.localeCompare(b.champ) || (a.ordre - b.ordre),
  );
  const valeursParCle = new Map();
  const groupesParChamp = new Map();
  for (const e of ordonnees) {
    const tc = `${e.table}.${e.champ}`;
    if (!groupesParChamp.has(tc)) groupesParChamp.set(tc, new Map());
    const parGroupe = groupesParChamp.get(tc);
    for (const g of e.groupes ?? []) {
      if (!parGroupe.has(g)) parGroupe.set(g, new Set());
      parGroupe.get(g).add(e.code);
    }
    if (!valeursParCle.has(e.cleListe)) valeursParCle.set(e.cleListe, new Map());
    const parCode = valeursParCle.get(e.cleListe);
    if (!parCode.has(e.code)) parCode.set(e.code, Object.freeze({ code: e.code, libelle: e.libelle, ordre: e.ordre }));
  }
  const codesParCle = new Map();
  const libellesParCle = new Map();
  const valeursListeParCle = new Map();
  for (const [cleListe, parCode] of valeursParCle) {
    const vals = [...parCode.values()].sort((a, b) => a.ordre - b.ordre);
    codesParCle.set(cleListe, Object.freeze(vals.map((v) => v.code)));
    libellesParCle.set(cleListe, Object.freeze(Object.fromEntries(vals.map((v) => [v.code, v.libelle]))));
    valeursListeParCle.set(cleListe, Object.freeze(vals.map((v) => Object.freeze({ cle: v.code, libelle: v.libelle }))));
  }
  const transitionsParChamp = new Map();
  for (const t of lignesTransitions) {
    const tc = `${t.table}.${t.champ}`;
    if (!transitionsParChamp.has(tc)) transitionsParChamp.set(tc, new Map());
    const sorties = transitionsParChamp.get(tc);
    if (!sorties.has(t.depuis)) sorties.set(t.depuis, new Set());
    sorties.get(t.depuis).add(t.vers);
  }
  return Object.freeze({ codesParCle, libellesParCle, valeursListeParCle, groupesParChamp, transitionsParChamp });
}

/** Lignes prêtes à insérer dans la table PostgreSQL `M_etats`. */
export function lignesParamEtats(catalogue = CATALOGUE_ETATS) {
  const lignes = [];
  for (const def of catalogue) {
    for (const { table, champ } of def.tables) {
      def.valeurs.forEach((v, idx) => {
        lignes.push({
          entite: def.entite,
          table,
          champ,
          code: v.code,
          cleListe: def.cleListe,
          libelle: v.libelle,
          groupes: [...v.groupes],
          ordre: idx + 1,
          initial: v.initial,
          terminal: v.terminal,
        });
      });
    }
  }
  return lignes;
}

/** Lignes prêtes à insérer dans la table PostgreSQL `M_transitions`. */
export function lignesParamTransitions(transitions = CATALOGUE_TRANSITIONS) {
  return transitions.map((t) => ({ ...t }));
}

let indexStatique = construireIndexEtats([], []);
let sourceEtatsRuntime = null;

/** Enregistre un catalogue d'états et transitions produit/module dans le moteur pur. */
export function m_enregistrerCatalogueEtats(etats, transitions = []) {
  const existantes = new Set(CATALOGUE_ETATS.map((e) => e.cleListe));
  for (const def of etats) {
    if (existantes.has(def.cleListe)) continue;
    for (const t of def.tables) Object.freeze(t);
    CATALOGUE_ETATS.push(def);
    existantes.add(def.cleListe);
    LISTES_ETATS[def.cleListe] = Object.freeze(def.valeurs.map((v) => v.code));
    ETATS[def.cleListe] = Object.freeze(Object.fromEntries(def.valeurs.map((v) => [cleCode(v.code), v.code])));
  }
  const vues = new Set(CATALOGUE_TRANSITIONS.map((t) => `${t.table}.${t.champ}:${t.depuis}->${t.vers}`));
  for (const t of transitions) {
    const k = `${t.table}.${t.champ}:${t.depuis}->${t.vers}`;
    if (vues.has(k)) continue;
    CATALOGUE_TRANSITIONS.push(t);
    vues.add(k);
  }
  indexerTransitions(CATALOGUE_ETATS, CATALOGUE_TRANSITIONS);
  indexStatique = construireIndexEtats(lignesParamEtats(), lignesParamTransitions());
}

/** Enregistre le fournisseur d'index `M_etats` / `M_transitions` lus depuis PostgreSQL à l'ouverture. */
export function enregistrerSourceEtats(fn) {
  sourceEtatsRuntime = typeof fn === 'function' ? fn : null;
}

const etatActif = () => sourceEtatsRuntime?.() ?? indexStatique;

export function codesDe(cleListe) {
  const codes = etatActif().codesParCle.get(cleListe);
  if (!codes) throw new Error(`Liste d’états inconnue : ${cleListe}`);
  return codes;
}

export function libellesDe(cleListe) {
  const libelles = etatActif().libellesParCle.get(cleListe);
  if (!libelles) throw new Error(`Liste d’états inconnue : ${cleListe}`);
  return libelles;
}

export function valeursListeSysteme(cleListe) {
  const vals = etatActif().valeursListeParCle.get(cleListe);
  if (!vals) throw new Error(`Liste d’états inconnue : ${cleListe}`);
  return vals.map((v) => ({ cle: v.cle, libelle: v.libelle }));
}

export function valeursDeGroupe(table, champ, groupe) {
  const set = etatActif().groupesParChamp.get(`${table}.${champ}`)?.get(groupe);
  return set ? Object.freeze([...set]) : Object.freeze([]);
}

export function estDansGroupe(table, champ, code, groupe) {
  return Boolean(code && etatActif().groupesParChamp.get(`${table}.${champ}`)?.get(groupe)?.has(code));
}

export function predicatDeGroupe(table, champ, groupe) {
  const cle = `${table}.${champ}`;
  if (!etatActif().groupesParChamp.get(cle)?.get(groupe)) {
    throw new Error('M_etats : groupe inconnu ' + [table, champ, groupe].join('.'));
  }
  return (code) => Boolean(code && etatActif().groupesParChamp.get(cle)?.get(groupe)?.has(code));
}

export function champsTransitionDe(table) {
  const out = [];
  for (const cle of etatActif().transitionsParChamp.keys()) {
    if (cle.startsWith(`${table}.`)) out.push(cle.slice(table.length + 1));
  }
  return out;
}

export function transitionPermise(table, champ, depuis, vers) {
  if (depuis === vers) return true;
  const parDepuis = etatActif().transitionsParChamp.get(`${table}.${champ}`);
  if (!parDepuis) return true;
  return Boolean(parDepuis.get(depuis)?.has(vers));
}
