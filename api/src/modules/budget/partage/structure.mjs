// Budget partagé : ses postes, leurs plafonds, et ses échéances régulières.
import { fail } from '../../../moteur/m_erreurs.mjs';
import { today } from '../../../moteur/m_horloge.mjs';
import { booleen, date, money, oneOf, text } from '../../../moteur/m_validation.mjs';
import { verifierVersion } from '../../../produit/traduction.mjs';
import { ETATS, LISTES_ETATS } from '../../../../../shared/produit/etats.mjs';
import { GROUPES_POSTES } from './postes-standard.mjs';
import { POSTE, SERIE } from './vocabulaire.mjs';

const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);

export function createStructure(socle, acces, { nom, droits, plafonds }) {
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

  /** Champs d'une échéance régulière ; à la création, tous ceux qu'elle exige sont demandés. */
  function champsDeSerie(etat, ctx, input, creation) {
    const lus = {};
    const veut = (champ) => creation || donne(input, champ);
    const membre = (champ) => om.reference(etat, { field: champ, id: input[champ], kinds: 'budgetParticipant', userId: ctx.userId });
    if (veut('libelle')) lus.libelle = text('libelle', input.libelle, { required: true, max: 120 });
    if (veut('montant')) lus.montantCents = money('montant', input.montant, { positive: true });
    if (veut('cadence')) lus.cadence = oneOf('cadence', input.cadence, LISTES_ETATS.partageCadence);
    if (veut('debut')) lus.debut = date('debut', input.debut, { required: true });
    if (veut('fin')) lus.fin = date('fin', input.fin);
    if (veut('posteId')) lus.posteId = acces.posteDesigne(etat, ctx, input.posteId, false);
    for (const champ of ['payeurId', 'membreId']) if (veut(champ)) lus[champ] = membre(champ);
    return lus;
  }
  const verifierDates = (serie) => {
    if (serie.fin && serie.fin < serie.debut) fail('VALIDATION', 'La fin ne peut pas venir avant le début.', { field: 'fin' });
  };

  const creerSerie = (ctx, input) => om.command(`${nom}CreerSerie`, ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const lus = champsDeSerie(tx.draft, ctx, input, true);
    verifierDates(lus);
    const serie = om.create(tx, 'recurrence', {
      shared: true, budgetId: acces.budgetDe(tx.draft, ctx).id, ...SERIE.ecrire({ ...lus, sens: acces.poste(tx.draft, lus.posteId).sens, arreteeLe: null }),
    });
    return { serieId: serie.id };
  }, { creation: true });

  const modifierSerie = (ctx, serieId, input) => om.command(`${nom}ModifierSerie`, ctx, { ...input, serieId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const serie = acces.exiger(tx.draft, ctx, 'recurrence', serieId);
    verifierVersion(om, SERIE, serie, input);
    const lus = champsDeSerie(tx.draft, ctx, input, false);
    if (lus.posteId) lus.sens = acces.poste(tx.draft, lus.posteId).sens;
    verifierDates({ ...SERIE.lire(serie), ...lus });
    om.update(tx, serie, SERIE.ecrire(lus));
    return { serieId, revision: serie.revision };
  });

  /** Une échéance arrêtée garde ses paiements passés et n'attend plus rien après sa fin. */
  const arreterSerie = (ctx, serieId, input) => om.command(`${nom}ArreterSerie`, ctx, { ...input, serieId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const serie = acces.exiger(tx.draft, ctx, 'recurrence', serieId);
    verifierVersion(om, SERIE, serie, input);
    const fin = date('fin', input.fin) ?? today();
    om.update(tx, serie, SERIE.ecrire(fin < serie.firstDate ? { arreteeLe: today() } : { fin }));
    return { serieId, revision: serie.revision };
  });

  return { creerPoste, modifierPoste, creerSerie, modifierSerie, arreterSerie };
}
