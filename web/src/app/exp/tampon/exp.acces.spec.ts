import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ChubClient } from '../../chub/chub-client.service';
import { ExpAcces } from './exp.acces';

describe('ExpAcces (branches optionnelles et catalogue de distribution EP_DST_)', () => {
  const creerAcces = () => {
    const chub = {
      lireDonnees: vi.fn().mockResolvedValue({ items: [] }),
      executerDonnees: vi.fn().mockResolvedValue({ ok: true }),
      apercevoirDonnees: vi.fn().mockResolvedValue({ ok: true }),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [ExpAcces, { provide: ChubClient, useValue: chub }],
    });
    return { acces: TestBed.inject(ExpAcces), chub };
  };

  it('passe un objet vide sur les lectures EP_EXP / EP_INS / EP_MCO / EP_INC sans instanceId', async () => {
    const { acces, chub } = creerAcces();

    await acces.listerManifestes();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.CORE.MANIFESTES.LISTER', {});

    await acces.listerDeploiements();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.INSTALL.DEPLOIEMENTS.LISTER', {});

    await acces.listerControles();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.INSTALL.CONTROLES.LISTER', {});

    await acces.lireEtatMco();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.MCO.ETAT.LIRE', {});

    await acces.listerSauvegardes();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.MCO.SAUVEGARDES.LISTER', {});

    await acces.listerRituels();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.MCO.RITUELS.LISTER', {});

    await acces.listerSecrets();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.MCO.SECRETS.LISTER', {});

    await acces.listerTickets();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.INCIDENTS.TICKETS.LISTER', {});

    await acces.simulerCapacite({ users: 10, opsTotal: 5000, replicas: null });
    expect(chub.apercevoirDonnees).toHaveBeenLastCalledWith('CHUB.EXP.PERF.SIMULER_CAPACITE', {
      users: 10,
      opsTotal: 5000,
    });
  });

  it('route les 8 opérations de distribution EP_DST_* avec et sans filtres', async () => {
    const { acces, chub } = creerAcces();

    await acces.lireCatalogueDistrib();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.DISTRIB.CATALOGUE.LIRE', {});
    await acces.lireCatalogueDistrib({ categorie: 'exploitation', q: 'programme', instanceId: 'eci_1' });
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.DISTRIB.CATALOGUE.LIRE', {
      categorie: 'exploitation',
      q: 'programme',
      instanceId: 'eci_1',
    });

    await acces.publierPaquetDistrib({
      appId: 'programme',
      label: 'Pilotage Programme',
      categorie: 'exploitation',
      latestVersion: '1.0.0',
    });
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.EXP.DISTRIB.PAQUET.PUBLIER', {
      appId: 'programme',
      label: 'Pilotage Programme',
      categorie: 'exploitation',
      latestVersion: '1.0.0',
    });

    await acces.enregistrerReleaseDistrib({
      packageId: 'pkg_1',
      version: '1.0.1',
      sha256: 'abc123',
    });
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER', {
      packageId: 'pkg_1',
      version: '1.0.1',
      sha256: 'abc123',
    });

    await acces.verifierCompatibiliteDistrib({ instanceId: 'eci_1', releaseId: 'rel_1' });
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER', {
      instanceId: 'eci_1',
      releaseId: 'rel_1',
    });

    await acces.lireMatriceFlotteDistrib();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.DISTRIB.MATRICE.LIRE', {});
    await acces.lireMatriceFlotteDistrib({ instanceId: 'eci_1', categorie: 'exploitation' });
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.EXP.DISTRIB.MATRICE.LIRE', {
      instanceId: 'eci_1',
      categorie: 'exploitation',
    });

    await acces.planifierInstallationDistrib({ instanceId: 'eci_1', releaseId: 'rel_1', remplacer: true });
    expect(chub.apercevoirDonnees).toHaveBeenLastCalledWith('CHUB.EXP.DISTRIB.INSTALLATION.PLANIFIER', {
      instanceId: 'eci_1',
      releaseId: 'rel_1',
      remplacer: true,
    });

    await acces.enregistrerInstallationDistrib({
      instanceId: 'eci_1',
      releaseId: 'rel_1',
      status: 'installe',
    });
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER', {
      instanceId: 'eci_1',
      releaseId: 'rel_1',
      status: 'installe',
    });

    await acces.planifierDesinstallationDistrib({ instanceId: 'eci_1', appId: 'programme', tables: ['t1'] });
    expect(chub.apercevoirDonnees).toHaveBeenLastCalledWith('CHUB.EXP.DISTRIB.DESINSTALLATION.PLANIFIER', {
      instanceId: 'eci_1',
      appId: 'programme',
      tables: ['t1'],
    });
  });
});
