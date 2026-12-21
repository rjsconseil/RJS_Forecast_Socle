// Moteur pur des listes système (M5). Zéro donnée produit ici : enregistrées via `m_enregistrerCatalogueListes`.

export const CATALOGUE_LISTES = [];
export const LISTES_PUBLIQUES = [];
export const CODES_LISTES = {};

const cleCodeListe = (code) => code.replace(/[-.:]([a-zA-Z0-9])/g, (_, c) => c.toUpperCase());

/** Enregistre un catalogue de listes système produit/module dans le moteur pur. */
export function m_enregistrerCatalogueListes(listes) {
  const vues = new Set(CATALOGUE_LISTES.map((l) => l.key));
  for (const l of listes) {
    if (vues.has(l.key)) continue;
    CATALOGUE_LISTES.push(l);
    LISTES_PUBLIQUES.push({
      key: l.key,
      famille: l.famille,
      label: l.label,
      valeurs: l.valeurs.map((x) => ({ cle: x.cle, libelle: x.libelle })),
    });
    vues.add(l.key);
    CODES_LISTES[l.key] = Object.freeze(Object.fromEntries(l.valeurs.map((x) => [cleCodeListe(x.cle), x.cle])));
  }
}

/** Lignes normalisées prêtes à peupler `M_listes`. */
export function lignesParamListes(extras = [], base = CATALOGUE_LISTES) {
  const lignes = [];
  const toutes = [...base, ...extras];
  toutes.forEach((l, indexListe) => {
    (l.valeurs ?? []).forEach((item, indexValeur) => {
      lignes.push({
        cle: l.key,
        famille: l.famille,
        libelle_liste: l.label,
        ordre_liste: indexListe + 1,
        code: item.cle,
        libelle: item.libelle,
        ordre: indexValeur + 1,
        table_etat: l.tableEtat ?? null,
        champ_etat: l.champEtat ?? null,
        application: l.application ?? null,
      });
    });
  });
  return lignes;
}

/** Reconstruit la structure figée des listes système à partir des lignes lues dans `M_listes`. */
export function listesDepuisLignes(rows) {
  const parCle = new Map();
  const ordonnees = [...rows].sort((a, b) => (a.ordre_liste - b.ordre_liste) || (a.ordre - b.ordre));
  for (const row of ordonnees) {
    let entry = parCle.get(row.cle);
    if (!entry) {
      entry = {
        key: row.cle,
        famille: row.famille,
        label: row.libelle_liste,
        tableEtat: row.table_etat ?? null,
        champEtat: row.champ_etat ?? null,
        ...(row.application ? { application: row.application } : {}),
        valeurs: [],
      };
      parCle.set(row.cle, entry);
    }
    entry.valeurs.push(Object.freeze({ cle: row.code, libelle: row.libelle }));
  }
  return Object.freeze([...parCle.values()].map((e) => Object.freeze({ ...e, valeurs: Object.freeze(e.valeurs) })));
}
