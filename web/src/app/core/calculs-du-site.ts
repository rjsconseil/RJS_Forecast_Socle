// Calculs du site : les chiffres que le site calcule lui-même (pendant une saisie, sur les lignes d'une page) sont des
// calculs du registre (Réglages › Calculs de base), déclarés une fois par le grand noyau avec leur formule. Le site lit
// les formules en vigueur au démarrage (GET /api/reglages/calculs) et les évalue avec le même langage que le serveur
// (api/src/socle/calc/formula.mjs) : une formule modifiée dans Réglages change aussi ces chiffres.
//
// Usage : `calcul('projets.enveloppeAugmentee', { enveloppe, ajout })` → nombre arrondi, ou null si une entrée manque.
// Tant que le serveur n'a pas répondu, les formules d'origine ci-dessous s'appliquent (même texte que le grand noyau,
// vérifié par un test de l'API).
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/** Un calcul à formule du registre, tel que le site l'évalue. */
export interface CalculDuSite { key: string; formule: string; decimales: number | null }

/** Formules d'origine des calculs que le site évalue (copie de la déclaration du grand noyau). */
export const CALCULS_DU_SITE: CalculDuSite[] = [
  { key: 'budget.provisionParPeriode', formule: 'arrondiSup(objectif / periodes)', decimales: 0 },
  { key: 'patrimoine.progression', formule: 'pourcentage(stock, objectif)', decimales: 1 },
  { key: 'patrimoine.ecartAuPatrimoineVise', formule: 'abs(objectif - stock)', decimales: 0 },
  { key: 'projets.enveloppeAugmentee', formule: 'siInconnu(enveloppe, 0) + ajout', decimales: 0 },
  { key: 'projets.depassementDeLaPart', formule: 'max(0, nouvelle - siInconnu(actuelle, 0) - max(0, siInconnu(disponible, 0)))', decimales: 0 },
  { key: 'projets.partDesProjetsTermines', formule: 'si(projets > 0, termines / projets * 100, 0)', decimales: 0 },
];

// ---------- langage de formule (même syntaxe et mêmes règles que le grand noyau) ----------

type Valeur = number | null;
type Noeud =
  | { type: 'num'; value: number }
  | { type: 'ref'; name: string }
  | { type: 'neg'; arg: Noeud }
  | { type: 'bin'; op: string; left: Noeud; right: Noeud }
  | { type: 'call'; name: string; args: Noeud[] };

const FONCTIONS: Record<string, { arity: [number, number]; fn?: (...a: number[]) => Valeur }> = {
  min: { arity: [1, 20], fn: (...a) => Math.min(...a) },
  max: { arity: [1, 20], fn: (...a) => Math.max(...a) },
  abs: { arity: [1, 1], fn: (x) => Math.abs(x) },
  arrondi: { arity: [1, 2], fn: (x, n = 0) => Math.round(x * 10 ** n) / 10 ** n },
  arrondiSup: { arity: [1, 1], fn: (x) => Math.ceil(x) },
  arrondiInf: { arity: [1, 1], fn: (x) => Math.floor(x) },
  inconnu: { arity: [0, 0], fn: () => null },
  puissance: { arity: [2, 2], fn: (x, n) => x ** n },
  pourcentage: { arity: [2, 2], fn: (p, t) => (t === 0 ? null : (p / t) * 100) },
  si: { arity: [3, 3] },
  siInconnu: { arity: [2, 2] },
};

type Jeton = { t: 'num'; v: number } | { t: 'id' | 'op'; v: string };

function decouper(src: string): Jeton[] {
  const jetons: Jeton[] = [];
  const re = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-zÀ-ÿ_][\wÀ-ÿ]*(?:\.[A-Za-zÀ-ÿ_][\wÀ-ÿ]*)*)|(>=|<=|==|!=|[-+*/(),<>]))/y;
  let pos = 0;
  while (pos < src.length) {
    re.lastIndex = pos;
    const m = re.exec(src);
    if (!m) {
      if (/^\s*$/.test(src.slice(pos))) break;
      throw new Error(`Caractère inattendu à la position ${pos + 1}`);
    }
    pos = re.lastIndex;
    if (m[1]) jetons.push({ t: 'num', v: Number(m[1]) });
    else if (m[2]) jetons.push({ t: 'id', v: m[2] });
    else if (m[3]) jetons.push({ t: 'op', v: m[3] });
  }
  return jetons;
}

