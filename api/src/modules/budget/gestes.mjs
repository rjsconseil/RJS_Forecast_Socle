// Budget Management — les gestes sur un mouvement, une échéance régulière et un poste. Chaque geste existe une seule fois, pour le
// budget d'une personne comme pour un budget tenu à plusieurs : même table, mêmes états, mêmes colonnes écrites.
//
// Un geste travaille dans une commande, sur les colonnes communes. Ce qui dépend de l'application lui est donné par sa
// « portée » (personnel.mjs, partage/portee.mjs) :
//   admis    états acceptés par un geste quand ils diffèrent de ADMIS ;
//   refus    ce qui est dit quand l'état ne convient pas, un refus par geste ;
//   lire     ce que la saisie apporte : saisie, modification, reglement, motif, serie, poste ;
//   garder   dates ouvertes et règles d'un mouvement complet, avant l'écriture ;
//   suivre   ce qui se contrôle ou se met à jour après l'écriture : rend la suite à appeler avec la ligne écrite.
// Un geste rend `{ patch, conclure }` : l'appelant écrit `patch` à sa façon, puis appelle `conclure(tx, ligne)`.
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import { isOccurrence } from './recurrence.mjs';

const S = ETATS.statutMouvement;

/**
 * État d'un mouvement pour les gestes. Écarté et annulé sont deux annulations : la première se rétablit. Une occurrence est
 * toujours écartée, jamais annulée ; un mouvement ponctuel n'est écarté que s'il le dit (`skipped`).
 */
export function etatDe(o) {
  if (PREDICATS_ETATS.estMouvementRegle(o.status)) return 'regle';
  if (!PREDICATS_ETATS.estMouvementAnnule(o.status)) return 'prevu';
  return o.recurrenceId || o.skipped ? 'ecarte' : 'annule';
}

/** États sur lesquels chaque geste agit. */
const ADMIS = Object.freeze({
  regler: ['prevu'], modifier: ['prevu', 'regle'], annulerReglement: ['regle'], ecarter: ['prevu'], annuler: ['prevu', 'regle'], retablir: ['ecarte'],
});

/** Colonnes d'un mouvement qui sort des sommes : son état d'avant et la raison restent lisibles. */
export const mettreDeCote = (o, motif) => ({ status: S.cancelled, cancelledFrom: o.status, cancelReason: motif });

/** Moment où un point du cycle a été traité. */
export const fermer = (tx) => ({ closedAt: tx.now, closedOn: today() });
const ROUVRIR = Object.freeze({ closedAt: null, closedOn: null });
const NON_REGLE = Object.freeze({ realizedAmountCents: null, realizedDate: null });

/** Le mouvement qu'une échéance régulière attend à une date, tant que rien n'est encore écrit pour elle. */
export const mouvementAttendu = (serie, jour) => ({
  budgetId: serie.budgetId, direction: serie.direction, label: serie.label, amountCents: serie.amountCents, date: jour, status: S.planned, ...NON_REGLE,
  recurrenceId: serie.id, occurrenceDate: jour, note: serie.note ?? null, taskId: serie.taskId ?? null, standardCostCenter: serie.standardCostCenter,
  costCenterId: serie.costCenterId, categoryId: serie.categoryId ?? null,
});

/**
 * Arrêt d'une échéance régulière : après `fin`, elle n'attend plus rien et garde ce qui a eu lieu. Sans date de fin, ou quand
 * elle s'arrête avant d'avoir commencé, elle est supprimée.
 */
export const arreterSerie = (serie, { fin = null, motif } = {}) => (
  fin && fin >= serie.firstDate ? { endDate: fin } : { cancelledAt: today(), ...(motif === undefined ? {} : { cancelReason: motif }) }
);

