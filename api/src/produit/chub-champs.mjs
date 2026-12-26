// Charge la photo des champs relevés CHUB (`api/test/contrat/champs-chub.json`) pour alimenter l'auto-publication
// JSON Schema 2020-12 et OpenAPI 3.1.0 du bus CHUB sans aucune dépendance produit dans `api/src/moteur/`.
import { existsSync, readFileSync } from 'node:fs';

const CHEMIN = new URL('../../test/contrat/champs-chub.json', import.meta.url);
let cache = null;

export function lireChampsChub() {
  if (cache) return cache;
  if (!existsSync(CHEMIN)) return {};
  try {
    cache = JSON.parse(readFileSync(CHEMIN, 'utf8'));
    return cache;
  } catch {
    return {};
  }
}
