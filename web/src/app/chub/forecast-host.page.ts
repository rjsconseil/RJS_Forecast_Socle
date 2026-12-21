import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApparenceService } from '../core/apparence';
import { ChubInterfaceService } from '../core/chub-interface';
import { TextePipe } from '../core/textes';

/**
 * Page d'accueil neutre (coquille vide CHUB — `/forecast` et `/forecast/**`) : unique porte d'entrée de l'application Forecast.
 * Elle ne connaît aucune interface spécifique ; à son ouverture, elle consulte le back-office (`GET /api/chub/interface`)
 * pour charger l'interface active configurée en base (`M_interfaces`) ou en administration, y compris les sous-chemins
 * sémantiques neutres (`/forecast/bilans`, `/forecast/projets/:id`, etc.).
 */
@Component({
  selector: 'rjs-forecast-host',
  imports: [TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page forecast-host" role="status" aria-live="polite" data-chub-host="neutral">
      <p class="muted">{{ 'libelle.commun.chargement' | texte }}</p>
    </div>
  `,
})
export class ForecastHostPage implements OnInit {
  private readonly chub = inject(ChubInterfaceService);
  private readonly apparence = inject(ApparenceService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  async ngOnInit(): Promise<void> {
    const snap = this.route.snapshot;
    const segments = snap.url.length
      ? snap.url.map((s) => s.path)
      : this.router.url.split(/[?#]/)[0].split('/').filter(Boolean);
    const subPath = segments[0] === 'forecast' ? segments.slice(1).join('/') : segments.join('/');
    const resolved = await this.chub.loadAndResolveSubPath(subPath, this.apparence.accueil());
    const mergedQuery = { ...(resolved.query ?? {}), ...snap.queryParams };
    await this.router.navigateByUrl(
      this.router.createUrlTree([resolved.link], {
        queryParams: Object.keys(mergedQuery).length ? mergedQuery : undefined,
        fragment: snap.fragment ?? resolved.fragment ?? undefined,
      }),
      { replaceUrl: true },
    );
  }
}
