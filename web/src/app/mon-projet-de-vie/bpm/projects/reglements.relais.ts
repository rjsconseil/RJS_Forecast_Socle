import { Injectable, computed, inject, signal } from '@angular/core';
import { BpmApi, type ReglementsCycle, type ReglementsColonne } from '../../../platform/connexion';
import { champsVisibles, creerRelaisEcran } from '../../../platform/tampon';

/** Nombres de cycles proposés (le serveur borne de 1 à 12). */
export const NOMBRES_DE_CYCLES = [3, 6, 12] as const;

// Le repère imprimé sur le cycle est public. Les clés de budget et les identités
// de projet sont consommées ici pour construire les liens du parcours MPV.
function cycle(c: ReglementsCycle) {
  return { ...champsVisibles(c, 'key', 'etat'), repere: c.idCycle };
}

function colonne(c: ReglementsColonne) {
  return champsVisibles(c, 'key', 'etat', 'paidCents', 'pendingPaidCents');
}

/** Relais Zone Tampon de la page « Règlements par cycle ». */
@Injectable()
export class BpmReglementsRelais {
  private readonly api = inject(BpmApi);
  readonly nombres = NOMBRES_DE_CYCLES;
  readonly nombre = signal<number>(NOMBRES_DE_CYCLES[0]);
  readonly lecture = creerRelaisEcran({
    cle: () => this.nombre(),
    charger: n => this.api.reglementsParCycle(n),
    projeter: d => ({
      donnees: {
        reason: d.reason,
        cycles: d.cycles.map(cycle),
        prochain: d.prochain ? cycle(d.prochain) : null,
        totaux: d.totaux && champsVisibles(d.totaux, 'allocationCents', 'remainingCents', 'projectCount',
          'periodPaidCents', 'wealthChargeCents', 'depassementCents'),
        sources: d.sources.map(({ source, projets, totaux }) => ({
          source,
          projets: projets.map(p => ({
            ...champsVisibles(p, 'name', 'allocationCents', 'paidCents', 'remainingCents', 'depassement'),
            destination: ['/app/gestion-projet', p.coreProjectId],
            colonnes: p.colonnes.map(colonne),
          })),
          totaux: {
            ...champsVisibles(totaux, 'allocationCents', 'paidCents', 'remainingCents'),
            colonnes: totaux.colonnes.map(colonne),
          },
        })),
      },
    }),
  }).lecture;

  /** Colonnes des cycles : les cycles lus, puis le cycle suivant (prévu). */
  readonly colonnes = computed(() => {
    const d = this.lecture.data();
    return d ? [...d.cycles, ...(d.prochain ? [d.prochain] : [])] : [];
  });

  /** ID du cycle en cours, rappelé sous le réglé du cycle. */
  readonly enCours = computed(() => this.lecture.data()?.cycles.find(c => c.etat === 'en-cours') ?? null);

  choisir(valeur: string): void {
    const nombre = this.nombres.find(n => String(n) === valeur);
    if (nombre !== undefined) this.nombre.set(nombre);
  }
}
