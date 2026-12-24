import { ouvrirFamille, porteFamille, reponsesFamille } from './testing/famille.testing';

const lues = reponsesFamille();
const vue = lues['CHUB.FAMILLE.PROJETS.LIRE'];
const fiche = '/famille/projets/' + vue.projet.id + '?onglet=votes';
const [hotel, activites] = vue.sujets.filter((s) => s.statut === 'ouvert');
type Ecran = Awaited<ReturnType<typeof ouvrirFamille>>;
const question = (ecran: Ecran, id: string) => ecran.page().querySelector('#sujet-' + id)!;
const envois = (ecran: Ecran) => ecran.porte.executer.mock.calls.map(([, entree]) => entree['choix']);
/** La fiche du projet, avec la première question changée. */
const avec = (change: object) => { const donnees = reponsesFamille(); Object.assign(donnees['CHUB.FAMILLE.PROJETS.LIRE'].sujets.find((s) => s.id === hotel.id)!, change); return porteFamille(donnees); };
const enfant = (donnees: ReturnType<typeof reponsesFamille>, poidsVote: number) => {
  const foyer = donnees['CHUB.FAMILLE.FOYER.LIRE'], moi = foyer.membres.find((m) => m.nom === 'Dany')!;
  Object.assign(moi, { poidsVote });
  Object.assign(foyer, { moi, droits: { configurer: false, gerer: false, voirBudget: false, contribuer: true } });
  return donnees;
};

describe('Budget Famille · avis et votes', () => {
  it('ce qui m’attend vient d’abord, et le bouton du titre y mène', async () => {
    const ecran = await ouvrirFamille('/famille/votes');
    expect(ecran.page().querySelector('famille-sujets h2')!.textContent).toContain('À toi de répondre');
    await ecran.cliquer('Voter · ' + hotel.titre);
    await vi.waitFor(async () => { await ecran.poser(); expect(question(ecran, hotel.id).querySelector('.is-vise')).toBeTruthy(); });
    await ecran.cliquer('Décisions prises', ecran.page().querySelector('famille-compteurs')!);
    await vi.waitFor(async () => { await ecran.poser(); expect([...ecran.page().querySelectorAll('famille-sujets h2')].map((h) => h.textContent)).toHaveLength(1); });
  });

  it('un seul choix : un clic vote, et un autre clic change d’avis avec un retour possible', async () => {
    const [, autre] = hotel.options, mien = [{ optionId: hotel.options[0].id, valeur: 1 }];
    const ecran = await ouvrirFamille(fiche, avec({ monBulletin: mien }));
    const ton = ecran.boutons(question(ecran, hotel.id)).find((b) => b.textContent!.includes('Ton choix'))!;
    expect(ton.disabled).toBe(true);
    await ecran.cliquer('Je choisis', question(ecran, hotel.id));
    expect(envois(ecran)[0]).toEqual([{ optionId: autre.id, valeur: 1 }]);
    await ecran.cliquer('Annuler', ecran.page().querySelector('.astra-toast')!);
    expect(envois(ecran)[1]).toEqual(mien);
  });

  it('une note par proposition part au clic, les autres notes restent', async () => {
    const [a, b] = activites.options, donnees = reponsesFamille();
    donnees['CHUB.FAMILLE.PROJETS.LIRE'].sujets.find((s) => s.id === activites.id)!.monBulletin = [{ optionId: a.id, valeur: 2 }];
    const ecran = await ouvrirFamille(fiche, porteFamille(donnees));
    await ecran.cliquer('5', question(ecran, activites.id).querySelectorAll('.fam-notes')[1]);
    expect(envois(ecran)[0]).toEqual([{ optionId: a.id, valeur: 2 }, { optionId: b.id, valeur: 5 }]);
  });

  it('un classement se compose, puis s’envoie en une fois', async () => {
    const ecran = await ouvrirFamille(fiche, avec({ mode: 'classement', monBulletin: [] }));
    const cartes = question(ecran, hotel.id).querySelectorAll('famille-proposition');
    await ecran.cliquer('Ma préférée ensuite', cartes[1]);
    await ecran.cliquer('Ma préférée ensuite', cartes[0]);
    expect(ecran.porte.executer).not.toHaveBeenCalled();
    expect(cartes[0].textContent).toContain('Mon choix n° 2');
    await ecran.cliquer('Envoyer mon classement');
    expect(envois(ecran)[0]).toEqual([{ optionId: hotel.options[1].id, valeur: 1 }, { optionId: hotel.options[0].id, valeur: 2 }]);
  });

  it('un enfant sait ce que vaut sa voix, ne voit pas l’enveloppe et ne décide pas', async () => {
    const ecran = await ouvrirFamille(fiche, porteFamille(enfant(reponsesFamille(), 0)));
    expect(ecran.texte()).toContain('il ne compte pas dans le résultat');
    expect(ecran.texte()).not.toContain('Reste de l’enveloppe');
    expect(ecran.boutons().some((b) => b.textContent!.includes('Prendre la décision'))).toBe(false);
  });

  it('un vote secret cache les voix ; un délai passé explique pourquoi on ne vote plus', async () => {
    const options = hotel.options.map((o) => ({ ...o, voix: null, scoreCentiemes: null, rang: null, votes: [] }));
    const ecran = await ouvrirFamille(fiche, avec({ secret: true, cache: true, delaiPasse: true, gagnantId: null, options }));
    const sujet = question(ecran, hotel.id);
    expect(sujet.querySelector('.fam-voix')).toBeNull();
    expect(sujet.textContent).toContain('Le délai est passé');
    expect(sujet.querySelector('.fam-prop-vote')).toBeNull();
  });

  it('ouvrir un vote en trois étapes, puis proposer aussitôt', async () => {
    const ecran = await ouvrirFamille(fiche);
    ecran.porte.executer.mockResolvedValueOnce({ sujetId: 'fbs_neuf' });
    await ecran.cliquer('Ouvrir un vote');
    await ecran.saisir('titre', 'Quel vol ?');
    await ecran.valider();
    await ecran.saisir('secret', true);
    expect(ecran.page().querySelector('.fam-resume')!.textContent).toContain('Chacun ne voit que son vote');
    await ecran.valider();
    await ecran.valider();
    expect(ecran.porte.executer.mock.calls[0].slice(0, 2)).toEqual(['CHUB.FAMILLE.SUJETS.CREER', expect.objectContaining({ id: vue.projet.id, titre: 'Quel vol ?', mode: 'unique', secret: true, consultatif: false })]);
    await ecran.saisir('titre', 'Vol direct');
    await ecran.valider();
    expect(ecran.porte.executer.mock.calls[1][1]).toMatchObject({ id: 'fbs_neuf', titre: 'Vol direct' });
    expect(ecran.porte.executer.mock.calls[1][1]).not.toHaveProperty('precisions');
  });
});
