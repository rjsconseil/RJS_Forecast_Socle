import { ouvrirFamille, porteFamille, reponsesFamille } from './testing/famille.testing';

const lues = reponsesFamille();
const { taches, projets } = lues['CHUB.FAMILLE.JALONS.LISTER'];
const idDe = (nom: string) => lues['CHUB.FAMILLE.FOYER.LIRE'].membres.find((m) => m.nom === nom)!.id;
type Ecran = Awaited<ReturnType<typeof ouvrirFamille>>;
const titres = (ecran: Ecran) => [...ecran.page().querySelectorAll('famille-taches :is(.fam-carte, famille-tache-ligne)')].map((x) => x.querySelector('.task-title-link, b')!.textContent!.trim());
const groupe = (ecran: Ecran, nom: string) => ecran.page().querySelector(`.fam-groupe-taches[aria-label="${nom}"]`);

describe('Budget Famille · page Tâches', () => {
  it('les compteurs de la base filtrent par échéance, et « Voir pour » par personne', async () => {
    const ecran = await ouvrirFamille('/famille/taches');
    expect(titres(ecran)).toHaveLength(taches.length);
    await ecran.cliquer('Sans date', ecran.page().querySelector('famille-compteurs')!);
    expect(titres(ecran)).toEqual(taches.filter((t) => t.echeance === 'sans_date').map((t) => t.titre));
    await ecran.aller('/famille/taches?membre=' + idDe('Dany'));
    expect(titres(ecran)).toEqual(['Refaire les passeports']);
    expect(ecran.page().querySelector('famille-voir-pour [aria-pressed="true"]')?.textContent).toContain('Dany');
  });

  it('par échéance, les terminées arrivent repliées et tout se déplie d’un geste', async () => {
    const donnees = reponsesFamille();
    Object.assign(donnees['CHUB.FAMILLE.JALONS.LISTER'].taches[0], { statut: 'fait', echeance: 'faite' });
    const ecran = await ouvrirFamille('/famille/taches?par=echeance', porteFamille(donnees));
    expect(groupe(ecran, 'Terminées')!.querySelector('famille-tache-ligne')).toBeNull();
    await ecran.cliquer('Tout déplier');
    expect(groupe(ecran, 'Terminées')!.textContent).toContain('Refaire les passeports');
  });

  it('un mot cherché réduit la liste, les sous-totaux de la base s’effacent avec elle', async () => {
    const ecran = await ouvrirFamille('/famille/taches?par=projet');
    expect(groupe(ecran, projets[0].titre)!.textContent).toMatch(/0 sur 3/);
    const champ = ecran.page().querySelector<HTMLInputElement>('.astra-rail [name="texte"]')!;
    champ.value = 'temple';
    champ.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(async () => { await ecran.poser(); expect(titres(ecran)).toEqual(['Temple d’or']); });
    expect(groupe(ecran, projets[0].titre)!.textContent).not.toMatch(/sur 3/);
  });

  it('dit d’abord ce qui presse : ma tâche en retard, puis celles des autres', async () => {
    const donnees = reponsesFamille();
    const [une, deux] = donnees['CHUB.FAMILLE.JALONS.LISTER'].taches;
    Object.assign(une, { echeance: 'retard', jour: '2026-11-10', joursRestants: -10, responsableId: idDe('Alice'), responsable: 'Alice' });
    Object.assign(deux, { echeance: 'retard', jour: '2026-11-12', joursRestants: -8, responsableId: idDe('Bruno'), responsable: 'Bruno' });
    const ecran = await ouvrirFamille('/famille/taches', porteFamille(donnees));
    const priorites = [...ecran.page().querySelectorAll('famille-priorite')].map((p) => p.textContent!.replace(/\s+/g, ' ').trim());
    expect(priorites[0]).toContain(une.titre);
    expect(priorites[1]).toContain('1 tâche en retard dans la famille');
    expect(ecran.page().querySelector('.astra-bar-primary')!.textContent).toContain(une.titre);
  });

  it('un enfant ne déplace que ses tâches', async () => {
    const donnees = reponsesFamille();
    donnees['CHUB.FAMILLE.FOYER.LIRE'].droits = { configurer: false, gerer: false, voirBudget: false, contribuer: true };
    for (const t of donnees['CHUB.FAMILLE.JALONS.LISTER'].taches) t.modifiable = t.responsable === 'Dany';
    const ecran = await ouvrirFamille('/famille/taches', porteFamille(donnees));
    expect(ecran.page().querySelectorAll('.fam-coche:not(:disabled)')).toHaveLength(1);
    expect(ecran.page().querySelectorAll('.fam-statuts select[name^="statut-"]')).toHaveLength(1);
  });
});
