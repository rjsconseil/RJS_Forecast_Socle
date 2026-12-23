// Accès aux lignes calculées par la base (lectures nommées) et règles de cycle communes aux commandes du foyer.
import { fail } from '../../moteur/m_erreurs.mjs';
import { estDansGroupe } from '../../../../shared/produit/etats.mjs';

export function createAcces(socle) {
  const { om } = socle;
  const lignes = (etat, nom) => [...socle.lecture(etat, nom).toutes().values()];
  const ligne = (etat, nom, id) => socle.lecture(etat, nom).get(id) ?? null;

  /** Le cycle (tout le foyer) qui contient un jour, ou `null` hors de la période suivie. */
  const cycleDuJour = (etat, jour) => lignes(etat, 'familleCycles').find((c) => c.perimetre === 'tout' && c.debut <= jour && jour <= c.fin) ?? null;
  const cycleCourant = (etat) => lignes(etat, 'familleCycles').find((c) => c.perimetre === 'tout' && c.phase === 'courant') ?? null;

  /** Le cycle d'une écriture : il existe et n'est pas clos. */
  function cycleOuvert(etat, jour, champ) {
    const cycle = cycleDuJour(etat, jour);
    if (!cycle) fail('VALIDATION', 'Cette date est hors de la période suivie par le foyer.', { field: champ, jour });
    if (cycle.clos) fail('PERIOD_CLOSED', 'Ce cycle est clos : ses comptes ne changent plus. Choisis une date dans un cycle ouvert.', { field: champ, cycle: cycle.cle });
    return cycle;
  }

  /**
   * Garde d'une écriture sur un projet : à appeler avant l'écriture ; la fonction rendue relit ensuite les soldes que la
   * base calcule pour l'état écrit, et refuse ce qui creuse un dépassement ou vide une réserve. Un dépassement
   * accordé par un parent dans le même geste est déjà compté dans l'enveloppe.
   */
  function gardeProjet(etat, projetId) {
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
      const patrimoine = lignes(suite, 'famillePatrimoine').find((p) => p.courant);
      if (apres.cagnotteSoldeCents < 0 || (apres.reglePatrimoineCents > 0 && patrimoine?.stockCents < 0)) {
        fail('FORBIDDEN_BY_RULE', 'Il n’y a pas assez d’argent dans cette réserve pour payer cette dépense.', { field: 'source', projetId });
      }
    };
  }

  return { gardeProjet, lignes, ligne, cycleDuJour, cycleCourant, cycleOuvert };
}
