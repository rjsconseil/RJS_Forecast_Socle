import { TestBed } from '@angular/core/testing';
import {
  CHUB_ID_PATTERN,
  CHUB_UI_COOKIE,
  ChubContextService,
  PRINCIPAL_CHUB_ID,
  isValidChubId,
  readChubCookie,
} from './chub-context.service';

function clearChubCookie(): void {
  document.cookie = `${CHUB_UI_COOKIE}=; path=/; max-age=0`;
}

describe('ChubContextService', () => {
  beforeEach(() => {
    clearChubCookie();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    clearChubCookie();
  });

  it('retombe sur principal par défaut lorsque le cookie rjs_chub_ui est absent ou invalide', () => {
    expect(readChubCookie('')).toBe(PRINCIPAL_CHUB_ID);
    expect(readChubCookie('autre=valeur; foo=bar')).toBe(PRINCIPAL_CHUB_ID);
    expect(readChubCookie(`${CHUB_UI_COOKIE}=`)).toBe(PRINCIPAL_CHUB_ID);
    expect(readChubCookie(`${CHUB_UI_COOKIE}=Majuscule`)).toBe(PRINCIPAL_CHUB_ID);
    expect(readChubCookie(`${CHUB_UI_COOKIE}=a`)).toBe(PRINCIPAL_CHUB_ID);
    expect(readChubCookie(`${CHUB_UI_COOKIE}=bad-hyphen`)).toBe(PRINCIPAL_CHUB_ID);
    expect(readChubCookie(`${CHUB_UI_COOKIE}=${'a'.repeat(25)}`)).toBe(PRINCIPAL_CHUB_ID);
    expect(readChubCookie(`${CHUB_UI_COOKIE}=%E0%A4%A`)).toBe(PRINCIPAL_CHUB_ID);
    expect(readChubCookie(`other_${CHUB_UI_COOKIE}=sandbox`)).toBe(PRINCIPAL_CHUB_ID);

    TestBed.configureTestingModule({});
    const service = TestBed.inject(ChubContextService);
    expect(service.chubId()).toBe('principal');
    expect(service.isPrincipal()).toBe(true);
    expect(service.storageKey('rjs.activeUserId')).toBe('rjs.activeUserId');
  });

  it('initialise chubId depuis le cookie non-HttpOnly rjs_chub_ui lorsque la valeur respecte le motif canonique', () => {
    document.cookie = `${CHUB_UI_COOKIE}=sandbox_2; path=/`;
    TestBed.configureTestingModule({});
    const service = TestBed.inject(ChubContextService);

    expect(service.chubId()).toBe('sandbox_2');
    expect(service.isPrincipal()).toBe(false);
    expect(service.storageKey('rjs.activeUserId')).toBe('chub:sandbox_2:rjs.activeUserId');
    expect(service.storageKey('rjs-pins:usr_1')).toBe('chub:sandbox_2:rjs-pins:usr_1');
  });

  it('valide strictement CHUB_ID_PATTERN (/^[a-z][a-z0-9_]{1,23}$/)', () => {
    expect(CHUB_ID_PATTERN.source).toBe('^[a-z][a-z0-9_]{1,23}$');
    expect(isValidChubId('principal')).toBe(true);
    expect(isValidChubId('ab')).toBe(true);
    expect(isValidChubId('a' + '0'.repeat(23))).toBe(true);
    expect(isValidChubId('retail_eu_1')).toBe(true);

    expect(isValidChubId('')).toBe(false);
    expect(isValidChubId('a')).toBe(false);
    expect(isValidChubId('a' + '0'.repeat(24))).toBe(false);
    expect(isValidChubId('1abc')).toBe(false);
    expect(isValidChubId('_abc')).toBe(false);
    expect(isValidChubId('Sandbox')).toBe(false);
    expect(isValidChubId('sand-box')).toBe(false);
    expect(isValidChubId('sandbox ')).toBe(false);
    expect(isValidChubId('../etc')).toBe(false);
    expect(isValidChubId(null)).toBe(false);
    expect(isValidChubId(undefined)).toBe(false);
  });

  it('met à jour chubId via setChubId uniquement pour des identifiants valides et préserve la valeur sinon', () => {
    TestBed.configureTestingModule({});
    const service = TestBed.inject(ChubContextService);

    service.setChubId('sandbox');
    expect(service.chubId()).toBe('sandbox');
    expect(service.isPrincipal()).toBe(false);
    expect(service.storageKey('rjs.menu.interface')).toBe('chub:sandbox:rjs.menu.interface');

    // Valeurs nulles, vides ou invalides : ignorées sans corrompre le CHUB courant.
    service.setChubId(null);
    service.setChubId(undefined);
    service.setChubId('');
    service.setChubId('INVALID!');
    service.setChubId('a');
    service.setChubId('bad-chub');
    expect(service.chubId()).toBe('sandbox');
    expect(service.isPrincipal()).toBe(false);

    // Retour explicite vers principal : supprime le préfixe de stockage.
    service.setChubId('principal');
    expect(service.chubId()).toBe('principal');
    expect(service.isPrincipal()).toBe(true);
    expect(service.storageKey('rjs.menu.interface')).toBe('rjs.menu.interface');

    // Réassignation identique : conserve la valeur sans déclencher de changement superflu.
    service.setChubId('principal');
    expect(service.chubId()).toBe('principal');
  });

  it('ignore les fragments de cookie sans signe égal ou sans nom avant de lire rjs_chub_ui', () => {
    expect(readChubCookie(`fragment_sans_egal; =valeur_orpheline; ${CHUB_UI_COOKIE}=sandbox_ok`)).toBe('sandbox_ok');
    expect(readChubCookie('sans_egal_seul; =orphelin')).toBe(PRINCIPAL_CHUB_ID);
    expect(readChubCookie(`${CHUB_UI_COOKIE}=${encodeURIComponent('demo_1')}`)).toBe('demo_1');
  });
});
