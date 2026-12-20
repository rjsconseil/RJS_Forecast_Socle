import { EnvironmentInjector, runInInjectionContext, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, RecetteContext } from '../../core/api.service';
import { BpmRefresh } from '../page-context';
import { TargetNavigation } from '../target';
import {
  CLASSES_DE_FLUX,
  SOUS_TYPES_PILOTAGE,
  classerChampReponse,
  creerCollecte,
  creerRelaisAction,
  creerRelaisEcran,
  projeterDirectivesNeutres,
  separerFluxReponse,
  traduireErreurTampon,
  vueInitiale,
} from './index';

describe('Zone Tampon · platform/tampon/ (contrats 4 flux et cadre relais unique)', () => {
  function setupEnv() {
    const navigate = vi.fn().mockResolvedValue(true);
    const resolve = vi.fn().mockReturnValue({ link: '/projet-de-vie/cloture' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: RecetteContext, useValue: { userId: signal<string | null>('usr_1') } },
        { provide: TargetNavigation, useValue: { navigate, resolve } },
      ],
    });
    return {
      injector: TestBed.inject(EnvironmentInjector),
      refresh: TestBed.inject(BpmRefresh),
      router: TestBed.inject(Router),
      navigate,
    };
  }

  it('expose les 4 classes normatives, les 6 sous-types 4a–4f et sépare Classe 1 / Classe 4', () => {
    expect(Object.keys(CLASSES_DE_FLUX)).toEqual(['classe-1', 'classe-2', 'classe-3', 'classe-4']);
    expect(Object.keys(SOUS_TYPES_PILOTAGE)).toEqual(['4a', '4b', '4c', '4d', '4e', '4f']);
    expect(classerChampReponse('montant')).toBe('1');
    expect(classerChampReponse('budgetId')).toBe('4a');
    expect(classerChampReponse('target')).toBe('4b');
    expect(classerChampReponse('canClose')).toBe('4c');

    const { vueUtilisateur, pilotage } = separerFluxReponse({
      titre: 'Cycle',
      id: 'cyc_1',
      revision: 2,
      target: { kind: 'page', page: 'cloture' },
      canClose: false,
    });
    expect(vueUtilisateur).toEqual({ titre: 'Cycle' });
    expect(pilotage['4a']).toEqual({ id: 'cyc_1', revision: 2 });
    expect(pilotage['4b']).toEqual({ target: { kind: 'page', page: 'cloture' } });
    expect(pilotage['4c']).toEqual({ canClose: false });
    expect(vueInitiale().chargement).toBe(true);
  });

  it('traduireErreurTampon isole les codes machine Classe 4f et extrait les erreurs de champ', () => {
    const val = traduireErreurTampon(
      new ApiError(400, { code: 'VALIDATION', action: null, message: 'Montant requis', details: { field: 'amount', requestId: 'req_42' } }),
    );
    expect(val.messageUtilisateur).toBe('Montant requis');
    expect(val.erreursChamps).toEqual({ amount: 'Montant requis' });
    expect(val.diagnostic).toMatchObject({ code: 'VALIDATION', champ: 'amount', requestId: 'req_42', statutHttp: 400 });
    expect(val.conflitVersion).toBe(false);

    const stale = traduireErreurTampon(new ApiError(409, { code: 'STALE_VERSION', action: null, message: 'Version périmée' }));
    expect(stale.conflitVersion).toBe(true);

    const overrun = traduireErreurTampon(
      new ApiError(409, { code: 'OVERRUN_AUTHORIZATION_REQUIRED', action: null, message: 'Dépassement requis', details: { missingCents: 5000 } }),
    );
    expect(overrun.depassementARequerir).toBe(true);
  });

  it('creerRelaisEcran projette Classe 1 + directives neutres, retient Classe 4 et suit BpmRefresh (4d)', async () => {
    const { injector, refresh, navigate } = setupEnv();
    const periode = signal('2026-11');
    let appels = 0;

    const relais = runInInjectionContext(injector, () =>
      creerRelaisEcran({
        cle: () => periode(),
        charger: async (p) => {
          appels += 1;
          return {
            id: 'bud_1',
            revision: appels,
            solde: appels * 100,
            peutCloturer: p === '2026-11',
            cible: { kind: 'page' as const, page: 'cloture' as const },
          };
        },
        projeter: (brut, { navigation }) => ({
          donnees: { soldeAffiche: `${brut.solde} €` },
          directives: projeterDirectivesNeutres({
            capacites: { cloturer: brut.peutCloturer },
            ton: 'ok',
            actions: { ouvrirCloture: navigation.action(brut.cible) },
          }),
          pilotage: {
            identite: { id: brut.id, revision: brut.revision },
            capacites: { gardes: { peutCloturer: brut.peutCloturer } },
          },
        }),
      }),
    );

    TestBed.tick();
    await vi.waitFor(() => expect(relais.vue().chargement).toBe(false));
    expect(relais.vue().donnees).toEqual({ soldeAffiche: '100 €' });
    expect(relais.vue().directives.capacites).toEqual({ cloturer: true });
    expect(relais.pilotage().identite).toEqual({ id: 'bud_1', revision: 1 });

    // Callback neutre de navigation (Classe 4b résolue dans le tampon)
    relais.vue().directives.actions?.['ouvrirCloture']();
    expect(navigate).toHaveBeenCalledWith({ kind: 'page', page: 'cloture' }, undefined, undefined);

    // Changement SSE / BpmRefresh (Classe 4d) → rechargement automatique
    refresh.bump();
    TestBed.tick();
    await vi.waitFor(() => expect(relais.pilotage().identite?.revision).toBe(2));
    expect(relais.vue().donnees).toEqual({ soldeAffiche: '200 €' });
  });

  it('creerRelaisAction injecte Classe 3 (requestKey stable sur réessai, expectedRevision), traduit 4f et bump 4d', async () => {
    const { injector, refresh } = setupEnv();
    const rev = signal(4);
    const clesRecues: string[] = [];
    const revisionsRecues: Array<number | undefined> = [];
    let echouer = true;

    const action = runInInjectionContext(injector, () =>
      creerRelaisAction<{ libelle: string }, { ok: true }>({
        prefixeCle: 'test-action',
        revision: () => rev(),
        executer: async (_saisie, tech) => {
          clesRecues.push(tech.requestKey);
          revisionsRecues.push(tech.expectedRevision);
          if (echouer) {
            echouer = false;
            throw new ApiError(503, { code: 'TEMPORARY', action: null, message: 'Service occupé' });
          }
          return { ok: true };
        },
      }),
    );

    const versionAvant = refresh.version();
    const collecte = creerCollecte('creer-poste', { libelle: 'Loyer' });

    // 1er essai en échec temporaire → erreur 4f traduite, pas de bump
    const r1 = await action.soumettre(collecte);
    expect(r1).toBeNull();
    expect(action.messageErreur()).toBe('Service occupé');
    expect(action.diagnostic()?.code).toBe('TEMPORARY');
    expect(refresh.version()).toBe(versionAvant);

    // 2e essai avec la même saisie → MÊME requestKey (idempotence Classe 3), succès + bump Classe 4d
    const r2 = await action.soumettre(collecte);
    expect(r2).toEqual({ ok: true });
    expect(clesRecues[0]).toMatch(/^test-action-/);
    expect(clesRecues[1]).toBe(clesRecues[0]);
    expect(revisionsRecues).toEqual([4, 4]);
    expect(action.messageErreur()).toBeNull();
    expect(refresh.version()).toBe(versionAvant + 1);

    // 3e soumission après succès → NOUVELLE requestKey
    rev.set(5);
    await action.soumettre(collecte);
    expect(clesRecues[2]).not.toBe(clesRecues[1]);
    expect(revisionsRecues[2]).toBe(5);
  });
});
