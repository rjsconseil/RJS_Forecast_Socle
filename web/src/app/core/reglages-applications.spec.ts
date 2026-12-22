import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { expectChub, flushChub } from '../chub/chub-testing';
import { applyListes, listeDApplication } from './listes';
import { ReglagesApplicationsService } from './reglages-applications';
import { famillesDesApplications, genreDuReglage } from '../reglages/editeurs/parametres-du-site';
import { pageDuReglage } from '../reglages/pages/historique.page';

describe('Réglages des applications autonomes', () => {
  it('une liste d’application sert ses valeurs d’origine, puis les libellés et l’ordre réglés', () => {
    const etats = listeDApplication<'ouvert' | 'clos'>('essai', 'etats', [{ cle: 'ouvert', libelle: 'Ouvert' }, { cle: 'clos', libelle: 'Clos' }]);
    expect(etats.clos).toBe('Clos');
    applyListes([{ key: 'aa.essai.etats', valeurs: [{ cle: 'clos', libelle: 'Fermé' }, { cle: 'ouvert', libelle: 'Ouvert' }] }]);
    expect(Object.entries(etats)).toEqual([['clos', 'Fermé'], ['ouvert', 'Ouvert']]);
    expect(listeDApplication('essai', 'etats', [])).toBe(etats);
    // Lue avant que l'écran ne la demande : la table est créée par la lecture et garde les valeurs réglées.
    applyListes([{ key: 'aa.essai.phases', valeurs: [{ cle: 'a', libelle: 'Réglée' }] }]);
    expect(listeDApplication('essai', 'phases', [{ cle: 'a', libelle: 'Origine' }])['a']).toBe('Réglée');
  });

  it('les paramètres d’une application se rangent dans Paramètres du site, une famille par application', () => {
    expect(pageDuReglage('aa.essai.joursDAlerte')).toBe('parametres');
    expect(pageDuReglage('liste.aa.essai.etats')).toBe('listes');
    expect(genreDuReglage('aa.essai.methode')).toBe('application');
    expect(famillesDesApplications([
      { key: 'aa.essai.a', group: 'Application Essai' }, { key: 'seuil.jauges', group: 'Seuils' },
      { key: 'aa.autre.b', group: 'Application Autre' }, { key: 'aa.essai.c', group: 'Application Essai' },
    ])).toEqual([
      { famille: 'Application Essai', keys: ['aa.essai.a', 'aa.essai.c'], colonne: 1 },
      { famille: 'Application Autre', keys: ['aa.autre.b'], colonne: 2 },
    ]);
  });

  it('lit les paramètres en vigueur et fait évaluer les calculs par le serveur', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(ReglagesApplicationsService);
    const http = TestBed.inject(HttpTestingController);
    expect(service.parametre('essai', 'joursDAlerte', 7)).toBe(7);
    const lu = service.charger();
    flushChub(expectChub(http, 'CHUB.AA.REGLAGES.LIRE'), { applications: [{ application: 'essai', libelle: 'Essai', parametres: { joursDAlerte: 10 }, listes: {}, calculs: [] }] });
    await lu;
    expect(service.parametre('essai', 'joursDAlerte', 7)).toBe(10);
    expect(service.parametre('essai', 'absent', 'x')).toBe('x');
    const calcul = service.calculer('essai', [{ cle: 'avancement', entrees: { approuves: 1, total: 4 } }]);
    const req = expectChub(http, 'CHUB.AA.CALCULS.SIMULER');
    expect(req.request.body.entree).toEqual({ app: 'essai', calculs: [{ cle: 'avancement', entrees: { approuves: 1, total: 4 } }] });
    flushChub(req, { resultats: [{ cle: 'avancement', valeur: 25 }] });
    expect(await calcul).toEqual([25]);
    // Sans réponse du serveur, les valeurs d'origine restent servies.
    const echec = service.charger();
    expectChub(http, 'CHUB.AA.REGLAGES.LIRE').flush('non', { status: 500, statusText: 'Erreur' });
    await echec;
    expect(service.parametre('essai', 'joursDAlerte', 7)).toBe(10);
    http.verify();
  });
});
