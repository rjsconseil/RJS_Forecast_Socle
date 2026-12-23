// Budget type du foyer : ses postes, leurs plafonds, et ses échéances régulières.
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { booleen, date, expectedRevisionOf, money, oneOf, text } from '../../moteur/m_validation.mjs';
import { ETATS, LISTES_ETATS } from '../../../../shared/produit/etats.mjs';
import { GROUPES_POSTES } from './postes-standard.mjs';

const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);

export function createBudget(socle, droits) {
  const { om } = socle;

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

  const creerPoste = (ctx, input) => om.command('familleCreerPoste', ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const lus = champsDuPoste(tx.draft, ctx, { ...input, nom: input.nom });
    const poste = om.create(tx, 'poste', {
      groupe: 'autre', plafondCents: null, ...lus, sens: oneOf('sens', input.sens, LISTES_ETATS.familleSens, ETATS.familleSens.depense),
      standard: false, regle: null, archive: false, ordre: om.by(tx.draft, 'poste', 'userId', ctx.userId).length + 1,
    });
    return { posteId: poste.id };
  }, { creation: true });

  const modifierPoste = (ctx, posteId, input) => om.command('familleModifierPoste', ctx, { ...input, posteId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const poste = om.owned(tx.draft, 'poste', posteId, ctx.userId);
    om.checkRevision(poste, expectedRevisionOf(input));
    om.update(tx, poste, champsDuPoste(tx.draft, ctx, input));
    return { posteId, revision: poste.revision };
  });

  /** Champs d'une échéance régulière ; à la création, tous ceux qu'elle exige sont demandés. */
  function champsDeSerie(etat, ctx, input, creation) {
    const lus = {};
    const veut = (champ) => creation || donne(input, champ);
    const membre = (champ) => om.reference(etat, { field: champ, id: input[champ], kinds: 'membre', userId: ctx.userId });
    if (veut('libelle')) lus.libelle = text('libelle', input.libelle, { required: true, max: 120 });
    if (veut('montant')) lus.montantCents = money('montant', input.montant, { positive: true });
    if (veut('cadence')) lus.cadence = oneOf('cadence', input.cadence, LISTES_ETATS.familleCadence);
    if (veut('debut')) lus.debut = date('debut', input.debut, { required: true });
    if (veut('fin')) lus.fin = date('fin', input.fin);
    if (veut('posteId')) lus.posteId = om.reference(etat, { field: 'posteId', id: input.posteId, kinds: 'poste', userId: ctx.userId, nullable: false });
    for (const champ of ['payeurId', 'membreId']) if (veut(champ)) lus[champ] = membre(champ);
    return lus;
  }
  const verifierDates = (serie) => {
    if (serie.fin && serie.fin < serie.debut) fail('VALIDATION', 'La fin ne peut pas venir avant le début.', { field: 'fin' });
  };

  const creerSerie = (ctx, input) => om.command('familleCreerSerie', ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const lus = champsDeSerie(tx.draft, ctx, input, true);
    verifierDates(lus);
    const serie = om.create(tx, 'serie', { ...lus, sens: om.get(tx.draft, 'poste', lus.posteId).sens, arretee: false });
    return { serieId: serie.id };
  }, { creation: true });

  const modifierSerie = (ctx, serieId, input) => om.command('familleModifierSerie', ctx, { ...input, serieId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const serie = om.owned(tx.draft, 'serie', serieId, ctx.userId);
    om.checkRevision(serie, expectedRevisionOf(input));
    const lus = champsDeSerie(tx.draft, ctx, input, false);
    if (lus.posteId) lus.sens = om.get(tx.draft, 'poste', lus.posteId).sens;
    verifierDates({ ...serie, ...lus });
    om.update(tx, serie, lus);
    return { serieId, revision: serie.revision };
  });

  /** Une échéance arrêtée garde ses paiements passés et n'attend plus rien après sa fin. */
  const arreterSerie = (ctx, serieId, input) => om.command('familleArreterSerie', ctx, { ...input, serieId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const serie = om.owned(tx.draft, 'serie', serieId, ctx.userId);
    om.checkRevision(serie, expectedRevisionOf(input));
    const fin = date('fin', input.fin) ?? today();
    om.update(tx, serie, fin < serie.debut ? { arretee: true } : { fin });
    return { serieId, revision: serie.revision };
  });

  return { creerPoste, modifierPoste, creerSerie, modifierSerie, arreterSerie };
}
