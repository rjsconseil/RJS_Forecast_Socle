// Budget Famille : l'application du foyer (niveau 3). Qui en fait partie et avec quels droits, les projets, les décisions prises
// ensemble, les photos et le suivi. Le budget commun (postes, échéances, mouvements, comptes entre membres, clôture) est un
// budget partagé du middleware Budget, et l'épargne du foyer celle du middleware Patrimoine : l'application les ouvre avec
// ses droits et ses projets, et n'en garde ni table ni règle. Ses calculs sont dans base-de-donnees/objets/20-famille.sql.
import { createDecisions } from './decisions.mjs';
import { createDroits } from './droits.mjs';
import { PROJET_FINANCE, familleCibles, familleFinancementSql } from './financement.mjs';
import { createExportProjet, createExports } from './exports.mjs';
import { createFoyer } from './foyer.mjs';
import { familleConsommationsLectures, familleLectures } from './lectures.mjs';
import { familleParametres } from './parametres.mjs';
import { createPhotos } from './photos.mjs';
import { createProjets } from './projets.mjs';
import { createProjetsLies } from './projets-lies.mjs';
import { familleRoutes } from './routes.mjs';
import { familleNatures, familleSchema } from './schema.mjs';
import { familleServices } from './services.mjs';
import { createVues } from './vues.mjs';
import { createVuesCycles } from './vues-cycles.mjs';
import { createVuesEpargne } from './vues-epargne.mjs';
import { createVuesProjets } from './vues-projets.mjs';
import { createVuesSuivi } from './vues-suivi.mjs';

export default {
  id: 'famille',
  label: 'Budget Famille',
  level: 3,
  dependsOn: ['users', 'budget', 'patrimoine', 'financement'],
  ...familleServices,
  reads: ['user'],
  kinds: familleNatures,
  parameters: familleParametres,
  M_EXT_C_schema: familleSchema,
  lectures: familleLectures,
  M_EXT_sql: familleFinancementSql,
  financementTargets: familleCibles,
  consommationsLectures: familleConsommationsLectures,
  partage: {
    collection: 'budgetParticipants', compte: 'accountId', statut: 'status', actif: 'actif',
    invitation: { method: 'POST', path: '/api/famille/membres/rejoindre', entree: 'code', champ: 'invitationCode' },
  },
  setup(socle) {
    const nom = 'famille';
    const droits = createDroits(socle, () => partage);
    // Chaque projet a son enveloppe, tenue par le middleware Financement selon les comportements choisis dans `services.mjs`.
    const financement = socle.modules.financement.ouvrirPartage({ targetType: PROJET_FINANCE });
    const liens = createProjetsLies(socle, financement);
    // Le budget rend la main à l'application (sa photo) et au patrimoine (le résultat du cycle) quand un cycle se ferme.
    const partage = socle.modules.budget.ouvrirPartage({
      nom, droits, projets: liens, garderTrace: (...clos) => photos.garderTrace(...clos), verser: (...clos) => epargne.verser(...clos),
    });
    // Les lignes calculées se lisent au nom de l'application : les siennes, et celles du budget et de l'épargne partagés.
    const acces = {
      ...partage.acces,
      lignes: (etat, nomDeLecture) => [...socle.lecture(etat, nomDeLecture).toutes().values()],
      ligne: (etat, nomDeLecture, id) => socle.lecture(etat, nomDeLecture).get(id) ?? null,
    };
    const epargne = socle.modules.patrimoine.ouvrirPartage({
      nom, droits, projets: liens, cycleOuvert: acces.cycleOuvert, disponible: liens.epargne,
      depenseActif: (...args) => partage.mouvements.inscrireDepenseActif(...args),
    });
    const photos = createPhotos(socle, droits, acces, epargne);
    const vues = createVues(socle, droits, acces);
    const projetsVus = createVuesProjets(socle, droits, acces, vues, financement);
    const suivi = createVuesSuivi(socle, { acces, vues, projets: projetsVus, epargne });
    const cycles = createVuesCycles(socle, { acces, vues, photos, clotures: partage.clotures, epargne });
    return {
      partage: partage.foyer, budget: partage.structure, mouvements: partage.mouvements, clotures: partage.clotures, patrimoine: epargne,
      foyer: createFoyer(socle, droits, partage, epargne), projets: createProjets(socle, droits, liens, partage, financement), decisions: createDecisions(socle, droits, liens, acces, financement),
      photos, vues, projetsVus, suivi, cyclesVus: cycles, epargne: createVuesEpargne(socle, { droits, acces, vues, projets: projetsVus, epargne, cycles }), exporter: createExports(suivi, vues), exporterProjet: createExportProjet(projetsVus, vues),
    };
  },
  routes: familleRoutes,
};
