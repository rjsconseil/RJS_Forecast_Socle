import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import type { CapAlert, CapBrief, CapLevel, CapLevelThresholds, CapMeasure, RegisterCaps } from '../../../platform/connexion';
import { cents } from '../../../core/format';

export type { CapLevel, CapLevelThresholds };

/**
 * Niveau de consommation d'un plafond (consommé = payé + à payer, rapporté au plafond), qui donne la couleur de ses
 * jauges partout : vert, bleu, jaune, orange (100 % compris), rouge au-delà de 100 %. Les seuils viennent du middleware
 * Budget (`levels` des lectures, seule source) : le site n'en écrit aucun. Une mesure lue porte déjà son niveau ;
 * ce calcul sert au plafond en cours de réglage. Couleurs : jetons `--cap-<niveau>` (`styles/_bpm-semantics.scss`).
 */
export function capLevel(m: Pick<CapMeasure, 'capCents' | 'engagedCents'>, levels: CapLevelThresholds): CapLevel {
  if (m.capCents === null || m.capCents <= 0) return 'none';
  if (m.engagedCents > m.capCents) return 'over';
  const used = (m.engagedCents / m.capCents) * 100;
  return used >= levels.near ? 'near' : used >= levels.high ? 'high' : used >= levels.mid ? 'mid' : 'low';
}

/** Légende des cinq niveaux, dans l'ordre, avec les seuils lus. */
export function capLevelLegend(levels: CapLevelThresholds): { level: Exclude<CapLevel, 'none'>; label: string }[] {
  return [
    { level: 'low', label: texteDuSite('libelle.budget.plafonds.moins-de-valeur', { valeur: levels.mid }) },
    { level: 'mid', label: `${levels.mid} à ${levels.high} %` },
    { level: 'high', label: `${levels.high} à ${levels.near} %` },
    { level: 'near', label: `${levels.near} à 100 %` },
    { level: 'over', label: texteDuSite('libelle.budget.plafonds.au-dela-de-100') },
  ];
}

/** Une alerte en une phrase : la dépense n'est jamais bloquée. */
export function capAlertText(a: CapAlert): string {
  return texteDuSite('libelle.budget.plafonds.poste-libelle-montant-engages-pour-un', { libelle: a.label, montant: cents(a.engagedCents), montantB: cents(a.capCents), montantC: cents(a.overCents) });
}

/** Message après enregistrement : l'action réussie, suivie des plafonds dépassés s'il y en a. */
export function withCapAlerts(message: string, alerts: CapAlert[] | undefined | null): string {
  if (!alerts?.length) return message;
  return texteDuSite('libelle.budget.plafonds.attention-plafond-depasse-depense-enregistree', { message, alertes: alerts.map(capAlertText).join(' ; ') });
}

