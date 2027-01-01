import { computed, inject, linkedSignal, signal, Directive } from '@angular/core';
import { Router } from '@angular/router';
import { MpvAcces, TamponContextePage, creerLectureTampon } from '../../contrats/connexion';
import type { EtatDEtape, LifeEtape } from '../../contrats/connexion';
import { mpvEtape, mpvNomDEtape, mpvUrl } from '../../mpv-parcours';
import { type PageFocus } from '../../../../shared/page-toolbar.component';
import { texteDuSite } from '../../../../core/textes';

/** Ton du bandeau « prochaine étape » selon l'état que le serveur donne à l'étape. */
const TON: Record<EtatDEtape, NonNullable<PageFocus['tone']>> = { 'a-faire': 'warning', 'a-surveiller': 'info', 'a-jour': 'success' };

/** Une étape du parcours telle que la page la montre : l'état du serveur, plus son nom, son rôle et son adresse. */
export interface EtapeAffichee extends LifeEtape {
  nom: string;
  role: string;
  icone: string;
  teinte: string;
  lien: string;
  prochaine: boolean;
}

/**
 * Mon quotidien : la page principale de Mon projet de vie. Tout le parcours en part et y revient.
 * 1. Où j'en suis : le cycle lu (ID, dates, jours restants) et son solde prévu.
 * 2. Mon parcours : les cinq étapes, leur état et la prochaine à faire (bloc `parcours` du serveur, aucun calcul ici).
 * 3. Les chiffres clés du registre : budget du cycle, patrimoine à date, reste vers le patrimoine visé.
 * 4. Les règlements à traiter, réglables sur place.
 */
@Directive()
export abstract class MpvQuotidienController {
  /** Adresses de l'interface (`/programme/gestion/…`). */
  protected readonly url = mpvUrl;
  protected readonly ctx = inject(TamponContextePage);
  private readonly api = inject(MpvAcces);
  private readonly router = inject(Router);
  protected readonly life = creerLectureTampon(this.ctx.period, period => this.api.lifeManagement(period));

  /** La météo s'affiche dès qu'elle est lue ; son absence ne retient pas la page. */
  protected readonly meteo = creerLectureTampon(() => 0, () => this.api.meteo());

  /** Les cinq étapes, dans l'ordre du parcours, avec ce que le serveur en dit. */
  protected readonly etapes = computed((): EtapeAffichee[] => {
    const p = this.life.data()?.parcours;
    if (!p) return [];
    return p.etapes.map(e => {
      const etape = mpvEtape(e.cle);
      return { ...e, nom: mpvNomDEtape(etape), role: etape.role, icone: etape.icone, teinte: etape.teinte, lien: mpvUrl(etape.pages[0].slug), prochaine: e.cle === p.prochaine };
    });
  });

  /** La prochaine étape à faire, choisie par le serveur. */
  protected readonly prochaine = computed(() => this.etapes().find(e => e.prochaine) ?? null);

  /** Le bandeau d'outils dit la prochaine étape et y mène. */
  protected readonly focus = computed((): PageFocus | null => {
    const e = this.prochaine();
    return e ? { title: texteDuSite('libelle.mpv.quotidien.prochaine-etape', { etape: e.nom }), detail: e.texte, tone: TON[e.etat] } : null;
  });

  protected readonly dueView = linkedSignal({
    source: () => [this.ctx.userId(), this.ctx.period()],
    computation: () => ({ lateOnly: false }),
  });

  /** Les règlements à traiter : tous, ou seulement ceux en retard. */
  protected readonly dues = computed(() => {
    const all = this.life.data()?.dueSoon.lines ?? [];
    return this.dueView().lateOnly ? all.filter(line => line.status === 'late') : all;
  });

  protected readonly tracedFigure = signal<{ key: string; link: string | null; query: Record<string, string | null> | null } | null>(null);

  protected showLateOnly(lateOnly: boolean): void {
    this.dueView.set({ lateOnly });
  }

  protected openFigureTrace(key: string, slug: string | null = null, extraQuery: Record<string, string | null> | null = null): void {
    const query = extraQuery ? { ...this.ctx.carry(), ...extraQuery } : this.ctx.carry();
    this.tracedFigure.set({ key, link: slug ? mpvUrl(slug) : null, query });
  }

  protected closeFigureTrace(): void {
    this.tracedFigure.set(null);
  }

  protected openLine(id: string): void {
    void this.router.navigate([mpvUrl('mouvements')], { queryParams: { ...this.ctx.carry(), ligne: id } });
  }
}
