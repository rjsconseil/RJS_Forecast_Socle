import { Injectable, computed, inject, signal } from '@angular/core';
import { BpmApi, bpmLoader } from '../../../platform/connexion';
import type { ReglementsCycle } from '../../../platform/connexion';

/** Nombres de cycles proposés (le serveur borne de 1 à 12). */
export const NOMBRES_DE_CYCLES = [3, 6, 12] as const;

/** Relais Zone Tampon de la page « Règlements par cycle ». */
@Injectable()
export class BpmReglementsRelais {
  private readonly api = inject(BpmApi);
  readonly nombres = NOMBRES_DE_CYCLES;
  readonly nombre = signal<number>(NOMBRES_DE_CYCLES[0]);
  readonly lecture = bpmLoader(() => this.nombre(), n => this.api.reglementsParCycle(n));

  /** Colonnes des cycles : les cycles lus, puis le cycle suivant (prévu). */
  readonly colonnes = computed<ReglementsCycle[]>(() => {
    const d = this.lecture.data();
    return d ? [...d.cycles, ...(d.prochain ? [d.prochain] : [])] : [];
  });

  /** ID du cycle en cours, rappelé sous le réglé du cycle. */
  readonly enCours = computed(() => this.lecture.data()?.cycles.find(c => c.etat === 'en-cours') ?? null);

  choisir(valeur: string): void {
    this.nombre.set(Number(valeur));
  }
}
