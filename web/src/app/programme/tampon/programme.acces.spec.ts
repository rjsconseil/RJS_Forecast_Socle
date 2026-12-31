import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ChubClient } from '../../chub/chub-client.service';
import { ProgrammeAcces } from './programme.acces';

describe('ProgrammeAcces (branches optionnelles CHUB.PRG.* et CHUB.OPS.*)', () => {
  const creerAcces = () => {
    const chub = {
      lireDonnees: vi.fn().mockResolvedValue({ items: [] }),
      executerDonnees: vi.fn().mockResolvedValue({ ok: true }),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [ProgrammeAcces, { provide: ChubClient, useValue: chub }],
    });
    return { acces: TestBed.inject(ProgrammeAcces), chub };
  };

  it('passe un objet vide quand programId, notes, mitigationPlan, q ou summary sont absents', async () => {
    const { acces, chub } = creerAcces();

    await acces.cockpit();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.COCKPIT.LIRE', {});

    await acces.synchroniserCorpus();
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.PRG.CORPUS.SYNCHRONISER', {});

    await acces.listerProjets();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.PROJETS.LISTER', {});

    await acces.cheminCritique();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.PROJETS.CHEMIN_CRITIQUE', {});

    await acces.listerTachesProjet();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.TACHES.LISTER', {});
    await acces.listerTachesProjet({ programId: 'prg_1' });
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.TACHES.LISTER', { programId: 'prg_1' });
    await acces.listerTachesProjet({ projectId: 'pjt_1' });
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.TACHES.LISTER', { projectId: 'pjt_1' });

    await acces.transitionnerTacheProjet('ptk_1', 2, 'en_cours');
    expect(chub.executerDonnees).toHaveBeenLastCalledWith(
      'CHUB.PRG.TACHES.TRANSITIONNER',
      { id: 'ptk_1', status: 'en_cours' },
      { expectedRevision: 2 },
    );

    await acces.listerRisques();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.RISQUES.LISTER', {});
    await acces.listerRisques({ projectId: 'pjt_1' });
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.RISQUES.LISTER', { projectId: 'pjt_1' });

    await acces.matriceRisques();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.RISQUES.MATRICE.LIRE', {});

    await acces.cloreRisque('rsk_1', 3);
    expect(chub.executerDonnees).toHaveBeenLastCalledWith(
      'CHUB.PRG.RISQUES.CLORE',
      { id: 'rsk_1' },
      { expectedRevision: 3 },
    );

    await acces.listerLivrables();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.LIVRABLES.LISTER', {});

    await acces.autoEvolutionLire();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.AUTO_EVOLUTION.LIRE', {});

    await acces.listerLacunes();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.LACUNES.LISTER', {});

    await acces.listerDecisions();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.DECISIONS.LISTER', {});

    await acces.listerKb();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.KB.LISTER', {});

    await acces.executerTacheMcoReelle('mco_1');
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.PRG.MCO.EXECUTER_REEL', { id: 'mco_1' });

    await acces.supervisionCapturer();
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.PRG.SUPERVISION.CAPTURER', { source: 'manuel' });
  });

  it('route les middlewares transverses CHUB.OPS.* et les orchestrations N3 avec et sans options', async () => {
    const { acces, chub } = creerAcces();

    await acces.rechercherGlobal('gantt');
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.OPS.RECHERCHE.LIRE', { q: 'gantt', limite: '20' });
    await acces.rechercherGlobal('gantt', 5);
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.OPS.RECHERCHE.LIRE', { q: 'gantt', limite: '5' });

    await acces.suggererKb('sauvegarde');
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.OPS.KB.SUGGERER', { q: 'sauvegarde', limite: '4' });
    await acces.suggererKb('sauvegarde', 8);
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.OPS.KB.SUGGERER', { q: 'sauvegarde', limite: '8' });

    await acces.rechercherKbSql({});
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.OPS.KB.RECHERCHER', {});
    await acces.rechercherKbSql({ q: 'mco', category: 'procedure', status: 'publie' });
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.OPS.KB.RECHERCHER', {
      q: 'mco',
      category: 'procedure',
      status: 'publie',
    });

    await acces.ganttProjets();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.OPS.GOUVERNANCE.GANTT.LIRE', {});
    await acces.ganttProjets({ programId: 'prg_1', projectId: 'pjt_1' });
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.OPS.GOUVERNANCE.GANTT.LIRE', {
      programId: 'prg_1',
      projectId: 'pjt_1',
    });

    await acces.statistiquesSlaTickets();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.OPS.TICKETS.SLA.LIRE');

    await acces.emettreEvenementOps({
      sourceOutil: 'programme',
      famille: 'pilotage',
      categorie: 'alerte_mco',
      severite: 'P2',
      titre: 'Dérive MCO',
    });
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.OPS.EMETTRE', {
      schema: 'rjsf-ops-event/v1',
      sourceOutil: 'programme',
      famille: 'pilotage',
      categorie: 'alerte_mco',
      severite: 'P2',
      titre: 'Dérive MCO',
    });

    await acces.budgetProjet('pjt_1');
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.PROJETS.BUDGET.LIRE', { id: 'pjt_1' });

    await acces.creerEnveloppeProjet('pjt_1', { amount: 2500, fundingSource: 'cycle' });
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.PRG.PROJETS.ENVELOPPE.CREER', {
      id: 'pjt_1',
      amount: 2500,
      fundingSource: 'cycle',
    });

    await acces.escaladerRisque('rsk_1');
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.PRG.RISQUES.ESCALADER', { id: 'rsk_1' });
    await acces.escaladerRisque('rsk_1', { severity: 'P1', note: 'Blocage critique' });
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.PRG.RISQUES.ESCALADER', {
      id: 'rsk_1',
      severity: 'P1',
      note: 'Blocage critique',
    });

    await acces.exporterDecisionMarkdown('dec_1');
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.PRG.DECISIONS.MARKDOWN', { id: 'dec_1' });
  });
});
