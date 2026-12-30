// Budget partagé — portée des gestes communs (../gestes.mjs) quand un budget est tenu à plusieurs : ce que ses saisies apportent,
// dans les mots de son contrat, ses refus, et les cycles qu'il garde. L'application fournit les droits et ses projets.
import { fail } from '../../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../../m_moteur/api/m_clock.mjs';
import { booleen, date, money, oneOf, text } from '../../../../../m_moteur/api/m_validation.mjs';
import { ETATS, LISTES_ETATS } from '../../../../../shared/produit/etats.mjs';
import { etatDe } from '../gestes.mjs';
import { GROUPES_POSTES } from './postes-standard.mjs';
import { MOUVEMENT, POSTE, SERIE } from './vocabulaire.mjs';

const M = ETATS.partageStatutMouvement;
const N = ETATS.partageNature;
const S = ETATS.statutMouvement;
const REGLES_D_UN_MOUVEMENT = [ETATS.partageCle.parts_egales, ETATS.partageCle.prorata, ETATS.partageCle.pourcentages, ETATS.partageCle.personnel];
const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);

export function porteePartagee(socle, acces, { droits, projets }) {
  const { om } = socle;
  const participant = (etat, ctx, field, id) => om.reference(etat, { field, id, kinds: 'budgetParticipant', userId: ctx.userId });
  /** Ce que désigne chaque lien d'un mouvement ; un projet et sa ligne appartiennent à l'application, qui les reconnaît. */
  const REFERENCES = {
    posteId: (etat, ctx, champ, id) => acces.posteDesigne(etat, ctx, id), payeurId: participant, beneficiaireId: participant, membreId: participant,
    projetId: projets.designer, lotId: projets.designer,
  };

  /** Un membre sans droit de gestion ne touche qu'à ses propres dépenses d'argent de poche. */
  function auteurDe(etat, ctx, { prive, membreId }) {
    const membre = droits.acteur(etat, ctx);
    if (prive) {
      if (membreId !== membre.id) fail('FORBIDDEN', 'Cette dépense est privée.');
      if (!acces.foyerDe(etat, ctx).argentDePoche) fail('FORBIDDEN_BY_RULE', 'L’argent de poche n’est pas activé dans ce foyer.');
      return membre;
    }
    return droits.exiger(etat, ctx, 'gerer');
  }

  /** Champs d'un mouvement lus dans une saisie. */
  function champs(etat, ctx, input, creation) {
    const lus = {};
    const veut = (champ) => creation || donne(input, champ);
    if (veut('libelle')) lus.libelle = text('libelle', input.libelle, { required: true, max: 160 });
    if (veut('montant')) lus.montantCents = money('montant', input.montant, { positive: true });
    if (veut('datePrevue')) lus.datePrevue = date('datePrevue', input.datePrevue ?? input.datePaiement, { required: true });
    for (const [champ, designe] of Object.entries(REFERENCES)) if (veut(champ)) lus[champ] = designe(etat, ctx, champ, input[champ]);
    if (veut('regle')) lus.regle = input.regle == null ? null : oneOf('regle', input.regle, REGLES_D_UN_MOUVEMENT);
    if (veut('source')) lus.source = oneOf('source', input.source, LISTES_ETATS.partageSource, ETATS.partageSource.cycle);
    if (veut('note')) lus.note = text('note', input.note, { max: 2000 });
    if (creation) {
      lus.nature = oneOf('nature', input.nature, LISTES_ETATS.partageNature, N.depense);
      lus.prive = booleen('prive', input.prive);
    }
    return lus;
  }

  /** Règles d'un mouvement complet, quelle que soit la façon dont il a été rempli. */
  function verifier(etat, m) {
    const absent = (champ, message) => { if (!m[champ]) fail('VALIDATION', message, { field: champ }); };
    if (m.nature === N.versement) absent('payeurId', 'Indique le membre qui verse.');
    if (m.nature === N.remboursement) {
      absent('payeurId', 'Indique le membre qui rembourse.');
      absent('beneficiaireId', 'Indique le membre remboursé.');
      if (m.payeurId === m.beneficiaireId) fail('VALIDATION', 'Un membre ne se rembourse pas lui-même.', { field: 'beneficiaireId' });
    }
    if (m.regle === ETATS.partageCle.personnel) absent('membreId', 'Indique le membre à qui revient cette dépense.');
    if (m.prive && m.nature !== N.depense) fail('VALIDATION', 'Seule une dépense peut être privée.', { field: 'prive' });
    if (m.prive && m.projetId) fail('VALIDATION', 'Une dépense privée ne se rattache pas à un projet.', { field: 'projetId' });
    if (m.source !== ETATS.partageSource.cycle && (m.nature !== N.depense || !m.projetId)) fail('VALIDATION', 'Seule une dépense de projet se paie par le patrimoine ou une cagnotte.', { field: 'source' });
    if (m.lotId) {
      absent('projetId', 'Un lot appartient à un projet.');
      if (projets.projetDuLot(etat, m.lotId) !== m.projetId) fail('INCOMPATIBLE_REFERENCE', 'Ce lot appartient à un autre projet.', { field: 'lotId' });
    }
    const poste = m.posteId ? acces.poste(etat, m.posteId) : null;
    const estRevenu = m.nature === N.recette;
    if (poste && (poste.sens === ETATS.partageSens.recette) !== estRevenu) fail('VALIDATION', 'Ce poste ne va pas avec ce type de mouvement.', { field: 'posteId' });
  }

  /** Date, imputation, montant et source d'un règlement : jamais dans l'avenir. */
  function reglementDe(input, { prevuCents, source }) {
    const realizedDate = date('datePaiement', input.datePaiement) ?? today();
    if (realizedDate > today()) fail('FUTURE_REALIZATION', 'Un règlement ne peut pas être daté dans l’avenir.', { field: 'datePaiement' });
    const accountingDate = date('dateImputation', input.dateImputation) ?? realizedDate;
    const realizedAmountCents = input.montantRegle == null ? prevuCents : money('montantRegle', input.montantRegle, { positive: true });
    return { realizedDate, accountingDate, realizedAmountCents, fundingSource: source };
  }

  /** Portée des gestes d'un compte ; `id` : le mouvement tel que la demande le nomme. */
  function portee(ctx, id) {
    const interdit = (message) => () => fail('FORBIDDEN_BY_RULE', message, { id });

    function saisie(tx, input) {
      const lus = champs(tx.draft, ctx, input, true);
      if (lus.prive) lus.membreId = droits.acteur(tx.draft, ctx).id;
      const auteur = auteurDe(tx.draft, ctx, lus);
      if (lus.prive) lus.payeurId = auteur.id;
      const status = oneOf('statut', input.statut, [M.prevu, M.regle], M.prevu) === M.regle ? S.realized : S.planned;
      return {
        shared: true, budgetId: acces.budgetDe(tx.draft, ctx).id, authorId: auteur.id, ...MOUVEMENT.ecrire(lus), status,
        ...(status === S.realized ? reglementDe(input, { prevuCents: lus.montantCents, source: lus.source }) : {}),
      };
    }
    function reglement(tx, o, input) {
      const lus = Object.fromEntries(['payeurId', 'source', 'note'].filter((champ) => donne(input, champ)).map((champ) => [champ, input[champ]]));
      const choix = champs(tx.draft, ctx, lus, false);
      const source = choix.source ?? MOUVEMENT.lire(o).source;
      return { ...MOUVEMENT.ecrire({ ...choix, source }), ...reglementDe(input, { prevuCents: o.amountCents, source }) };
    }

    /** Le jour qu'un geste touche, et le champ de la saisie qui le porte : il doit tomber dans un cycle ouvert. */
    const JOUR = {
      saisir: (_avant, o, input) => (o.accountingDate ? jourDuReglement(o, input) : [o.date, 'datePrevue']),
      regler: (_avant, o, input) => jourDuReglement(o, input),
      modifier: (avant, o) => (etatDe(avant) === 'regle' ? [avant.accountingDate, 'dateImputation'] : [o.date, 'datePrevue']),
      annulerReglement: (avant) => [avant.accountingDate, 'dateImputation'],
    };
    const jourDuReglement = (o, input) => [o.accountingDate, donne(input, 'dateImputation') ? 'dateImputation' : 'datePaiement'];
    /** Gestes qui changent ce que le mouvement décrit : ses règles se vérifient, et l'application garde les soldes de ses projets. */
    const DECRIVENT = ['saisir', 'regler', 'modifier'];
    const ENGAGENT = [...DECRIVENT, 'retablir'];

    return {
      admis: { annuler: ['prevu'] },
      lire: {
        saisie, reglement,
        modification: (tx, _o, input) => MOUVEMENT.ecrire(champs(tx.draft, ctx, input, false)),
        motif: (input) => text('motif', input.motif, { max: 500 }),
      },
      refus: {
        regler: (o) => (etatDe(o) === 'regle' ? fail('ALREADY_SETTLED', 'Ce mouvement est déjà réglé.', { id }) : interdit('Rétablis ce mouvement avant de le régler.')()),
        modifier: interdit('Rétablis ce mouvement avant de le modifier.'),
        annulerReglement: interdit('Ce mouvement n’est pas réglé.'),
        ecarter: interdit('Seul un mouvement prévu s’écarte ; annule d’abord son règlement.'),
        annuler: interdit('Seul un mouvement prévu s’écarte ; annule d’abord son règlement.'),
        annulerOccurrence: interdit('Une échéance régulière s’écarte ; elle ne se supprime pas.'),
        retablir: interdit('Seul un mouvement écarté se rétablit.'),
      },
      garder(tx, geste, avant, o, input) {
        const [jour, champ] = JOUR[geste]?.(avant, o, input) ?? [avant.date, 'datePrevue'];
        acces.cycleOuvert(tx.draft, jour, champ);
        if (geste === 'modifier' && etatDe(avant) === 'regle' && ['montant', 'datePrevue', 'source'].some((c) => donne(input, c))) {
          fail('ALREADY_SETTLED', 'Annule le règlement pour changer son montant, sa date ou sa source.', { id });
        }
        if (DECRIVENT.includes(geste)) verifier(tx.draft, MOUVEMENT.lire(o));
      },
      suivre(tx, geste, _avant, o) {
        if (!ENGAGENT.includes(geste)) return () => {};
        const garde = projets.garde(tx.draft, o.projectRef ?? null);
        return () => garde(tx.draft);
      },
    };
  }

  // ---------- échéances régulières ----------

  /** Champs d'une échéance régulière ; à la création, tous ceux qu'elle exige sont demandés. */
  function serie(tx, r, input, ctx) {
    const lus = {};
    const veut = (champ) => !r || donne(input, champ);
    if (veut('libelle')) lus.libelle = text('libelle', input.libelle, { required: true, max: 120 });
    if (veut('montant')) lus.montantCents = money('montant', input.montant, { positive: true });
    if (veut('cadence')) lus.cadence = oneOf('cadence', input.cadence, LISTES_ETATS.partageCadence);
    if (veut('debut')) lus.debut = date('debut', input.debut, { required: true });
    if (veut('fin')) lus.fin = date('fin', input.fin);
    if (veut('posteId')) lus.posteId = acces.posteDesigne(tx.draft, ctx, input.posteId, false);
    for (const champ of ['payeurId', 'membreId']) if (veut(champ)) lus[champ] = participant(tx.draft, ctx, champ, input[champ]);
    if (lus.posteId) lus.sens = acces.poste(tx.draft, lus.posteId).sens;
    return { ...(r ? {} : { shared: true, budgetId: acces.budgetDe(tx.draft, ctx).id }), ...SERIE.ecrire(lus) };
  }

  // ---------- postes ----------

  /** Champs d'un poste. Fixer son plafond demande le droit de configurer le budget. */
  function poste(tx, p, input, ctx) {
    const lus = p ? {} : { groupe: 'autre' };
    if (!p || donne(input, 'nom')) lus.nom = text('nom', input.nom, { required: true, max: 60 });
    if (donne(input, 'groupe')) lus.groupe = oneOf('groupe', input.groupe, GROUPES_POSTES);
    if (donne(input, 'archive')) lus.archive = booleen('archive', input.archive);
    let plafond = {};
    if (donne(input, 'plafond')) {
      droits.exiger(tx.draft, ctx, 'configurer');
      plafond = { capCents: money('plafond', input.plafond, { nullable: true, positive: true }) };
    }
    if (p) return { ...plafond, ...POSTE.ecrire(lus) };
    const sens = oneOf('sens', input.sens, LISTES_ETATS.partageSens, ETATS.partageSens.depense);
    return { ...plafond, ...posteNeuf(tx, ctx, { ...lus, sens, standard: false, ordre: acces.postes(tx.draft, ctx).length + 1 }) };
  }
  const posteNeuf = (tx, ctx, champsLus) => ({ shared: true, budgetId: acces.budgetDe(tx.draft, ctx).id, ...POSTE.ecrire({ ...champsLus, regle: null, archive: false }) });

  /** Portée des gestes sur ce qui structure le budget : ses postes et ses échéances régulières. */
  const porteeStructure = (ctx) => ({
    lire: { serie: (tx, r, input) => serie(tx, r, input, ctx), poste: (tx, p, input) => poste(tx, p, input, ctx) },
    refus: { finAvantDebut: () => fail('VALIDATION', 'La fin ne peut pas venir avant le début.', { field: 'fin' }) },
    garderSerie: () => null,
  });
  /** Portée des postes du catalogue de départ : ils ne viennent d'aucune saisie. */
  const porteeCatalogue = (ctx) => ({ lire: { poste: (tx, _p, champsDuPoste) => posteNeuf(tx, ctx, { ...champsDuPoste, standard: true }) } });

  return { portee, porteeStructure, porteeCatalogue, auteurDe };
}
