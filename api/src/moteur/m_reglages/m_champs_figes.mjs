// Champs figés (grand noyau) : une saisie de fondation se fait une fois, puis ne bouge plus côté utilisateur.
//
// Règle de Roosevelt (modèle budget et patrimoine, 10/12/2026) : le point de départ du patrimoine se pose à la création
// du compte et n'est plus modifiable ensuite ; seul l'administrateur le corrige, dans Réglages › Calculs › Champs
// saisis, par la gestion standard des champs. Le mécanisme est générique : chaque module déclare ses champs figés par
// l'extension `champsFiges` (une fonction qui renvoie ses déclarations) ; le socle les réunit, les garde et les corrige.
//
// Une déclaration : { champ, kind, field, type, enregistrementDe(state, userId, socle), valider(valeur), corriger(tx, record, patch), lire(valeur) }
//   - `champ` : le nom de la saisie envoyée au serveur (celui du registre des champs saisis, ex. `openingStock`) ;
//   - `kind` / `field` : la nature et le champ enregistré (ex. `patrimoine` / `openingStockCents`) ;
//   - `type` : le contrôle d'entrée (`money`, `date`, `text`…) pour la page de correction ;
//   - `enregistrementDe` : l'objet du user qui porte le champ (ou null) ;
//   - `valider` : la valeur saisie → la valeur enregistrée (mêmes contrôles qu'à la création) ;
//   - `corriger` : l'écriture de la correction, faite par le module propriétaire (écriture unique, principe P2) ;
//   - `lire` : la valeur enregistrée → la valeur montrée (ex. centimes → euros), l'identité par défaut.
// Chaque correction laisse une trace sur l'objet (`corrections` : ancienne et nouvelle valeur, motif, auteur, date),
// en plus de la ligne du journal des écritures.
import { fail } from '../m_erreurs.mjs';

/** Toutes les déclarations des modules, dans l'ordre des modules. */
export function champsFigesDe(socle) {
  return socle.registry.extensions('champsFiges').flatMap((declarer) => declarer(socle) ?? []);
}

/** La déclaration d'un champ figé, ou null. */
export function champFigeDe(socle, champ) {
  return champsFigesDe(socle).find((d) => d.champ === champ) ?? null;
}

const vide = (v) => v === null || v === undefined;

/**
 * Garde d'un champ figé, à appeler par le module avant d'écrire : un champ encore vide se remplit librement ; une fois
 * rempli, toute autre valeur est refusée (la même valeur passe, un formulaire peut la renvoyer telle quelle).
 */
export function garderFige(record, field, valeur, champ) {
  if (vide(record?.[field]) || record[field] === valeur) return;
  fail('FROZEN_FIELD', 'Ce champ est figé une fois posé : seul l’administrateur le corrige, dans Réglages › Calculs › Champs saisis.', {
    field: champ, champ, kind: record.kind, id: record.id,
  });
}

/** Une correction tracée : la nouvelle valeur et l'historique des corrections de l'objet. */
export function patchDeCorrection(record, decl, nouvelle, { motif, by, at }) {
  const trace = { champ: decl.champ, field: decl.field, ancienne: record[decl.field] ?? null, nouvelle, motif, by: by ?? null, at };
  return { [decl.field]: nouvelle, corrections: [...(record.corrections ?? []), trace] };
}

/** La vue d'un champ figé pour un user : valeur montrée, révision, corrections passées (les plus récentes d'abord). */
export function vueDuChampFige(decl, record) {
  const lire = decl.lire ?? ((v) => v);
  const corrections = (record?.corrections ?? []).filter((c) => c.champ === decl.champ);
  return {
    recordId: record?.id ?? null,
    revision: record?.revision ?? null,
    valeur: record ? lire(record[decl.field] ?? null) : null,
    renseigne: Boolean(record) && !vide(record[decl.field]),
    corrections: corrections.map((c) => ({ ...c, ancienne: lire(c.ancienne), nouvelle: lire(c.nouvelle) })).reverse(),
  };
}
