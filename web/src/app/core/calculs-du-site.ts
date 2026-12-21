// Calculs du site : les chiffres que le site calcule lui-même (pendant une saisie, sur les lignes d'une page) sont des
// calculs du registre (Réglages › Calculs de base), déclarés une fois par le grand noyau avec leur formule. Le site lit
// les formules en vigueur au démarrage (GET /api/reglages/bootstrap ou /api/reglages/calculs) et les évalue avec le
// moteur partagé `shared/calc/formula.mjs` (REV-08) : une formule modifiée dans Réglages change aussi ces chiffres.
//
// Usage : `calcul('financement.enveloppeAugmentee', { enveloppe, ajout })` → nombre arrondi, ou null si une entrée manque.
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { evaluate, parseFormula, type FormulaNode } from '../../../../shared/moteur/m_formules.mjs';
export { evaluate as evaluer, parseFormula as analyserFormule } from '../../../../shared/moteur/m_formules.mjs';

/** Un calcul à formule du registre, tel que le site l'évalue. */
export interface CalculDuSite { key: string; formule: string; decimales: number | null }

/** Formules d'origine des calculs que le site évalue (copie de la déclaration du grand noyau). */
export const CALCULS_DU_SITE: CalculDuSite[] = [
  { key: 'budget.provisionParPeriode', formule: 'arrondiSup(objectif / periodes)', decimales: 0 },
  { key: 'patrimoine.progression', formule: 'pourcentage(stock, objectif)', decimales: 1 },
  { key: 'patrimoine.ecartAuPatrimoineVise', formule: 'abs(objectif - stock)', decimales: 0 },
  { key: 'financement.enveloppeAugmentee', formule: 'siInconnu(enveloppe, 0) + ajout', decimales: 0 },
  { key: 'financement.depassementDeLaPart', formule: 'max(0, nouvelle - siInconnu(actuelle, 0) - max(0, siInconnu(disponible, 0)))', decimales: 0 },
  { key: 'projets.partDesProjetsTermines', formule: 'si(projets > 0, termines / projets * 100, 0)', decimales: 0 },
];

// ---------- formules en vigueur ----------

const EN_VIGUEUR = new Map<string, { arbre: FormulaNode; decimales: number | null }>();

function poser(c: CalculDuSite, secours?: CalculDuSite) {
  try {
    EN_VIGUEUR.set(c.key, { arbre: parseFormula(c.formule), decimales: c.decimales });
  } catch {
    if (secours) EN_VIGUEUR.set(c.key, { arbre: parseFormula(secours.formule), decimales: secours.decimales });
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
  const v = evaluate(c.arbre, (nom) => {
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
