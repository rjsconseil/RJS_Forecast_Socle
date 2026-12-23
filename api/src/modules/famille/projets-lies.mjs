// Ce que Budget Famille dit de ses projets aux middlewares Budget et Patrimoine : reconnaître un projet ou un lot, garder
// leurs soldes après une écriture, ajouter une somme à une enveloppe, et ce que les projets réservent de l'épargne.
import { fail } from '../../moteur/m_erreurs.mjs';
import { estDansGroupe } from '../../../../shared/produit/etats.mjs';

const ajouter = (a, b) => a + b;

export function createProjetsLies(socle) {
  const { om } = socle;
  const lignes = (etat, nom) => [...socle.lecture(etat, nom).toutes().values()];
  const ligne = (etat, nom, id) => socle.lecture(etat, nom).get(id) ?? null;
  const NATURES = { projetId: 'projet', lotId: 'lot' };

  const designer = (etat, ctx, field, id) => om.reference(etat, { field, id, kinds: NATURES[field], userId: ctx.userId });
  /** L'épargne du foyer, une fois retiré ce que ses projets peuvent encore y prendre. */
  const epargne = (etat) => lignes(etat, 'famillePatrimoine').find((p) => p.courant) ?? null;

  /**
   * Garde d'une écriture sur un projet : à appeler avant l'écriture ; la fonction rendue relit ensuite les soldes que la
   * base calcule pour l'état écrit, et refuse ce qui creuse un dépassement ou vide une réserve. Un dépassement
   * accordé par un parent dans le même geste est déjà compté dans l'enveloppe.
   */
  function garde(etat, projetId) {
    if (!projetId) return () => {};
    if (estDansGroupe('FB_projets', 'statut', om.get(etat, 'projet', projetId).statut, 'libere')) {
      fail('FORBIDDEN_BY_RULE', 'Ce projet est terminé ou abandonné : reprends-le avant de le modifier.', { field: 'projetId', projetId });
    }
    const avant = ligne(etat, 'familleProjets', projetId)?.depassementCents ?? 0;
    return (suite) => {
      const apres = ligne(suite, 'familleProjets', projetId);
      if (apres.depassementCents > avant) {
        fail('OVERRUN_AUTHORIZATION_REQUIRED', 'Le projet n’a plus assez d’argent disponible pour cela. Demande un dépassement ou ajuste l’enveloppe.', {
          projetId, depassementCents: apres.depassementCents, enveloppeCents: apres.enveloppeCents,
        });
      }
      if (apres.cagnotteSoldeCents < 0 || (apres.reglePatrimoineCents > 0 && epargne(suite)?.stockCents < 0)) {
        fail('FORBIDDEN_BY_RULE', 'Il n’y a pas assez d’argent dans cette réserve pour payer cette dépense.', { field: 'source', projetId });
      }
    };
  }

  /** « Et si on ajoutait cette somme au projet ? » : elle entre dans la part d'enveloppe prise sur l'épargne. */
  function doter(tx, projetId, montantCents) {
    const projet = om.get(tx.draft, 'projet', projetId);
    return om.update(tx, projet, { enveloppePatrimoineCents: ajouter(projet.enveloppePatrimoineCents, montantCents) });
  }

  return Object.freeze({
    designer, garde, doter, epargne,
    projetDuLot: (etat, lotId) => om.get(etat, 'lot', lotId).projetId,
    ligne: (etat, projetId) => ligne(etat, 'familleProjets', projetId),
    /** Ce qu'un mouvement change dans les projets et l'épargne, pour l'aperçu avant de valider. */
    effets: (etat, m) => ({
      projet: m.projetId ? ligne(etat, 'familleProjets', m.projetId) : null, lot: m.lotId ? ligne(etat, 'familleLots', m.lotId) : null, patrimoine: epargne(etat),
    }),
  });
}
