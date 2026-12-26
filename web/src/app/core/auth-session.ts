import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal, untracked } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { tap } from 'rxjs';
import { ChubClient, separerEntreeContexte } from '../chub/chub-client.service';
import { RecetteContext } from './api.service';

/**
 * Session de connexion. Le serveur dit son mode via `CHUB.SESSION.ETAT.LIRE` :
 * - `local` (poste de travail) : rien ne change, le profil se choisit sur le poste ;
 * - `required` (site en ligne) : le profil est celui du compte connecté (cookie de session HttpOnly, posé par le
 *   serveur, que le site ne lit jamais) ; sans session, le site mène à la page de connexion.
 */
export interface AuthStatus {
  mode: 'local' | 'required';
  user: { id: string; label: string } | null;
  account: { email: string; role: string; totpEnabled?: boolean } | null;
}

export interface TotpSetupResult {
  secret: string;
  issuer: string;
  otpauthUri: string;
  alreadyEnabled: boolean;
}

export interface TotpEnableResult {
  totpEnabled: boolean;
  backupCodes: string[];
}

/**
 * Inscription : les identifiants, puis la composition initiale du profil (mêmes champs que la création d'un utilisateur
 * en mode local : stock d'ouverture, objectif, cycle). Le serveur crée tout en une seule écriture.
 */
export interface RegisterInput {
  email: string;
  password: string;
  label: string;
  userType?: string;
  requestKey: string;
  openingStock?: number | null;
  openingDate?: string | null;
  objective?: number | null;
  anchorDay?: number | null;
  cycleStartDate?: string | null;
}

export const LOGIN_PATH = '/connexion';

@Injectable({ providedIn: 'root' })
export class AuthSession {
  private readonly chub = inject(ChubClient);
  private readonly context = inject(RecetteContext);
  readonly status = signal<AuthStatus | null>(null);
  readonly required = computed(() => this.status()?.mode === 'required');
  readonly signedIn = computed(() => !!this.status()?.account);
  /**
   * Accès aux réglages du site (section Réglages) : un compte administrateur ; sans compte, le poste de travail (mode
   * local) seul. Même règle que le serveur, qui refuse l'écriture des réglages à tout compte non administrateur.
   */
  readonly administrateur = computed(() => {
    const s = this.status();
    if (!s) return true;
    return s.account ? s.account.role === 'admin' : s.mode === 'local';
  });

  async refresh(): Promise<AuthStatus | null> {
    try {
      return this.apply(await this.chub.lire<AuthStatus>('CHUB.SESSION.ETAT.LIRE'));
    } catch {
      return this.status(); // serveur injoignable : l'état reste celui connu
    }
  }
  async login(email: string, password: string, totpCode?: string) {
    await this.chub.executer(
      'CHUB.SESSION.CONNECTER',
      { email, password, ...(totpCode?.trim() ? { totpCode: totpCode.trim() } : {}) },
      undefined,
      { autoKey: false },
    );
    return this.refresh();
  }
  async register(input: RegisterInput) {
    const { entree, contexte } = separerEntreeContexte(input);
    await this.chub.executer('CHUB.SESSION.INSCRIRE', entree, contexte);
    return this.refresh();
  }
  async logout(everywhere = false) {
    await this.chub.executer(
      everywhere ? 'CHUB.SESSION.DECONNECTER_PARTOUT' : 'CHUB.SESSION.DECONNECTER',
      undefined,
      undefined,
      { autoKey: false },
    );
    return this.refresh();
  }
  async setCredentials(body: { email: string; password: string; currentPassword?: string }) {
    await this.chub.executer('CHUB.SESSION.IDENTIFIANTS.MODIFIER', body, undefined, { autoKey: false });
  }
  prepareTotp(): Promise<TotpSetupResult> {
    return this.chub.executerDonnees<TotpSetupResult>('CHUB.SESSION.TOTP.PREPARER', {}, undefined, { autoKey: false });
  }
  async enableTotp(code: string): Promise<TotpEnableResult> {
    const res = await this.chub.executerDonnees<TotpEnableResult>('CHUB.SESSION.TOTP.ACTIVER', { code }, undefined, { autoKey: false });
    await this.refresh();
    return res;
  }
  async disableTotp(password: string, code: string): Promise<{ totpEnabled: boolean }> {
    const res = await this.chub.executerDonnees<{ totpEnabled: boolean }>('CHUB.SESSION.TOTP.DESACTIVER', { password, code }, undefined, { autoKey: false });
    await this.refresh();
    return res;
  }

  /** Connexion exigée : le profil actif est celui du compte (jamais un profil choisi dans le navigateur). */
  private apply(status: AuthStatus) {
    this.status.set(status);
    if (status.mode === 'required') this.context.select(status.user?.id ?? null, { remember: false });
    return status;
  }
}

/** Garde des pages de réglage du site : un compte qui n'est pas administrateur revient à l'accueil du site. */
export const administrateurSeulement: CanActivateFn = () => inject(AuthSession).administrateur() || inject(Router).createUrlTree(['/']);

/**
 * La page où revenir après la connexion : celle qu'une navigation est en train d'ouvrir, sinon celle affichée ; avant la
 * première navigation, celle du navigateur (le routeur dit encore « / »).
 */
export function pageDemandee(router: Router): string {
  if (!router.navigated) return globalThis.location.pathname + globalThis.location.search;
  const enCours = untracked(router.currentNavigation);
  return enCours ? router.serializeUrl(enCours.finalUrl ?? enCours.extractedUrl) : router.url;
}

/** Connexion exigée et session absente ou expirée : la réponse 401 mène à la page de connexion. */
export const authRequiredInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthSession);
  const router = inject(Router);
  return next(req).pipe(tap({
    error: (err: unknown) => {
      const retour = pageDemandee(router);
      if (err instanceof HttpErrorResponse && err.status === 401 && err.error?.error?.code === 'AUTH_REQUIRED' && !retour.startsWith(LOGIN_PATH)) {
        void auth.refresh().then(() => router.navigate([LOGIN_PATH], { queryParams: { retour } }));
      }
    },
  }));
};