/** `plafonds` : écriture du plafond d'un poste (plafonds.mjs). */
export function gestesDuBudget(om, plafonds) {
  function admettre(portee, geste, o) {
    if (!(portee.admis?.[geste] ?? ADMIS[geste]).includes(etatDe(o))) portee.refus[geste](o);
  }
  /** Contrôle le mouvement tel que le geste le laisse, et prépare ce qui suit son écriture. */
  function preparer(tx, portee, geste, o, patch, input) {
    // Une copie : la suite compare le mouvement d'avant à sa ligne écrite, et l'écriture se fait sur place.
    const avant = { ...o };
    const suivant = { ...o, ...patch };
    portee.garder(tx, geste, avant, suivant, input);
    return { patch, conclure: portee.suivre(tx, geste, avant, suivant, input) };
  }

  /** L'occurrence d'une échéance régulière : la ligne déjà écrite pour cette date (`existant`), et le mouvement qu'elle vaut. */
  function occurrence(etat, serie, jour) {
    const existant = om.by(etat, 'operation', 'recurrenceId', serie.id).find((o) => o.occurrenceDate === jour) ?? null;
    return { existant, courant: existant ?? mouvementAttendu(serie, jour) };
  }
  /** Colonnes à écrire pour une occurrence : le geste seul si sa ligne existe, le mouvement entier sinon. */
  const colonnesDe = ({ existant, courant }, patch) => (existant ? patch : { ...courant, ...patch });
  const ecrire = (tx, vise, patch) => (vise.existant ? om.update(tx, vise.existant, patch) : om.create(tx, 'operation', colonnesDe(vise, patch)));

  return {
    occurrence, colonnesDe, ecrire,

    /** L'échéance régulière tombe-t-elle bien ce jour-là ? */
    attend: isOccurrence,

    // ---------- mouvements ----------

    /** Écrit un mouvement ponctuel, prévu ou déjà réglé. Son état et son jour de saisie disent s'il ouvre un point du cycle. */
    saisir(tx, portee, input) {
      const lu = portee.lire.saisie(tx, input);
      const { patch, conclure } = preparer(tx, portee, 'saisir', { recurrenceId: null, occurrenceDate: null, ...NON_REGLE }, { ...lu, entryStatus: lu.status, enteredOn: today() }, input);
      const cree = om.create(tx, 'operation', { recurrenceId: null, occurrenceDate: null, ...NON_REGLE, ...patch });
      conclure(tx, cree);
      return om.get(tx.draft, 'operation', cree.id);
    },

    /** Change ce qui décrit un mouvement ; son état ne bouge pas. */
    modifier(tx, portee, o, input) {
      admettre(portee, 'modifier', o);
      return preparer(tx, portee, 'modifier', o, portee.lire.modification(tx, o, input), input);
    },

    /** Règle un mouvement : montant, date, imputation et source viennent de la saisie, sinon de ce qui était prévu. */
    regler(tx, portee, o, input) {
      admettre(portee, 'regler', o);
      return preparer(tx, portee, 'regler', o, { status: S.realized, ...portee.lire.reglement(tx, o, input), ...fermer(tx) }, input);
    },

    /** Annule un règlement : le mouvement redevient prévu et garde son identité. */
    annulerReglement(tx, portee, o, input) {
      admettre(portee, 'annulerReglement', o);
      const patch = { status: S.planned, ...NON_REGLE, accountingDate: null, fundingSource: null, ...ROUVRIR, ...(o.independentIncome ? { independentIncome: false } : {}) };
      return preparer(tx, portee, 'annulerReglement', o, patch, input);
    },

    /** Écarte un mouvement prévu qui n'aura pas lieu ; il pourra se rétablir. */
    ecarter(tx, portee, o, input) {
      admettre(portee, 'ecarter', o);
      return preparer(tx, portee, 'ecarter', o, { ...mettreDeCote(o, portee.lire.motif(input)), ...(o.recurrenceId ? {} : { skipped: true }), ...fermer(tx) }, input);
    },

    /** Annule pour de bon une saisie faite par erreur. Une occurrence n'est pas une saisie : elle s'écarte. */
    annuler(tx, portee, o, input) {
      admettre(portee, 'annuler', o);
      if (o.recurrenceId) portee.refus.annulerOccurrence(o);
      return preparer(tx, portee, 'annuler', o, { ...mettreDeCote(o, portee.lire.motif(input)), ...fermer(tx) }, input);
    },

    /** Rétablit un mouvement écarté : il est de nouveau attendu, à sa date et à son montant prévus. */
    retablir(tx, portee, o, input) {
      admettre(portee, 'retablir', o);
      return preparer(tx, portee, 'retablir', o, { status: S.planned, cancelledFrom: null, cancelReason: null, ...ROUVRIR, ...(o.skipped ? { skipped: false } : {}) }, input);
    },

    // ---------- postes ----------

    /** Ajoute un poste au budget, avec son plafond s'il en a un. */
    saisirPoste(tx, portee, input) {
      const { capCents = null, ...colonnes } = portee.lire.poste(tx, null, input);
      const poste = om.create(tx, 'costCenter', colonnes);
      if (capCents !== null) plafonds.poser(tx, poste.budgetId, poste.id, capCents);
      return poste;
    },

    /** Change un poste ; un plafond vide retire le sien, un plafond absent de la saisie le garde. */
    modifierPoste(tx, portee, poste, input) {
      const { capCents, ...colonnes } = portee.lire.poste(tx, poste, input);
      if (capCents === null) plafonds.retirer(tx, poste.budgetId, poste.id);
      else if (capCents !== undefined) plafonds.poser(tx, poste.budgetId, poste.id, capCents);
      return om.update(tx, poste, colonnes);
    },

    // ---------- échéances régulières ----------

    /** Crée une échéance régulière. */
    saisirSerie(tx, portee, input) {
      const lu = portee.lire.serie(tx, null, input);
      verifierDates(portee, lu);
      portee.garderSerie(tx, null, lu, input);
      return om.create(tx, 'recurrence', { ...lu, enteredOn: today() });
    },

    /** Modifie une échéance régulière. Les règlements déjà enregistrés gardent leurs dates et leurs montants. */
    modifierSerie(tx, portee, serie, input) {
      const patch = portee.lire.serie(tx, serie, input);
      const suivante = { ...serie, ...patch };
      verifierDates(portee, suivante);
      const suite = portee.garderSerie(tx, serie, suivante, input, patch);
      return { patch, suite, conclure: () => portee.suivreSerie?.(tx, serie, suivante, suite, input) };
    },
  };
}

/** Une échéance régulière ne finit pas avant d'avoir commencé. */
function verifierDates(portee, serie) {
  if (serie.endDate && serie.endDate < serie.firstDate) portee.refus.finAvantDebut();
}
