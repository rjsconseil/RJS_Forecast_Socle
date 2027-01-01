// Catalogue produit des interfaces RJS Forecast stocké dans la table statique `M_interfaces`.
// Chaque interface est décrite dans la fiche de son application (`shared/applications/<id>.json`), sous un numéro entier
// positif qui ne change plus : la base le garde. L'interface portant `role: "standard"` s'ouvre par défaut.
import { FICHES } from '../../../m_moteur/shared/m_registrations.mjs';

export const CHUB_STANDARD_INTERFACE_ID = 2;
export const CHUB_STANDARD_INTERFACE = 'mon-projet-de-vie';

/** Les interfaces de chaque application inscrite, par numéro. `actif` et `parametres` se règlent ensuite en base. */
export const CHUB_INTERFACES = Object.freeze(FICHES.flatMap((f) => f.interfaces)
  .sort((a, b) => a.id - b.id)
  .map(({ id, code, libelle, role, basePath, description }) => Object.freeze({
    id, code, libelle, label: libelle, role, basePath, description, actif: false, parametres: Object.freeze({}),
  })));

/**
 * Les interfaces qu'un serveur propose à sa porte d'entrée, et celle qu'il ouvre sans réglage. Un serveur qui porte
 * l'application standard propose tout le catalogue ; un serveur qui ne la porte pas (la Jambe 2) propose les
 * applications qu'il porte lui-même, la première par défaut.
 * @param {(appId: string) => boolean} porte l'application est-elle montée sur ce serveur ?
 */
export function interfacesDuServeur(porte) {
  const montees = new Set(FICHES.filter((f) => porte(f.id)).flatMap((f) => f.interfaces.map((i) => i.id)));
  const propres = CHUB_INTERFACES.filter((i) => montees.has(i.id));
  if (montees.has(CHUB_STANDARD_INTERFACE_ID) || !propres.length) return { interfaces: CHUB_INTERFACES, defautId: CHUB_STANDARD_INTERFACE_ID };
  return { interfaces: propres, defautId: propres[0].id };
}
