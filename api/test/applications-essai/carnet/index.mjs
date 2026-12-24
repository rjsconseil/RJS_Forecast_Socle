// Carnet de santé : une application de niveau 3 qui n'existe que pour les tests. Elle a tout ce qu'une vraie application
// apporte (tables, états, calcul, procédure, demandes, chiffres nommés) et n'est inscrite que par sa fiche `carnet.json`.
import { LISTES_ETATS } from '../../../../shared/produit/etats.mjs';

export default {
  id: 'carnet',
  label: 'Carnet de santé',
  level: 3,
  dependsOn: ['users'],
  signature: 'sig:app:carnet',
  servicesAppeles: [],
  reads: ['user'],
  kinds: { visite: { collection: 'visites', prefix: 'vis', label: 'Visite médicale', references: {}, colonnes: {} } },
  M_EXT_C_schema: {
    visites: { champs: { praticien: 'text!', jour: 'date!', coutCents: 'bigint>=0', rembourseCents: 'bigint>=0', statut: `enum:${LISTES_ETATS.carnetStatutVisite.join('|')}!` } },
  },
  parameters: [{
    key: 'carnet.rappelAvant', group: 'Carnet de santé', type: 'integer', scope: 'global', default: 7, min: 0, max: 60,
    label: 'Rappel avant une visite', description: 'Le nombre de jours avant une visite où le carnet la rappelle.',
  }],
  lectures: [{ nom: 'carnetVisites', cle: 'id', pages: ['/api/carnet'], reserve: 'seules' }],
  setup(socle) {
    const { om } = socle;
    return {
      creer: (ctx, { praticien, jour, coutCents, rembourseCents, ...reste }) => om.command('creerVisite', ctx, { praticien, jour, coutCents, rembourseCents, ...reste }, (tx) => ({
        visiteId: om.create(tx, 'visite', { praticien, jour, coutCents, rembourseCents, statut: 'prevue' }).id,
      }), { creation: true }),
      lister: (ctx) => ({ visites: [...socle.lecture(socle.stateOf(ctx), 'carnetVisites').toutes().values()] }),
    };
  },
  routes: (socle) => [
    ['GET', '/api/carnet/visites', ({ ctx }) => socle.modules.carnet.lister(ctx)],
    ['POST', '/api/carnet/visites', ({ ctx, body }) => socle.modules.carnet.creer(ctx, body)],
  ],
};
