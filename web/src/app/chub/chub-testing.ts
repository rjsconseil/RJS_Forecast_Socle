import type { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { CHUB_CONTRATS, type ChubDemande, type ChubEffet } from './chub-contrats.gen';
import type { ChubReponse } from './chub-client.service';

/** Fabrique une enveloppe de réponse CHUB conforme au protocole `1.0.0` pour les tests unitaires Angular. */
export function enveloppeChub<T>(demande: ChubDemande | string, donnees: T, effet?: ChubEffet): ChubReponse<T> {
  const meta = (CHUB_CONTRATS as Record<string, { domaine: string; acteur: string; effet: ChubEffet } | undefined>)[demande];
  const e = effet ?? meta?.effet ?? 'lecture';
  return {
    protocole: '1.0.0',
    demande,
    domaine: meta?.domaine ?? 'test',
    acteur: meta?.acteur ?? 'test',
    exposition: 'test',
    effet: e,
    vueUtilisateur: (donnees && typeof donnees === 'object' ? donnees : {}) as Record<string, unknown>,
    pilotage: { '4d': { ecritureEffective: e === 'mutation' } },
    donnees,
  };
}

/** Attend un appel `POST /api/chub/demande` portant exactement l'intention `demande`. */
export function expectChub(http: HttpTestingController, demande: ChubDemande | string): TestRequest {
  return http.expectOne(
    (req) => req.method === 'POST' && req.url === '/api/chub/demande' && (req.body as { demande?: string })?.demande === demande,
    `POST /api/chub/demande [${demande}]`,
  );
}

/** Envoie une réponse CHUB de succès sur une requête interceptée. */
export function flushChub<T>(req: TestRequest, donnees: T, effet?: ChubEffet): void {
  const demande = (req.request.body as { demande?: string })?.demande ?? 'CHUB.TEST';
  req.flush(enveloppeChub(demande, donnees, effet));
}
