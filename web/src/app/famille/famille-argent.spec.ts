import { vi } from 'vitest';
import { depensesPar } from './tampon';
import { ouvrirFamille, porteFamille, reponsesFamille } from './testing/famille.testing';

const net = (texte: string) => texte.replace(/[\u202f\u00a0\s]+/g, ' ');
/** Les réponses du serveur vues par un enfant : aucun geste de parent, aucun total du foyer. */
function vuesParUnEnfant() {
  const donnees = reponsesFamille();
  const foyer = donnees['CHUB.FAMILLE.FOYER.LIRE'];
  foyer.droits = { configurer: false, gerer: false, voirBudget: false, contribuer: true };
  foyer.moi = { ...foyer.moi!, ...foyer.membres.find((m) => m.nom === 'Dany')! };
  return donnees;
}

describe('Budget Famille : l’argent du cycle', () => {
  it('Récapitulatif : les parts d’un axe viennent de la base et portent leurs lignes', () => {
    const recap = reponsesFamille()['CHUB.FAMILLE.RECAPITULATIF.LIRE'];
    for (const axe of ['poste', 'groupe', 'personne', 'projet'] as const) {
      const parts = depensesPar(recap, axe);
      expect(parts.map((p) => p.depensesTotalCents)).toEqual(recap.repartitions[axe].map((p) => p.depensesTotalCents));
      const lignes = parts.flatMap((p) => p.lignes.map((m) => m.id));
      expect(new Set(lignes).size).toBe(lignes.length);
      expect(lignes.length).toBe(recap.mouvements.filter((m) => m.nature === 'depense' && m.source === 'cycle').length);
    }
  });

  it('Récapitulatif : une part s’ouvre d’un clic, et mène aux mêmes lignes dans Mouvements', async () => {
    const ecran = await ouvrirFamille('/famille/recapitulatif');
    const part = () => [...ecran.page().querySelectorAll<HTMLElement>('famille-depense-part')].find((p) => p.textContent?.includes('Courses'))!;
    expect(part().querySelector('famille-ligne')).toBeNull();
    await ecran.cliquer('Courses', part());
    expect(part().querySelectorAll('famille-ligne').length).toBeGreaterThan(0);
    const lien = [...part().querySelectorAll('a')].at(-1)!.getAttribute('href')!;
    expect(lien).toMatch(/^\/famille\/mouvements\?.*vue=depenses.*groupe=poste.*posteId=/);
    await ecran.cliquer('Personne');
    await vi.waitFor(async () => { await ecran.poser(); expect(net(ecran.page().querySelector('.fam-depenses')!.textContent ?? '')).toContain('Bruno'); });
  });

  it('Récapitulatif : un enfant est guidé vers son argent, et rien n’est demandé au serveur', async () => {
    const porte = porteFamille(vuesParUnEnfant());
    const ecran = await ouvrirFamille('/famille/recapitulatif', porte);
    expect(ecran.texte()).toContain('ce sont les parents qui le lisent');
    expect(porte.lire.mock.calls.map(([d]) => d)).not.toContain('CHUB.FAMILLE.RECAPITULATIF.LIRE');
  });

  it('Budget : sans budget complet, ni montant du foyer ni geste', async () => {
    const donnees = vuesParUnEnfant();
    const budget = donnees['CHUB.FAMILLE.BUDGET.LIRE'];
    Object.assign(budget, { regulier: null, plafonds: null, series: [], seriesArretees: [], comptes: [], postes: budget.postes.map((p) => ({ ...p, suivi: null, chiffres: null })) });
    const ecran = await ouvrirFamille('/famille/budget', porteFamille(donnees));
    const page = ecran.page().querySelector('famille-budget-page')!;
    expect(net(page.textContent ?? '')).toContain('Les postes de ce cycle');
    expect(page.textContent).not.toMatch(/€/);
    expect(page.querySelector('famille-regulier, famille-versements')).toBeNull();
    expect(ecran.boutons(page).some((b) => /Ajouter|Modifier|Arrêter/.test(b.textContent ?? ''))).toBe(false);
  });

  it('Budget : un cycle clos se relit sans aucun geste', async () => {
    const donnees = reponsesFamille();
    donnees['CHUB.FAMILLE.BUDGET.LIRE'].cycle.clos = true;
    const ecran = await ouvrirFamille('/famille/budget', porteFamille(donnees));
    expect(ecran.texte()).toContain('Ce cycle est clos');
    expect(ecran.boutons(ecran.page().querySelector('famille-budget-page')!).some((b) => /Ajouter|Modifier|Arrêter|Noter/.test(b.textContent ?? ''))).toBe(false);
  });

  it('Plafonds : le poste dépassé vient en premier, et ses lignes s’ouvrent', async () => {
    const ecran = await ouvrirFamille('/famille/plafonds');
    const carte = ecran.page().querySelector<HTMLElement>('famille-poste-carte')!;
    expect(net(carte.textContent ?? '')).toContain('50 € de trop sur 300 €');
    await ecran.cliquer('détail', carte);
    expect(ecran.porte.lire.mock.calls.some(([d]) => d === 'CHUB.FAMILLE.POSTES.EXPLIQUER')).toBe(true);
  });
});
