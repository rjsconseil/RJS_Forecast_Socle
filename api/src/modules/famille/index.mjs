// Budget Famille : l'application du foyer (niveau 3). Le budget commun, ce que chacun doit et a payé, les projets, les
// décisions prises ensemble et le suivi des cycles. Ses données restent dans ses tables FB_ ; elle ne lit ni n'écrit celles
// des autres modules. Les calculs sont dans base-de-donnees/objets/20-famille.sql et 21-famille-projets.sql.
import { createAcces } from './acces.mjs';
import { createBudget } from './budget.mjs';
import { createCycles } from './cycles.mjs';
import { createDecisions } from './decisions.mjs';
import { createDroits } from './droits.mjs';
import { createExports } from './exports.mjs';
import { createFoyer } from './foyer.mjs';
import { familleLectures } from './lectures.mjs';
import { createMouvements } from './mouvements.mjs';
import { createPatrimoine } from './patrimoine.mjs';
import { createProjets } from './projets.mjs';
import { familleRoutes } from './routes.mjs';
import { familleNatures, familleSchema } from './schema.mjs';
import { createVues } from './vues.mjs';
import { createVuesProjets } from './vues-projets.mjs';
import { createVuesSuivi } from './vues-suivi.mjs';

export default {
  id: 'famille',
  label: 'Budget Famille',
  level: 3,
  dependsOn: ['users'],
  reads: ['user'],
  kinds: familleNatures,
  M_EXT_C_schema: familleSchema,
  lectures: familleLectures,
  partage: {
    collection: 'membres', compte: 'compteId', statut: 'statut', actif: 'actif',
    invitation: { method: 'POST', path: '/api/famille/membres/rejoindre', entree: 'code', champ: 'codeInvitation' },
  },
  setup(socle) {
    const droits = createDroits(socle);
    const acces = createAcces(socle);
    const cycles = createCycles(socle, droits, acces);
    const vues = createVues(socle, droits, acces);
    const projetsVus = createVuesProjets(socle, droits, acces, vues);
    const suivi = createVuesSuivi(socle, droits, acces, vues, projetsVus, cycles);
    return {
      foyer: createFoyer(socle, droits), budget: createBudget(socle, droits), mouvements: createMouvements(socle, droits, acces), projets: createProjets(socle, droits, acces),
      decisions: createDecisions(socle, droits, acces), patrimoine: createPatrimoine(socle, droits, acces), clotures: cycles, vues, projetsVus, suivi, exporter: createExports(suivi, vues),
    };
  },
  routes: familleRoutes,
};
