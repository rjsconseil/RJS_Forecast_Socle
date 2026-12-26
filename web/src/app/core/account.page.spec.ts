import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { AccountPage } from './account.page';
import { RecetteContext } from './api.service';
import { AuthSession, type AuthStatus } from './auth-session';
import { choisirLangue, langueActive } from './textes';

describe('AccountPage (identifiants, 2FA TOTP & langue)', () => {
  afterEach(async () => {
    await choisirLangue('fr');
  });

  function setup(initialStatus: AuthStatus, userId: string | null = 'usr_1') {
    const statusSig = signal<AuthStatus | null>(initialStatus);
    const auth = {
      status: statusSig,
      refresh: vi.fn(async () => statusSig()),
      setCredentials: vi.fn(async () => undefined),
      logout: vi.fn(async () => statusSig()),
      prepareTotp: vi.fn(async () => ({
        secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
        issuer: 'RJS Forecast',
        otpauthUri: 'otpauth://totp/RJS%20Forecast:alice@example.test?secret=JBSWY3DPEHPK3PXP',
        alreadyEnabled: false,
      })),
      enableTotp: vi.fn(async () => {
        statusSig.update((s) => (s && s.account ? { ...s, account: { ...s.account, totpEnabled: true } } : s));
        return { totpEnabled: true, backupCodes: ['AAAA-BBBB', 'CCCC-DDDD'] };
      }),
      disableTotp: vi.fn(async () => {
        statusSig.update((s) => (s && s.account ? { ...s, account: { ...s.account, totpEnabled: false } } : s));
        return { totpEnabled: false };
      }),
    };
    TestBed.configureTestingModule({
      imports: [AccountPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: auth },
        { provide: RecetteContext, useValue: { userId: signal(userId) } },
      ],
    });
    const fixture = TestBed.createComponent(AccountPage);
    fixture.detectChanges();
    return { fixture, comp: fixture.componentInstance, auth };
  }

  it('enregistre les identifiants, gère la déconnexion partout et change la langue', async () => {
    const { fixture, comp, auth } = setup({
      mode: 'required',
      user: { id: 'usr_1', label: 'Alice' },
      account: { email: 'alice@example.test', role: 'member', totpEnabled: false },
    });
    comp.email = 'alice@example.test';
    comp.currentPassword = 'OldPassword123!';
    comp.password = 'NewPassword123!';
    await comp.save();
    expect(auth.setCredentials).toHaveBeenCalledWith({
      email: 'alice@example.test',
      password: 'NewPassword123!',
      currentPassword: 'OldPassword123!',
    });
    expect(comp.message()).toContain('Identifiants enregistrés');

    await comp.logoutEverywhere();
    expect(auth.logout).toHaveBeenCalledWith(true);

    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'en';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(langueActive()).toBe('en');
  });

  it('prépare, active avec codes de secours puis désactive la 2FA TOTP', async () => {
    const { fixture, comp, auth } = setup({
      mode: 'required',
      user: { id: 'usr_1', label: 'Alice' },
      account: { email: 'alice@example.test', role: 'member', totpEnabled: false },
    });

    await comp.prepareTotp();
    fixture.detectChanges();
    expect(auth.prepareTotp).toHaveBeenCalled();
    expect(comp.totpSetup()?.secret).toContain('JBSWY3DPEHPK3PXP');

    comp.totpConfirmCode = '123456';
    await comp.enableTotp();
    fixture.detectChanges();
    expect(auth.enableTotp).toHaveBeenCalledWith('123456');
    expect(comp.backupCodes()).toEqual(['AAAA-BBBB', 'CCCC-DDDD']);
    expect(comp.totpSetup()).toBeNull();

    comp.totpDisablePassword = 'NewPassword123!';
    comp.totpDisableCode = '654321';
    await comp.disableTotp();
    fixture.detectChanges();
    expect(auth.disableTotp).toHaveBeenCalledWith('NewPassword123!', '654321');
    expect(comp.backupCodes()).toEqual([]);
  });

  it('affiche le message d’attente sans profil actif et gère les erreurs API', async () => {
    const { fixture, comp, auth } = setup({ mode: 'local', user: null, account: null }, null);
    expect(fixture.nativeElement.textContent).toContain('profil');

    auth.logout.mockRejectedValueOnce(new Error('Réseau coupé'));
    await comp.logoutEverywhere();
    expect(comp.error()).toBeTruthy();
  });
});
