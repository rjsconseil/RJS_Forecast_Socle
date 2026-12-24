import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../chub/chub-client.service';
import { applyFormats, type NumberFormats } from './format';
import { ApparenceService, type Apparence } from './apparence';
import { ChubInterfaceService, type ChubInterfaceState } from './chub-interface';
import { applyChampsObligatoires, type ChoixDesChamps } from './champs-obligatoires';
import { applySeuils, type SeuilsResponse, SeuilsService } from './seuils';
import { applyListes, type ListesSystemeResponse, ListesSystemeService } from './listes';
import { FigureLabels } from './figure-labels';
import { appliquerCalculsDuSite, type CalculDuSite, CalculsDuSiteService } from './calculs-du-site';
import { TextesDuSiteService, type ContenuDuSite } from './rjsf-texte/textes';
import { NumberFormatsService, type FormatsResponse } from './number-formats';

export interface SiteBootstrapPayload {
  formats?: FormatsResponse & { formats?: NumberFormats };
  apparence?: Partial<Apparence>;
  chub?: Partial<ChubInterfaceState>;
  seuils?: SeuilsResponse;
  champsObligatoires?: ChoixDesChamps;
  listes?: ListesSystemeResponse;
  nomsDesChiffres?: Record<string, string>;
  calculs?: { calculs: CalculDuSite[] };
  textes?: ContenuDuSite;
}

/**
 * Démarrage consolidé du site (REV-07 · CHUB) : charge en un unique appel `CHUB.REGLAGES.BOOTSTRAP.LIRE`
 * les 9 blocs de réglage, avec repli vers les lectures CHUB unitaires si indisponible.
 */
@Injectable({ providedIn: 'root' })
export class SiteBootstrapService {
  private readonly chub = inject(ChubClient);
  private readonly formats = inject(NumberFormatsService);
  private readonly apparence = inject(ApparenceService);
  private readonly chubInterface = inject(ChubInterfaceService);
  private readonly seuils = inject(SeuilsService);
  private readonly listes = inject(ListesSystemeService);
  private readonly labels = inject(FigureLabels);
  private readonly calculs = inject(CalculsDuSiteService);
  private readonly textes = inject(TextesDuSiteService);

  /** `interfaceOuverte` : l'application de l'adresse demandée, dont les textes accompagnent la réponse (null : l'interface active). */
  async load(interfaceOuverte: string | null = null): Promise<void> {
    try {
      const data = await this.chub.lire<SiteBootstrapPayload>('CHUB.REGLAGES.BOOTSTRAP.LIRE', interfaceOuverte ? { interface: interfaceOuverte } : undefined);
      if (data?.formats?.formats) applyFormats(data.formats.formats);
      if (data?.apparence) this.apparence.apply(data.apparence);
      if (data?.chub) this.chubInterface.apply(data.chub);
      if (data?.seuils?.seuils) applySeuils(data.seuils.seuils);
      applyChampsObligatoires(data?.champsObligatoires);
      if (data?.listes?.listes) applyListes(data.listes.listes);
      if (data?.nomsDesChiffres) this.labels.apply(data.nomsDesChiffres);
      if (data?.calculs?.calculs) appliquerCalculsDuSite(data.calculs.calculs);
      if (data?.textes) await this.textes.apply(data.textes);
    } catch {
      await Promise.all([
        this.formats.load(),
        this.apparence.load(),
        this.chubInterface.load(),
        this.seuils.load(),
        this.listes.load(),
        this.labels.load(),
        this.calculs.load(),
        this.textes.charger(interfaceOuverte),
      ]);
    }
  }
}
