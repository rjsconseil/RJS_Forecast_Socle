import { Injectable, inject } from '@angular/core';
import { ChubClient, resoudreDemandeDepuisRoute } from '../chub/chub-client.service';
import { CalendarData, CalendarDisplayChoice, CalendarEvent, CalendarFormat, CalendarSummary } from './calendar.models';

/**
 * Service Calendrier du site (100 % CHUB — Tome 10 P3.2) : lit un calendrier nommé (`CHUB.CALENDRIER.LIRE`),
 * simule une configuration (`CHUB.CALENDRIER.APERCU.SIMULER`), replanifie un repère par résolution déclarative
 * vers sa demande CHUB propriétaire et enregistre les préférences de la personne en écriture silencieuse.
 */
@Injectable({ providedIn: 'root' })
export class CalendarService {
  private readonly chub = inject(ChubClient);

  list() {
    return this.chub.lireDonnees<CalendarSummary[]>('CHUB.CALENDRIER.LISTER');
  }

  /** `offer` : calendriers dont la page hôte propose les sources au branchement. */
  read(id: string, from: string, to: string, offer: readonly string[] = []) {
    return this.chub.lireDonnees<CalendarData>('CHUB.CALENDRIER.LIRE', {
      id,
      from,
      to,
      ...(offer.length ? { offre: offer.join(',') } : {}),
    });
  }

  preview(configuration: unknown, from: string, to: string) {
    return this.chub.apercevoirDonnees<CalendarData>('CHUB.CALENDRIER.APERCU.SIMULER', { configuration, from, to });
  }

  /** Enregistre l'affichage et/ou les sources branchées de la personne (nul : revenir au défaut). */
  savePreferences(id: string, change: { display?: CalendarDisplayChoice | null; plugged?: readonly string[] | null }) {
    return this.chub.executerDonnees(
      'CHUB.CALENDRIER.PREFERENCES.MODIFIER',
      { id, ...change },
      undefined,
      { silent: true, autoKey: false },
    );
  }

  /** Enregistre les formats créés par la personne (tous ses calendriers). */
  saveFormats(formats: CalendarFormat[]) {
    const clean = formats.map(({ id, label, layout, fields, perCell }) => ({ id, label, layout, fields, perCell }));
    return this.chub.executerDonnees(
      'CHUB.CALENDRIER.FORMATS.MODIFIER',
      { formats: clean },
      undefined,
      { silent: true, autoKey: false },
    );
  }

  /** Replanifie l'objet source d'un repère à `date`, avec la version lue (100 % via CHUB). */
  reschedule(event: CalendarEvent, date: string) {
    const r = event.reschedule;
    if (!r) return Promise.reject(new Error('Ce repère ne se déplace pas.'));
    const cible = resoudreDemandeDepuisRoute(r.method, r.url);
    if (!cible) return Promise.reject(new Error(`Commande CHUB inconnue pour la replanification (${r.method} ${r.url}).`));
    return this.chub.executerDonnees(
      cible.demande,
      { ...cible.entree, [r.field]: date },
      event.revision != null ? { expectedRevision: event.revision } : undefined,
      { autoKey: false },
    );
  }
}
