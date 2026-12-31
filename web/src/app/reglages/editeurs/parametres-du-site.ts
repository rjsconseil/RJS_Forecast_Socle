import { inputChecked, inputValue } from '../../shared/dom-events';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, toApiError } from '../../core/api.service';
import { EffectiveParameter } from '../../core/models';
import { FigureLabelPipe } from '../../core/figure-labels';
import { PercentPipe } from '../../core/format';
import { LimiteDeStructure, paletteDe, SeuilsService } from '../../core/seuils';
import { CouleurDePalette, PALETTE_DU_SITE } from '../../core/palette';
import { TextePipe } from '../../core/textes';
import { DroitsReglagesService, familleDuReglage } from '../../core/droits-reglages';
import { ChubInterfaceService } from '../../core/chub-interface';
import { UtiliseSur } from '../pages/utilise-sur';

export const NAVIGATION_PARAMETER = 'navigation.presentation';
export const PALETTE_PARAMETER = 'couleur.palette';

/** La palette du site rangée par famille (Blanc, Gris, Bleu…), dans l'ordre du fichier de jetons. */
export function famillesDeLaPalette(palette: readonly CouleurDePalette[] = PALETTE_DU_SITE): { famille: string; couleurs: CouleurDePalette[] }[] {
  const out: { famille: string; couleurs: CouleurDePalette[] }[] = [];
  for (const c of palette) {
    const f = out.find((x) => x.famille === c.famille);
    if (f) f.couleurs.push(c);
    else out.push({ famille: c.famille, couleurs: [c] });
  }
  return out;
}

/** Couleur réglée d'un jeton de la palette : la teinte choisie, avec l'opacité d'origine du jeton (« #rrggbb[aa] »). */
export const couleurDePalette = (c: CouleurDePalette, choisie: string) => choisie.slice(0, 7).toLowerCase() + c.alpha;

/** Réglages du grand noyau montrés dans cet onglet, dans l'ordre, par famille et par colonne (1 à gauche, 2 à droite). */
export const PARAMETRES_DU_SITE: { famille: string; keys: string[]; colonne: 1 | 2 }[] = [
  { famille: 'Profils', keys: ['users.types'], colonne: 1 },
  { famille: 'Cycles', keys: ['bpm.verrouCycleSuivant'], colonne: 1 },
  { famille: 'Tableau de bord', keys: ['bpm.tableauDeBord'], colonne: 1 },
  { famille: 'Calendriers', keys: ['calendrier.budgetPatrimoine', 'calendrier.patrimoine', 'calendrier.noyau'], colonne: 2 },
  { famille: 'Navigation', keys: [NAVIGATION_PARAMETER], colonne: 2 },
  // Seuils et règles, répartis sur les deux colonnes pour les garder à hauteur égale.
  { famille: 'Seuils et règles', keys: ['seuil.jauges', 'seuil.epargne.atteinte', 'seuil.meteo.orage'], colonne: 1 },
  { famille: 'Horizons et retards', keys: ['seuil.horizon.previsions', 'seuil.horizon.objectifs', 'seuil.retard.ecart', 'seuil.parcours.clotureProche'], colonne: 2 },
  { famille: 'Bornes de saisie', keys: ['borne.rendement', 'borne.inflation', 'borne.horizon', 'defaut.projection.horizon', 'defaut.projection.inflation'], colonne: 1 },
  { famille: 'Horizons du calcul', keys: ['seuil.report.cycles', 'seuil.horizon.engage', 'seuil.calendrier.fenetre', 'moteur.journalRetentionJours'], colonne: 2 },
  { famille: 'Couleurs des signaux et des jauges', keys: ['couleur.signaux', 'couleur.jauges'], colonne: 1 },
  { famille: 'Couleurs des sections et du calendrier', keys: ['couleur.sections', 'couleur.calendrier'], colonne: 2 },
  { famille: 'Palette du site', keys: [PALETTE_PARAMETER], colonne: 1 },
  { famille: 'Interface active (CHUB)', keys: ['chub.interfaceActive', 'chub.verrouillerInterfacesInactives', 'chub.exposerVuesMiddleware'], colonne: 2 },
  { famille: 'Apparence (chaque profil peut choisir la sienne)', keys: ['apparence.style', 'apparence.accueil'], colonne: 2 },
];

