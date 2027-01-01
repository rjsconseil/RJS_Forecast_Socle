import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChubClient } from '../chub/chub-client.service';
import type { EffectiveParameter } from '../core/models';
import '../platform/interfaces.gen';
import { familleDeLaRegle } from './tampon/regles-programme';
import { ProgrammeStore } from './tampon/programme.store';
import { ProgrammeEquipePage } from './vues/programme-equipe.page';
import { ProgrammeReglesPage } from './vues/programme-regles.page';

const J2 = { jambe: 'jambe2' };

const regle = (key: string, plus: Partial<EffectiveParameter> = {}): EffectiveParameter => ({
  key, label: `Règle ${key}`, description: null, module: 'x', group: 'x', type: 'boolean', scope: 'global', unit: null,
  value: false, defaultValue: false, origin: 'défaut du code', revision: 0, updatedAt: null, history: [], ...plus,
});

const MOI = { id: 'm1', revision: 1, nom: 'Alix', role: 'parent_pilote', statut: 'actif', moi: true, codeInvitation: null };
const INVITE = { id: 'm2', revision: 3, nom: 'Camille', role: 'observateur', statut: 'invite', moi: false, codeInvitation: 'ABC123' };

describe('Réglages de Programme : équipe et règles de la Jambe 2', () => {
  let reponses: Record<string, unknown>;
  const chub = { lireDonnees: vi.fn(), executerDonnees: vi.fn() };
  const store = { notifier: vi.fn(), chargerTout: vi.fn(), chargerCockpit: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    chub.lireDonnees.mockImplementation((demande: string) => Promise.resolve(reponses[demande]));
    chub.executerDonnees.mockResolvedValue({});
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: ChubClient, useValue: chub }, { provide: ProgrammeStore, useValue: store }] });
  });

  async function ouvrir(page: typeof ProgrammeEquipePage | typeof ProgrammeReglesPage) {
    const f = TestBed.createComponent<ProgrammeEquipePage | ProgrammeReglesPage>(page);
    const stable = async () => { for (let i = 0; i < 4; i += 1) { await Promise.resolve(); await f.whenStable(); f.detectChanges(); } };
    await stable();
    const el = f.nativeElement as HTMLElement;
    const bouton = (texte: string, n = 0) => [...el.querySelectorAll('button')].filter((b) => b.textContent?.trim() === texte)[n];
    const saisir = (i: number, valeur: string) => {
      const champ = el.querySelectorAll('input')[i];
      champ.value = valeur;
      champ.dispatchEvent(new Event('input'));
      f.detectChanges();
    };
    return { el, bouton, saisir, clic: async (b: HTMLElement) => { b.click(); await stable(); } };
  }

  it('range chaque règle dans sa famille et laisse de côté ce qui règle le site entier', () => {
    expect(familleDeLaRegle(regle('financement.fixe'))).toBe('argent');
    expect(familleDeLaRegle(regle('opsTickets.delai', { type: 'integer' }))).toBe('tickets');
    expect(familleDeLaRegle(regle('opsMco.choix', { type: 'text', choices: ['a', 'b'] }))).toBe('mco');
    expect(familleDeLaRegle(regle('format.date'))).toBeNull();
    expect(familleDeLaRegle(regle('budget.liste', { type: 'list' }))).toBeNull();
  });

  it('un compte seul ouvre une équipe ou en rejoint une, puis tout le programme se relit', async () => {
    reponses = { 'CHUB.FAMILLE.FOYER.LIRE': { foyer: null, droits: null } };
    const { bouton, saisir, clic } = await ouvrir(ProgrammeEquipePage);
    expect(bouton('Ouvrir une équipe').disabled).toBe(true);
    saisir(0, 'DSI');
    saisir(1, 'Alix');
    await clic(bouton('Ouvrir une équipe'));
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.FAMILLE.FOYER.CREER', { nom: 'DSI', pilote: { nom: 'Alix' } }, undefined, J2);
    expect(store.chargerTout).toHaveBeenCalledTimes(1);
    saisir(2, 'abc123');
    await clic(bouton('Rejoindre'));
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.FAMILLE.MEMBRES.REJOINDRE', { code: 'ABC123' }, undefined, J2);
  });

  it('un pilote voit le code d’invitation et retire un membre ; un observateur ne fait que lire', async () => {
    reponses = { 'CHUB.FAMILLE.FOYER.LIRE': { foyer: { nom: 'DSI' }, droits: { configurer: true } }, 'CHUB.FAMILLE.MEMBRES.LIRE': { membres: [MOI, INVITE] } };
    const pilote = await ouvrir(ProgrammeEquipePage);
    expect(pilote.el.textContent).toContain('ABC123');
    await pilote.clic(pilote.bouton('Modifier', 1));
    await pilote.clic(pilote.bouton('Retirer de l’équipe'));
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.FAMILLE.MEMBRES.MODIFIER', { id: 'm2', statut: 'retire' }, { expectedRevision: 3 }, J2);

    reponses['CHUB.FAMILLE.FOYER.LIRE'] = { foyer: { nom: 'DSI' }, droits: { configurer: false } };
    const lecteur = await ouvrir(ProgrammeEquipePage);
    expect(lecteur.bouton('Modifier')).toBeUndefined();
    expect(lecteur.bouton('Inviter un membre')).toBeUndefined();
  });

  it('un refus du serveur se dit sur place', async () => {
    reponses = { 'CHUB.FAMILLE.FOYER.LIRE': { foyer: null, droits: null } };
    chub.executerDonnees.mockRejectedValue(new Error('Code inconnu'));
    const { el, bouton, saisir, clic } = await ouvrir(ProgrammeEquipePage);
    saisir(2, 'zzz');
    await clic(bouton('Rejoindre'));
    expect(el.querySelector('[role=alert]')).not.toBeNull();
    expect(store.chargerTout).not.toHaveBeenCalled();
  });

  it('les règles se lisent dans la Jambe 2 ; sans le droit de régler, l’écran est en lecture seule', async () => {
    reponses = {
      'CHUB.ADMIN.PARAMETRES.LISTER': [regle('financement.a'), regle('cycle.b', { origin: 'administration', value: true }), regle('format.c')],
      'CHUB.REGLAGES.MES_DROITS.LIRE': { droits: { parametres: 'lire' } },
    };
    const { el } = await ouvrir(ProgrammeReglesPage);
    expect(chub.lireDonnees).toHaveBeenCalledWith('CHUB.ADMIN.PARAMETRES.LISTER', undefined, undefined, J2);
    expect(el.textContent).toContain('Règle financement.a');
    expect(el.textContent).not.toContain('Règle cycle.b');
    expect(el.textContent).not.toContain('Règle format.c');
    expect(el.querySelector('fieldset')?.disabled).toBe(true);
  });
});
