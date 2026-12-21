// Moteur pur d'évaluation et d'indexation des diagnostics par priorité (M5/M10).
// Zéro donnée produit ici : les domaines métier s'enregistrent via `m_enregistrerCatalogueDiagnostics`.

/** Tons d'une situation de diagnostic, dans l'ordre de gravité. */
export const TONS = Object.freeze({
  alert: 'Alerte',
  watch: 'À surveiller',
  unknown: 'À renseigner',
  ok: 'En règle',
});

/** Niveaux des contrôles de cohérence de clôture (ordre d'importance). */
export const NIVEAUX_CONTROLE = Object.freeze({
  blocking: 0,
  warning: 1,
  info: 2,
});

export const CATALOGUE_DIAGNOSTICS = [];
const PAR_DOMAINE = new Map();
const PAR_CLE = new Map();

function construireSituations(domaines) {
  return Object.freeze(
    domaines.filter((d) => d.dansSituations).map((d) =>
      Object.freeze({
        cle: d.domaine,
        famille: d.famille,
        titre: d.titre,
        ou: d.ou,
        source: d.source,
        inventaire: Object.freeze(
          d.regles.map((regle) =>
            Object.freeze({
              cle: regle.cle,
              quand: regle.quand,
              ton: regle.ton,
              ...(regle.cleTexte ? { texte: regle.cleTexte } : {}),
            }),
          ),
        ),
      }),
    ),
  );
}

function construireControlesCloture(parDomaine) {
  const d = parDomaine.get('cloture.controles');
  if (!d) return Object.freeze({});
  return Object.freeze(
    Object.fromEntries(
      d.regles.map((regle) => [
        regle.code ?? regle.cle.split('.').at(-1),
        Object.freeze({
          cle: regle.cle,
          key: regle.code ?? regle.cle.split('.').at(-1),
          priorite: regle.priorite,
          level: regle.ton,
          label: regle.libelle ?? regle.titre,
          target: regle.cible,
        }),
      ]),
    ),
  );
}

let indexStatique = Object.freeze({
  parDomaine: PAR_DOMAINE,
  parCle: PAR_CLE,
  situations: Object.freeze([]),
  controlesCloture: Object.freeze({}),
});

/** Enregistre un catalogue de domaines de diagnostics dans le moteur pur. */
export function m_enregistrerCatalogueDiagnostics(domaines) {
  for (const d of domaines) {
    if (PAR_DOMAINE.has(d.domaine)) continue;
    CATALOGUE_DIAGNOSTICS.push(d);
    PAR_DOMAINE.set(d.domaine, d);
    for (const regle of d.regles) {
      if (PAR_CLE.has(regle.cle)) throw new Error('M_diagnostics : clé de règle dupliquée ' + regle.cle);
      PAR_CLE.set(regle.cle, regle);
    }
  }
  indexStatique = Object.freeze({
    parDomaine: PAR_DOMAINE,
    parCle: PAR_CLE,
    situations: construireSituations(CATALOGUE_DIAGNOSTICS),
    controlesCloture: construireControlesCloture(PAR_DOMAINE),
  });
}

