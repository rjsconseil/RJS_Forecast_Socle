import { inject, InjectionToken, type Provider } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { texteDuSite, textesALaLecture } from '../../../core/textes';
import { PAGE_GUIDANCE, type PageGuidance } from '../../../shared/page-guidance';
import { BPM_CORE_LINKS, BPM_PAGE_PATH } from '../contrats/declaration';
import { mpvAide, mpvEcran, mpvLibelle, mpvOngletsDe, mpvPagePath, mpvUrl } from '../mpv-parcours';
import type { MpvEcranCharge } from '../mpv-types';

/** L'écran d'une adresse du bloc, chargé à la demande. */
export const MPV_ECRAN = new InjectionToken<(slug: string) => MpvEcranCharge>('Écran repris', { providedIn: 'root', factory: () => mpvEcran });

/** Lecture de chaque page : son titre (le nom de son entrée de menu), sa phrase d'aide et la page qui la suit. */
export function guidance(slug: string): PageGuidance {
  const { suivant } = mpvOngletsDe(slug);
  const suivantCle = mpvLibelle(suivant);
  const out = textesALaLecture({
    ...(slug.includes(':') ? {} : { title: mpvLibelle(slug) }),
    lead: mpvAide(slug) || '',
    nextPath: mpvUrl(suivant),
    ...(slug === 'bilans' ? { periodParam: 'cycle' } : {}),
  }) as PageGuidance;
  Object.defineProperty(out, 'nextLabel', { enumerable: true, get: () => texteDuSite('libelle.mpv.cadre.continuer', { page: texteDuSite(suivantCle) }) });
  return out;
}

/** Ce que l'hôte donne aux écrans : la traduction des adresses métier, sans liens vers le noyau, et la lecture de la page ouverte. */
export const LECTURE_DES_ECRANS: Provider[] = [
  { provide: BPM_PAGE_PATH, useValue: mpvPagePath },
  { provide: BPM_CORE_LINKS, useValue: false },
  { provide: PAGE_GUIDANCE, useFactory: () => guidance(String(inject(ActivatedRoute).snapshot.data['mpvSlug'] ?? '')) },
];
