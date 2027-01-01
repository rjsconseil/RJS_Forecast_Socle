import { ChangeDetectionStrategy, Component, WritableSignal, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteCheckComponent,
  SuiteCommandComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteKpiStripComponent,
  SuiteMomentPipe,
  SuiteOpenDirective,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  SuiteSubmitComponent,
  SuiteTabsComponent,
  SuiteTimelineComponent,
  suiteState,
  suiteStateOptions,
  type SuiteKpi,
  type SuiteTabItem,
  type SuiteTimelineItem,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore } from '../tampon/exp.store';
import type { ExpDeploymentStatus, ExpInstallMode, ExpManifestRow } from '../tampon/exp.types';

type OngletInstall = 'manifestes' | 'deploiements' | 'controles';
type ExpYamlDiffKind = 'ctx' | 'add' | 'del';

interface ExpYamlDiffLine {
  readonly kind: ExpYamlDiffKind;
  readonly prefix: string;
  readonly text: string;
}

const OPTIONS_MODE_CLI: readonly ExpInstallMode[] = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'];

/** Comparateur pur ligne à ligne de deux révisions texte YAML (LCS sans aucun calcul métier). */
function calculerDiffLignesYaml(texteA: string, texteB: string): readonly ExpYamlDiffLine[] {
  const lignesA = texteA ? texteA.split(/\r?\n/) : [];
  const lignesB = texteB ? texteB.split(/\r?\n/) : [];
  const lenA = lignesA.length;
  const lenB = lignesB.length;

  if (lenA === 0 && lenB === 0) return [];

  if (lenA > 300 || lenB > 300) {
    const out: ExpYamlDiffLine[] = [];
    const borne = lenA > lenB ? lenA : lenB;
    for (let i = 0; i < borne; i += 1) {
      const a = lignesA[i];
      const b = lignesB[i];
      if (a === b && a !== undefined) {
        out.push({ kind: 'ctx', prefix: ' ', text: a });
      } else {
        if (a !== undefined) out.push({ kind: 'del', prefix: '-', text: a });
        if (b !== undefined) out.push({ kind: 'add', prefix: '+', text: b });
      }
    }
    return out;
  }

  const dp: number[][] = Array.from({ length: lenA + 1 }, () => new Array<number>(lenB + 1).fill(0));
  for (let i = lenA - 1; i >= 0; i -= 1) {
    for (let j = lenB - 1; j >= 0; j -= 1) {
      if (lignesA[i] === lignesB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const resultat: ExpYamlDiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < lenA && j < lenB) {
    if (lignesA[i] === lignesB[j]) {
      resultat.push({ kind: 'ctx', prefix: ' ', text: lignesA[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      resultat.push({ kind: 'del', prefix: '-', text: lignesA[i] });
      i += 1;
    } else {
      resultat.push({ kind: 'add', prefix: '+', text: lignesB[j] });
      j += 1;
    }
  }
  while (i < lenA) {
    resultat.push({ kind: 'del', prefix: '-', text: lignesA[i] });
    i += 1;
  }
  while (j < lenB) {
    resultat.push({ kind: 'add', prefix: '+', text: lignesB[j] });
    j += 1;
  }
  return resultat;
}

/** Vue `/exploitation/installation` (OUT-MNT-01) : éditeur/validateur YAML, diff visuel, assistant CLI M1–M6 & contrôles. */
@Component({
  selector: 'exp-installation-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    SuiteBadgeComponent,
    SuiteCheckComponent,
    SuiteCommandComponent,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteKpiStripComponent,
    SuiteMomentPipe,
    SuiteOpenDirective,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteStatePipe,
    SuiteSubmitComponent,
    SuiteTabsComponent,
    SuiteTimelineComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        @if (store.brouillonYamlCapacite()) {
          <section class="suite-alert" [attr.aria-label]="'libelle.exp.v2.mnt.cap-brouillon-charger' | texte">
            <p>{{ 'libelle.exp.v2.mnt.cap-brouillon-msg' | texte }}</p>
            <div class="suite-actions">
              <button type="button" class="suite-btn suite-btn-primary" (click)="chargerBrouillonCapacite()">
                {{ 'libelle.exp.v2.mnt.cap-brouillon-charger' | texte }}
              </button>
              <button type="button" class="suite-btn" (click)="ignorerBrouillonCapacite()">
                {{ 'libelle.exp.v2.mnt.cap-brouillon-ignorer' | texte }}
              </button>
            </div>
          </section>
        }

        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button
            type="button"
            class="suite-btn suite-btn-primary"
            [disabled]="store.actionEnCours() || !store.instanceId()"
            (click)="store.executerControleLocal()"
          >
            {{ 'libelle.exp.inst.executer-local' | texte }}
          </button>
          <button
            type="button"
            class="suite-btn"
            [disabled]="store.actionEnCours() || !store.instanceId()"
            (click)="tiroir.set('deploiement')"
          >
            {{ 'libelle.exp.inst.enregistrer-deploiement' | texte }}
          </button>
          <button type="button" class="suite-btn" [disabled]="store.manifestes().length === 0" (click)="tiroir.set('diff')">
            {{ 'libelle.exp.v2.mnt.diff-ouvrir' | texte }}
          </button>
          <button type="button" class="suite-btn" (click)="tiroir.set('cli')">
            {{ 'libelle.exp.v2.mnt.cli-ouvrir' | texte }}
          </button>
        </ng-container>

        <rjs-suite-tabs [tabs]="onglets" [(active)]="onglet" />

        @if (onglet() === 'manifestes') {
          <div class="suite-grid-2">
            <rjs-suite-panel [title]="'libelle.exp.inst.editeur-titre' | texte">
              <ng-container panelActions>
                @if (manifesteSelectionne(); as sel) {
                  <rjs-suite-badge
                    [label]="sel.validationOk ? ('libelle.exp.inst.manifeste-valide' | texte) : ('libelle.exp.inst.manifeste-invalide' | texte)"
                    [tone]="sel.validationOk ? 'ok' : 'danger'"
                  />
                }
              </ng-container>

              <div class="suite-form">
                <rjs-suite-field name="exp-yaml-version" [label]="'libelle.exp.inst.version-label' | texte" [(value)]="yamlVersion" />
                <rjs-suite-field name="exp-yaml-content" kind="code" [label]="'libelle.exp.inst.yaml-label' | texte" [(value)]="yamlContent" />

                @if (manifesteSelectionne()?.validationErrors?.length) {
                  <ul class="suite-issues" role="alert">
                    @for (err of manifesteSelectionne()!.validationErrors; track $index) {
                      <li>{{ err }}</li>
                    }
                  </ul>
                }

                <div class="suite-actions">
                  <button
                    type="button"
                    class="suite-btn suite-btn-primary"
                    [disabled]="store.actionEnCours() || !store.instanceId() || !yamlVersion().trim() || !yamlContent().trim()"
                    (click)="enregistrerNouveauManifeste()"
                  >
                    {{ 'libelle.exp.inst.enregistrer-manifeste' | texte }}
                  </button>
                  @if (manifesteSelectionne(); as sel) {
                    <button
                      type="button"
                      class="suite-btn suite-btn-ok"
                      [disabled]="store.actionEnCours() || !yamlContent().trim()"
                      (click)="revaliderManifeste(sel)"
                    >
                      {{ 'libelle.exp.inst.valider-manifeste' | texte }}
                    </button>
                  }
                </div>
              </div>
            </rjs-suite-panel>

            <rjs-suite-panel [title]="'libelle.exp.inst.manifestes-historique' | texte">
              @if (store.manifestes().length === 0) {
                <p class="suite-muted">{{ 'libelle.exp.inst.aucun-manifeste' | texte }}</p>
              } @else {
                @for (m of store.manifestes(); track m.id) {
                  <div class="suite-row" (suiteOpen)="chargerManifeste(m)">
                    <div>
                      <span class="suite-code">{{ m.versionLabel }}</span>
                      <div class="suite-muted">{{ m.validatedAt | suiteMoment }}</div>
                    </div>
                    <rjs-suite-badge
                      [label]="m.validationOk ? ('libelle.exp.inst.manifeste-valide' | texte) : ('libelle.exp.inst.manifeste-invalide' | texte)"
                      [tone]="m.validationOk ? 'ok' : 'danger'"
                    />
                  </div>
                }
              }
            </rjs-suite-panel>
          </div>
        }

        @if (onglet() === 'deploiements') {
          <rjs-suite-panel [title]="'libelle.exp.inst.onglet-deploiements' | texte">
            @if (store.deploiements().length === 0) {
              <p class="suite-muted">{{ 'libelle.exp.inst.aucun-deploiement' | texte }}</p>
            } @else {
              <div class="suite-table-wrap">
                <table class="suite-table">
                  <thead>
                    <tr>
                      <th>{{ 'libelle.exp.inst.dep-col-date' | texte }}</th>
                      <th>{{ 'libelle.exp.inst.dep-col-ref' | texte }}</th>
                      <th>{{ 'libelle.exp.inst.dep-col-options' | texte }}</th>
                      <th>{{ 'libelle.commun.statut' | texte }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (d of store.deploiements(); track d.id) {
                      <tr>
                        <td>{{ d.startedAt | suiteMoment }}</td>
                        <td>
                          <strong>{{ d.targetRef }}</strong>
                          <div class="suite-muted">{{ d.source | suiteState: etats.source }} · {{ d.commitSha || '—' }}</div>
                        </td>
                        <td>
                          <div class="suite-actions">
                            @if (d.dryRun) {
                              <rjs-suite-badge [label]="'libelle.exp.inst.dep-dryrun' | texte" tone="info" />
                            }
                            @if (d.dbMigrated) {
                              <rjs-suite-badge [label]="'libelle.exp.inst.dep-db' | texte" tone="accent" />
                            }
                          </div>
                        </td>
                        <td><rjs-suite-state [of]="etats.deploiement" [value]="d.status" /></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </rjs-suite-panel>
        }

        @if (onglet() === 'controles') {
          <rjs-suite-panel [title]="'libelle.exp.inst.onglet-controles' | texte">
            <rjs-suite-timeline
              [items]="timelineControles()"
              [emptyText]="'libelle.exp.inst.aucun-controle' | texte"
            />
          </rjs-suite-panel>
        }
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="tiroir() === 'deploiement'"
        [title]="'libelle.exp.inst.enregistrer-deploiement' | texte"
        [error]="store.erreur()"
        (closed)="tiroir.set(null)"
      >
        <div class="suite-form">
          <rjs-suite-field name="exp-dep-source" [label]="'libelle.exp.inst.dep-source' | texte" [options]="optionsSource" [(value)]="depSource" />
          <rjs-suite-field name="exp-dep-ref" [label]="'libelle.exp.inst.dep-ref' | texte" [(value)]="depRef" />
          <rjs-suite-field name="exp-dep-sha" [label]="'libelle.exp.inst.dep-sha' | texte" [(value)]="depSha" />
          <rjs-suite-field name="exp-dep-status" [label]="'libelle.commun.statut' | texte" [options]="optionsDepStatut" [(value)]="depStatus" />
          <rjs-suite-check [label]="'libelle.exp.inst.dep-dryrun' | texte" [(checked)]="depDryRun" />
          <rjs-suite-check [label]="'libelle.exp.inst.dep-db' | texte" [(checked)]="depDbMigrated" />
          <rjs-suite-field name="exp-dep-summary" kind="longtext" [label]="'libelle.exp.inst.dep-resume' | texte" [(value)]="depSummary" />
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="store.actionEnCours() || !depRef().trim()"
          (save)="soumettreDeploiement()"
          (cancelled)="tiroir.set(null)"
        />
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="tiroir() === 'diff'"
        [title]="'libelle.exp.v2.mnt.diff-titre' | texte"
        (closed)="tiroir.set(null)"
      >
        <div class="suite-form">
          @if (store.manifestes().length < 2) {
            <p class="suite-alert suite-alert-warn">{{ 'libelle.exp.v2.mnt.diff-besoin-deux' | texte }}</p>
          }

          <div class="suite-grid-2">
            <rjs-suite-field name="exp-diff-rev-a" [label]="'libelle.exp.v2.mnt.diff-rev-a' | texte" [options]="revisions()" [(value)]="diffRevAId" />
            <rjs-suite-field name="exp-diff-rev-b" [label]="'libelle.exp.v2.mnt.diff-rev-b' | texte" [options]="revisions()" [(value)]="diffRevBId" />
          </div>

          <p class="suite-muted">
            {{ 'libelle.exp.v2.mnt.diff-resume' | texte: { ajouts: diffCompteurs().ajouts, retraits: diffCompteurs().retraits, communes: diffCompteurs().communes } }}
          </p>

          @if (diffIdentiques()) {
            <p class="suite-muted">{{ 'libelle.exp.v2.mnt.diff-identiques' | texte }}</p>
          }

          <div class="diff">
            @for (ligne of lignesDiff(); track $index) {
              <div class="diff-line" [attr.data-kind]="ligne.kind"><code>{{ ligne.prefix }} {{ ligne.text }}</code></div>
            }
          </div>
        </div>
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="tiroir() === 'cli'"
        [title]="'libelle.exp.v2.mnt.cli-titre' | texte"
        (closed)="tiroir.set(null)"
      >
        <div class="suite-form">
          <p class="suite-muted">
            {{ 'libelle.exp.v2.mnt.cli-contexte' | texte: { code: instanceCodeCli(), version: versionCli(), mode: cliMode() } }}
          </p>

          <rjs-suite-field name="exp-cli-mode" [label]="'libelle.exp.v2.mnt.cli-mode-label' | texte" [options]="optionsModeCli" [(value)]="cliMode" />
          <rjs-suite-command [label]="'libelle.exp.v2.mnt.cli-setup-label' | texte" [text]="commandesCli().setup" />
          <rjs-suite-command [label]="titreDuMode()" [text]="commandesCli().modeSpecifique" />
          <rjs-suite-command [label]="'libelle.exp.v2.mnt.cli-ansible-label' | texte" [text]="commandesCli().ansible" />
          <rjs-suite-command [label]="'libelle.exp.v2.mnt.cli-helm-label' | texte" [text]="commandesCli().helm" />
        </div>
      </rjs-suite-drawer>
    </div>
  `,
  styles: `
    .diff {
      overflow: hidden;
      border: var(--trait-1) solid var(--bpm-line);
      border-radius: var(--a-radius-sm);
      font-family: var(--font-mono);
      font-size: var(--fs-xs);
    }
    .diff-line {
      padding: var(--ecart-4) var(--ecart-10);
      border-bottom: var(--trait-1) solid var(--bpm-line);
      white-space: pre-wrap;
      word-break: break-word;
    }
    .diff-line:last-child { border-bottom: 0; }
    .diff-line[data-kind='add'] { background: var(--status-success-surface); color: var(--status-success); }
    .diff-line[data-kind='del'] { background: var(--status-danger-surface); color: var(--status-danger); }
  `,
})
export class ExpInstallationPage {
  protected readonly store = inject(ExpStore);

  protected readonly etats = EXP_ETATS;
  protected readonly optionsSource = suiteStateOptions(EXP_ETATS.source);
  protected readonly optionsDepStatut = suiteStateOptions(EXP_ETATS.deploiement);
  protected readonly optionsModeCli = OPTIONS_MODE_CLI;

  protected readonly onglets: readonly SuiteTabItem<OngletInstall>[] = [
    { id: 'manifestes', key: 'libelle.exp.inst.onglet-manifestes' },
    { id: 'deploiements', key: 'libelle.exp.inst.onglet-deploiements' },
    { id: 'controles', key: 'libelle.exp.inst.onglet-controles' },
  ];
  protected readonly onglet = signal<OngletInstall>('manifestes');
  protected readonly manifesteActifId = signal<string | null>(null);
  protected readonly yamlVersion = signal('v1.3.0-custom');
  protected readonly yamlContent = signal('');

  /** Le tiroir ouvert : un seul à la fois. */
  protected readonly tiroir = signal<'deploiement' | 'diff' | 'cli' | null>(null);

  protected readonly depSource = signal<'github' | 'local'>('github');
  protected readonly depRef = signal('v1.3.0');
  protected readonly depSha = signal('');
  protected readonly depStatus = signal<ExpDeploymentStatus>('reussi');
  protected readonly depDryRun = signal(false);
  protected readonly depDbMigrated = signal(false);
  protected readonly depSummary = signal('');

  // Comparer deux révisions : la plus récente et la précédente, tant qu'on n'en choisit pas d'autres.
  protected readonly revisions = computed(() => this.store.manifestes().map((m) => ({ value: m.id, label: m.versionLabel })));
  protected readonly diffRevAId = this.revisionChoisie((liste) => liste[1] ?? liste[0]);
  protected readonly diffRevBId = this.revisionChoisie((liste) => liste[0]);

  // Commandes d'installation : le mode de l'instance choisie, tant qu'on n'en choisit pas un autre.
  protected readonly cliMode = linkedSignal<ExpInstallMode>(() => this.store.instanceCourante()?.installMode ?? 'M3');
  protected readonly versionCli = computed(() => this.manifesteSelectionne()?.versionLabel ?? 'v1.3.0');

  protected readonly manifesteSelectionne = computed<ExpManifestRow | null>(() => {
    const id = this.manifesteActifId();
    const list = this.store.manifestes();
    return (id ? list.find((m) => m.id === id) : list[0]) ?? null;
  });

  protected readonly lignesDiff = computed<readonly ExpYamlDiffLine[]>(() => {
    const list = this.store.manifestes();
    const revA = list.find((m) => m.id === this.diffRevAId());
    const revB = list.find((m) => m.id === this.diffRevBId());
    return calculerDiffLignesYaml(revA?.yamlContent ?? '', revB?.yamlContent ?? '');
  });

  protected readonly diffCompteurs = computed(() => {
    const lignes = this.lignesDiff();
    return {
      ajouts: lignes.filter((l) => l.kind === 'add').length,
      retraits: lignes.filter((l) => l.kind === 'del').length,
      communes: lignes.filter((l) => l.kind === 'ctx').length,
    };
  });

  protected readonly diffIdentiques = computed(() => {
    const c = this.diffCompteurs();
    return c.ajouts === 0 && c.retraits === 0;
  });

  protected readonly instanceCodeCli = computed(() => this.store.instanceCourante()?.code ?? 'MAC-LOCAL');

  protected readonly titreDuMode = computed(() => texteDuSite('libelle.exp.v2.mnt.cli-mode-cmd', { mode: this.cliMode() }));

  protected readonly commandesCli = computed(() => {
    const code = this.instanceCodeCli();
    const slug = code.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const ref = this.manifesteSelectionne()?.versionLabel || this.store.instanceCourante()?.appVersion || 'v1.3.0';
    const mode = this.cliMode();

    const setup = [
      `npm run instance:setup -- --valider forecast-instance.yaml`,
      `npm run instance:setup -- --plan forecast-instance.yaml`,
      `npm run instance:setup -- --generer forecast-instance.yaml --sortie .livraison/instance-${slug}`,
    ].join('\n');

    const ansible = `ansible-playbook -i deploy/ansible/inventory.example.ini deploy/ansible/playbook.yml -e instance_code=${code} -e target_ref=${ref}`;
    const helm = `helm upgrade --install rjs-forecast-${slug} deploy/helm/rjs-forecast --namespace rjs-forecast --create-namespace --set instance.code=${code} --set image.tag=${ref}`;

    let modeSpecifique = setup;
    if (mode === 'M1') {
      modeSpecifique = `npm run base:mettre-a-jour && npm start`;
    } else if (mode === 'M2') {
      modeSpecifique = `npm run mac:automatismes -- --installer && npm run mac:automatismes -- --verifier`;
    } else if (mode === 'M3') {
      modeSpecifique = `npm run instance:setup -- --generer forecast-instance.yaml --sortie .livraison/instance-${slug} && sudo systemctl daemon-reload && sudo systemctl restart rjs-forecast-site`;
    } else if (mode === 'M4') {
      modeSpecifique = `docker compose -f deploy/docker-compose.prod.yml -f .livraison/instance-${slug}/docker-compose.override.yml --env-file deploy/.env.prod up -d`;
    } else if (mode === 'M5') {
      modeSpecifique = ansible;
    } else if (mode === 'M6') {
      modeSpecifique = helm;
    }

    return { setup, modeSpecifique, ansible, helm };
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const controle = suiteState(EXP_ETATS.controle, this.store.controles()[0]?.status);
    return [
      { id: 'manifeste', label: texteDuSite('libelle.exp.v2.mnt.inst-kpi-manifeste'), value: this.manifesteSelectionne()?.versionLabel ?? '—' },
      { id: 'revisions', label: texteDuSite('libelle.exp.v2.mnt.inst-kpi-revisions'), value: this.store.manifestes().length },
      { id: 'deploiement', label: texteDuSite('libelle.exp.v2.mnt.inst-kpi-deploiement'), value: this.store.deploiements()[0]?.targetRef ?? '—' },
      {
        id: 'controle',
        label: texteDuSite('libelle.exp.v2.mnt.inst-kpi-controle'),
        value: controle.label,
        tone: controle.tone,
      },
    ];
  });

  protected readonly timelineControles = computed<SuiteTimelineItem[]>(() =>
    this.store.controles().map((c) => {
      const { label, tone } = suiteState(EXP_ETATS.controle, c.status);
      return {
        id: c.id,
        at: c.checkedAt,
        title: c.summary,
        detail: texteDuSite('libelle.exp.inst.controle-score', { ok: c.passedCount, ko: c.failedCount }),
        badge: `${suiteState(EXP_ETATS.natureControle, c.checkType).label} · ${label}`,
        tone,
      };
    }),
  );

  constructor() {
    // Le manifeste ouvert suit l'instance choisie ; une saisie en cours sur la même instance n'est pas remplacée.
    let instanceDuManifeste: string | null = null;
    effect(() => {
      const instanceId = this.store.instanceId();
      const premier = this.store.manifestes().find((m) => m.instanceId === instanceId);
      if (!premier || instanceDuManifeste === instanceId) return;
      instanceDuManifeste = instanceId;
      untracked(() => {
        this.manifesteActifId.set(premier.id);
        this.yamlVersion.set(premier.versionLabel);
        this.yamlContent.set(premier.yamlContent);
      });
    });
  }

  /** La révision choisie pour la comparaison ; quand la liste change, elle reste si elle existe encore. */
  private revisionChoisie(parDefaut: (liste: readonly ExpManifestRow[]) => ExpManifestRow | undefined): WritableSignal<string> {
    return linkedSignal<readonly ExpManifestRow[], string>({
      source: this.store.manifestes,
      computation: (liste, avant) => (liste.some((m) => m.id === avant?.value) ? avant?.value : parDefaut(liste)?.id) ?? '',
    });
  }

  protected chargerBrouillonCapacite(): void {
    const brouillon = this.store.brouillonYamlCapacite();
    if (!brouillon) return;
    this.onglet.set('manifestes');
    this.yamlContent.set(brouillon);
    this.store.definirBrouillonYamlCapacite(null);
    this.store.notifier({ text: texteDuSite('libelle.exp.v2.mnt.cap-brouillon-charge') });
  }

  protected ignorerBrouillonCapacite(): void {
    this.store.definirBrouillonYamlCapacite(null);
  }

  protected chargerManifeste(m: ExpManifestRow): void {
    this.manifesteActifId.set(m.id);
    this.yamlVersion.set(m.versionLabel);
    this.yamlContent.set(m.yamlContent);
  }

  protected async enregistrerNouveauManifeste(): Promise<void> {
    const iid = this.store.instanceId();
    if (!iid) return;
    const saved = await this.store.enregistrerManifeste({
      instanceId: iid,
      versionLabel: this.yamlVersion().trim(),
      yamlContent: this.yamlContent(),
    });
    if (saved) this.manifesteActifId.set(saved.id);
  }

  protected async revaliderManifeste(m: ExpManifestRow): Promise<void> {
    const updated = await this.store.validerManifeste(m.id, m.revision, this.yamlContent());
    if (updated) this.manifesteActifId.set(updated.id);
  }

  protected async soumettreDeploiement(): Promise<void> {
    const iid = this.store.instanceId();
    if (!iid) return;
    const ok = await this.store.enregistrerDeploiement({
      instanceId: iid,
      source: this.depSource(),
      targetRef: this.depRef().trim(),
      commitSha: this.depSha().trim(),
      dryRun: this.depDryRun(),
      dbMigrated: this.depDbMigrated(),
      status: this.depStatus(),
      summary: this.depSummary().trim(),
    });
    if (ok) {
      this.tiroir.set(null);
      this.onglet.set('deploiements');
    }
  }
}
