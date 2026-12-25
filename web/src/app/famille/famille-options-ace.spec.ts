import { ouvrirFamille, porteFamille, reponsesFamille } from './testing/famille.testing';
import type { DetailActifsFamille } from './tampon';

const DETAIL_ACTIFS: DetailActifsFamille = {
  patrimoineId: 'pat_fam',
  actifsActifs: true,
  liquiditesCents: 1500000,
  activeAssetCount: 1,
  disposedAssetCount: 0,
  actifsAcquisitionCents: 500000,
  actifsValeurActuelleCents: 520000,
  actifsEcartValeurCents: 20000,
  actifsPartPatrimoineCents: 500000,
  actifsPartBudgetCents: 0,
  patrimoineTotalCents: 2020000,
  valuationMethod: 'compound',
  standardRates: {
    immobilier: { type: 'immobilier', label: 'Immobilier', annualRatePct: 2, annualRateBps: 200 },
    vehicule: { type: 'vehicule', label: 'Véhicule', annualRatePct: -15, annualRateBps: -1500 },
  },
  assets: [{
    id: 'ast_1', patrimoineId: 'pat_fam', revision: 1, label: 'Livret or', assetType: 'immobilier', assetTypeLabel: 'Immobilier',
    status: 'active', acquisitionDate: '2026-10-01', acquisitionValueCents: 500000, patrimoineContributionCents: 500000,
    budgetContributionCents: 0, fundingMode: 'patrimoine', annualRatePct: null, effectiveAnnualRatePct: 2,
    valuationMethod: null, effectiveValuationMethod: 'compound', residualValueCents: 0, currentValueCents: 520000,
    valueDeltaCents: 20000, disposalDate: null, disposalValueCents: null, note: null,
  }],
};

describe('Budget Famille · options conditionnelles A (actifs), C (étalement), E (cadences)', () => {
  it('A · masque les actifs par défaut et les affiche lorsque patrimoine.actifsActifs est actif', async () => {
    const defaut = await ouvrirFamille('/famille/patrimoine');
    expect(defaut.page().querySelector('[data-famille-actifs]')).toBeNull();

    const base = reponsesFamille();
    const actif = await ouvrirFamille('/famille/patrimoine', porteFamille({
      ...base,
      'CHUB.FAMILLE.PATRIMOINE.LIRE': { ...base['CHUB.FAMILLE.PATRIMOINE.LIRE'], actifsActifs: true, detailActifs: DETAIL_ACTIFS },
    }));
    const bloc = actif.page().querySelector('[data-famille-actifs]');
    expect(bloc).not.toBeNull();
    expect(bloc?.textContent).toContain('Livret or');
    expect(bloc?.textContent).toContain('20');
  });

  it('C · masque l’étalement par défaut et l’affiche lorsque financement.etalementActif est actif', async () => {
    const toutes = reponsesFamille();
    const base = toutes['CHUB.FAMILLE.PROJETS.LIRE'];
    const id = base.projet.id;
    const defaut = await ouvrirFamille(`/famille/projets/${id}?onglet=finances`);
    expect(defaut.page().querySelector('[data-famille-etalement]')).toBeNull();

    const actif = await ouvrirFamille(`/famille/projets/${id}?onglet=finances`, porteFamille({
      ...toutes,
      'CHUB.FAMILLE.PROJETS.LIRE': {
        ...base,
        projet: {
          ...base.projet,
          etalementActif: true,
          etalement: { periodes: 6, parPeriodeCents: 50000, debut: '2026-12', provisionneCents: 100000, epargneAffecteeCents: 100000, dotationPeriodeCents: 50000 },
        },
      },
    }));
    const bloc = actif.page().querySelector('[data-famille-etalement]');
    expect(bloc).not.toBeNull();
    expect(bloc?.textContent).toContain('2026-12');
    expect(bloc?.textContent).toContain('500');
  });

  it('E · masque la cadence quand une seule est autorisée et l’affiche en multi-cadences', async () => {
    const defaut = await ouvrirFamille('/famille/reglages');
    expect(defaut.page().querySelector('[data-famille-cadence]')).toBeNull();

    const toutes = reponsesFamille();
    const baseFoyer = toutes['CHUB.FAMILLE.FOYER.LIRE'];
    const actif = await ouvrirFamille('/famille/reglages', porteFamille({
      ...toutes,
      'CHUB.FAMILLE.FOYER.LIRE': {
        ...baseFoyer,
        foyer: { ...baseFoyer.foyer!, cadence: 'quarterly', cadencesAutorisees: ['monthly', 'quarterly'], cyclesClos: false },
      },
    }));
    const bloc = actif.page().querySelector('[data-famille-cadence]');
    expect(bloc).not.toBeNull();
    expect(bloc?.textContent).toContain('Trimestrielle');
  });
});