/** Construit les index en mémoire figés à partir des lignes PostgreSQL `M_diagnostics`. */
export function construireIndexDiagnostics(rows) {
  const ordonnees = [...rows].sort((a, b) => a.domaine.localeCompare(b.domaine) || (a.priorite - b.priorite));
  const groupes = new Map();
  const parCle = new Map();
  for (const row of ordonnees) {
    const statique = PAR_CLE.get(row.cle);
    const domStatique = PAR_DOMAINE.get(row.domaine);
    const regle = Object.freeze({
      cle: row.cle,
      domaine: row.domaine,
      priorite: Number(row.priorite),
      ton: row.ton,
      cleTexte: row.cleTexte ?? null,
      cible: row.cible ?? null,
      quand: row.quand,
      formule: row.formule ?? null,
      reglage: row.reglage ?? null,
      ...(statique?.code ? { code: statique.code } : {}),
      ...(statique?.libelle ? { libelle: statique.libelle } : {}),
      actif: Boolean(row.actif),
    });
    parCle.set(regle.cle, regle);
    let dom = groupes.get(row.domaine);
    if (!dom) {
      dom = {
        domaine: row.domaine,
        famille: row.famille,
        titre: row.titre,
        ou: row.ou,
        source: row.source,
        dansSituations: domStatique ? domStatique.dansSituations : row.domaine !== 'cloture.controles',
        regles: [],
      };
      groupes.set(row.domaine, dom);
    }
    dom.regles.push(regle);
  }
  const ordreDomaines = CATALOGUE_DIAGNOSTICS.map((d) => d.domaine).filter((id) => groupes.has(id));
  for (const id of groupes.keys()) if (!ordreDomaines.includes(id)) ordreDomaines.push(id);
  const domaines = Object.freeze(ordreDomaines.map((id) => {
    const dom = groupes.get(id);
    return Object.freeze({ ...dom, regles: Object.freeze(dom.regles) });
  }));
  const parDomaine = new Map(domaines.map((d) => [d.domaine, d]));
  return Object.freeze({
    parDomaine,
    parCle,
    situations: construireSituations(domaines),
    controlesCloture: construireControlesCloture(parDomaine),
  });
}

let sourceDiagnosticsRuntime = null;

/** Enregistre le fournisseur d'index `M_diagnostics` lu depuis PostgreSQL à l'ouverture. */
export function enregistrerSourceDiagnostics(fn) {
  sourceDiagnosticsRuntime = typeof fn === 'function' ? fn : null;
}

const diagActif = () => sourceDiagnosticsRuntime?.() ?? indexStatique;

export function reglesDuDomaine(idDomaine) {
  const d = diagActif().parDomaine.get(idDomaine);
  if (!d) throw new Error(`M_diagnostics : domaine inconnu « ${idDomaine} ».`);
  return d.regles;
}

export function regleDeDiagnostic(cle) {
  const regle = diagActif().parCle.get(cle);
  if (!regle) throw new Error(`M_diagnostics : règle inconnue « ${cle} ».`);
  return regle;
}

export function evaluerDiagnostic(idDomaine, propositions, traduire) {
  const actif = diagActif();
  const regles = reglesDuDomaine(idDomaine);
  const parCle = new Map();
  for (const p of propositions) {
    if (actif.parCle.get(p.cle)?.domaine !== idDomaine) {
      throw new Error('M_diagnostics : règle « ' + p.cle + ' » absente du domaine « ' + idDomaine + ' ».');
    }
    if (parCle.has(p.cle)) throw new Error('M_diagnostics : proposition dupliquée ' + p.cle);
    parCle.set(p.cle, p);
  }
  for (const meta of regles) {
    const prop = parCle.get(meta.cle);
    if (!meta.actif || !prop || !(typeof prop.si === 'function' ? prop.si() : prop.si)) continue;
    const { cle, si, texte, parametres, ...extra } = prop;
    const valeur = (v) => (typeof v === 'function' ? v() : v);
    return {
      ...extra,
      cle,
      domaine: meta.domaine,
      priorite: meta.priorite,
      ton: meta.ton,
      cleTexte: meta.cleTexte,
      cible: meta.cible,
      ...(meta.code ? { code: meta.code } : {}),
      texte: traduire && meta.cleTexte ? traduire(meta.cleTexte, valeur(parametres)) : (valeur(texte) ?? null),
    };
  }
  return null;
}

export function situationsDuCatalogue() {
  return diagActif().situations;
}

export function controlesClotureDuCatalogue() {
  return diagActif().controlesCloture;
}

export function lignesParamDiagnostics(catalogue = CATALOGUE_DIAGNOSTICS) {
  const out = [];
  for (const d of catalogue) {
    for (const regle of d.regles) {
      out.push({
        cle: regle.cle,
        domaine: d.domaine,
        famille: d.famille,
        titre: d.titre,
        ou: d.ou,
        priorite: regle.priorite,
        ton: regle.ton,
        cleTexte: regle.cleTexte,
        cible: regle.cible,
        quand: regle.quand,
        formule: regle.formule,
        reglage: regle.reglage,
        source: d.source,
        actif: regle.actif,
      });
    }
  }
  return out;
}