/**
 * Familles des paramètres déclarés par les applications autonomes (clés `aa.<appli>.<clé>`), une par application
 * (le groupe du paramètre : « Application Mes projets »), placées en alternance dans les deux colonnes.
 */
export function famillesDesApplications(params: { key: string; group: string }[]): { famille: string; keys: string[]; colonne: 1 | 2 }[] {
  const out: { famille: string; keys: string[]; colonne: 1 | 2 }[] = [];
  for (const p of params) {
    if (!p.key.startsWith('aa.')) continue;
    const f = out.find((x) => x.famille === p.group);
    if (f) f.keys.push(p.key);
    else out.push({ famille: p.group, keys: [p.key], colonne: out.length % 2 === 0 ? 1 : 2 });
  }
  return out;
}

/** Les trois seuils d'une jauge, avec la couleur qu'ils ouvrent. */
export const NIVEAUX_DES_JAUGES: { champ: 'mid' | 'high' | 'near'; libelle: string; couleur: string }[] = [
  { champ: 'mid', libelle: 'Bleu à partir de', couleur: 'mid' },
  { champ: 'high', libelle: 'Jaune à partir de', couleur: 'high' },
  { champ: 'near', libelle: 'Orange à partir de', couleur: 'near' },
];

/** Genre d'éditeur d'un réglage : chaque calendrier se règle de la même façon, chaque seuil entier aussi. */
export function genreDuReglage(key: string): string {
  if (key.startsWith('aa.')) return 'application';
  if (key === 'chub.interfaceActive') return 'choix-site';
  if (key.startsWith('chub.')) return 'booleen-site';
  if (key.startsWith('apparence.')) return 'choix';
  if (key.startsWith('calendrier.')) return 'calendrier';
  if (key === PALETTE_PARAMETER) return 'palette';
  if (key === 'seuil.jauges') return 'jauges';
  if (key.startsWith('couleur.')) return 'couleurs';
  if (key.startsWith('borne.')) return 'bornes';
  if (key.startsWith('seuil.') || key.startsWith('defaut.') || key.startsWith('moteur.')) return 'entier';
  return key;
}

/** Les seuils d'une jauge sont-ils valides (entiers de 1 à 100, croissants) ? Message d'erreur, sinon null. */
export function erreurDesJauges(v: { mid: number; high: number; near: number } | null | undefined): string | null {
  if (!v || ![v.mid, v.high, v.near].every((n) => Number.isInteger(n) && n >= 1 && n <= 100)) return 'Trois pourcentages entiers entre 1 et 100.';
  return v.mid < v.high && v.high < v.near ? null : 'Chaque seuil doit dépasser le précédent.';
}

/** Résumé de la présentation de la navigation : portées réglées (site, modules, pages) et libellés renommés. */
export function resumeNavigation(value: unknown): { portees: number; libelles: number } {
  const scopes = (value as { scopes?: Record<string, { labels?: Record<string, string> }> } | null)?.scopes ?? {};
  return { portees: Object.keys(scopes).length, libelles: Object.values(scopes).reduce((n, s) => n + Object.keys(s?.labels ?? {}).length, 0) };
}

