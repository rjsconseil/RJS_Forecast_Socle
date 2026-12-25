// MOTEUR M3 — La prise d'un moteur externe : Object Management sert d'hôte à un moteur qui n'a pas sa propre base.
//
// Un moteur externe (le moteur de Financement, demain un autre) se branche sur la base de Forecast par cette prise, sans rien en
// connaître : il reçoit le contrat d'hôte standard (lire, commander, retrouver, créer, modifier, le jour servi), les lectures nommées
// que la base de Forecast calcule déjà, les réglages en vigueur pour l'application qui appelle, et les erreurs du socle. Ses objets
// restent dans les tables de Forecast, ses écritures passent par Object Management (gardes, transitions, journal, reçus), et ses
// calculs sont ceux des procédures de Forecast. Aucun nom de moteur ni d'application ici : le module qui branche dit quoi relier.
//
//   const hote = m_hoteDuSocle(socle, { lectures: { envelopes: 'fnEnveloppes' }, reglage: (etat, cle) => … });
//   hote.objets    le contrat d'hôte : read, command, viewOf, userOf, get, by, list, create, update, today
//   hote.lectures  (vue, nom) → { get(id), by(colonne, valeur), all() } : une lecture du moteur servie par une lecture de Forecast
//   hote.reglages  (vue, cle) → valeur, ou undefined : le moteur garde alors la sienne
//   hote.erreur    (code, message, details) → l'erreur du socle, que CHUB sait traduire
import { DomainError } from '../m_erreurs.mjs';
import { today } from '../m_horloge.mjs';

/** Une lecture nommée de Forecast, présentée comme une lecture du moteur externe. */
const m_lotDeLecture = (lecture) => Object.freeze({
  get: (id) => lecture.get(id) ?? null,
  by: (colonne, valeur) => lecture.par(colonne, valeur),
  all: () => [...lecture.toutes().values()],
});

/**
 * @param {any} socle le socle du module qui branche le moteur (ses droits P1–P6 s'appliquent au moteur)
 * @param {{ lectures?: Record<string, string>, reglage?: (etat: any, cle: string) => any }} [options]
 *   `lectures` : nom de la lecture du moteur → nom de la lecture nommée de Forecast qui la sert
 *   `reglage`  : la valeur d'un réglage du moteur, ou `undefined`
 */
export function m_hoteDuSocle(socle, { lectures = {}, reglage = () => undefined } = {}) {
  const { om } = socle;
  const objets = Object.freeze({
    /** Le travail lit l'état publié du compte : les lectures de la page sont déjà calculées par la base. */
    read(ctx, travail) {
      const etat = socle.stateOf(ctx);
      return travail(etat, om.requireUser(etat, ctx));
    },
    /** Une écriture atomique d'Object Management ; un travail qui rend `null` n'écrit rien. */
    command: (action, ctx, entree, travail, { creation = false } = {}) => om.command(action, ctx, entree, (tx) => {
      const valeur = travail(tx, tx.userId);
      if (valeur !== null) return valeur;
      tx.unchanged = true;
      return {};
    }, { creation }),
    viewOf: (tx) => tx.draft ?? tx,
    userOf: (tx) => tx.userId,
    get: (vue, nature, id) => om.get(vue, nature, id),
    by: (vue, nature, champ, valeur) => om.by(vue, nature, champ, valeur),
    list: (vue, nature, garder) => om.list(vue, nature, garder),
    create: (tx, nature, champs) => om.create(tx, nature, champs),
    update: (tx, objet, changement, options) => om.update(tx, objet, changement, options),
    today,
  });
  return Object.freeze({
    objets,
    lectures(vue, nom) {
      const lecture = lectures[nom];
      if (!lecture) throw new Error(`Lecture « ${nom} » : aucune lecture de Forecast ne la sert.`);
      return m_lotDeLecture(socle.lecture(vue, lecture));
    },
    reglages: reglage,
    erreur: (code, message, details) => new DomainError(code, message, details),
  });
}
