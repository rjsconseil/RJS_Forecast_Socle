import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteCopyComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteKpiStripComponent,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  suiteState,
  suiteStateOptions,
  type SuiteKpi,
} from '../../suite-cadre';
import { traduireErreurTampon } from '../../platform/tampon';
import { PROGRAMME_ETATS } from '../programme.etats';
import { EquipeAcces, type Equipe, type MembreEquipe, type RoleEquipe } from '../tampon/equipe.acces';
import { ProgrammeStore } from '../tampon/programme.store';

/** Outil « Équipe » : qui travaille dans cet espace, avec quel rôle. Tous partagent projets, budgets, cycles et tickets. */
@Component({
  selector: 'programme-equipe-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    SuiteBadgeComponent,
    SuiteCopyComponent,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteKpiStripComponent,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteSubmitComponent,
  ],
  template: `
    <div class="astra-page">
      @if (equipe(); as e) {
        <rjs-suite-phase step="etat">
          <rjs-suite-kpi-strip [items]="kpis()" />
        </rjs-suite-phase>

        <rjs-suite-phase step="agir">
          @if (e.pilote) {
            <button phaseActions type="button" class="suite-btn suite-btn-primary" (click)="ouvrirInvitation()">{{ 'libelle.programme.equipe.inviter' | texte }}</button>
          }
          <rjs-suite-panel accent [title]="e.nom">
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.astra.controle-ecrans.nom' | texte }}</th>
                    <th>{{ 'libelle.site.budget-test.role' | texte }}</th>
                    <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                    @if (e.pilote) {
                      <th>{{ 'libelle.famille.champ.code-invitation' | texte }}</th>
                      <th>{{ 'libelle.programme.col.actions' | texte }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (m of e.membres; track m.id) {
                    <tr>
                      <td>
                        <span class="suite-actions">
                          <strong>{{ m.nom }}</strong>
                          @if (m.moi) { <rjs-suite-badge [label]="'libelle.programme.equipe.toi' | texte" tone="info" /> }
                        </span>
                      </td>
                      <td><rjs-suite-state [of]="etats.roleEquipe" [value]="m.role" /></td>
                      <td><rjs-suite-state [of]="etats.presence" [value]="m.statut" /></td>
                      @if (e.pilote) {
                        <td>
                          @if (m.codeInvitation; as code) {
                            <span class="suite-actions"><span class="suite-code">{{ code }}</span><rjs-suite-copy [text]="code" /></span>
                          } @else {
                            <span class="suite-muted">—</span>
                          }
                        </td>
                        <td>
                          <span class="suite-actions">
                            @if (m.statut === 'retire') {
                              <button type="button" class="suite-btn" [disabled]="occupe()" (click)="reinviter(m)">{{ 'libelle.programme.equipe.reinviter' | texte }}</button>
                            } @else {
                              <button type="button" class="suite-btn" (click)="ouvrirMembre(m)">{{ 'libelle.commun.modifier' | texte }}</button>
                            }
                          </span>
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </rjs-suite-panel>
          <rjs-suite-panel [title]="'libelle.programme.equipe.roles' | texte">
            @for (r of roles; track r.value) {
              <div class="suite-row">
                <rjs-suite-state [of]="etats.roleEquipe" [value]="r.value" />
                <span class="suite-muted">{{ aides[r.value] | texte }}</span>
              </div>
            }
          </rjs-suite-panel>
        </rjs-suite-phase>
      } @else if (lue()) {
        <rjs-suite-phase step="agir">
          <rjs-suite-panel accent [title]="'libelle.programme.equipe.ouvrir' | texte">
            <div class="suite-form">
              <p class="suite-muted">{{ 'libelle.programme.equipe.ouvrir-aide' | texte }}</p>
              <rjs-suite-field name="equipe-nom" [maxlength]="80" [label]="'libelle.programme.equipe.nom' | texte" [(value)]="nomEquipe" />
              <rjs-suite-field name="equipe-moi" [maxlength]="80" [label]="'libelle.programme.equipe.ton-nom' | texte" [(value)]="monNom" />
              <button type="button" class="suite-btn suite-btn-primary" [disabled]="occupe() || !nomEquipe().trim() || !monNom().trim()" (click)="ouvrir()">
                {{ 'libelle.programme.equipe.ouvrir' | texte }}
              </button>
            </div>
          </rjs-suite-panel>
          <rjs-suite-panel [title]="'libelle.programme.equipe.rejoindre' | texte">
            <div class="suite-form">
              <p class="suite-muted">{{ 'libelle.programme.equipe.rejoindre-aide' | texte }}</p>
              <rjs-suite-field name="equipe-code" [maxlength]="20" [label]="'libelle.famille.champ.code-invitation' | texte" [(value)]="code" />
              <button type="button" class="suite-btn" [disabled]="occupe() || !code().trim()" (click)="rejoindre()">{{ 'libelle.famille.action.rejoindre' | texte }}</button>
            </div>
          </rjs-suite-panel>
        </rjs-suite-phase>
      }
      @if (erreur() && !tiroir()) {
        <p class="suite-alert suite-alert-error" role="alert">{{ erreur() }}</p>
      }

      <rjs-suite-drawer
        [open]="tiroir() !== null"
        [title]="(membre() ? 'libelle.programme.equipe.modifier' : 'libelle.programme.equipe.inviter') | texte"
        [subtitle]="membre()?.nom ?? ''"
        [error]="erreur()"
        (closed)="tiroir.set(null)"
      >
        <div class="suite-form">
          <rjs-suite-field name="membre-nom" [maxlength]="80" [label]="'libelle.astra.controle-ecrans.nom' | texte" [(value)]="nom" />
          <rjs-suite-field name="membre-role" [label]="'libelle.site.budget-test.role' | texte" [options]="roles" [help]="aides[role()] | texte" [(value)]="role" />
          @if (!membre()) {
            <p class="suite-muted">{{ 'libelle.programme.equipe.inviter-aide' | texte }}</p>
          }
        </div>
        <ng-container drawerActions>
          <rjs-suite-submit [disabled]="occupe() || !nom().trim()" (save)="enregistrer()" (cancelled)="tiroir.set(null)" />
          @if (membre(); as m) {
            @if (!m.moi) {
              <button type="button" class="suite-btn suite-btn-danger" [disabled]="occupe()" (click)="retirer(m)">{{ 'libelle.programme.equipe.retirer' | texte }}</button>
            }
          }
        </ng-container>
      </rjs-suite-drawer>
    </div>
  `,
})
export class ProgrammeEquipePage implements OnInit {
  private readonly acces = inject(EquipeAcces);
  private readonly store = inject(ProgrammeStore);
  protected readonly etats = PROGRAMME_ETATS;
  protected readonly roles = suiteStateOptions(PROGRAMME_ETATS.roleEquipe);
  protected readonly aides: Record<RoleEquipe, string> = {
    parent_pilote: 'libelle.programme.equipe.role.pilote-aide',
    co_pilote: 'libelle.programme.equipe.role.co-pilote-aide',
    membre_contributeur: 'libelle.programme.equipe.role.contributeur-aide',
    observateur: 'libelle.programme.equipe.role.observateur-aide',
  };