/** Description lisible d'un paramètre : sans les marques techniques ([P], `code`, références de cahier). */
export function descriptionLisible(text: string | null | undefined): string {
  return (text ?? '')
    .replace(/\[P\]\s*/g, '')
    .replace(/\s*\(C\d+\)/g, '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/centres? de coût/gi, (m) => (m.toLowerCase().startsWith('centres') ? 'postes' : 'poste'))
    .trim();
}

const VUES: { value: string; label: string }[] = [
  { value: 'semaine', label: 'Semaine' },
  { value: 'mois', label: 'Mois' },
  { value: 'annee', label: 'Année' },
];

interface CalendarElement { id: string; libelle: string; affiche?: boolean }
interface CalendarConfig { libelle?: string; description?: string; vue?: string; elements?: CalendarElement[] }
interface DashboardSection { id: string; title: string; metrics: string[] }

/**
 * Onglet « Paramètres du site » du Réglage du site : les autres réglages du grand noyau, lisibles et modifiables sans
 * passer par la page Noyau. Profils (types d'utilisateur), cycles (verrou du cycle suivant), tableau de bord (titres
 * des sections), calendriers (vue d'ouverture, éléments affichés), et un lien vers la navigation du site.
 */
@Component({
  selector: 'astra-parametres-du-site',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, FigureLabelPipe, PercentPipe, UtiliseSur],
  template: `
    @if (intro()) {
    <section class="astra-reglage-intro" aria-labelledby="parametres-role">
      <h2 id="parametres-role">{{ 'libelle.astra.parametres-du-site.parametres-du-site' | texte }}</h2>
      <p>{{ 'libelle.astra.parametres-du-site.les-autres-reglages-du-grand-noyau-valab' | texte }}</p>
    </section>
    }

    @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
    @if (!loaded() && !error()) { <p class="muted" role="status">{{ 'libelle.astra.parametres-du-site.chargement-des-parametres' | texte }}</p> }
    @if (loaded()) {
      <div class="astra-reglages-colonnes">
        @for (c of colonnes; track c) {
          <div class="astra-reglages-colonne">
            @for (f of familles(); track f.famille) {
              @if (f.colonne === c) {
        <h3 class="astra-param-famille">{{ f.famille }}</h3>
        @for (key of f.keys; track key) {
          @if (params()[key]; as p) {
            <article class="astra-calcul astra-param" [attr.aria-label]="p.label" [attr.data-reglage]="key">
            <fieldset class="astra-reglages-lecture" [disabled]="!peutRegler(key)">
              @if (!peutRegler(key)) { <legend class="astra-visually-hidden">{{ 'libelle.astra.parametres-du-site.lecture-seule-ton-compte-peut-voir-ce-re' | texte }}</legend> }
              <div class="astra-calcul-head">
                <div>
                  <h4 class="astra-param-title">{{ titre(p) }}</h4>
                  <p class="astra-calcul-tech">{{ 'libelle.astra.parametres-du-site.nom-technique' | texte: { cle: p.key, origine: p.origin === 'administration' ? 'réglé ici' : 'valeur d’origine' } }}</p>
                </div>
              </div>
              <p class="astra-calcul-desc">{{ description(p) }}</p>
              <astra-utilise-sur [cle]="key" />

              @switch (genre(key)) {
                @case ('users.types') {
                  <ul class="astra-postes" [attr.aria-label]="'libelle.astra.parametres-du-site.types-dutilisateur' | texte">
                    @for (t of $any(draft()[key]); track t.key; let i = $index) {
                      <li class="astra-param-line">
                        <label [for]="'type-' + t.key">{{ 'libelle.astra.parametres-du-site.libelle-du-type' | texte: { cle: t.key } }}</label>
                        <input [id]="'type-' + t.key" type="text" maxlength="40" [value]="t.label" (input)="setAt(key, i, 'label', inputValue($event))" />
                      </li>
                    }
                  </ul>
                }
                @case ('bpm.verrouCycleSuivant') {
                  <div class="astra-param-line">
                    <label for="verrou">{{ 'libelle.astra.parametres-du-site.verrou-actif' | texte }}</label>
                    <select id="verrou" (change)="setValue(key, inputValue($event) === 'oui')">
                      <option value="oui" [selected]="!!draft()[key]">{{ 'libelle.astra.parametres-du-site.oui-le-cycle-suivant-attend-la-cloture' | texte }}</option>
                      <option value="non" [selected]="!draft()[key]">{{ 'libelle.astra.parametres-du-site.non-les-saisies-restent-libres' | texte }}</option>
                    </select>
                  </div>
                }
                @case ('bpm.tableauDeBord') {
                  <ul class="astra-postes" [attr.aria-label]="'libelle.astra.parametres-du-site.sections-du-tableau-de-bord' | texte">
                    @for (s of sections(); track s.id; let i = $index) {
                      <li class="astra-param-section">
                        <label [for]="'section-' + s.id">{{ 'libelle.astra.parametres-du-site.titre-de-la-section' | texte: { numero: i + 1 } }}</label>
                        <input [id]="'section-' + s.id" type="text" maxlength="60" [value]="s.title" (input)="setAt(key, i, 'title', inputValue($event))" />
                        <small class="muted">{{ 'libelle.astra.parametres-du-site.chiffres' | texte: { nombre: s.metrics.length } }} @for (m of s.metrics; track m; let last = $last) { {{ m | chiffre }}@if (!last) {, } }</small>
                      </li>
                    }
                  </ul>
                }
                @case ('navigation.presentation') {
                  @let n = navigation(p.value);
                  <p class="astra-param-resume">{{ 'libelle.astra.parametres-du-site.portee-s-reglee-s-site-modules-ou-pages' | texte: { nombre: n.portees } }} {{ 'libelle.astra.parametres-du-site.libelle-s-de-page-renomme-s' | texte: { nombre: n.libelles } }}</p>
                  <a routerLink="/navigation">{{ 'libelle.astra.parametres-du-site.ouvrir-le-reglage-de-la-navigation' | texte }}</a>
                }
                @case ('jauges') {
                  @let j = $any(draft()[key]);
                  <ul class="astra-postes" [attr.aria-label]="'libelle.astra.parametres-du-site.niveaux-des-jauges' | texte">
                    <li class="astra-param-line astra-param-niveau" data-level="low"><span>{{ 'libelle.astra.parametres-du-site.vert' | texte }}</span><small class="muted">{{ 'libelle.astra.parametres-du-site.en-dessous-de' | texte }} {{ j.mid | pct:0 }}</small></li>
                    @for (n of niveaux; track n.champ) {
                      <li class="astra-param-line astra-param-niveau" [attr.data-level]="n.couleur">
                        <label [for]="'jauge-' + n.champ">{{ n.libelle }}</label>
                        <span class="astra-param-nombre"><input [id]="'jauge-' + n.champ" type="number" min="1" max="100" step="1" [value]="j[n.champ]" (input)="setField(key, n.champ, +inputValue($event))" /> %</span>
                      </li>
                    }
                    <li class="astra-param-line astra-param-niveau" data-level="over"><span>{{ 'libelle.astra.parametres-du-site.rouge' | texte }}</span><small class="muted">{{ 'libelle.astra.parametres-du-site.au-dela-de-100-depassement' | texte }}</small></li>
                  </ul>
                  @if (jaugesInvalides(); as m) { <p class="astra-calcul-error" role="alert">{{ m }}</p> }
                }
                @case ('couleurs') {
                  @let c = $any(draft()[key]);
                  @let palette = paletteDe(key);
                  <ul class="astra-postes" [attr.aria-label]="palette?.label ?? p.label">
                    @for (s of palette?.champs ?? []; track s.champ) {
                      <li class="astra-param-line astra-param-niveau astra-param-couleur" [attr.data-signal]="s.champ" [style.border-left-color]="c[s.champ] || s.origine">
                        <label [for]="'couleur-' + s.champ">{{ s.libelle }}</label>
                        <span class="astra-param-nombre">
                          <input [id]="'couleur-' + s.champ" type="color" [value]="c[s.champ] || s.origine" (input)="setField(key, s.champ, inputValue($event))" />
                          @if (c[s.champ]) {
                            <button type="button" class="btn btn-secondary" (click)="setField(key, s.champ, '')">{{ 'libelle.astra.parametres-du-site.couleur-dorigine' | texte }}</button>
                          } @else { <small class="muted">{{ 'libelle.astra.parametres-du-site.dorigine' | texte }}</small> }
                        </span>
                      </li>
                    }
                  </ul>
                }
                @case ('palette') {
                  @let pal = $any(draft()[key]) ?? {};
                  <p class="muted" role="status">{{ 'libelle.astra.parametres-du-site.couleur-s-changee-s-sur' | texte: { nombre: changees(pal) } }} {{ palette.length }}.</p>
                  @for (f of famillesPalette; track f.famille) {
                    <details class="astra-palette-famille">
                      <summary>{{ f.famille }} <small class="muted">· {{ f.couleurs.length }}</small></summary>
                      <ul class="astra-palette" [attr.aria-label]="'Palette du site : ' + f.famille">
                        @for (c of f.couleurs; track c.nom) {
                          <li class="astra-palette-couleur" [attr.data-jeton]="c.nom" [class.is-reglee]="!!pal[c.nom]">
                            <input type="color" [id]="'palette-' + c.nom" [value]="(pal[c.nom] || c.hex).slice(0, 7)" (input)="setField(key, c.nom, couleur(c, inputValue($event)))" />
                            <label [for]="'palette-' + c.nom">{{ nomCourt(c) }}@if (c.alpha) { <small class="muted"> {{ 'libelle.astra.parametres-du-site.transparente' | texte }}</small> }</label>
                            @if (pal[c.nom]) {
                              <button type="button" class="btn btn-secondary" [attr.aria-label]="'Couleur d’origine pour ' + nomCourt(c)" (click)="sansCouleur(key, c.nom)">{{ 'libelle.commun.origine' | texte }}</button>
                            }
                          </li>
                        }
                      </ul>
                    </details>
                  }
                }
                @case ('choix-site') {
                  <div class="astra-param-line">
                    <label [for]="'choix-' + key">{{ 'libelle.astra.parametres-du-site.valeur-du-site' | texte }}</label>
                    <select [id]="'choix-' + key" (change)="setChoice(key, p, inputValue($event))">
                      @for (c of p.choices ?? []; track c) { <option [value]="c" [selected]="isChoiceSelected(key, c)">{{ p.choiceLabels?.[c] ?? c }}</option> }
                    </select>
                  </div>
                  <small class="muted">{{ 'libelle.astra.parametres-du-site.valeur-dorigine' | texte: { valeur: $any(p.choiceLabels?.[$any(p.defaultValue)] ?? p.defaultValue ?? ''), unite: '' } }}</small>
                }
                @case ('booleen-site') {
                  <div class="astra-param-line">
                    <label [for]="'bool-' + key">{{ 'libelle.astra.parametres-du-site.valeur-du-site' | texte }}</label>
                    <input [id]="'bool-' + key" type="checkbox" [checked]="!!draft()[key]" (change)="setValue(key, inputChecked($event))" />
                  </div>
                  <small class="muted">{{ 'libelle.astra.parametres-du-site.valeur-dorigine' | texte: { valeur: origineBooleen(p), unite: '' } }}</small>
                }
                @case ('choix') {
                  <div class="astra-param-line">
                    <label [for]="'choix-' + key">{{ 'libelle.astra.parametres-du-site.valeur-du-site' | texte }}</label>
                    <select [id]="'choix-' + key" (change)="setValue(key, inputValue($event))">
                      @for (c of p.choices ?? []; track c) { <option [value]="c" [selected]="draft()[key] === c">{{ p.choiceLabels?.[c] ?? c }}</option> }
                    </select>
                  </div>
                  <small class="muted">{{ 'libelle.astra.parametres-du-site.chaque-profil-peut-choisir-la-sienne-dan' | texte: { valeur: $any(p.choiceLabels?.[$any(p.defaultValue)] ?? p.defaultValue ?? '') } }}</small>
                }
                @case ('application') {
                  <div class="astra-param-line">
                    <label [for]="'aa-' + key">{{ 'libelle.astra.parametres-du-site.valeur' | texte }}</label>
                    @if (p.type === 'boolean') {
                      <input [id]="'aa-' + key" type="checkbox" [checked]="draft()[key]" (change)="setValue(key, inputChecked($event))" />
                    } @else if (p.choices?.length) {
                      <select [id]="'aa-' + key" (change)="setValue(key, inputValue($event))">
                        @for (c of p.choices; track c) { <option [value]="c" [selected]="draft()[key] === c">{{ c }}</option> }
                      </select>
                    } @else if (p.type === 'number' || p.type === 'integer') {
                      <span class="astra-param-nombre"><input [id]="'aa-' + key" type="number" [attr.step]="p.type === 'integer' ? 1 : 'any'" [attr.min]="p.min" [attr.max]="p.max" [value]="draft()[key]" (input)="setValue(key, +inputValue($event))" /> {{ p.unit }}</span>
                    } @else {
                      <input [id]="'aa-' + key" type="text" maxlength="200" [value]="draft()[key]" (input)="setValue(key, inputValue($event))" />
                    }
                  </div>
                  <small class="muted">{{ 'libelle.astra.parametres-du-site.valeur-dorigine' | texte: { valeur: $any(p.defaultValue ?? ''), unite: p.unit ?? '' } }}</small>
                }
                @case ('bornes') {
                  @let b = $any(draft()[key]);
                  <div class="astra-param-line">
                    <label [for]="'borne-min-' + key">{{ 'libelle.astra.parametres-du-site.de' | texte }}</label>
                    <span class="astra-param-nombre"><input [id]="'borne-min-' + key" type="number" step="1" [value]="b.min" (input)="setField(key, 'min', +inputValue($event))" /> {{ p.unit }}</span>
                  </div>
                  <div class="astra-param-line">
                    <label [for]="'borne-max-' + key">{{ 'libelle.astra.parametres-du-site.a' | texte }}</label>
                    <span class="astra-param-nombre"><input [id]="'borne-max-' + key" type="number" step="1" [value]="b.max" (input)="setField(key, 'max', +inputValue($event))" /> {{ p.unit }}</span>
                  </div>
                  @if (!(b.min < b.max)) { <p class="astra-calcul-error" role="alert">{{ 'libelle.astra.parametres-du-site.le-minimum-doit-etre-inferieur-au-maximu' | texte }}</p> }
                  <small class="muted">{{ 'libelle.astra.parametres-du-site.dorigine-de' | texte: { min: $any(p.defaultValue).min, max: $any(p.defaultValue).max, unite: p.unit ?? '' } }}</small>
                }
                @case ('entier') {
                  <div class="astra-param-line">
                    <label [for]="'seuil-' + key">{{ 'libelle.astra.parametres-du-site.valeur' | texte }}</label>
                    <span class="astra-param-nombre"><input [id]="'seuil-' + key" type="number" [attr.step]="p.type === 'number' ? 'any' : 1" [attr.min]="p.min" [attr.max]="p.max" [value]="draft()[key]" (input)="setValue(key, +inputValue($event))" /> {{ p.unit }}</span>
                  </div>
                  @if (p.min !== null && p.min !== undefined) { <small class="muted">{{ 'libelle.astra.parametres-du-site.valeur-dorigine-2' | texte: { min: p.min, max: p.max ?? '', valeur: $any(p.defaultValue ?? ''), unite: p.unit ?? '' } }}</small> }
                }
                @default {
                  <div class="astra-param-line">
                    <label [for]="'vue-' + key">{{ 'libelle.astra.parametres-du-site.vue-douverture' | texte }}</label>
                    <select [id]="'vue-' + key" (change)="setField(key, 'vue', inputValue($event))">
                      @for (v of vues; track v.value) { <option [value]="v.value" [selected]="v.value === (calendar(key).vue ?? 'mois')">{{ v.label }}</option> }
                    </select>
                  </div>
                  <ul class="astra-param-elements" [attr.aria-label]="'libelle.astra.parametres-du-site.elements-affiches' | texte">
                    @for (e of calendar(key).elements ?? []; track e.id; let i = $index) {
                      <li><label><input type="checkbox" [checked]="e.affiche !== false" (change)="setElement(key, i, inputChecked($event))" /> {{ e.libelle }}</label></li>
                    }
                  </ul>
                }
              }

              @if (key !== navigationKey) {
              <div class="astra-calcul-actions">
                <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="save(key)">{{ 'libelle.commun.enregistrer' | texte }}</button>
                @if (changed(key)) {
                  <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="cancel(key)">{{ 'libelle.commun.annuler' | texte }}</button>
                }
                @if (info()?.key === key) { <small class="muted" role="status">{{ info()?.text }}</small> }
                @if (p.origin === 'administration') {
                  <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reset(key)">{{ 'libelle.astra.parametres-du-site.reprendre-la-valeur-dorigine' | texte }}</button>
                }
              </div>
              }
            </fieldset>
            </article>
          }
        }
              }
            }
            @if (c === 2 && limites().length) {
              <h3 class="astra-param-famille">{{ 'libelle.astra.parametres-du-site.limites-de-structure' | texte }}</h3>
              <p class="muted">{{ 'aide.limitesDeStructure' | texte }}</p>
              @for (l of limites(); track l.cle) {
                <article class="astra-calcul astra-param" [attr.aria-label]="l.label" [attr.data-limite]="l.cle">
                  <div class="astra-calcul-head">
                    <div>
                      <h4 class="astra-param-title">{{ l.label }}</h4>
                      <p class="muted">{{ l.raison }}</p>
                    </div>
                  </div>
                  <p class="astra-param-valeur"><strong>{{ 'libelle.astra.parametres-du-site.plage-bornes' | texte: { min: l.min, max: l.max } }}</strong> {{ l.unit }}</p>
                </article>
              }
            }
          </div>
        }
      </div>
    }
  `,
})
export class ParametresDuSiteSettings implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;
  /** Faux dans la section Réglages : le titre et la phrase d'entrée sont portés par la barre de titre de la page. */
  readonly intro = input(true);
  /** Émis après chaque enregistrement réussi (la page de la section relit sa bande de chiffres). */
  readonly saved = output<void>();
  private readonly api = inject(Api);
  /** Familles de l'onglet : celles du grand noyau, puis une par application autonome qui déclare des paramètres. */
  protected readonly familles = computed(() => [...PARAMETRES_DU_SITE, ...famillesDesApplications(Object.values(this.params()))]);
  protected readonly colonnes = [1, 2] as const;
  private readonly droits = inject(DroitsReglagesService);
  /** Faux quand le compte peut voir ce réglage sans le régler (famille d'une application autonome, par exemple). */
  protected peutRegler(key: string): boolean {
    const d = this.droits.droits();
    return !d || (d[familleDuReglage(key)] ?? d.parametres) === 'regler';
  }
  protected readonly navigationKey = NAVIGATION_PARAMETER;
  protected readonly navigation = resumeNavigation;
  protected readonly genre = genreDuReglage;
  protected readonly niveaux = NIVEAUX_DES_JAUGES;
  protected readonly paletteDe = paletteDe;
  protected readonly palette = PALETTE_DU_SITE;
  protected readonly famillesPalette = famillesDeLaPalette();
  protected readonly couleur = couleurDePalette;
  protected nomCourt(c: CouleurDePalette): string {
    return c.nom.replace(/^palette-/, '');
  }
  protected changees(p: Record<string, string>): number {
    return Object.keys(p ?? {}).length;
  }
  /** Retire la couleur réglée d'un jeton de la palette : il reprend sa couleur d'origine. */
  protected sansCouleur(key: string, nom: string) {
    this.draft.update((d) => {
      const reste = { ...((d[key] as Record<string, string>) ?? {}) };
      delete reste[nom];
      return { ...d, [key]: reste };
    });
  }
  private readonly seuils = inject(SeuilsService);
  private readonly chub = inject(ChubInterfaceService);
  protected readonly vues = VUES;
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<{ key: string; text: string } | null>(null);
  protected readonly params = signal<Record<string, EffectiveParameter>>({});
  protected readonly draft = signal<Record<string, unknown>>({});
  protected readonly jaugesInvalides = computed(() => {
    const v = this.draft()['seuil.jauges'] as { mid: number; high: number; near: number } | undefined;
    return v === undefined ? null : erreurDesJauges(v);
  });
  protected readonly sections = computed(() => (this.draft()['bpm.tableauDeBord'] as DashboardSection[] | undefined) ?? []);

  /** Limites de structure (lecture seule), lues avec les seuils. */
  protected readonly limites = signal<LimiteDeStructure[]>([]);

  ngOnInit() {
    void this.load();
    void this.seuils.load().then((r) => this.limites.set(r?.limites ?? []));
  }

  /** Relit les paramètres ; `keep` garde le brouillon des réglages non enregistrés (tous sauf celui qu'on vient d'écrire). */
  private async load(keep?: string) {
    try {
      const all = await this.api.adminParameters();
      const keys = new Set(PARAMETRES_DU_SITE.flatMap((f) => f.keys));
      const params = Object.fromEntries(all.filter((p) => keys.has(p.key) || p.key.startsWith('aa.')).map((p) => [p.key, p]));
      const before = this.draft();
      this.params.set(params);
      this.draft.set(Object.fromEntries(Object.entries(params).map(([k, p]) => [k, keep !== undefined && k !== keep && k in before ? before[k] : structuredClone(p.value)])));
      this.loaded.set(true);
    } catch (e) {
      this.error.set('Les paramètres n’ont pas pu être lus : ' + toApiError(e).message);
    }
  }

  protected titre(p: EffectiveParameter): string {
    return p.key === 'bpm.tableauDeBord' ? 'Sections du tableau de bord' : p.label;
  }

  protected description(p: EffectiveParameter): string {
    if (p.key.startsWith('calendrier.')) return descriptionLisible((p.value as CalendarConfig)?.description) || 'Calendrier du site.';
    return descriptionLisible(p.description);
  }

  protected calendar(key: string): CalendarConfig {
    return (this.draft()[key] as CalendarConfig) ?? {};
  }

  protected changed(key: string): boolean {
    return JSON.stringify(this.draft()[key]) !== JSON.stringify(this.params()[key]?.value);
  }

  protected setValue(key: string, value: unknown) {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected setChoice(key: string, p: EffectiveParameter, raw: string) {
    const val = p.type === 'integer' ? Number.parseInt(raw, 10) : raw;
    this.setValue(key, val);
  }

  protected isChoiceSelected(key: string, choice: string | number): boolean {
    return String(this.draft()[key]) === String(choice);
  }

  protected origineBooleen(p: EffectiveParameter): string {
    return p.defaultValue ? 'Oui' : 'Non';
  }

  protected setField(key: string, field: string, value: unknown) {
    this.draft.update((d) => ({ ...d, [key]: { ...(d[key] as object), [field]: value } }));
  }

  protected setAt(key: string, index: number, field: string, value: unknown) {
    this.draft.update((d) => ({ ...d, [key]: (d[key] as object[]).map((x, i) => (i === index ? { ...x, [field]: value } : x)) }));
  }

  protected setElement(key: string, index: number, affiche: boolean) {
    const cfg = this.calendar(key);
    this.setField(key, 'elements', (cfg.elements ?? []).map((e, i) => (i === index ? { ...e, affiche } : e)));
  }

  protected cancel(key: string) {
    this.setValue(key, structuredClone(this.params()[key]?.value));
  }

  private async run(key: string, work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
      // Les seuils servent à tout le site : on les relit aussitôt (couleur des jauges, épargne atteinte…).
      if (key.startsWith('seuil.') || key.startsWith('couleur.') || key.startsWith('borne.') || key.startsWith('defaut.')) await this.seuils.load();
      // L'interface active CHUB s'applique immédiatement à la porte d'entrée neutre `/forecast`.
      if (key.startsWith('chub.')) await this.chub.load();
      await this.load(key).catch(() => undefined);
      this.saved.emit();
    } catch (e) {
      // Un refus laisse la saisie à l'écran ; seules les valeurs enregistrées sont relues.
      await this.load('').catch(() => undefined);
      this.info.set(null);
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected save(key: string) {
    const p = this.params()[key];
    if (!p) return;
    if (!this.changed(key)) { this.info.set({ key, text: 'Aucun changement à enregistrer : modifie d’abord ce réglage.' }); return; }
    this.info.set({ key, text: 'Enregistré.' });
    void this.run(key, () => this.api.setParameter(key, { value: this.draft()[key], expectedRevision: p.revision }));
  }

  protected reset(key: string) {
    const p = this.params()[key];
    if (!p) return;
    void this.run(key, () => this.api.resetParameter(key, p.revision));
  }
}
