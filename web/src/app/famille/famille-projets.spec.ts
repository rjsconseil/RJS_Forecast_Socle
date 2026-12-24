import type { LecturesFamille } from './tampon';
import { ouvrirFamille, porteFamille, reponsesFamille } from './testing/famille.testing';

const lues = reponsesFamille();
const [projet] = lues['CHUB.FAMILLE.PROJETS.LISTER'].projets;
const membres = lues['CHUB.FAMILLE.FOYER.LIRE'].membres;
const idDe = (nom: string) => membres.find((m) => m.nom === nom)!.id;

/** Une porte dont on retouche les réponses avant d'ouvrir l'écran. */
const porteAvec = (retouche: (d: LecturesFamille) => void) => { const donnees = reponsesFamille(); retouche(donnees); return porteFamille(donnees); };
/** Un membre qui participe sans voir le budget complet. */
const sansBudget = (d: LecturesFamille) => {
  d['CHUB.FAMILLE.FOYER.LIRE'].droits = { configurer: false, gerer: false, voirBudget: false, contribuer: true };
  d['CHUB.FAMILLE.PROJETS.LISTER'].synthese = null;
};
type Ecran = Awaited<ReturnType<typeof ouvrirFamille>>;
const lire = (ecran: Ecran, selecteur: string) => (ecran.page().querySelector(selecteur)?.textContent ?? '').replace(/\s+/g, ' ').trim();
const demandes = (ecran: Ecran) => ecran.porte.executer.mock.calls.map(([code, entree]) => [code.replace('CHUB.FAMILLE.', ''), entree]);

describe('Budget Famille · page Projets', () => {
  it('un projet se crée en trois étapes, résumées à mesure', async () => {
    const ecran = await ouvrirFamille('/famille/projets');
    await ecran.cliquer('Créer un projet');
    await ecran.valider();
    expect(lire(ecran, '.fam-faute')).toBeTruthy();
    await ecran.saisir('titre', 'Cabane au fond du jardin');
    await ecran.saisir('gabarit', 'travaux');
    await ecran.valider();
    await ecran.saisir('debut', '2027-05-01');
    await ecran.saisir('fin', '2027-05-09');
    await ecran.valider();
    await ecran.saisir('enveloppeCycle', '500');
    expect(lire(ecran, '.fam-resume')).toMatch(/Cabane au fond du jardin.*Travaux.*mai 2027.*Alice.*500,00/);
    expect(ecran.porte.executer).not.toHaveBeenCalled();
    await ecran.valider();
    expect(demandes(ecran)).toEqual([['PROJETS.CREER', expect.objectContaining({
      titre: 'Cabane au fond du jardin', gabarit: 'travaux', statut: 'ideation', debut: '2027-05-01', enveloppeCycle: 500, responsableId: idDe('Alice'), participants: membres.map((m) => ({ membreId: m.id, cagnotteVisee: null })),
    })]]);
  });

  it('un compteur ne garde que son statut, puis tout revient', async () => {
    const ecran = await ouvrirFamille('/famille/projets?statut=termine');
    expect(ecran.page().querySelector('.fam-statuts')).toBeNull();
    expect(ecran.texte()).toContain('Aucun projet ne correspond');
    await ecran.cliquer('Effacer les filtres');
    expect(ecran.page().querySelector('.fam-statuts')).toBeTruthy();
    await ecran.cliquer('Idées', ecran.page().querySelector('famille-compteurs')!);
    expect(ecran.page().querySelector('.fam-compteurs [aria-pressed="true"]')?.textContent).toContain('Idées');
    expect(lire(ecran, '.fam-projets-cartes h4')).toBe(projet.titre);
  });

  it('la carte propose la chose la plus pressante, la page aussi', async () => {
    const ecran = await ouvrirFamille('/famille/projets');
    const suite = ecran.page().querySelector<HTMLAnchorElement>('famille-projet-carte .fam-suite')!;
    expect(suite.textContent).toContain('Quel hôtel à Kyoto ?');
    expect(suite.getAttribute('href')).toBe(`/famille/projets/${projet.id}?onglet=votes&sujet=${projet.actions[0].cibleId}`);
    expect(lire(ecran, '.fam-priorite')).toContain('Quel hôtel à Kyoto ?');
  });

  it('l’enveloppe se fixe seule : ne part que ce qui a changé', async () => {
    const ecran = await ouvrirFamille('/famille/projets', porteAvec((d) => { d['CHUB.FAMILLE.PROJETS.LISTER'].projets[0].actions = [{ action: 'enveloppe', nombre: 1, cibleId: projet.id, libelle: '', date: null, montantCents: null }]; }));
    await ecran.cliquer('Fixer l’enveloppe');
    expect(lire(ecran, '.fam-resume')).toContain('Enveloppe actuelle');
    await ecran.saisir('enveloppeCagnotte', '300');
    await ecran.valider();
    expect(demandes(ecran)).toEqual([['PROJETS.MODIFIER', { id: projet.id, enveloppeCagnotte: 300 }]]);
  });

  it('terminer alors qu’il reste à faire montre d’abord ce qui reste', async () => {
    const ecran = await ouvrirFamille('/famille/projets', porteAvec((d) => { d['CHUB.FAMILLE.PROJETS.LISTER'].projets[0].actions = [{ action: 'terminer', nombre: 1, cibleId: projet.id, libelle: '', date: null, montantCents: null }]; }));
    await ecran.cliquer('Terminer le projet');
    expect(ecran.porte.executer).not.toHaveBeenCalled();
    expect(lire(ecran, '.fam-resume')).toMatch(/0 sur 3 tâches faites.*2 votes ouverts/);
    await ecran.valider();
    expect(demandes(ecran)).toEqual([['PROJETS.STATUER', { id: projet.id, statut: 'termine' }]]);
  });

  it('sans budget complet, aucun montant et pas de geste réservé aux parents', async () => {
    const ecran = await ouvrirFamille('/famille/projets', porteAvec(sansBudget));
    expect(lire(ecran, 'famille-projets-page')).not.toMatch(/€/);
    expect(ecran.page().querySelector('.fam-statuts select')).toBeNull();
    expect(ecran.boutons().some((b) => b.textContent?.includes('Créer un projet'))).toBe(false);
    expect(ecran.boutons().some((b) => b.textContent?.includes('Ajouter une tâche'))).toBe(true);
  });
});
