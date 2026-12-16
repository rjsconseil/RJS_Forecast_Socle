import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { UserDirectory } from './api.service';
import { AuthSession } from './auth-session';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  const auth = { login: vi.fn(), register: vi.fn() };
  const router = { navigateByUrl: vi.fn() };
  const directory = { refresh: vi.fn() };

  beforeEach(() => {
    auth.login.mockReset().mockResolvedValue({});
    auth.register.mockReset().mockResolvedValue({});
    router.navigateByUrl.mockReset().mockResolvedValue(true);
    directory.refresh.mockReset().mockResolvedValue([]);
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        { provide: AuthSession, useValue: auth },
        { provide: Router, useValue: router },
        { provide: UserDirectory, useValue: directory },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: new Map([['retour', '/bpm-astra']]) } } },
      ],
    });
  });

  it('bascule entre connexion et inscription en réinitialisant les erreurs', () => {
    const fixture = TestBed.createComponent(LoginPage);
    const comp = fixture.componentInstance;
    comp.error.set('Erreur');
    expect(comp.mode()).toBe('login');
    comp.toggle();
    expect(comp.mode()).toBe('register');
    expect(comp.error()).toBeNull();
  });

  it('connecte, rafraîchit l’annuaire et redirige vers le paramètre retour', async () => {
    const fixture = TestBed.createComponent(LoginPage);
    const comp = fixture.componentInstance;
    comp.email = 'alice@example.test';
    comp.password = 'Password1234!';
    await comp.submit();

    expect(auth.login).toHaveBeenCalledWith('alice@example.test', 'Password1234!');
    expect(comp.password).toBe('');
    expect(directory.refresh).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/bpm-astra');
  });

  it('inscrit en mode register et affiche le message d’erreur API en cas de refus', async () => {
    const fixture = TestBed.createComponent(LoginPage);
    const comp = fixture.componentInstance;
    comp.toggle();
    comp.label = 'Bob';
    comp.email = 'bob@example.test';
    comp.password = 'Password1234!';
    auth.register.mockRejectedValueOnce(new HttpErrorResponse({ status: 409, error: { error: { message: 'Déjà pris.' } } }));
    await comp.submit();

    expect(comp.error()).toBe('Déjà pris.');
    expect(comp.busy()).toBe(false);
  });
});
