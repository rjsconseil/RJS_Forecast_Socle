import { DestroyRef, EnvironmentInjector, runInInjectionContext, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { ChubContextService } from '../../chub/chub-context.service';
import { ApiError, RecetteContext } from '../../core/api.service';
import { TamponRafraichissement } from './tampon-contexte';
import { TargetNavigation } from '../target';
import {
  CLASSES_DE_FLUX,
  SOUS_TYPES_PILOTAGE,
  TamponBrouillons,
  champsVisibles,
  classerChampReponse,
  creerCollecte,
  creerLectureTampon,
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
      refresh: TestBed.inject(TamponRafraichissement),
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

  it('creerRelaisEcran projette Classe 1 + directives neutres, retient Classe 4 et suit TamponRafraichissement (4d)', async () => {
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

    // Changement SSE / TamponRafraichissement (Classe 4d) → rechargement automatique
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

  it('sépare le pilotage à toute profondeur et conserve les indices sans exposer les clés entrantes', () => {
    const reponse = {
      requestKey: 'invisible', 'X-User-ID': 'u', expectedRevision: 4,
      groupes: [{ titre: 'A' }, { titre: 'B', lignes: [
        { budgetId: 'b1', montant: 0, expectedRevisions: { b1: 1 }, canClose: false },
        { montant: 50, requestKey: 'k', details: { field: 'montant' } },
      ] }],
    };
    const original = structuredClone(reponse);
    const { vueUtilisateur, pilotage } = separerFluxReponse(reponse);
    expect(vueUtilisateur).toEqual({
      groupes: [{ titre: 'A' }, { titre: 'B', lignes: [{ montant: 0 }, { montant: 50 }] }],
    });
    expect(pilotage['4a']).toEqual({ groupes: [null, { lignes: [{ budgetId: 'b1' }, null] }] });
    expect(pilotage['4c']).toEqual({ groupes: [null, { lignes: [{ canClose: false }, null] }] });
    expect(pilotage['4f']).toEqual({ groupes: [null, { lignes: [null, { details: { field: 'montant' } }] }] });
    expect(pilotage['4b']).toEqual({});
    expect(reponse).toEqual(original);
    const liste = separerFluxReponse([{ label: 'A' }, { label: 'B', id: 't2' }]);
    expect(liste.vueUtilisateur).toEqual([{ label: 'A' }, { label: 'B' }]);
    expect(liste.pilotage['4a']).toEqual([null, { id: 't2' }]);
    expect(liste.pilotage['4d']).toEqual([]);
    const ligne = { titre: 'A', revision: 3, nouveaute: 'privé' };
    expect(champsVisibles(ligne, 'titre')).toEqual({ titre: 'A' });
    expect(() => champsVisibles(ligne, 'revision')).toThrow(/revision/);
    expect(() => champsVisibles({ titre: { id: 'secret' } } as unknown as { titre: string }, 'titre')).toThrow();
  });

  it('ne révèle à la page que la consigne de configuration du cycle et le message utile', async () => {
    const { injector } = setupEnv();
    const relais = runInInjectionContext(injector, () => creerRelaisEcran({
      cle: () => '2026-12',
      charger: async () => {
        throw new ApiError(403, { code: 'FORBIDDEN_BY_RULE', message: 'Fixez votre cycle', action: null,
          details: { field: 'period', requestId: 'privé' } });
      },
      projeter: () => ({ donnees: {} }),
    }));
    TestBed.tick();
    await vi.waitFor(() => expect(relais.lecture.loading()).toBe(false));
    expect(relais.lecture.data()).toBeNull();
    expect(relais.lecture.error()).toEqual({ message: 'Fixez votre cycle', champ: 'period', cycleAConfigurer: true });
    expect(relais.pilotage().erreur?.requestId).toBe('privé');
  });

  it('renouvelle la clé par utilisateur, intention, révision et conflit, jamais sur simple réordonnancement', async () => {
    const { injector } = setupEnv();
    const cles: string[] = [];
    let version = 1;
    let conflit = false;
    const action = runInInjectionContext(injector, () => creerRelaisAction<{ a: number; b: number }>({
      prefixeCle: 'test',
      revisions: () => ({ poste: version }),
      executer: async (_, technique) => {
        cles.push(technique.requestKey);
        throw new ApiError(conflit ? 409 : 503,
          { code: conflit ? 'STALE_VERSION' : 'TEMPORARY', message: 'Reprise', action: null });
      },
    }));
    const modifier = creerCollecte('modifier', { a: 2, b: 3 });
    const creer = creerCollecte('creer', { a: 2, b: 3 });
    await action.soumettre(modifier);
    await action.soumettre(creerCollecte('modifier', { b: 3, a: 2 }));
    expect(cles[1]).toBe(cles[0]);
    await action.soumettre(creer);
    version++;
    await action.soumettre(creer);
    TestBed.inject(RecetteContext).userId.set('usr_2');
    conflit = true;
    await action.soumettre(creer);
    await action.soumettre(creer);
    expect(new Set(cles.slice(1)).size).toBe(5);
  });

  it('ignore le double clic, les réponses annulées et celles du compte précédent', async () => {
    const { injector, refresh } = setupEnv();
    const succes = vi.fn();
    const fin: Array<(valeur: string) => void> = [];
    const action = runInInjectionContext(injector, () => creerRelaisAction({
      prefixeCle: 'test',
      executer: () => new Promise<string>(resolve => fin.push(resolve)),
      apresSucces: succes,
    }));
    const premier = action.soumettre({});
    expect(await action.soumettre({})).toBeNull();
    expect(fin).toHaveLength(1);
    action.reinitialiser();
    const second = action.soumettre({});
    fin[0]('ancienne réponse');
    expect(await premier).toBeNull();
    expect(action.enCours()).toBe(true);
    TestBed.inject(RecetteContext).userId.set('usr_2');
    fin[1]('compte précédent');
    expect(await second).toBeNull();
    expect(action.enCours()).toBe(false);
    expect(succes).not.toHaveBeenCalled();
    expect(refresh.version()).toBe(0);
  });

  it('distingue une erreur locale après succès du refus de la commande', async () => {
    const { injector, refresh } = setupEnv();
    const action = runInInjectionContext(injector, () => creerRelaisAction({
      prefixeCle: 'test',
      executer: async () => true,
      apresSucces: async () => { throw new Error('Restitution interrompue'); },
    }));
    await expect(action.soumettre({})).rejects.toThrow('Restitution interrompue');
    expect(action.messageErreur()).toBeNull();
    expect(action.diagnostic()).toBeNull();
    expect(action.enCours()).toBe(false);
    expect(refresh.version()).toBe(1);
  });

  it('classe les 11 familles d’erreurs normatives CHUB (§18.2) dans traduireErreurTampon', () => {
    const cas: Array<[string, number, string]> = [
      ['VALIDATION', 400, 'validation'],
      ['AUTH_REQUIRED', 401, 'authentification'],
      ['NOT_FOUND', 404, 'introuvable'],
      ['STALE_VERSION', 409, 'concurrence'],
      ['IDEMPOTENCY_CONFLICT', 409, 'doublon'],
      ['PERIOD_CLOSED', 409, 'periode_figee'],
      ['FROZEN_FIELD', 409, 'champ_fige'],
      ['OVERRUN_AUTHORIZATION_REQUIRED', 409, 'autorisation_metier'],
      ['CLOSING_INCOMPLETE', 409, 'cloture_bloquee'],
      ['PERSISTENCE_UNAVAILABLE', 503, 'indisponibilite'],
      ['INTERNAL', 500, 'interne'],
    ];
    for (const [code, status, famille] of cas) {
      const t = traduireErreurTampon(new ApiError(status, { code, action: null, message: `Err ${code}` }));
      expect(t.famille).toBe(famille);
    }
  });

  it('creerLectureTampon traduit les erreurs (dont cycleAConfigurer) et recharge sans fuite de type réseau', async () => {
    const { injector } = setupEnv();
    const cle = signal('2026-12');
    let tentative = 0;
    const lecture = runInInjectionContext(injector, () =>
      creerLectureTampon(cle, async (p) => {
        tentative += 1;
        if (tentative === 1) {
          throw new ApiError(409, { code: 'FORBIDDEN_BY_RULE', action: null, message: 'Cycle à configurer', details: { field: 'period' } });
        }
        return { periode: p, montant: 4200 };
      }),
    );

    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
    expect(lecture.loading()).toBe(false);
    expect(lecture.data()).toBeNull();
    expect(lecture.error()).toEqual({ message: 'Cycle à configurer', champ: 'period', cycleAConfigurer: true });
    expect(lecture.erreurTraduite()?.famille).toBe('autorisation_metier');

    lecture.reload();
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
    expect(lecture.error()).toBeNull();
    expect(lecture.data()).toEqual({ periode: '2026-12', montant: 4200 });
  });

  it('TamponBrouillons cloisonne mémoire + sessionStorage par CHUB et protège les écritures différées après bascule', () => {
    sessionStorage.clear();
    setupEnv();
    const brouillons = TestBed.inject(TamponBrouillons);
    const chub = TestBed.inject(ChubContextService);
    const destroyA = { destroyed: false, onDestroy: vi.fn() } as unknown as DestroyRef;
    const destroyB = { destroyed: false, onDestroy: vi.fn() } as unknown as DestroyRef;

    // Clé legacy posée avant connexion : uniquement visible sur principal.
    sessionStorage.setItem('bpm-form:usr_1:scope-test', JSON.stringify({ titre: 'Legacy' }));

    chub.setChubId('sandbox');
    let restoredSandbox: { titre: string } | null = null;
    const handleSandbox = brouillons.connect<{ titre: string }>(
      'scope-test',
      () => ({ titre: 'Valeur Sandbox' }),
      (v) => { restoredSandbox = v; },
      destroyA,
    );
    expect(handleSandbox.restored).toBe(false);
    expect(restoredSandbox).toBeNull();
    handleSandbox.save();
    expect(sessionStorage.getItem('chub:sandbox:rjsf-form:usr_1:scope-test')).toBe(JSON.stringify({ titre: 'Valeur Sandbox' }));
    expect(sessionStorage.getItem('bpm-form:usr_1:scope-test')).toBe(JSON.stringify({ titre: 'Legacy' }));

    // Bascule vers principal : l'ancien handle sandbox ne peut plus sauvegarder.
    chub.setChubId('principal');
    handleSandbox.save();
    expect(sessionStorage.getItem('rjsf-form:usr_1:scope-test')).toBeNull();

    // Principal restaure la clé legacy sans voir celle de sandbox.
    let restoredPrincipal: { titre: string } | null = null;
    const handlePrincipal = brouillons.connect<{ titre: string }>(
      'scope-test',
      () => ({ titre: 'Migré Principal' }),
      (v) => { restoredPrincipal = v; },
      destroyB,
    );
    expect(handlePrincipal.restored).toBe(true);
    expect(restoredPrincipal).toEqual({ titre: 'Legacy' });
    handlePrincipal.save();
    expect(sessionStorage.getItem('rjsf-form:usr_1:scope-test')).toBe(JSON.stringify({ titre: 'Migré Principal' }));
    expect(sessionStorage.getItem('bpm-form:usr_1:scope-test')).toBeNull();
    sessionStorage.clear();
  });
});
