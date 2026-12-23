// Le foyer, ses membres et ses clés de répartition.
import { randomBytes } from 'node:crypto';
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { booleen, date, expectedRevisionOf, integer, money, oneOf, percent, text } from '../../moteur/m_validation.mjs';
import { ETATS, LISTES_ETATS, estDansGroupe } from '../../../../shared/produit/etats.mjs';
import { estActif, estPilote } from './droits.mjs';
import { POSTES_STANDARD } from './postes-standard.mjs';

const S = ETATS.familleStatutMembre;
const R = ETATS.familleRole;
const CLES_DU_FOYER = LISTES_ETATS.familleCle.filter((c) => c !== ETATS.familleCle.personnel);
/** Les formats du site n'affichent que des euros : proposer une autre devise montrerait de faux montants. */
const DEVISES = ['EUR'];
/** Un code d'invitation lisible à voix haute : ni 0, ni O, ni 1, ni I. */
const nouveauCode = () => [...randomBytes(10)].map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
const faitCentPourCent = (parts) => Math.abs(parts.reduce((total, part) => total + part, 0) - 100) < 0.001;
const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);

export function createFoyer(socle, droits) {
  const { om } = socle;

  /** Champs d'un membre lus dans une saisie ; seuls ceux qui sont donnés comptent. */
  function profil(input) {
    const lus = {};
    if (donne(input, 'nom')) lus.nom = text('nom', input.nom, { required: true, max: 60 });
    if (donne(input, 'role')) lus.role = oneOf('role', input.role, LISTES_ETATS.familleRole);
    if (donne(input, 'contribue')) lus.contribue = booleen('contribue', input.contribue);
    if (donne(input, 'revenuMensuel')) lus.revenuMensuelCents = money('revenuMensuel', input.revenuMensuel, { nullable: true });
    if (donne(input, 'contributionFixe')) lus.contributionFixeCents = money('contributionFixe', input.contributionFixe, { nullable: true });
    if (donne(input, 'vueBudget')) lus.vueBudget = oneOf('vueBudget', input.vueBudget, LISTES_ETATS.familleVueBudget);
    if (donne(input, 'argentDePoche')) lus.argentDePocheCents = money('argentDePoche', input.argentDePoche, { nullable: true });
    // limite de structure : une voix compte de zéro à dix fois.
    if (donne(input, 'poidsVote')) lus.poidsVote = integer('poidsVote', input.poidsVote, { min: 0, max: 10 });
    return lus;
  }
  const parDefaut = (role) => ({
    contribue: estDansGroupe('FB_membres', 'role', role, 'parent'), revenuMensuelCents: null, contributionFixeCents: null,
    vueBudget: ETATS.familleVueBudget.synthese, argentDePocheCents: null, poidsVote: 1,
  });

  const creer = (ctx, input) => om.command('familleCreerFoyer', ctx, input, (tx) => {
    if (droits.foyerDe(tx.draft, ctx)) fail('FORBIDDEN_BY_RULE', 'Ce compte a déjà un foyer.');
    const foyer = om.create(tx, 'foyer', {
      nom: text('nom', input.nom, { required: true, max: 80 }), devise: oneOf('devise', input.devise, DEVISES, 'EUR'),
      // limite de structure : le jour existe dans tous les mois.
      ancrage: integer('ancrage', input.ancrage ?? 1, { min: 1, max: 28 }), demarrage: date('demarrage', input.demarrage) ?? today(),
      cle: oneOf('cle', input.cle, CLES_DU_FOYER, ETATS.familleCle.parts_egales), argentDePoche: booleen('argentDePoche', input.argentDePoche),
    });
    const pilote = om.create(tx, 'membre', {
      ...parDefaut(R.parent_pilote), ...profil({ ...input.pilote, nom: input.pilote?.nom, role: R.parent_pilote }),
      foyerId: foyer.id, statut: S.actif, compteId: ctx.acteurId, codeInvitation: null,
    });
    POSTES_STANDARD.forEach((p, i) => om.create(tx, 'poste', { ...p, standard: true, plafondCents: null, regle: null, archive: false, ordre: i + 1 }));
    return { foyerId: foyer.id, membreId: pilote.id };
  }, { creation: true });

  const configurer = (ctx, input) => om.command('familleConfigurerFoyer', ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'configurer');
    const foyer = droits.foyerDe(tx.draft, ctx);
    om.checkRevision(foyer, expectedRevisionOf(input));
    const patch = {};
    if (donne(input, 'nom')) patch.nom = text('nom', input.nom, { required: true, max: 80 });
    if (donne(input, 'devise')) patch.devise = oneOf('devise', input.devise, DEVISES);
    if (donne(input, 'argentDePoche')) patch.argentDePoche = booleen('argentDePoche', input.argentDePoche);
    for (const champ of ['ancrage', 'demarrage']) {
      if (!donne(input, champ) || input[champ] === foyer[champ]) continue;
      if (om.by(tx.draft, 'photo', 'type', ETATS.familleTypePhoto.cloture).length) fail('FORBIDDEN_BY_RULE', 'Un cycle est déjà clos : le début des cycles ne change plus.', { field: champ });
      // limite de structure : le jour existe dans tous les mois.
      patch[champ] = champ === 'ancrage' ? integer('ancrage', input.ancrage, { min: 1, max: 28 }) : date('demarrage', input.demarrage, { required: true });
    }
    om.update(tx, foyer, patch);
    return { foyerId: foyer.id, revision: foyer.revision };
  });

  function inviter(ctx, input) {
    // Le code est tiré avant la commande : elle peut s'exécuter en plusieurs passes et doit garder le même.
    const code = nouveauCode();
    return om.command('familleInviterMembre', ctx, input, (tx) => {
      droits.exiger(tx.draft, ctx, 'configurer');
      const lus = profil({ ...input, nom: input.nom, role: input.role ?? R.membre_contributeur });
      const membre = om.create(tx, 'membre', { ...parDefaut(lus.role), ...lus, foyerId: droits.foyerDe(tx.draft, ctx).id, statut: S.invite, compteId: null, codeInvitation: code });
      return { membreId: membre.id };
    }, { creation: true });
  }

  const rejoindre = (ctx, input) => om.command('familleRejoindre', ctx, input, (tx) => {
    const code = text('code', input.code, { required: true, max: 20 });
    if (droits.acteurOuNul(tx.draft, ctx)) fail('FORBIDDEN_BY_RULE', 'Ce compte fait déjà partie d’un foyer.');
    const membre = droits.membresDe(tx.draft, ctx).find((m) => m.codeInvitation === code && estDansGroupe('FB_membres', 'statut', m.statut, 'invite'));
    if (!membre) fail('NOT_FOUND', 'Cette invitation n’existe pas ou a déjà servi.', { field: 'code' });
    om.update(tx, membre, { statut: S.actif, compteId: ctx.acteurId, codeInvitation: null });
    return { membreId: membre.id };
  });

  function modifierMembre(ctx, membreId, input) {
    const code = nouveauCode();
    return om.command('familleModifierMembre', ctx, { ...input, membreId }, (tx) => {
      const acteur = droits.acteur(tx.draft, ctx);
      const membre = om.owned(tx.draft, 'membre', membreId, ctx.userId);
      const patch = profil(input);
      // Chacun tient son nom et son revenu à jour ; le reste appartient au parent pilote.
      const libres = acteur.id === membre.id && !donne(input, 'statut') && Object.keys(patch).every((c) => ['nom', 'revenuMensuelCents'].includes(c));
      if (!libres) droits.exiger(tx.draft, ctx, 'configurer');
      om.checkRevision(membre, expectedRevisionOf(input));
      if (donne(input, 'statut')) {
        patch.statut = oneOf('statut', input.statut, [S.retire, S.invite]);
        if (membre.compteId === ctx.userId) fail('FORBIDDEN_BY_RULE', 'Le foyer est rangé chez ce compte : il ne peut pas le quitter.');
        patch.codeInvitation = patch.statut === S.invite ? code : null;
        if (patch.statut === S.invite) patch.compteId = null;
      }
      om.update(tx, membre, patch);
      if (!droits.membresDe(tx.draft, ctx).some((m) => estActif(m) && estPilote(m))) fail('FORBIDDEN_BY_RULE', 'Le foyer garde au moins un parent pilote.', { field: 'role' });
      return { membreId: membre.id, revision: membre.revision };
    });
  }

  /** La clé du foyer, ou la règle propre d'un poste (`posteId`), avec les pourcentages de chacun quand elle en demande. */
  const configurerCles = (ctx, input) => om.command('familleConfigurerCles', ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'configurer');
    const poste = input.posteId ? om.owned(tx.draft, 'poste', input.posteId, ctx.userId) : null;
    const cible = poste ?? droits.foyerDe(tx.draft, ctx);
    om.checkRevision(cible, expectedRevisionOf(input));
    const admises = poste ? CLES_DU_FOYER.filter((c) => c !== ETATS.familleCle.montant_fixe) : CLES_DU_FOYER;
    const cle = poste && input.cle == null ? null : oneOf('cle', input.cle, admises);
    if (cle === ETATS.familleCle.pourcentages) enregistrerParts(tx, ctx, poste?.id ?? null, input.parts);
    om.update(tx, cible, poste ? { regle: cle } : { cle });
    return { id: cible.id, revision: cible.revision };
  });

  function enregistrerParts(tx, ctx, posteId, parts) {
    if (!Array.isArray(parts) || !parts.length) fail('VALIDATION', 'Donne le pourcentage de chaque membre qui contribue.', { field: 'parts' });
    const lues = parts.map((p, i) => ({ membreId: om.owned(tx.draft, 'membre', p?.membreId, ctx.userId).id, part: percent(`parts[${i}].part`, p?.part, { min: 0, max: 100 }) }));
    if (!faitCentPourCent(lues.map((p) => p.part))) fail('VALIDATION', 'Les pourcentages doivent faire 100 % au total.', { field: 'parts' });
    const anciennes = om.by(tx.draft, 'part', 'userId', ctx.userId).filter((p) => (p.posteId ?? null) === posteId);
    for (const { membreId, part } of lues) {
      const ancienne = anciennes.find((p) => p.membreId === membreId);
      if (ancienne) om.update(tx, ancienne, { part }); else om.create(tx, 'part', { posteId, membreId, part });
    }
    for (const oubliee of anciennes.filter((p) => !lues.some((l) => l.membreId === p.membreId))) om.update(tx, oubliee, { part: 0 });
  }

  return { creer, configurer, inviter, rejoindre, modifierMembre, configurerCles };
}
