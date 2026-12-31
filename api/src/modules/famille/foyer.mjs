// Le foyer et ses membres : l'application décide qui entre, avec quel rôle et quelle voix ; le middleware Budget tient les
// participants et leur argent.
import { randomBytes } from 'node:crypto';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { integer, oneOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { ETATS, LISTES_ETATS, estDansGroupe } from '../../../../shared/produit/etats.mjs';
import { estActif, estPilote } from './droits.mjs';
import { clePourUnNouveauFoyer } from './parametres.mjs';

const S = ETATS.partageStatutParticipant;
const R = ETATS.familleRole;
/** Un code d'invitation lisible à voix haute : ni 0, ni O, ni 1, ni I. */
const nouveauCode = () => [...randomBytes(10)].map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
/** Ce que chacun change pour lui-même, sans demander à un parent pilote. */
const A_SOI = ['nom', 'revenuMensuelCents', 'couleur', 'embleme'];
const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);

export function createFoyer(socle, droits, partage, epargne) {
  const { om } = socle;

  /** Ce que l'application ajoute à un participant, lu dans une saisie ; seuls les champs donnés comptent. */
  function profil(input) {
    const lus = {};
    if (donne(input, 'role')) lus.role = oneOf('role', input.role, LISTES_ETATS.familleRole);
    if (donne(input, 'vueBudget')) lus.vueBudget = oneOf('vueBudget', input.vueBudget, LISTES_ETATS.familleVueBudget);
    // limite de structure : une voix compte de zéro à dix fois.
    if (donne(input, 'poidsVote')) lus.poidsVote = integer('poidsVote', input.poidsVote, { min: 0, max: 10 });
    if (donne(input, 'couleur')) lus.couleur = oneOf('couleur', input.couleur, LISTES_ETATS.familleCouleur);
    if (donne(input, 'embleme')) lus.embleme = input.embleme ? oneOf('embleme', input.embleme, LISTES_ETATS.familleEmbleme) : null;
    return lus;
  }
  /** Fait entrer un membre : un participant au budget, et sa fiche dans le foyer. Un parent contribue, sauf avis contraire. */
  function accueillir(tx, ctx, input, etatDuMembre) {
    const participant = partage.foyer.lireParticipant({ ...input, nom: input.nom });
    const lus = { vueBudget: ETATS.familleVueBudget.synthese, poidsVote: 1, ...profil(input) };
    const membre = partage.foyer.ajouterParticipant(tx, ctx, { contribue: estDansGroupe('FB_membres', 'role', lus.role, 'parent'), ...participant, ...etatDuMembre });
    om.create(tx, 'membre', { participantId: membre.id, ...lus });
    return membre;
  }

  const creer = (ctx, input) => om.command('familleCreerFoyer', ctx, input, (tx) => {
    const foyer = partage.foyer.ouvrir(tx, ctx, { ...input, cle: input.cle ?? clePourUnNouveauFoyer(socle, tx.draft) });
    const pilote = accueillir(tx, ctx, { ...input.pilote, role: R.parent_pilote }, { statut: S.actif, compteId: ctx.acteurId });
    partage.foyer.ouvrirPostes(tx, ctx);
    epargne.ouvrir(tx, ctx, foyer.id);
    return { foyerId: foyer.id, membreId: pilote.id };
  }, { creation: true });

  function inviter(ctx, input) {
    // Le code est tiré avant la commande : elle peut s'exécuter en plusieurs passes et doit garder le même.
    const code = nouveauCode();
    return om.command('familleInviterMembre', ctx, input, (tx) => {
      droits.exiger(tx.draft, ctx, 'configurer');
      const membre = accueillir(tx, ctx, { ...input, role: input.role ?? R.membre_contributeur }, { statut: S.invite, codeInvitation: code });
      return { membreId: membre.id };
    }, { creation: true });
  }

  const rejoindre = (ctx, input) => om.command('familleRejoindre', ctx, input, (tx) => {
    const code = text('code', input.code, { required: true, max: 20 });
    if (droits.acteurOuNul(tx.draft, ctx)) fail('FORBIDDEN_BY_RULE', 'Ce compte fait déjà partie d’un foyer.');
    const membre = droits.membresDe(tx.draft, ctx).find((m) => m.codeInvitation === code && estDansGroupe('MB_budget_participants', 'status', m.statut, 'invite'));
    if (!membre) fail('NOT_FOUND', 'Cette invitation n’existe pas ou a déjà servi.', { field: 'code' });
    partage.foyer.modifierParticipant(tx, ctx, membre.id, { statut: S.actif, compteId: ctx.acteurId, codeInvitation: null });
    return { membreId: membre.id };
  });

  function modifierMembre(ctx, membreId, input) {
    const code = nouveauCode();
    return om.command('familleModifierMembre', ctx, { ...input, membreId }, (tx) => {
      const acteur = droits.acteur(tx.draft, ctx);
      const membre = partage.foyer.exigerParticipant(tx.draft, ctx, membreId);
      const patch = partage.foyer.lireParticipant(input);
      const fiche = profil(input);
      // Chacun tient son nom, son visage et son revenu à jour ; le reste appartient au parent pilote.
      const libres = acteur.id === membre.id && !donne(input, 'statut') && [...Object.keys(patch), ...Object.keys(fiche)].every((c) => A_SOI.includes(c));
      if (!libres) droits.exiger(tx.draft, ctx, 'configurer');
      partage.foyer.exigerVersionDuParticipant(tx.draft, ctx, membreId, input);
      if (donne(input, 'statut')) {
        patch.statut = oneOf('statut', input.statut, [S.retire, S.invite]);
        if (membre.compteId === ctx.userId) fail('FORBIDDEN_BY_RULE', 'Le foyer est rangé chez ce compte : il ne peut pas le quitter.');
        patch.codeInvitation = patch.statut === S.invite ? code : null;
        if (patch.statut === S.invite) patch.compteId = null;
      }
      if (Object.keys(fiche).length) om.update(tx, om.by(tx.draft, 'membre', 'participantId', membreId)[0], fiche);
      const { revision } = partage.foyer.modifierParticipant(tx, ctx, membreId, patch);
      if (!droits.membresDe(tx.draft, ctx).some((m) => estActif(m) && estPilote(m))) fail('FORBIDDEN_BY_RULE', 'Le foyer garde au moins un parent pilote.', { field: 'role' });
      return { membreId, revision };
    });
  }

  return { creer, inviter, rejoindre, modifierMembre };
}
