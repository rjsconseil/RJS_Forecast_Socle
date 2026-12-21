import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { applyFormats, type NumberFormats } from './format';
import { ApparenceService, type Apparence } from './apparence';
import { ChubInterfaceService, type ChubInterfaceState } from './chub-interface';
import { applySeuils, type SeuilsResponse, SeuilsService } from './seuils';
import { applyListes, type ListesSystemeResponse, ListesSystemeService } from './listes';
import { FigureLabels } from './figure-labels';
import { appliquerCalculsDuSite, type CalculDuSite, CalculsDuSiteService } from './calculs-du-site';
import { TextesDuSiteService } from './rjsf-texte/textes';
import { NumberFormatsService, type FormatsResponse } from './number-formats';

export interface SiteBootstrapPayload {
  formats?: FormatsResponse & { formats?: NumberFormats };
  apparence?: Partial<Apparence>;
  chub?: Partial<ChubInterfaceState>;
  seuils?: SeuilsResponse;
  listes?: ListesSystemeResponse;
  nomsDesChiffres?: Record<string, string>;
  calculs?: { calculs: CalculDuSite[] };
  textes?: Parameters<TextesDuSiteService['apply']>[0];
}

/**
 * Démarrage consolidé du site (REV-07) : remplace 7 requêtes GET bloquantes au boot par un unique appel
 * `GET /api/reglages/bootstrap`, avec repli transparent vers les lectures individuelles si l'endpoint n'est pas servi.
 */
@Injectable({ providedIn: 'root' })
export class SiteBootstrapService {
  private readonly http = inject(HttpClient);
  private readonly formats = inject(NumberFormatsService);
  private readonly apparence = inject(ApparenceService);
  private readonly chub = inject(ChubInterfaceService);
  private readonly seuils = inject(SeuilsService);
  private readonly listes = inject(ListesSystemeService);
  private readonly labels = inject(FigureLabels);
  private readonly calculs = inject(CalculsDuSiteService);
  private readonly textes = inject(TextesDuSiteService);

  async load(): Promise<void> {
    try {
      const data = await firstValueFrom(this.http.get<SiteBootstrapPayload>('/api/reglages/bootstrap'));
      if (data?.formats?.formats) applyFormats(data.formats.formats);
      if (data?.apparence) this.apparence.apply(data.apparence);
      if (data?.chub) this.chub.apply(data.chub);
      if (data?.seuils?.seuils) applySeuils(data.seuils.seuils);
      if (data?.listes?.listes) applyListes(data.listes.listes);
      if (data?.nomsDesChiffres) this.labels.apply(data.nomsDesChiffres);
      if (data?.calculs?.calculs) appliquerCalculsDuSite(data.calculs.calculs);
      if (data?.textes) await this.textes.apply(data.textes);
    } catch {
      await Promise.all([
        this.formats.load(),
        this.apparence.load(),
        this.chub.load(),
        this.seuils.load(),
        this.listes.load(),
        this.labels.load(),
        this.calculs.load(),
        this.textes.load(),
      ]);
    }
  }
}
