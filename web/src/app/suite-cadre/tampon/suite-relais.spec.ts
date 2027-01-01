import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChubClient } from '../../chub/chub-client.service';
import { SuiteRelais, type SuiteOpsEvent } from './suite-relais';

const evenement: SuiteOpsEvent = {
  sourceOutil: 'OUT-MCO-01', famille: 'mco', composant: 'exp-mco', categorie: 'bug', severite: 'P2', titre: 'Panne',
  description: '', cleDeduplication: '', programId: null, contexte: { route: '/exploitation/mco' },
};

describe('SuiteRelais · la recherche et le signalement de toute la suite', () => {
  const lireDonnees = vi.fn();
  const executerDonnees = vi.fn();
  let relais: SuiteRelais;

  beforeEach(() => {
    vi.useFakeTimers();
    lireDonnees.mockReset().mockResolvedValue({ items: [{ id: 't1' }] });
    executerDonnees.mockReset().mockResolvedValue({ deduplique: false, ticket: { id: 't1', code: 'TCK-1' } });
    TestBed.configureTestingModule({ providers: [{ provide: ChubClient, useValue: { lireDonnees, executerDonnees } }] });
    relais = TestBed.inject(SuiteRelais);
  });
  afterEach(() => vi.useRealTimers());

  it('une frappe rapide ne part qu’une fois, avec sa dernière version', async () => {
    const demandes = [relais.rechercher('sau'), relais.rechercher(' sauvegarde ')];
    expect(relais.rechercheEnCours()).toBe(true);
    await vi.runAllTimersAsync();
    await Promise.all(demandes);
    expect(lireDonnees).toHaveBeenCalledTimes(1);
    expect(lireDonnees).toHaveBeenCalledWith('CHUB.OPS.RECHERCHE.LIRE', { q: 'sauvegarde', limite: '20' });
    expect(relais.resultats()).toHaveLength(1);
    expect(relais.rechercheEnCours()).toBe(false);
  });

  it('une demande vide efface la liste sans rien demander', async () => {
    const demande = relais.rechercher('   ');
    await vi.runAllTimersAsync();
    await demande;
    expect(lireDonnees).not.toHaveBeenCalled();
    expect(relais.resultats()).toEqual([]);
  });

  it('un refus de recherche vide la liste et se dit', async () => {
    lireDonnees.mockRejectedValue(new Error('coupure'));
    const demande = relais.rechercher('panne');
    await vi.runAllTimersAsync();
    await demande;
    expect(relais.resultats()).toEqual([]);
    expect(relais.erreurRecherche()).toBeTruthy();
  });

  it('un signalement part au protocole commun, sans champ vide', async () => {
    const recu = await relais.signaler(evenement);
    expect(recu?.ticket?.code).toBe('TCK-1');
    const [commande, corps] = executerDonnees.mock.calls[0];
    expect(commande).toBe('CHUB.OPS.EMETTRE');
    expect(corps).toMatchObject({ schema: 'rjsf-ops-event/v1', sourceOutil: 'OUT-MCO-01', composant: 'exp-mco', acteur: { type: 'humain' } });
    expect(corps).not.toHaveProperty('description');
    expect(corps).not.toHaveProperty('programId');
    expect(corps).not.toHaveProperty('cleDeduplication');
  });

  it('un envoi refusé rend null, dit pourquoi, puis s’oublie', async () => {
    executerDonnees.mockRejectedValue(new Error('coupure'));
    expect(await relais.signaler({ ...evenement, description: 'détail', cleDeduplication: 'c', programId: 'p' })).toBeNull();
    expect(executerDonnees.mock.calls[0][1]).toMatchObject({ description: 'détail', cleDeduplication: 'c', programId: 'p' });
    expect(relais.erreurEnvoi()).toBeTruthy();
    relais.oublierErreurEnvoi();
    expect(relais.erreurEnvoi()).toBeNull();
  });
});
