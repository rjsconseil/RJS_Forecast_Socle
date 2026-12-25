import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import { Router } from '@angular/router';
import { BpmApi } from '../../../platform/connexion';
import type { RegisterLine } from '../../../platform/connexion';
import { creerLectureTampon } from '../../../platform/tampon';

/** Relais Zone Tampon du panneau « Flux des projets » (`bpm-project-flows`). */
@Injectable()
export class BpmProjectFlowsRelais {
  private readonly api = inject(BpmApi);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  creerLecture(params: () => { source: 'cycle' | 'patrimoine' | 'all'; period: string | undefined; projectId: string | undefined }) {
    return runInInjectionContext(this.injector, () => creerLectureTampon(params, q => this.api.projectFlows(q)));
  }

  ouvrirEdition(coreProjectId: string, line: RegisterLine): void {
    void this.router.navigate(['/app/gestion-projet', coreProjectId, 'budget'], { queryParams: { entry: line.id } });
  }
}
