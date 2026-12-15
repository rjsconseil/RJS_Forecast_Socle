import { Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { NOMS_D_ORIGINE } from './noms-des-chiffres';
import { appliquerNoms } from './rjsf-texte/textes';

/**
 * Nom affiché de chaque chiffre du moteur (registre des chiffres clés). Valeurs d'origine, identiques à celles du
 * grand noyau (api/src/modules/bpm/metrics.mjs, vérifié par api/test/figure-labels.test.mjs) : la page s'affiche
 * tout de suite avec elles, puis prend les noms réglés dans Réglage du site › Calculs de base.
 */
export const LIBELLES_CHIFFRES: Record<string, string> = {
  'bpm.revenus': 'Reçu',
  'bpm.charges': 'Dépensé',
  'bpm.resultatPeriode': 'Résultat du cycle (à ce jour)',
  'bpm.resteARecevoir': 'À recevoir',
  'bpm.resteAPayer': 'À payer',
  'bpm.soldeAttendu': 'Solde prévu à la clôture',
  'bpm.tauxEpargne': 'Taux d’épargne',
  'bpm.resultatPrevu': 'Budget initial du cycle',
  'bpm.patrimoineConstitue': 'Point de départ du cycle',
  'bpm.patrimoineDisponible': 'Patrimoine à date',
  'bpm.patrimoineFinPeriode': 'Patrimoine après la clôture',
  'bpm.progressionObjectif': 'Part du patrimoine visé',
  'bpm.resteObjectif': 'Reste à constituer',
  'bpm.entreesType': 'Entrées types par mois',
  'bpm.chargesType': 'Charges types par mois',
  'bpm.soldeType': 'Solde type par mois',
  'bpm.plafondsTotal': 'Total des plafonds',
  'bpm.plafondsEngage': 'Consommé (payé + à payer)',
  'bpm.enveloppes': 'Enveloppes attribuées',
  'bpm.partsAccordees': 'Accordé aux tâches',
  'bpm.aRepartir': 'À répartir entre les tâches',
  'bpm.regleEnveloppes': 'Réglé sur les enveloppes',
};

/** Noms des chiffres, chargés une fois pour tout le site (lecture ouverte, sans utilisateur). */
@Injectable({ providedIn: 'root' })
export class FigureLabels {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly labels = signal<Record<string, string>>(LIBELLES_CHIFFRES);
  private loading: Promise<void> | null = null;

  constructor() {
    // RJSF TM : les trous {nom:…} des textes lisent les mêmes noms que le pipe `chiffre`.
    appliquerNoms(LIBELLES_CHIFFRES);
  }

  /**
   * Nom affiché du chiffre : métrique du moteur (`bpm.revenus`), calcul du serveur (`budget.prevu`) ou champ du
   * dictionnaire (`champ.paidCents`) ; la clé technique si le chiffre est inconnu.
   */
  of(key: string): string {
    void this.load();
    return this.labels()[key] ?? LIBELLES_CHIFFRES[key] ?? NOMS_D_ORIGINE[key] ?? key;
  }

  /** Relit les noms (après un renommage). */
  refresh(): Promise<void> {
    this.loading = null;
    return this.load();
  }

  /** Hydrate directement depuis GET /api/reglages/bootstrap sans second appel réseau. */
  apply(l: Record<string, string> | null | undefined): void {
    const merged = { ...LIBELLES_CHIFFRES, ...(l ?? {}) };
    this.labels.set(merged);
    appliquerNoms(merged);
    this.loading = Promise.resolve();
  }

  /** Lit les noms réglés (au démarrage du site, avant le premier affichage). */
  load(): Promise<void> {
    if (!this.loading) {
      this.loading = this.http
        ? firstValueFrom(this.http.get<Record<string, string>>('/api/reglages/noms-des-chiffres'))
            .then((l) => {
              this.labels.set({ ...LIBELLES_CHIFFRES, ...l });
              appliquerNoms({ ...LIBELLES_CHIFFRES, ...l });
            })
            .catch(() => undefined)
        : Promise.resolve();
    }
    return this.loading;
  }
}

/** `{{ 'bpm.revenus' | chiffre }}` → « Reçu » (ou le nom réglé dans Réglage du site). */
@Pipe({ name: 'chiffre', pure: false })
export class FigureLabelPipe implements PipeTransform {
  private readonly labels = inject(FigureLabels);
  transform(key: string): string {
    return this.labels.of(key);
  }
}
