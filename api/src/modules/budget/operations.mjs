// Budget Management — opérations du budget d'une personne : saisie (prévue ou réglée), modification, règlement, annulation.
// Ce fichier ouvre les commandes ; les gestes eux-mêmes sont ceux de tous les budgets (gestes.mjs).
import { oneOf } from '../../../../m_moteur/api/m_validation.mjs';
import { CADENCES } from './recurrence.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';

/** Commandes du middleware Budget ; `kit` : sa portée, ses vues, ses gestes et leurs règles (assemblés dans index.mjs). */
export function operationCommands(socle, kit) {
  const { om, operationView, gestes, personnel: { portee } } = kit;
  const readOp = (ctx, id) => ({ operation: operationView(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'operation', id)) });

  /** Applique un geste à une opération, sur la version que la personne a lue. */
  async function appliquer(commande, geste, ctx, id, input) {
    let conclure;
    await om.M_EXT_L_mutate(commande, ctx, input, {
      kind: 'operation',
      id,
      expectedRevision: true,
      fields: (tx, o) => { const fait = gestes[geste](tx, portee, o, input); conclure = fait.conclure; return fait.patch; },
      apres: (tx, o) => { conclure(tx, o); return { operationId: id }; },
    });
    return readOp(ctx, id);
  }

  return {
    /** Opération ponctuelle (prévue ou réalisée) ; utilisable dans une commande composée. */
    buildOperation: (tx, input = {}) => gestes.saisir(tx, portee, input),

    async createOperation(ctx, input = {}) {
      const r = await om.command('createOperation', ctx, input, (tx) => ({ operationId: this.buildOperation(tx, input).id }), { creation: true });
      return { replayed: r.replayed, ...readOp(ctx, r.operationId) };
    },

    updateOperation: (ctx, id, input = {}) => appliquer('updateOperation', 'modifier', ctx, id, input),

    /** Réalisation manuelle [P] (C06 : la réalisation automatique reste ouverte). */
    realizeOperation: (ctx, id, input = {}) => appliquer('realizeOperation', 'regler', ctx, id, input),

    /** Annule un règlement (retour à « prévu ») tant que sa période de règlement n'est pas close. */
    cancelRealization: (ctx, id, input = {}) => appliquer('cancelRealization', 'annulerReglement', ctx, id, input),

    /**
     * Annule une saisie ponctuelle (doublon, erreur) : elle sort de toutes les sommes et de toutes les listes, mais reste dans
     * la base, avec son état d'avant. Refusé dans une période close, comme toute écriture.
     */
    cancelOperation: (ctx, id, input = {}) => appliquer('cancelOperation', 'annuler', ctx, id, input),

    /** Saisie unique (éditeur partagé) : ponctuelle → opération ; cadence → définition récurrente, jamais ignorée. */
    async createEntry(ctx, input = {}) {
      const cadence = oneOf('cadence', input.cadence, [ETATS.cadenceRetour.once, ...CADENCES], ETATS.cadenceRetour.once);
      return cadence === ETATS.cadenceRetour.once ? this.createOperation(ctx, input) : this.createRecurrence(ctx, input);
    },
  };
}
