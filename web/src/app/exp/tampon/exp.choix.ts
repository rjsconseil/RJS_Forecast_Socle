import { Injectable, signal } from '@angular/core';

/**
 * Ce que l'on garde en passant d'une famille à l'autre : Maintenance, MCO et Supervision ont chacune leur cadre et leur tampon,
 * mais elles regardent la même instance, et le simulateur de Supervision prépare un réglage que Maintenance installe.
 */
@Injectable({ providedIn: 'root' })
export class ExpChoix {
  readonly instanceId = signal<string | null>(null);
  readonly brouillonYamlCapacite = signal<string | null>(null);
}