/** Montant saisi en euros (« 120,50 ») vers euros numériques ; vide = sans plafond ; invalide = undefined. */
export function capInput(raw: string): number | null | undefined {
  const t = raw.replace(/\s/g, '').replace('€', '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : undefined;
}

/** Plafond dépassé, prêt à afficher (bandeaux du tableau de bord et des dépenses). */
export interface OverCap {
  key: string;
  level: 'Poste';
  label: string;
  overCents: number;
}

/** Postes dépassés de la période lue avec le registre. */
export function overCapsOf(caps: RegisterCaps | null | undefined, centerLabel: (ref: string) => string | undefined): OverCap[] {
  if (!caps) return [];
  const over = (m: CapBrief) => -(m.marginCents ?? 0);
  return Object.entries(caps.centers)
    .filter(([, m]) => m.over)
    .map(([ref, m]) => ({ key: ref, level: 'Poste' as const, label: centerLabel(ref) ?? ref.replace(/^std:/, ''), overCents: over(m) }));
}

/** Plafond en centimes vers la saisie en euros (« 120,5 ») ; vide = sans plafond. */
export function capEuroText(capCents: number | null | undefined): string {
  return capCents === null || capCents === undefined ? '' : String(capCents / 100).replace('.', ',');
}

/** Lecture d'un plafond en une ligne : marge restante, ou dépassement (jamais bloquant). */
export function capGaugeText(m: CapBrief): string {
  if (m.capCents === null) return texteDuSite('libelle.budget.plafond.sans-plafond-2');
  const margin = m.marginCents ?? m.capCents - m.engagedCents;
  return m.over ? texteDuSite('libelle.budget.plafonds.depasse-de-montant-plafond-montant2', { montant: cents(-margin), montantB: cents(m.capCents) }) : `Reste ${cents(margin)} sur ${cents(m.capCents)}`;
}

/**
 * Jauge compacte du plafond d'un poste : barre de consommation et marge ou dépassement, colorée selon le niveau de
 * consommation (vert, bleu, jaune, orange, rouge). Même lecture sur les dépenses, les postes et les plafonds.
 */
@Component({
  selector: 'bpm-cap-gauge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="cap-gauge" [attr.data-tone]="tone()" [attr.data-level]="tone()" [attr.title]="label() ? label() + ' : ' + text() : null">
      @if (label(); as l) {
        <span class="cap-gauge-label">{{ l }}</span>
      }
      @if (measure().capCents !== null) {
        <span class="cap-gauge-bar" aria-hidden="true"><span [style.width.%]="bar()"></span></span>
      }
      <span class="cap-gauge-text">{{ text() }}</span>
    </span>
  `,
  styles: `
    :host { display: inline-flex; min-width: 0; }
    .cap-gauge {
      --cg-ink: var(--muted);
      --cg-surface: var(--soft, transparent);
      --cg-fill: var(--line);
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      padding: 2px 10px;
      border: 1px solid color-mix(in srgb, var(--cg-ink) 30%, transparent);
      border-radius: var(--radius-pill, 999px);
      background: var(--cg-surface);
      color: var(--cg-ink);
      font-size: 0.8rem;
      font-weight: 600;
      line-height: 1.5;
    }
    .cap-gauge[data-tone='low'] { --cg-ink: var(--cap-low-ink, var(--palette-vert-25)); --cg-surface: var(--cap-low-surface, var(--palette-vert-94-b)); --cg-fill: var(--cap-low, var(--palette-vert-25)); }
    .cap-gauge[data-tone='mid'] { --cg-ink: var(--cap-mid-ink, var(--palette-bleu-39)); --cg-surface: var(--cap-mid-surface, var(--palette-bleu-96-b)); --cg-fill: var(--cap-mid, var(--palette-bleu-39)); }
    .cap-gauge[data-tone='high'] { --cg-ink: var(--cap-high-ink, var(--palette-jaune-26)); --cg-surface: var(--cap-high-surface, var(--palette-jaune-93)); --cg-fill: var(--cap-high, var(--palette-jaune-43)); }
    .cap-gauge[data-tone='near'] { --cg-ink: var(--cap-near-ink, var(--palette-orange-36)); --cg-surface: var(--cap-near-surface, var(--palette-orange-95-b)); --cg-fill: var(--cap-near, var(--palette-orange-49)); }
    .cap-gauge[data-tone='over'] { --cg-ink: var(--cap-over-ink, var(--palette-rouge-45)); --cg-surface: var(--cap-over-surface, var(--palette-rouge-97)); --cg-fill: var(--cap-over, var(--palette-rouge-45)); }
    .cap-gauge-label { font-weight: 500; color: var(--ink); }
    .cap-gauge-bar { position: relative; width: 56px; height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--cg-fill) 18%, transparent); overflow: hidden; }
    .cap-gauge-bar > span { position: absolute; inset: 0 auto 0 0; border-radius: 3px; background: var(--cg-fill); }
  `,
})
export class BpmCapGauge {
  readonly measure = input.required<CapBrief>();
  /** Libellé lu (ex. « Plafond du poste ») ; facultatif. */
  readonly label = input<string | null>(null);
  protected tone = computed(() => this.measure().level);
  protected bar = computed(() => Math.min(100, Math.max(0, this.measure().usedPct ?? 0)));
  protected text = computed(() => capGaugeText(this.measure()));
}
