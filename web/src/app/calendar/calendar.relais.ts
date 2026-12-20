import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { RecetteContext } from '../core/api.service';
import type { CalendarView } from './calendar-dates';
import { PARAM_VIEW, VIEW_PARAM } from './calendar-view.helpers';

/** Relais Zone Tampon du calendrier (`rjs-calendar`) : contexte utilisateur actif + synchronisation d'URL. */
@Injectable()
export class CalendarRelais {
  readonly route = inject(ActivatedRoute);
  readonly router = inject(Router);
  private readonly context = inject(RecetteContext);

  readonly userId = this.context.userId;
  readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  readonly fragment = toSignal(this.route.fragment, {
    initialValue: this.route.snapshot.fragment,
  });

  initialView(): CalendarView | null {
    return PARAM_VIEW[this.route.snapshot.queryParamMap.get('vue') ?? ''] ?? null;
  }

  initialDay(): string | null {
    return this.route.snapshot.queryParamMap.get('jour');
  }

  initialGroup(): string {
    return this.route.snapshot.queryParamMap.get('calGroup') || 'all';
  }

  syncFilters(group: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { calGroup: group === 'all' ? null : group },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  syncUrl(day: string, view: CalendarView): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { jour: day, vue: VIEW_PARAM[view] },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