/** Analyse une formule ; lève une erreur si elle est invalide. */
export function analyserFormule(src: string): Noeud {
  if (!src?.trim()) throw new Error('La formule est vide.');
  const jetons = decouper(src);
  let i = 0;
  const voir = () => jetons[i];
  const prendre = (v?: string) => {
    const t = jetons[i];
    if (!t || (v && t.v !== v)) throw new Error(`« ${v ?? 'expression'} » attendu.`);
    i += 1;
    return t;
  };
  const binaire = (suivant: () => Noeud, ops: string[]) => () => {
    let n = suivant();
    while (voir() && ops.includes(String(voir().v))) {
      const op = String(prendre().v);
      n = { type: 'bin', op, left: n, right: suivant() };
    }
    return n;
  };
  const primaire = (): Noeud => {
    const t = voir();
    if (!t) throw new Error('Formule incomplète.');
    if (t.t === 'num') return prendre() && { type: 'num', value: t.v };
    if (t.v === '(') {
      prendre('(');
      const e = comparaison();
      prendre(')');
      return e;
    }
    if (t.t === 'id') {
      prendre();
      if (voir()?.v !== '(') return { type: 'ref', name: t.v };
      const def = FONCTIONS[t.v];
      if (!def) throw new Error(`Fonction inconnue : ${t.v}.`);
      prendre('(');
      const args: Noeud[] = [];
      if (voir()?.v !== ')') {
        args.push(comparaison());
        while (voir()?.v === ',') {
          prendre(',');
          args.push(comparaison());
        }
      }
      prendre(')');
      if (args.length < def.arity[0] || args.length > def.arity[1]) throw new Error(`Nombre d'arguments incorrect pour ${t.v}.`);
      return { type: 'call', name: t.v, args };
    }
    throw new Error(`Élément inattendu : « ${t.v} ».`);
  };
  const unaire = (): Noeud => {
    if (voir()?.v === '-') {
      prendre('-');
      return { type: 'neg', arg: unaire() };
    }
    return primaire();
  };
  const terme = binaire(unaire, ['*', '/']);
  const additif = binaire(terme, ['+', '-']);
  const comparaison: () => Noeud = binaire(additif, ['>', '<', '>=', '<=', '==', '!=']);
  const arbre = comparaison();
  if (i < jetons.length) throw new Error(`Élément inattendu : « ${jetons[i].v} ».`);
  return arbre;
}

/** Évalue un arbre ; une valeur inconnue (null) se propage, sauf dans `siInconnu`. */
export function evaluer(n: Noeud, valeur: (nom: string) => Valeur): Valeur {
  switch (n.type) {
    case 'num':
      return n.value;
    case 'ref':
      return valeur(n.name);
    case 'neg': {
      const v = evaluer(n.arg, valeur);
      return v === null ? null : -v;
    }
    case 'bin': {
      const a = evaluer(n.left, valeur);
      const b = evaluer(n.right, valeur);
      if (a === null || b === null) return null;
      switch (n.op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': return b === 0 ? null : a / b;
        case '>': return a > b ? 1 : 0;
        case '<': return a < b ? 1 : 0;
        case '>=': return a >= b ? 1 : 0;
        case '<=': return a <= b ? 1 : 0;
        case '==': return a === b ? 1 : 0;
        case '!=': return a !== b ? 1 : 0;
      }
      return null;
    }
    case 'call': {
      if (n.name === 'si') {
        const c = evaluer(n.args[0], valeur);
        return c === null ? null : evaluer(c ? n.args[1] : n.args[2], valeur);
      }
      if (n.name === 'siInconnu') {
        const v = evaluer(n.args[0], valeur);
        return v === null ? evaluer(n.args[1], valeur) : v;
      }
      const args = n.args.map((a) => evaluer(a, valeur));
      if (args.some((v) => v === null)) return null;
      const r = FONCTIONS[n.name].fn!(...(args as number[]));
      return r === null || !Number.isFinite(r) ? null : r;
    }
  }
}

// ---------- formules en vigueur ----------

const EN_VIGUEUR = new Map<string, { arbre: Noeud; decimales: number | null }>();

function poser(c: CalculDuSite, secours?: CalculDuSite) {
  try {
    EN_VIGUEUR.set(c.key, { arbre: analyserFormule(c.formule), decimales: c.decimales });
  } catch {
    if (secours) EN_VIGUEUR.set(c.key, { arbre: analyserFormule(secours.formule), decimales: secours.decimales });
  }
}

/** Remet les formules d'origine (démarrage, tests). */
export function reinitialiserCalculsDuSite() {
  EN_VIGUEUR.clear();
  for (const c of CALCULS_DU_SITE) poser(c);
}
reinitialiserCalculsDuSite();

/** Applique les formules lues sur le grand noyau ; une formule illisible garde celle d'origine. */
export function appliquerCalculsDuSite(calculs: CalculDuSite[] | null | undefined) {
  for (const c of calculs ?? []) poser(c, CALCULS_DU_SITE.find((o) => o.key === c.key));
}

/**
 * Évalue un calcul du registre sur des entrées nommées (nombres, null si inconnues). Résultat arrondi comme le grand
 * noyau (`decimales` du calcul : 0 pour des centimes), ou null s'il ne se calcule pas.
 */
export function calcul(key: string, entrees: Record<string, number | null | undefined>): number | null {
  const c = EN_VIGUEUR.get(key);
  if (!c) throw new Error(`Calcul du registre inconnu du site : ${key}`);
  const v = evaluer(c.arbre, (nom) => {
    const x = entrees[nom];
    return x === undefined || x === null || !Number.isFinite(x) ? null : x;
  });
  if (v === null || c.decimales === null) return v;
  const f = 10 ** c.decimales;
  return Math.round(v * f) / f;
}

/** Formules en vigueur, lues au démarrage avant le premier affichage ; sans réponse, celles d'origine restent. */
@Injectable({ providedIn: 'root' })
export class CalculsDuSiteService {
  private readonly http = inject(HttpClient);

  async load(): Promise<CalculDuSite[] | null> {
    try {
      const r = await firstValueFrom(this.http.get<{ calculs: CalculDuSite[] }>('/api/reglages/calculs'));
      appliquerCalculsDuSite(r.calculs);
      return r.calculs;
    } catch {
      return null;
    }
  }
}
