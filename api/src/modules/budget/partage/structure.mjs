// Budget partagé : ses postes, leurs plafonds, et ses échéances régulières.
import { fail } from '../../../moteur/m_erreurs.mjs';
import { today } from '../../../moteur/m_horloge.mjs';
import { booleen, date, money, oneOf, text } from '../../../moteur/m_validation.mjs';
import { verifierVersion } from '../../../produit/traduction.mjs';
import { ETATS, LISTES_ETATS } from '../../../../../shared/produit/etats.mjs';
import { arreterSerie } from '../gestes.mjs';
import { GROUPES_POSTES } from './postes-standard.mjs';
import { POSTE, SERIE } from './vocabulaire.mjs';

const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);

export function createStructure(socle, acces, { nom, droits, plafonds, gestes, portees: { porteeSerie } }) {
  const { om } = socle;
  /** Un plafond vide retire celui du poste. */
  const plafonner = (tx, poste, cents) => (cents == null ? plafonds.retirer(tx, poste.budgetId, poste.id) : plafonds.poser(tx, poste.budgetId, poste.id, cents));

  function champsDuPoste(etat, ctx, input) {
    const lus = {};
    if (donne(input, 'nom')) lus.nom = text('nom', input.nom, { required: true, max: 60 });
    if (donne(input, 'groupe')) lus.groupe = oneOf('groupe', input.groupe, GROUPES_POSTES);
    if (donne(input, 'archive')) lus.archive = booleen('archive', input.archive);
    if (donne(input, 'plafond')) {
      droits.exiger(etat, ctx, 'configurer');
      lus.plafondCents = money('plafond', input.plafond, { nullable: true, positive: true });
    }
    return lus;
  }

  const creerPoste = (ctx, input) => om.command(`${nom}CreerPoste`, ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const lus = champsDuPoste(tx.draft, ctx, { ...input, nom: input.nom });
    const poste = om.create(tx, 'costCenter', {
      shared: true, budgetId: acces.budgetDe(tx.draft, ctx).id,
      ...POSTE.ecrire({
        groupe: 'autre', ...lus, sens: oneOf('sens', input.sens, LISTES_ETATS.partageSens, ETATS.partageSens.depense),
        standard: false, regle: null, archive: false, ordre: acces.postes(tx.draft, ctx).length + 1,
      }),
    });
    plafonner(tx, poste, lus.plafondCents);
    return { posteId: poste.id };
  }, { creation: true });

  const modifierPoste = (ctx, posteId, input) => om.command(`${nom}ModifierPoste`, ctx, { ...input, posteId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const poste = acces.exiger(tx.draft, ctx, 'costCenter', posteId);
    verifierVersion(om, { lire: (p) => acces.lirePoste(tx.draft, p) }, poste, input);
    const lus = champsDuPoste(tx.draft, ctx, input);
    if (donne(lus, 'plafondCents')) plafonner(tx, poste, lus.plafondCents);
    om.update(tx, poste, POSTE.ecrire(lus));
    return { posteId, revision: poste.revision };
  });

  /** Applique un geste à une échéance régulière, sur la version que la personne a lue. */
  const surLaSerie = (action, geste) => (ctx, serieId, input) => om.command(`${nom}${action}`, ctx, { ...input, serieId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const serie = acces.exiger(tx.draft, ctx, 'recurrence', serieId);
    verifierVersion(om, SERIE, serie, input);
    om.update(tx, serie, geste(tx, ctx, serie, input));
    return { serieId, revision: serie.revision };
  });

  const creerSerie = (ctx, input) => om.command(`${nom}CreerSerie`, ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    return { serieId: gestes.saisirSerie(tx, porteeSerie(ctx), input).id };
  }, { creation: true });
  const modifierSerie = surLaSerie('ModifierSerie', (tx, ctx, serie, input) => gestes.modifierSerie(tx, porteeSerie(ctx), serie, input).patch);
  /** Une échéance arrêtée garde ses paiements passés et n'attend plus rien après sa fin. */
  const arreter = surLaSerie('ArreterSerie', (_tx, _ctx, serie, input) => arreterSerie(serie, { fin: date('fin', input.fin) ?? today() }));

  return { creerPoste, modifierPoste, creerSerie, modifierSerie, arreterSerie: arreter };
}
