import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RecetteContext } from './api.service';
import { AuthSession } from './auth-session';
import { AccountPage } from './account.page';

describe('AccountPage (100 % CHUB)', () => {
  let http: HttpTestingController;
  const auth = {
    status: signal<any>({ mode: 'required', user: { id: 'u1', label: 'Alice' }, account: { email: 'alice@example.test', role: 'member' } }),
    refresh: vi.fn(),
    logout: vi.fn(),
    setCredentials: vi.fn(),
  };
  const ctx = { userId: signal<string | null>('u1') };

  beforeEach(() => {
    auth.refresh.mockReset().mockResolvedValue(auth.status());
    auth.logout.mockReset().mockResolvedValue(undefined);
    auth.setCredentials.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      imports: [AccountPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: auth },
        { provide: RecetteContext, useValue: ctx },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('enregistre les identifiants via AuthSession.setCredentials (CHUB) et efface les mots de passe', async () => {
    const fixture = TestBed.createComponent(AccountPage);
    const comp = fixture.componentInstance;
    comp.email = 'alice@example.test';
    comp.currentPassword = 'OldPassword123!';
    comp.password = 'NewPassword123!';

    await comp.save();

    expect(auth.setCredentials).toHaveBeenCalledWith({
      email: 'alice@example.test',
      password: 'NewPassword123!',
      currentPassword: 'OldPassword123!',
    });
    expect(comp.password).toBe('');
    expect(comp.currentPassword).toBe('');
    expect(comp.message()).toContain('Identifiants enregistrés');
  });

  it('déconnecte toutes les sessions via auth.logout(true)', async () => {
    const fixture = TestBed.createComponent(AccountPage);
    const comp = fixture.componentInstance;
    await comp.logoutEverywhere();

    expect(auth.logout).toHaveBeenCalledWith(true);
    expect(comp.message()).toContain('Toutes les sessions');
  });
});
