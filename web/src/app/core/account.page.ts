import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { toApiError } from './api-error';
import { RecetteContext } from './api.service';
import { AuthSession, type TotpSetupResult } from './auth-session';
import { PreferencesDuProfil } from './preferences-du-profil';
import { choisirLangue, langueActive, type LangueDuSite, TextePipe } from './textes';
import { inputValue } from '../shared/dom-events';

/**
 * Mon compte : l'adresse e-mail et le mot de passe du profil actif. Sur le poste (mode local), c'est ainsi qu'un profil
 * existant reçoit ses identifiants avant que la connexion soit exigée ; ensuite, on y change d'identifiants (le mot de
 * passe actuel est demandé) ou on se déconnecte partout.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'rjs-account-page',
  imports: [TextePipe, FormsModule, PreferencesDuProfil],
  template: `
    <main class="account-page">
      <section class="account-card" aria-labelledby="account-title">
        <h1 id="account-title">{{ 'libelle.site.account.mon-compte' | texte }}</h1>
        @if (!context.userId()) {
          <p class="account-lead">{{ 'libelle.site.account.choisissez-dabord-votre-profil' | texte }}</p>
        } @else {
          <p class="account-lead">
            @if (auth.status()?.account; as a) { {{ 'libelle.site.account.profil-protege-par-ladresse' | texte }} <strong>{{ a.email }}</strong>@if (a.role === 'admin') { {{ 'libelle.site.account.administrateur' | texte }} }. }
            @else { {{ 'libelle.site.account.ce-profil-na-pas-encore-didentifiants-do' | texte }} }
          </p>
          <form (ngSubmit)="save()" #f="ngForm">
            <label>{{ 'libelle.commun.adresse-e-mail' | texte }}
              <input name="email" type="email" [(ngModel)]="email" required autocomplete="email" />
            </label>
            @if (auth.status()?.account) {
              <label>{{ 'libelle.site.account.mot-de-passe-actuel' | texte }}
                <input name="currentPassword" type="password" [(ngModel)]="currentPassword" required autocomplete="current-password" />
              </label>
            }
            <label>{{ auth.status()?.account ? 'Nouveau mot de passe' : 'Mot de passe' }}
              <input name="password" type="password" [(ngModel)]="password" required minlength="10" autocomplete="new-password" />
              <small>{{ 'libelle.site.account.au-moins-10-caracteres-il-nest-jamais-en' | texte }}</small>
            </label>
            @if (message()) { <p class="account-ok" role="status">{{ message() }}</p> }
            @if (error()) { <p class="account-error" role="alert">{{ error() }}</p> }
            <button class="btn btn-primary" type="submit" [disabled]="busy() || f.invalid">{{ 'libelle.site.account.enregistrer-mes-identifiants' | texte }}</button>
          </form>
          @if (auth.status()?.account) {
            <button class="btn btn-secondary" type="button" (click)="logoutEverywhere()" [disabled]="busy()">{{ 'libelle.site.account.se-deconnecter-partout' | texte }}</button>
          }
        }
      </section>
      @if (auth.status()?.account; as acct) {
        <section class="account-card" aria-labelledby="account-totp-title">
          <h2 id="account-totp-title">{{ 'libelle.site.account.totp-titre' | texte }}</h2>
          <p class="account-lead">
            {{ (acct.totpEnabled ? 'libelle.site.account.totp-actif' : 'libelle.site.account.totp-inactif') | texte }}
          </p>
          @if (!acct.totpEnabled && !totpSetup()) {
            <button class="btn btn-secondary" type="button" (click)="prepareTotp()" [disabled]="busy()">
              {{ 'libelle.site.account.totp-configurer' | texte }}
            </button>
          }
          @if (totpSetup(); as setup) {
            <div class="account-totp-box">
              <small>{{ 'libelle.site.account.totp-cle-secrete' | texte }}</small>
              <code>{{ setup.secret }}</code>
              <code class="account-totp-uri">{{ setup.otpauthUri }}</code>
            </div>
            <form (ngSubmit)="enableTotp()">
              <label>{{ 'libelle.site.account.totp-code-confirmation' | texte }}
                <input name="totpConfirmCode" type="text" [(ngModel)]="totpConfirmCode" required minlength="6" autocomplete="one-time-code" inputmode="numeric" />
              </label>
              <button class="btn btn-primary" type="submit" [disabled]="busy() || totpConfirmCode.trim().length < 6">
                {{ 'libelle.site.account.totp-activer' | texte }}
              </button>
            </form>
          }
          @if (backupCodes().length) {
            <div class="account-totp-box" role="status">
              <small>{{ 'libelle.site.account.totp-codes-secours' | texte }}</small>
              <ul class="account-backup-list">
                @for (c of backupCodes(); track c) {
                  <li><code>{{ c }}</code></li>
                }
              </ul>
            </div>
          }
          @if (acct.totpEnabled) {
            <form (ngSubmit)="disableTotp()">
              <label>{{ 'libelle.site.account.mot-de-passe-actuel' | texte }}
                <input name="totpDisablePassword" type="password" [(ngModel)]="totpDisablePassword" required autocomplete="current-password" />
              </label>
              <label>{{ 'libelle.site.login.code-totp' | texte }}
                <input name="totpDisableCode" type="text" [(ngModel)]="totpDisableCode" required autocomplete="one-time-code" />
              </label>
              <button class="btn btn-secondary" type="submit" [disabled]="busy() || !totpDisablePassword || !totpDisableCode.trim()">
                {{ 'libelle.site.account.totp-desactiver' | texte }}
              </button>
            </form>
          }
        </section>
      }
      <section class="account-card" aria-labelledby="account-lang-title">
        <h2 id="account-lang-title">{{ 'libelle.site.preferences-du-profil.langue-interface' | texte }}</h2>
        <label>
          <span>{{ 'libelle.site.preferences-du-profil.langue-interface' | texte }}</span>
          <select [attr.aria-label]="'libelle.site.preferences-du-profil.langue-interface' | texte" [value]="langue()" (change)="changerLangue(inputValue($event))">
            <option value="fr" [selected]="langue() === 'fr'">{{ 'libelle.site.preferences-du-profil.langue-fr' | texte }}</option>
            <option value="en" [selected]="langue() === 'en'">{{ 'libelle.site.preferences-du-profil.langue-en' | texte }}</option>
          </select>
        </label>
      </section>
      @if (context.userId()) {
        <section class="account-card"><rjs-preferences-du-profil /></section>
      }
    </main>
  `,
  styles: `
    .account-page { display: grid; place-items: center; align-content: center; gap: 16px; min-height: 60vh; padding: 24px; }
    .account-card { display: grid; gap: 14px; width: 100%; max-width: 460px; box-sizing: border-box; padding: 28px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface, var(--white)); }
    h1 { margin: 0; font-size: 22px; }
    h2 { margin: 0; font-size: 17px; }
    .account-lead { margin: 0; color: var(--muted); }
    form { display: grid; gap: 12px; }
    label { display: grid; gap: 4px; font-weight: 600; font-size: 13px; }
    input, select { font: inherit; font-weight: 400; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; }
    small { color: var(--muted); font-weight: 400; }
    .account-ok { margin: 0; color: var(--status-success, var(--palette-vert-30)); }
    .account-error { margin: 0; color: var(--status-danger); }
    .account-totp-box { display: grid; gap: 6px; padding: 10px; border: 1px solid var(--line); border-radius: 8px; }
    .account-totp-uri { font-size: 11px; overflow-wrap: anywhere; color: var(--muted); }
    .account-backup-list { margin: 0; padding-left: 18px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
  `,
})
export class AccountPage {
  protected readonly auth = inject(AuthSession);
  protected readonly context = inject(RecetteContext);
  protected readonly inputValue = inputValue;
  protected readonly langue = langueActive;
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly totpSetup = signal<TotpSetupResult | null>(null);
  readonly backupCodes = signal<string[]>([]);
  email = this.auth.status()?.account?.email ?? '';
  password = '';
  currentPassword = '';
  totpConfirmCode = '';
  totpDisablePassword = '';
  totpDisableCode = '';

  constructor() {
    void this.auth.refresh().then((s) => { if (s?.account?.email && !this.email) this.email = s.account.email; });
  }

  protected async changerLangue(valeur: string): Promise<void> {
    await choisirLangue(valeur === 'en' ? 'en' : ('fr' as LangueDuSite));
  }

  async prepareTotp() {
    await this.run(async () => {
      this.backupCodes.set([]);
      this.totpSetup.set(await this.auth.prepareTotp());
    });
  }

  async enableTotp() {
    await this.run(async () => {
      const res = await this.auth.enableTotp(this.totpConfirmCode);
      this.totpConfirmCode = '';
      this.totpSetup.set(null);
      this.backupCodes.set(res.backupCodes);
    });
  }

  async disableTotp() {
    await this.run(async () => {
      await this.auth.disableTotp(this.totpDisablePassword, this.totpDisableCode);
      this.totpDisablePassword = '';
      this.totpDisableCode = '';
      this.backupCodes.set([]);
    });
  }

  async save() {
    await this.run(async () => {
      await this.auth.setCredentials({ email: this.email, password: this.password, currentPassword: this.currentPassword || undefined });
      this.password = '';
      this.currentPassword = '';
      await this.auth.refresh();
      this.message.set('Identifiants enregistrés : vous pourrez vous connecter avec cette adresse et ce mot de passe.');
    });
  }

  async logoutEverywhere() {
    await this.run(async () => {
      await this.auth.logout(true);
      this.message.set('Toutes les sessions sont fermées.');
    });
  }

  private async run(fn: () => Promise<void>) {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await fn();
    } catch (err) {
      this.error.set(toApiError(err).message || 'Enregistrement impossible pour le moment.');
    } finally {
      this.busy.set(false);
    }
  }
}
