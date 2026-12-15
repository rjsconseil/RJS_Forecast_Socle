import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, NgZone, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { reglagesUrl } from '../platform/reglage-du-site';
import { CarteDesReglagesService, pageDeLAdresse } from './carte-des-reglages';
import { texteBrut, TextePipe, texteDuSite, trousDe } from './rjsf-texte';

/**
 * Repères des textes réglables (administration) : sur une page du site ouverte avec `?reperes=textes`, chaque élément
 * qui affiche un texte du catalogue (d'après la carte des réglages pour cette page) est entouré, avec sa clé au survol,
 * et une barre en bas de page les liste, chacun relié à sa fiche dans Réglages › Écriture › Textes des pages.
 * Le repérage lit la page telle qu'elle est écrite : il ne change ni son contenu ni son comportement.
 */

/** Valeur témoin posée dans les trous d'une phrase, pour en tirer un motif. */
const TEMOIN = '\u0001';
const espaces = (t: string) => t.replace(/\s+/g, ' ').trim();
const echapper = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Ce qu'il faut chercher pour un texte : la phrase exacte, ou un motif quand elle a des valeurs. Trop court : rien. */
export function motifDuTexte(
  cle: string, ecrire: (cle: string, valeurs: Record<string, string>) => string = texteDuSite, origine: string = texteBrut(cle),
): string | RegExp | null {
  const valeurs = Object.fromEntries([...trousDe(origine).valeurs].map((n) => [n, TEMOIN]));
  const ecrit = espaces(ecrire(cle, valeurs));
  const morceaux = ecrit.split(TEMOIN);
  if (morceaux.join('').replace(/[\s\p{P}\p{S}]/gu, '').length < 3) return null;
  if (morceaux.length === 1) return ecrit;
  return new RegExp('^' + morceaux.map((m) => echapper(m)).join('[\\s\\S]+?') + '$');
}

/** Où un élément affiche du texte : son contenu, et ses attributs lus par l'utilisateur. */
const lecturesDe = (el: Element): string[] =>
  [el.textContent ?? '', ...['placeholder', 'title', 'aria-label', 'alt'].map((a) => el.getAttribute(a) ?? '')].map(espaces).filter((t) => t && t.length <= 400);

/**
 * Les éléments de `racine` qui affichent chacun des textes donnés : l'élément le plus profond dont le contenu (ou un
 * attribut lu) est exactement la phrase. Une phrase répétée sur la page est repérée à chaque endroit.
 */
export function reperer(racine: Element, cles: readonly string[], motif: (cle: string) => string | RegExp | null = motifDuTexte): { cle: string; el: Element }[] {
  const exacts = new Map<string, string>();
  const motifs: { cle: string; re: RegExp }[] = [];
  for (const cle of cles) {
    const m = motif(cle);
    if (typeof m === 'string') { if (!exacts.has(m)) exacts.set(m, cle); }
    else if (m) motifs.push({ cle, re: m });
  }
  const trouves: { cle: string; el: Element }[] = [];
  for (const el of racine.querySelectorAll('*')) {
    if (el.closest('rjs-reperes-des-textes, script, style')) continue;
    for (const t of lecturesDe(el)) {
      const cle = exacts.get(t) ?? motifs.find((m) => m.re.test(t))?.cle;
      if (cle) { trouves.push({ cle, el }); break; }
    }
  }
  // Le plus profond : un élément qui contient un autre élément repéré pour le même texte n'est pas gardé.
  return trouves.filter((a) => !trouves.some((b) => b !== a && b.cle === a.cle && a.el.contains(b.el)));
}

const CLASSE = 'rjs-repere';

@Component({
  selector: 'rjs-reperes-des-textes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink],
  template: `
    <aside class="rjs-reperes" role="region" [attr.aria-label]="'libelle.site.reperes.textes-reperes' | texte">
      <strong>{{ 'libelle.site.reperes.n-textes-reperes' | texte: { nombre: textes().length } }}</strong>
      @if (textes().length) {
        <details>
          <summary>{{ 'libelle.site.reperes.voir-la-liste' | texte }}</summary>
          <ul>
            @for (c of textes(); track c) {
              <li><a [routerLink]="contenus" [queryParams]="{ cle: c }" (mouseenter)="montrer(c)" (mouseleave)="montrer(null)">{{ c | texte }}</a> <code>{{ c }}</code></li>
            }
          </ul>
        </details>
      }
      <a [routerLink]="[]" [queryParams]="{ reperes: null }" queryParamsHandling="merge">{{ 'libelle.site.reperes.quitter' | texte }}</a>
    </aside>
  `,
})
export class ReperesDesTextes {
  /** L'adresse de la page affichée. */
  readonly page = input.required<string>();
  protected readonly contenus = reglagesUrl('contenus');
  private readonly carte = inject(CarteDesReglagesService);
  private readonly zone = inject(NgZone);
  protected readonly textes = signal<string[]>([]);
  private marques: Element[] = [];
  private observateur: MutationObserver | null = null;
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    void this.carte.charger();
    effect(() => {
      const url = pageDeLAdresse(this.carte.carte(), this.page());
      const cles = url ? this.carte.carte()?.pages.find((p) => p.url === url)?.reglages.textes ?? [] : [];
      untracked(() => this.suivre(cles));
    });
    inject(DestroyRef).onDestroy(() => this.arreter());
  }

  /** Repère la page maintenant, puis à chaque changement de son contenu (les écrans se remplissent après leurs lectures). */
  private suivre(cles: readonly string[]) {
    this.arreter();
    const racine = document.getElementById('main');
    if (!racine || !cles.length) { this.textes.set([]); return; }
    const relire = () => {
      this.observateur?.disconnect();
      this.effacer();
      const trouves = reperer(racine, cles);
      for (const { cle, el } of trouves) {
        el.classList.add(CLASSE);
        el.setAttribute('data-repere', cle);
        if (!el.hasAttribute('title')) el.setAttribute('title', cle);
        this.marques.push(el);
      }
      this.zone.run(() => this.textes.set([...new Set(trouves.map((t) => t.cle))]));
      this.observateur?.observe(racine, { childList: true, subtree: true, characterData: true });
    };
    this.zone.runOutsideAngular(() => {
      this.observateur = new MutationObserver(() => { clearTimeout(this.minuterie); this.minuterie = setTimeout(relire, 250); });
      relire();
    });
  }

  protected montrer(cle: string | null) {
    for (const el of this.marques) el.classList.toggle('rjs-repere-vu', el.getAttribute('data-repere') === cle);
  }

  private effacer() {
    for (const el of this.marques) {
      el.classList.remove(CLASSE, 'rjs-repere-vu');
      if (el.getAttribute('title') === el.getAttribute('data-repere')) el.removeAttribute('title');
      el.removeAttribute('data-repere');
    }
    this.marques = [];
  }

  private arreter() {
    clearTimeout(this.minuterie);
    this.observateur?.disconnect();
    this.observateur = null;
    this.effacer();
  }
}
