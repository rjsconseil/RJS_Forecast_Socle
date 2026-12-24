import { ouvrirFamille, porteFamille, reponsesFamille } from './testing/famille.testing';

const lues = reponsesFamille();
const membre = Object.fromEntries(lues['CHUB.FAMILLE.FOYER.LIRE'].membres.map((m) => [m.nom, m.id]));
const [hotel] = lues['CHUB.FAMILLE.SUJETS.LISTER'].sujets;

/** Le conseil vu par un enfant : il participe, sans les gestes des parents ni le détail des comptes. */
function vuParDany() {
  const donnees = reponsesFamille();
  const foyer = donnees['CHUB.FAMILLE.FOYER.LIRE'];
  foyer.droits = { configurer: false, gerer: false, voirBudget: false, contribuer: true };
  foyer.moi = { ...foyer.moi!, ...foyer.membres.find((m) => m.nom === 'Dany')! };
  const cockpit = donnees['CHUB.FAMILLE.COCKPIT.LIRE'];
  cockpit.detail = false;
  cockpit.conseil.ordreDuJour.find((t) => t.id === 'comptes')!.nombre = null;
  return porteFamille(donnees);
}

describe('Budget Famille · conseil de famille', () => {
  beforeEach(() => sessionStorage.clear());

  it('déroule ses temps l’un après l’autre, chacun présenté par une personne', async () => {
    const ecran = await ouvrirFamille('/famille/conseil');
    await ecran.cliquer('Commencer');
    const question = () => ecran.page().querySelector('#fam-scene-question')!.textContent;
    const vues = [question()];
    for (const titre of ['Nos comptes', 'Nos décisions', 'Nos projets', 'Qui fait quoi', 'On retient']) {
      await ecran.cliquer('La suite : ' + titre);
      vues.push(question());
    }
    expect(vues).toEqual(['Comment va notre mois ?', 'Est-ce que chacun a mis sa part ?', 'Qu’est-ce qu’on décide aujourd’hui ?', 'Qu’est-ce qu’on attend avec impatience ?', 'Qui fait quoi d’ici la prochaine fois ?', 'Qu’est-ce qu’on retient ?']);
    await ecran.cliquer('Retour');
    expect(question()).toBe('Qui fait quoi d’ici la prochaine fois ?');
    await ecran.cliquer('Quitter la réunion');
    expect(ecran.texte()).toContain('Qui est là ?');
  });

  it('une personne absente laisse son temps à la suivante, et n’est pas dans le compte rendu', async () => {
    const ecran = await ouvrirFamille('/famille/conseil');
    const presente = () => ecran.page().querySelectorAll('.fam-programme-conseil li')[1].textContent;
    const [premier, second] = lues['CHUB.FAMILLE.COCKPIT.LIRE'].conseil.ordreDuJour.filter((t) => t.id === 'comptes').map((t) => [t.membreId!, t.suppleants[0]])[0]
      .map((id) => Object.keys(membre).find((nom) => membre[nom] === id)!);
    expect(presente()).toContain(premier);
    await ecran.cliquer(premier, ecran.page().querySelector('.fam-table-ronde')!);
    expect(presente()).toContain(second);
  });

  it('garde le compte rendu : les tâches de chacun, une note, qui était là, puis repart d’une page blanche', async () => {
    const ecran = await ouvrirFamille('/famille/conseil');
    await ecran.cliquer('Dany', ecran.page().querySelector('.fam-table-ronde')!);
    await ecran.cliquer('On retient');
    await ecran.cliquer('La prochaine tâche de chacun');
    const feuille = () => ecran.page().querySelector<HTMLTextAreaElement>('.fam-feuille')!;
    expect(feuille().value.split('\n').length).toBeGreaterThan(0);
    feuille().value += '\nMerci à Bruno';
    feuille().dispatchEvent(new Event('input'));
    await ecran.poser();
    await ecran.cliquer('Garder le compte rendu');
    const [demande, entree] = ecran.porte.executer.mock.calls[0];
    expect(demande).toBe('CHUB.FAMILLE.PHOTOS.PRENDRE');
    expect(entree).toMatchObject({ type: 'conseil', titre: expect.stringMatching(/^Conseil .*2026$/) });
    expect(entree!['note']).toContain('Merci à Bruno');
    expect(entree!['note']).toMatch(/Alice/);
    expect(entree!['note']).not.toMatch(/: .*Dany$/);
    await vi.waitFor(async () => { await ecran.poser(); expect(ecran.texte()).toContain('Bravo la famille'); });
    await ecran.aller('/famille/conseil?etape=trace');
    expect(feuille().value).toBe('');
  });

  it('vote d’un seul geste sur la question posée', async () => {
    const ecran = await ouvrirFamille('/famille/conseil?etape=decisions');
    await vi.waitFor(async () => { await ecran.poser(); expect(ecran.page().querySelectorAll('.fam-urne > li').length).toBe(hotel.options.filter((o) => o.statut !== 'ecartee').length); });
    const libre = hotel.options.find((o) => o.statut !== 'ecartee' && !hotel.monBulletin.some((c) => c.optionId === o.id))!;
    const carte = [...ecran.page().querySelectorAll('.fam-urne > li')].find((li) => li.textContent!.includes(libre.titre))!;
    await ecran.cliquer('Je choisis', carte);
    expect(ecran.porte.executer.mock.calls[0].slice(0, 2)).toEqual(['CHUB.FAMILLE.VOTES.EXPRIMER', { id: hotel.id, choix: [{ optionId: libre.id, valeur: 1 }] }]);
  });

  it('un enfant suit la réunion sans les comptes détaillés, et laisse un parent garder le compte rendu', async () => {
    const ecran = await ouvrirFamille('/famille/conseil?etape=comptes', vuParDany());
    expect(ecran.texte()).toContain('Les parents regardent les comptes');
    expect(ecran.page().querySelector('famille-equilibre, famille-reglements')).toBeNull();
    await ecran.cliquer('On retient');
    expect(ecran.boutons().some((b) => b.textContent?.includes('Garder le compte rendu'))).toBe(false);
    await ecran.cliquer('Terminer');
    expect(ecran.porte.executer).not.toHaveBeenCalled();
    expect(ecran.porte.lire.mock.calls.some(([d]) => /RECAPITULATIF|PHOTOS/.test(d))).toBe(false);
  });

  it('lit la question à voix haute quand une voix française est installée sur l’appareil', async () => {
    const synthese = { getVoices: () => [{ lang: 'fr-FR', localService: true }], speak: vi.fn(), cancel: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('speechSynthesis', synthese);
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(readonly text: string) {} });
    try {
      const ecran = await ouvrirFamille('/famille/conseil?etape=mois');
      await ecran.cliquer('Écouter');
      expect(synthese.speak.mock.calls[0][0].text).toContain('Comment va notre mois ?');
      await ecran.cliquer('Arrêter');
      expect(synthese.cancel).toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });
});