  protected readonly equipe = signal<Equipe | null>(null);
  /** Vrai une fois l'équipe lue : avant, on ne propose pas d'en ouvrir une. */
  protected readonly lue = signal(false);
  protected readonly occupe = signal(false);
  protected readonly erreur = signal<string | null>(null);

  protected readonly nomEquipe = signal('');
  protected readonly monNom = signal('');
  protected readonly code = signal('');

  /** Ce que le tiroir modifie : un membre, ou une nouvelle invitation. */
  protected readonly tiroir = signal<MembreEquipe | 'invitation' | null>(null);
  protected readonly membre = computed(() => {
    const t = this.tiroir();
    return t === 'invitation' ? null : t;
  });
  protected readonly nom = signal('');
  protected readonly role = signal<RoleEquipe>('membre_contributeur');

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const membres = this.equipe()?.membres ?? [];
    const moi = membres.find((m) => m.moi);
    const invites = membres.filter((m) => m.statut === 'invite').length;
    return [
      { id: 'membres', label: texteDuSite('libelle.programme.equipe.membres'), value: membres.filter((m) => m.statut === 'actif').length, tone: 'info' },
      { id: 'invites', label: texteDuSite('libelle.programme.equipe.invitations'), value: invites, tone: invites ? 'warn' : 'neutral' },
      { id: 'role', label: texteDuSite('libelle.programme.equipe.mon-role'), value: moi ? suiteState(PROGRAMME_ETATS.roleEquipe, moi.role).label : '—', tone: 'accent' },
    ];
  });

  ngOnInit(): void {
    void this.faire(() => Promise.resolve());
  }

  /** Un geste, puis la relecture de l'équipe ; un refus se dit sur place et rend `false`. */
  private async faire(geste: () => Promise<unknown>, message?: string): Promise<boolean> {
    this.erreur.set(null);
    this.occupe.set(true);
    try {
      await geste();
      this.equipe.set(await this.acces.lire());
      this.lue.set(true);
      if (message) this.store.notifier({ text: texteDuSite(message) });
      return true;
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return false;
    } finally {
      this.occupe.set(false);
    }
  }

  /** Ouvrir ou rejoindre une équipe change l'espace de travail : tout le programme se relit. */
  protected async ouvrir(): Promise<void> {
    if (await this.faire(() => this.acces.ouvrir(this.nomEquipe().trim(), this.monNom().trim()), 'libelle.programme.equipe.ouverte')) await this.store.chargerTout();
  }

  protected async rejoindre(): Promise<void> {
    if (await this.faire(() => this.acces.rejoindre(this.code().trim().toUpperCase()), 'libelle.programme.equipe.rejointe')) await this.store.chargerTout();
  }

  protected ouvrirInvitation(): void {
    this.nom.set('');
    this.role.set('membre_contributeur');
    this.tiroir.set('invitation');
  }

  protected ouvrirMembre(m: MembreEquipe): void {
    this.nom.set(m.nom);
    this.role.set(m.role);
    this.tiroir.set(m);
  }

  protected async enregistrer(): Promise<void> {
    const m = this.membre();
    const [nom, role] = [this.nom().trim(), this.role()];
    const fait = m
      ? await this.faire(() => this.acces.modifier(m, { ...(nom === m.nom ? {} : { nom }), ...(role === m.role ? {} : { role }) }), 'libelle.programme.equipe.modifie')
      : await this.faire(() => this.acces.inviter(nom, role), 'libelle.programme.equipe.invitation-prete');
    if (fait) this.tiroir.set(null);
  }

  protected async retirer(m: MembreEquipe): Promise<void> {
    if (await this.faire(() => this.acces.modifier(m, { statut: 'retire' }), 'libelle.programme.equipe.retire')) this.tiroir.set(null);
  }

  protected async reinviter(m: MembreEquipe): Promise<void> {
    await this.faire(() => this.acces.modifier(m, { statut: 'invite' }), 'libelle.programme.equipe.invitation-prete');
  }
}
