import { TestBed } from '@angular/core/testing';
import { ChubClient } from '../chub/chub-client.service';
import { CHUB_CONTRATS } from '../chub/chub-contrats.gen';
import { checkApplication } from '../platform/install-application';
import { FAMILLE_APPLICATION, resolveFamilleTarget } from './famille.application';
import { lienVers, pageDe, rubriqueDe } from './famille-parcours';
import { FamilleAcces } from './tampon/famille-acces';
import { composerEntree, erreursDeSaisie, saisieInitiale, type Geste } from './tampon/famille-formulaire';
import { parSujet } from './tampon/famille-accueil';
import { echelleDuPlafond, effetDuPlafond, plafondEcrit, plafondLu } from './tampon/famille-plafonds';
import { avancer, joursDe, moisDuCycle, periodeDe, titreDe } from './tampon/famille-jours';
import { codesDe, texteDuCode } from './tampon/famille-textes';
import { detacher, enSaisie } from './tampon/gestes/champs';

describe('Budget Famille · tampon et adresses', () => {
  it('se déclare comme une application neuve et complète', () => {
    expect(checkApplication(FAMILLE_APPLICATION)).toEqual([]);
    expect(FAMILLE_APPLICATION.builtOn).toBeUndefined();
    expect(FAMILLE_APPLICATION.quickActions!({ connected: false, tone: 'budget' } as never)).toEqual([]);
    expect(FAMILLE_APPLICATION.quickActions!({ connected: true, tone: 'budget' } as never).map((a) => a.link)).toEqual(['/famille/recapitulatif', '/famille/mouvements', '/famille/projets']);
  });

  it('conduit chaque cible neutre et chaque fait du foyer à la page qui le gère', () => {
    expect(resolveFamilleTarget({ kind: 'page', page: 'plafonds' } as never)).toEqual({ link: '/famille/plafonds' });
    for (const [cible, lien] of [
      [{ kind: 'line', id: 'm1' }, '/famille/mouvements'], [{ kind: 'project', coreProjectId: 'p1' }, '/famille/projets/p1'], [{ kind: 'project' }, '/famille/projets'], [{ kind: 'task', projectId: 'p1' }, '/famille/projets/p1'],
      [{ kind: 'task' }, '/famille/projets'], [{ kind: 'center', id: 'c' }, '/famille/budget'], [{ kind: 'goal' }, '/famille/objectifs'], [{ kind: 'core-project', id: 'p2' }, '/famille/projets/p2'], [{ kind: 'decisions' }, '/famille/votes'], [{ kind: 'core-tasks' }, '/famille/taches'],
    ] as const) expect(resolveFamilleTarget(cible as never)?.link).toBe(lien);
    expect(lienVers('sujet', 's1', 'p1')).toEqual({ lien: '/famille/projets/p1', requete: { onglet: 'votes', sujet: 's1' } });
    expect(['poste', 'cycle', 'objectif', 'projet', 'sujet', 'jalon', 'mouvement'].map((type) => lienVers(type, 'x').lien)).toEqual(
      ['/famille/plafonds', '/famille/cloture', '/famille/objectifs', '/famille/projets/x', '/famille/votes', '/famille/taches', '/famille/mouvements']);
    expect(lienVers('jalon', 'j', 'p1').requete).toEqual({});
    expect(rubriqueDe('projets/:id').cle).toBe('projets');
    expect(rubriqueDe('inconnue').cle).toBe('foyer');
    expect(pageDe('inconnue').slug).toBe('');
  });

  it('compte une seule fois une question qui attend un avis et un vote', () => {
    const attente = { id: 'a', type: 'avis', sujetId: 's1', sujet: 'Quel hôtel ?', projetId: 'p1', projet: 'Japon', dateLimite: null, relance: false, nombre: 1 };
    expect(parSujet([attente, { ...attente, id: 'b', type: 'vote', relance: true }, { ...attente, id: 'c', sujetId: 's2' }]).map((a) => [a.sujetId, a.vote, a.relance])).toEqual([['s1', true, true], ['s2', false, false]]);
  });

  it('règle un plafond : échelle, effet et niveau, sans plafond compris', () => {
    expect(echelleDuPlafond(null, 0)).toEqual({ pas: 500, max: 15000 });
    expect([200000, 900000, 5000000].map((c) => echelleDuPlafond(c, 0).pas)).toEqual([5000, 10000, 10000]);
    expect(effetDuPlafond(null, 5000)).toEqual({ ecartCents: null, depasse: false, part: null, niveau: 'none' });
    expect([20, 60, 80, 95, 120].map((part) => effetDuPlafond(10000, part * 100).niveau)).toEqual(['low', 'mid', 'high', 'near', 'over']);
    expect(effetDuPlafond(10000, 12000)).toMatchObject({ ecartCents: 2000, depasse: true });
    expect([plafondEcrit(null), plafondEcrit(12050), plafondLu(''), plafondLu('120,5'), plafondLu('-3'), plafondLu('abc')]).toEqual(['', '120,5', null, 12050, 'invalid', 'invalid']);
  });

  it('traduit une saisie en montants, dates et choix, et n’envoie que ce qui a changé', () => {
    const geste: Geste = {
      cle: 'x', titre: 't', demande: 'CHUB.FAMILLE.LOTS.MODIFIER', fixe: { id: 'l1' }, revision: 3, valeurs: { nom: 'Vols', montant: '3200' },
      champs: [{ cle: 'nom', type: 'texte', label: 'n', requis: true }, { cle: 'montant', type: 'montant', label: 'm' }, { cle: 'jour', type: 'date', label: 'j' }, { cle: 'libre', type: 'case', label: 'c' }, { cle: 'cache', type: 'texte', label: 'k', requis: true, visible: (s) => s['libre'] === true }],
    };
    const initiale = saisieInitiale(geste);
    expect(composerEntree(geste, initiale)).toEqual({ id: 'l1' });
    expect(composerEntree(geste, { ...initiale, montant: '3 250,40' })).toEqual({ id: 'l1', montant: 3250.4 });
    expect(composerEntree({ ...geste, complet: true }, initiale)).toEqual({ id: 'l1', nom: 'Vols', montant: 3200, jour: null, libre: false });
    expect(Object.keys(erreursDeSaisie(geste, { ...initiale, nom: ' ', montant: 'abc' }))).toEqual(['nom', 'montant']);
    expect(erreursDeSaisie(geste, { ...initiale, libre: true })).toEqual({ cache: 'libelle.famille.erreur.champ-a-remplir' });
    expect([enSaisie(null), enSaisie(1250)]).toEqual(['', '12,5']);
    expect(detacher({ cle: 'p', 'part:a': 60, 'part:b': 40 }, 'part')).toEqual({ reste: { cle: 'p' }, groupe: [['a', 60], ['b', 40]] });
  });

  it('demande au serveur des semaines entières, quel que soit le mois', () => {
    expect(periodeDe('mois', '2026-11-20')).toEqual({ debut: '2026-10-26', fin: '2026-12-06' });
    expect(periodeDe('semaine', '2026-11-22')).toEqual({ debut: '2026-11-16', fin: '2026-11-22' });
    expect(periodeDe('annee', '2026-11-20')).toEqual({ debut: '2026-01-01', fin: '2026-12-31' });
    expect([avancer('mois', '2026-01-31', 1), avancer('semaine', '2026-12-30', 1), avancer('annee', '2026-05-05', -1)]).toEqual(['2026-02-01', '2027-01-06', '2025-01-01']);
    expect(joursDe({ debut: '2026-10-24', fin: '2026-10-27' })).toEqual(['2026-10-24', '2026-10-25', '2026-10-26', '2026-10-27']);
    expect([titreDe('mois', '2026-11-20'), titreDe('annee', '2026-11-20'), moisDuCycle('2026-12')]).toEqual(['Novembre 2026', '2026', 'Décembre 2026']);
  });

  it('nomme chaque code calculé par la base, et rend tel quel un code inconnu', () => {
    for (const famille of ['groupe', 'phase', 'etat', 'alerte', 'evenement', 'bloc'] as const) for (const code of codesDe(famille)) expect(texteDuCode(famille, code)).not.toMatch(/^libelle\.|^$/);
    expect([texteDuCode('etat', 'nouveau'), texteDuCode('etat', null)]).toEqual(['nouveau', '']);
  });

  it('ne passe que par le bus CHUB, avec la clé d’envoi des seules demandes qui la lisent', async () => {
    const chub = { lireDonnees: vi.fn().mockResolvedValue({}), apercevoirDonnees: vi.fn().mockResolvedValue({}), executerDonnees: vi.fn().mockResolvedValue({}), telecharger: vi.fn().mockResolvedValue('fichier'), declencherTelechargement: vi.fn() };
    TestBed.configureTestingModule({ providers: [{ provide: ChubClient, useValue: chub }] });
    const acces = TestBed.inject(FamilleAcces);
    await acces.lire('CHUB.FAMILLE.COCKPIT.LIRE');
    await acces.apercevoir('CHUB.FAMILLE.MOUVEMENTS.APERCEVOIR', { montant: 1 });
    await acces.executer('CHUB.FAMILLE.LOTS.CREER', { nom: 'a' }, { requestKey: 'k1' } as never);
    await acces.executer('CHUB.FAMILLE.LOTS.MODIFIER', { nom: 'b' }, { requestKey: 'k2', expectedRevision: 4 } as never);
    await acces.telecharger('CHUB.FAMILLE.RECAPITULATIF.EXPORTER_CSV', {});
    expect(CHUB_CONTRATS['CHUB.FAMILLE.LOTS.MODIFIER'].idempotence).toBeFalsy();
    expect(chub.executerDonnees.mock.calls.map((c) => c[2])).toEqual([{ requestKey: 'k1' }, { expectedRevision: 4 }]);
    expect(chub.declencherTelechargement).toHaveBeenCalledWith('fichier');
  });
});
