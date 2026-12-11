import { inject } from '@angular/core';
import { ResolveEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { choisirInterface } from '../core/rjsf-texte';
import { applicationOf } from '../platform/applications';
import { locate } from './site-plan';

/**
 * L'interface dont le contenu s'applique à une adresse : l'application de sa zone. Une interface spécifique qui a un
 * fork de contenu (api/src/socle/rjsf-texte/contenus/<id>/) écrit avec lui ; toute autre adresse, avec le standard.
 */
export const interfaceDeLAdresse = (url: string): string | null => applicationOf(locate(url.split(/[?#]/)[0]).zone?.id)?.id ?? null;

/**
 * Suit l'interface ouverte (au démarrage, puis avant chaque page affichée : ResolveEnd précède la création des écrans),
 * pour que chaque texte de la page soit composé avec le contenu de son interface.
 */
export function suivreLInterfaceDuContenu() {
  const router = inject(Router);
  choisirInterface(interfaceDeLAdresse(typeof location === 'undefined' ? '/' : location.pathname));
  router.events.pipe(filter((e): e is ResolveEnd => e instanceof ResolveEnd)).subscribe((e) => choisirInterface(interfaceDeLAdresse(e.urlAfterRedirects)));
}
