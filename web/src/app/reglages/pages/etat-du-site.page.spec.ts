import { TestBed } from '@angular/core/testing';
import { Api } from '../../core/api.service';
import type { EtatDuSite, NuitDuSite } from '../../core/etat-du-site';
import { dureeLisible, nombreDAnomalies, pointsARegarder, ReglagesEtatDuSitePage, tailleLisible } from './etat-du-site.page';

const nuit = (x: Partial<NuitDuSite> = {}): NuitDuSite => ({
  le: '2026-12-23T02:30:00.000Z', dureeMs: 4100, etat: 'ok', sauvegarde: { fichier: 'site-nuit.dump', octets: 1432749 },
  restauration: { reussie: true, tables: 156 }, integrite: { controles: 170, resultatsRecalcules: 108, anomalies: [] },
  rotation: { gardees: 12, retirees: 0 }, preparation: { profils: 4 }, erreurs: [], ...x,
});
const avecAnomalies = nuit({ etat: 'anomalies', integrite: { controles: 170, resultatsRecalcules: 108, anomalies: [{ regle: 'BASE-LIENS', nombre: 2, message: 'Liens vers une ligne absente' }] } });
const ratee = nuit({ le: '2026-12-22T02:30:00.000Z', etat: 'echec', sauvegarde: null, restauration: null, integrite: null, rotation: null, erreurs: [{ etape: 'sauvegarde', message: 'pg_dump introuvable' }] });
const flush = () => new Promise((r) => setTimeout(r));

async function ouvrir(etatDuSite: () => Promise<EtatDuSite>) {
  TestBed.configureTestingModule({ imports: [ReglagesEtatDuSitePage], providers: [{ provide: Api, useValue: { etatDuSite } }] });
  const f = TestBed.createComponent(ReglagesEtatDuSitePage);
  f.detectChanges();
  await flush();
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('Réglages › État du site', () => {
  it('dit ce qu’il y a à regarder, sinon rien', () => {
    expect(pointsARegarder(null)).toEqual([]);
    expect(pointsARegarder({ etat: 'ok', derniereSauvegardeLe: null, nuits: [nuit()] })).toEqual([]);
    expect(pointsARegarder({ etat: 'anomalies', derniereSauvegardeLe: null, nuits: [avecAnomalies] }).at(-1)).toBe('Liens vers une ligne absente (2)');
    expect(pointsARegarder({ etat: 'echec', derniereSauvegardeLe: null, nuits: [ratee] }).at(-1)).toBe('Sauvegarde et restauration d’essai : pg_dump introuvable');
    expect(pointsARegarder({ etat: 'jamais', derniereSauvegardeLe: null, nuits: [] }).length).toBe(1);
    expect([nombreDAnomalies(null), nombreDAnomalies(avecAnomalies)]).toEqual([0, 2]);
    expect([dureeLisible(200), dureeLisible(4100), dureeLisible(130_000)]).toEqual(['1 s', '4 s', '2 min']);
    expect([tailleLisible(20_400), tailleLisible(1432749)]).toEqual(['20 Ko', '1,4 Mo']);
  });

  it('montre la dernière nuit en chiffres et les nuits en tableau', async () => {
    const el = await ouvrir(async () => ({ etat: 'anomalies', derniereSauvegardeLe: '2026-12-23T02:30:00.000Z', nuits: [avecAnomalies, ratee] }));
    const chiffres = [...el.querySelectorAll('.astra-kpi strong')].map((x) => x.textContent);
    expect([chiffres[0], chiffres[2], chiffres[3]]).toEqual(['À regarder', '170', '2']);
    const lignes = [...el.querySelectorAll<HTMLElement>('tbody tr')];
    expect(lignes.map((l) => l.dataset['etat'])).toEqual(['anomalies', 'echec']);
    expect(lignes[0].textContent).toContain('156 tables identiques');
    expect(lignes[0].textContent).toContain('2 anomalies');
    expect(lignes[1].textContent).toContain('Sauvegarde et restauration d’essai');
  });

  it('dit qu’aucune nuit n’est notée, et l’erreur de lecture', async () => {
    const vide = await ouvrir(async () => ({ etat: 'jamais', derniereSauvegardeLe: null, nuits: [] }));
    expect(vide.textContent).toContain('Pas encore lancé');
    expect(vide.querySelector('table')).toBeNull();
    TestBed.resetTestingModule();
    const refus = await ouvrir(async () => { throw new Error('Accès refusé'); });
    expect(refus.querySelector('[role=alert]')?.textContent).toContain('Accès refusé');
  });
});
