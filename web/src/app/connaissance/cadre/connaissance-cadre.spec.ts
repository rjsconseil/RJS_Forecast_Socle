import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import '../../platform/interfaces.gen';
import { texteDuSite } from '../../core/textes';
import { SuiteEcran } from '../../suite-cadre/essais/suite-ecran';
import { SuiteLinks } from '../../suite-cadre';
import { ConnaissanceAcces } from '../tampon/connaissance.acces';
import { ConnaissanceCadrePage } from './connaissance-cadre.page';

async function ouvrir(espaces: unknown[], articles: unknown[]) {
  const acces = {
    listerEspaces: vi.fn().mockResolvedValue({ items: espaces, articlesSansEspace: 0, totalArticles: articles.length }),
    listerArticles: vi.fn().mockResolvedValue({ items: articles }),
    exporterArticles: vi.fn().mockRejectedValue(new Error('refus')),
  };
  TestBed.configureTestingModule({
    imports: [ConnaissanceCadrePage],
    providers: [provideRouter([]), { provide: ConnaissanceAcces, useValue: acces }],
  });
  const ecran = new SuiteEcran(TestBed.createComponent(ConnaissanceCadrePage));
  await ecran.pret();
  return { acces, ecran };
}

describe('Connaissance · le cadre de la petite sœur', () => {
  it('porte le nom de la famille et signale les brouillons à relire', async () => {
    const { ecran } = await ouvrir([{ id: 'kbs_1', status: 'actif' }], [{ id: 'kba_1', status: 'brouillon' }]);
    expect(ecran.un('.suite-lineage').textContent?.trim()).toBe('Forecast');
    expect(ecran.texte).toContain(texteDuSite('libelle.connaissance.focus.brouillons-titre'));
  });

  it('tout est publié : le cadre le dit, et un export refusé se lit', async () => {
    const { acces, ecran } = await ouvrir([{ id: 'kbs_1', status: 'actif' }], [{ id: 'kba_1', status: 'publie' }]);
    expect(ecran.texte).toContain(texteDuSite('libelle.connaissance.focus.ok-titre'));
    await ecran.appuyer('libelle.connaissance.btn.exporter');
    expect(acces.exporterArticles).toHaveBeenCalled();
    expect(ecran.tous('[role="alert"]').length).toBeGreaterThan(0);
  });

  it('une base vide propose de créer le premier espace', async () => {
    const { ecran } = await ouvrir([], []);
    const aller = vi.spyOn(TestBed.inject(SuiteLinks), 'open').mockReturnValue(undefined as never);
    expect(ecran.texte).toContain(texteDuSite('libelle.connaissance.vide.titre'));
    await ecran.appuyer('libelle.connaissance.btn.creer-espace');
    expect(aller).toHaveBeenCalledWith('connaissance-espaces');
  });
});
