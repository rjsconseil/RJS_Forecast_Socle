import { ouvrirFamille, porteEnfant, reponsesEnfant } from './testing/famille.testing';

const lues = reponsesEnfant();
const projet = '/famille/projets/' + lues['CHUB.FAMILLE.PROJETS.LIRE'].projet.id;

/** Ce que coûte chaque proposition, en tout et par personne : sans ce prix, on ne peut pas voter. */
const PRIX = ['1 450 €', '362,50 €', '980 €', '245,00 €', '60 €', '15,00 €', '45 €', '11,25 €', '300 €', '75,00 €', '0 €', '0,00 €'];
/** Les écrans lus par un enfant qui n'a que la synthèse : ce qu'il doit y lire, et les seuls montants qui peuvent s'y trouver. */
const PAGES: [string, string[], string[]][] = [
  ['/famille', ['Voyage au Japon en famille', 'À la fin du mois, il devrait rester', 'Quel hôtel à Kyoto ?'], ['3 750 €']],
  ['/famille/projets', ['Voyage au Japon en famille', '2 votes ouverts', 'Ouvrir le projet'], []],
  ['/famille/taches', ['Refaire les passeports', 'Voyage au Japon en famille'], []],
  ['/famille/votes', ['Quel hôtel à Kyoto ?', 'Ryokan de Gion'], PRIX],
  [projet, ['0 sur 3 tâches faites', 'Refaire les passeports'], []],
  [projet + '?onglet=finances', ['Le ryokan plutôt que la gare', 'Les montants restent entre parents', 'Un parent va répondre.'], []],
  [projet + '?onglet=votes', ['Ryokan de Gion', 'Bain chaud'], PRIX],
  [projet + '?onglet=programme', ['Programme jour par jour', 'Temple d’or'], []],
  ['/famille/mouvements', [], []],
  ['/famille/calendrier?jour=2026-11-20', ['Quel hôtel à Kyoto ?'], []],
  ['/famille/budget', [], []],
  ['/famille/membres', ['Alice', 'Dany'], []],
];

describe('Budget Famille · les écrans d’un enfant sans le budget complet', () => {
  for (const [adresse, attendus, prix] of PAGES) {
    it(`${adresse} s’affiche avec les montants vides du serveur`, async () => {
      const ecran = await ouvrirFamille(adresse, porteEnfant());
      const corps = ecran.page().querySelector('.astra-screen')!;
      const texte = (corps.textContent ?? '').replace(/[\s\u202f\u00a0]+/g, ' ');
      for (const attendu of attendus) expect(texte).toContain(attendu);
      expect(texte).not.toMatch(/libelle\.|undefined|NaN|null|\[object/);
      expect([...new Set(texte.match(/\d[\d ,]*€/g) ?? [])].filter((montant) => !prix.includes(montant))).toEqual([]);
      expect(corps.querySelector('[role="alert"]')).toBeNull();
    });
  }
});
