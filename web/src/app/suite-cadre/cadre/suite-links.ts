import { Injectable, Pipe, type PipeTransform, inject } from '@angular/core';
import { Router, type Params } from '@angular/router';
import { PLAN_ZONES } from '../../plan/site-plan';
import { suiteAddress } from '../contrat/suite-application';

/** Là où mène un nom inconnu : la page des modules, jamais une page vide. */
const FALLBACK = '/modules';

/**
 * Poupée 2 · les liens par nom. Un écran ouvre un outil par son nom (`programme-tickets`), jamais par son adresse : une fiche
 * peut alors changer l'adresse d'un outil sans qu'aucun écran ne bouge. Un nom qui n'est pas dans une fiche est cherché dans
 * le plan du site (`admin`, `reglages`). Le garde-fou `controle:poupees` refuse un nom qui n'existe pas.
 */
@Injectable({ providedIn: 'root' })
export class SuiteLinks {
  private readonly router = inject(Router);

  /** L'adresse d'un outil, ou celle d'un de ses objets : `link('programme-projets', projet.id)`. */
  link(tool: string, ...ids: readonly string[]): string {
    return suiteAddress(tool, ...ids) ?? planAddress(tool) ?? FALLBACK;
  }

  /** Ouvre un outil, avec ce qu'il doit montrer en arrivant : `open('exp-incidents', { runbook: 'I-04' })`. */
  open(tool: string, queryParams: Params = {}): Promise<boolean> {
    return this.router.navigate([this.link(tool)], { queryParams });
  }

  /** Ouvre un objet d'un outil sur sa propre page : `openItem('programme-projets', projet.id)`. */
  openItem(tool: string, ...ids: readonly string[]): Promise<boolean> {
    return this.router.navigateByUrl(this.link(tool, ...ids));
  }
}

/** L'adresse d'une page du plan du site, ou de l'accueil d'une de ses zones (`reglages`). */
function planAddress(name: string): string | undefined {
  return PLAN_ZONES.flatMap((zone) => zone.sections).flatMap((section) => section.pages).find((page) => page.id === name)?.link
    ?? PLAN_ZONES.find((zone) => zone.id === name)?.home;
}

/** `[routerLink]="'programme-tickets' | suiteLink"`, ou `'programme-projets' | suiteLink: projet.id` pour une fiche. */
@Pipe({ name: 'suiteLink' })
export class SuiteLinkPipe implements PipeTransform {
  private readonly links = inject(SuiteLinks);

  transform(tool: string, ...ids: readonly string[]): string {
    return this.links.link(tool, ...ids);
  }
}
