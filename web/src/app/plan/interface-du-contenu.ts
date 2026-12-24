import { inject } from '@angular/core';
import { ResolveEnd, Router, type CanActivateFn } from '@angular/router';
import { filter } from 'rxjs';
import { AuthSession } from '../core/auth-session';
import { choisirInterface, TextesDuSiteService } from '../core/rjsf-texte';
import { applicationOf } from '../platform/applications';
import { locate } from './site-plan';

/**
 * L'interface dont le contenu s'applique à une adresse : l'application de sa zone. Une interface spécifique qui a un
 * fork de contenu (api/src/socle/rjsf-texte/contenus/<id>/) écrit avec lui ; toute autre adresse, avec le standard.
 */
export const interfaceDeLAdresse = (url: string): string | null => applicationOf(locate(url.split(/[?#]/)[0]).zone?.id)?.id ?? null;

/** L'interface de l'adresse ouverte dans le navigateur, avant la première navigation. */
export const interfaceAuDemarrage = (): string | null => interfaceDeLAdresse(typeof location === 'undefined' ? '/' : location.pathname);

/**
 * Suit l'interface ouverte (au démarrage, puis avant chaque page affichée : ResolveEnd précède la création des écrans),
 * pour que chaque texte de la page soit composé avec le contenu de son interface.
 */
export function suivreLInterfaceDuContenu() {
  const router = inject(Router);
  choisirInterface(interfaceAuDemarrage());
  router.events.pipe(filter((e): e is ResolveEnd => e instanceof ResolveEnd)).subscribe((e) => choisirInterface(interfaceDeLAdresse(e.urlAfterRedirects)));
}

/**
 * Garde de page : ses textes sont là avant son premier écran (`| texte` est un pipe pur, il ne se recalcule pas à leur
 * arrivée). `application` : celle qui déclare la page, même hors de son adresse (« /creer ») ; sans elle, celle de
 * l'adresse. Sans session, la page de connexion garde les textes d'origine.
 */
export const textesDeLaPage = (application?: string): CanActivateFn => async (_route, { url }) => {
  const session = inject(AuthSession);
  const textes = inject(TextesDuSiteService);
  if (!session.required() || session.signedIn()) await textes.charger(application ?? interfaceDeLAdresse(url));
  return true;
};
