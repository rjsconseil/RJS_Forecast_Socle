// Ce que chaque application inscrite (`shared/applications/<id>.json`) ajoute aux dictionnaires du produit : le nom des
// chiffres qu'elle affiche (`champs`) et celui de ce qu'on y saisit (`saisies`).
import { FICHES, chargerFichier } from '../../../m_moteur/shared/m_registrations.mjs';

const DICTIONNAIRES = await Promise.all(FICHES.filter((f) => f.champs).map(async (f) => ({ id: f.id, ...await chargerFichier(f.champs) })));

/**
 * Le dictionnaire du socle complété par ceux des applications. Un même champ n'a qu'un nom dans tout le site : une
 * application qui renomme un champ déjà connu est refusée.
 * @param {'champs' | 'saisies'} genre
 * @param {Record<string, object>} socle
 */
export function avecLesApplications(genre, socle) {
  const tous = { ...socle };
  for (const { id, [genre]: siens = {} } of DICTIONNAIRES) {
    for (const [cle, def] of Object.entries(siens)) {
      if (Object.hasOwn(tous, cle)) throw new Error(`Application ${id} : « ${cle} » est déjà nommé « ${tous[cle].nom} » (${genre}).`);
      tous[cle] = def;
    }
  }
  return Object.freeze(tous);
}
