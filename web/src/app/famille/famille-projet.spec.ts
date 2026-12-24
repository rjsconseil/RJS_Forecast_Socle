import type { LecturesFamille } from './tampon';
import { ouvrirFamille, porteFamille, reponsesFamille } from './testing/famille.testing';

const lues = reponsesFamille();
const { projet, jalons, depassements } = lues['CHUB.FAMILLE.PROJETS.LIRE'];
const fiche = '/famille/projets/' + projet.id;
const idDe = (nom: string) => lues['CHUB.FAMILLE.FOYER.LIRE'].membres.find((m) => m.nom === nom)!.id;
const [passeports, temple] = jalons;

/** Une porte dont on retouche les réponses avant d'ouvrir l'écran. */
const porteAvec = (retouche: (d: LecturesFamille) => void) => { const donnees = reponsesFamille(); retouche(donnees); return porteFamille(donnees); };
type Ecran = Awaited<ReturnType<typeof ouvrirFamille>>;
const lire = (ecran: Ecran, selecteur: string) => (ecran.page().querySelector(selecteur)?.textContent ?? '').replace(/\s+/g, ' ').trim();
const demandes = (ecran: Ecran) => ecran.porte.executer.mock.calls.map(([code, entree]) => [code.replace('CHUB.FAMILLE.', ''), entree]);
const choisir = async (ecran: Ecran, selecteur: string, valeur: string) => {
  const champ = ecran.page().querySelector<HTMLSelectElement>(selecteur)!;
  champ.value = valeur;
  champ.dispatchEvent(new Event(champ.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  await ecran.poser();
};
const groupes = (ecran: Ecran) => [...ecran.page().querySelectorAll('.fam-groupe-taches')].map((g) => g.getAttribute('aria-label'));

describe('Budget Famille · fiche d’un projet', () => {
  it('l’en-tête dit où en sont les tâches, les jours et l’enveloppe, et le bouton du titre ce qui presse', async () => {
    const ecran = await ouvrirFamille(fiche);
    expect(lire(ecran, '.fam-entete-suivi')).toMatch(/Tâches ?0 %.*0 sur 3.*Jours.*0 sur 15.*Enveloppe ?13,3 %.*à répartir/);
    expect(lire(ecran, '.astra-bar-primary')).toContain('Quel hôtel à Kyoto ?');
    expect([...ecran.page().querySelectorAll('[role="tab"]')].map((o) => o.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['Tâches3', 'Finances1', 'Votes2', 'Programme']);
    expect(lire(ecran, 'famille-projet-priorites')).toMatch(/Quel hôtel à Kyoto.*150,00 €.*Acompte des vols/);
  });

  it('une tâche se coche d’un geste, et l’annonce propose d’annuler', async () => {
    const ecran = await ouvrirFamille(fiche);
    ecran.page().querySelector<HTMLButtonElement>('.fam-coche')!.click();
    await ecran.poser();
    expect(demandes(ecran)).toEqual([['JALONS.MODIFIER', { id: passeports.id, statut: 'fait' }]]);
    await ecran.cliquer('Annuler', ecran.page().querySelector('.astra-toast')!);
    expect(demandes(ecran)[1]).toEqual(['JALONS.MODIFIER', { id: passeports.id, statut: 'a_faire' }]);
  });

  it('les tâches se rangent par personne ou par lot, et ce choix vit dans l’adresse', async () => {
    const ecran = await ouvrirFamille(fiche);
    await ecran.cliquer('Personne', ecran.page().querySelector('famille-taches')!);
    expect(groupes(ecran)).toEqual(['Personne ne s’en charge', 'Alice', 'Bruno', 'Chloé', 'Dany']);
    await choisir(ecran, `[name="qui-${temple.id}"]`, idDe('Chloé'));
    expect(demandes(ecran)).toEqual([['JALONS.MODIFIER', { id: temple.id, responsableId: idDe('Chloé') }]]);
    await ecran.aller(fiche + '?par=echeance&echeance=sans_date');
    expect(groupes(ecran)).toEqual(['Sans date']);
    await ecran.aller(fiche + '?echeance=retard&membre=' + idDe('Bruno'));
    expect(ecran.page().querySelector('.fam-groupe-taches, .fam-statuts')).toBeNull();
    await ecran.cliquer('Effacer les filtres');
    expect(ecran.page().querySelectorAll('.fam-carte')).toHaveLength(3);
  });

  it('une tâche notée dans un groupe en prend la personne', async () => {
    const ecran = await ouvrirFamille(fiche + '?par=personne');
    const ligne = ecran.page().querySelector('.fam-groupe-taches[aria-label="Bruno"] .fam-rapide')!;
    const champ = ligne.querySelector<HTMLInputElement>('[name="tache"]')!;
    champ.value = 'Louer une voiture';
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    await ecran.poser();
    ligne.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await ecran.poser();
    expect(demandes(ecran)).toEqual([['JALONS.CREER', expect.objectContaining({ id: projet.id, titre: 'Louer une voiture', responsableId: idDe('Bruno') })]]);
  });

  it('le programme sépare les préparatifs du voyage, et chaque jour reçoit ce qu’on y ajoute', async () => {
    const ecran = await ouvrirFamille(fiche + '?onglet=programme');
    expect([...ecran.page().querySelectorAll('.fam-periode')].map((p) => p.getAttribute('aria-label'))).toEqual(['Les préparatifs', 'Pendant le projet', 'Sans date']);
    const jour = ecran.page().querySelector('.fam-periode[data-periode="pendant"] .fam-un-jour')!;
    expect(jour.textContent).toMatch(/Vendredi 9 avril 2027.*Temple d’or/);
    await ecran.cliquer('Ajouter', jour);
    const champ = jour.querySelector<HTMLInputElement>('[name="tache"]')!;
    champ.value = 'Pique-nique';
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    await ecran.poser();
    jour.querySelector('.fam-rapide')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await ecran.poser();
    expect(demandes(ecran)).toEqual([['JALONS.CREER', expect.objectContaining({ titre: 'Pique-nique', jour: '2027-04-09' })]]);
    expect(ecran.page().querySelector<HTMLAnchorElement>('.fam-programme a[href*="onglet=votes"]')?.textContent).toContain('Voir le vote');
  });

  it('les finances expliquent une demande de dépassement avant de proposer d’y répondre', async () => {
    const ecran = await ouvrirFamille(fiche + '?onglet=finances');
    expect(lire(ecran, '.fam-demande')).toMatch(/Bruno demande 150,00 € de plus.*6 000,00 €.*6 150,00 €.*950,00 €.*Accorder.*Refuser/);
    await ecran.cliquer('Fixer l’enveloppe');
    await ecran.saisir('enveloppeCycle', '2500');
    await ecran.valider();
    expect(demandes(ecran)).toEqual([['PROJETS.MODIFIER', { id: projet.id, enveloppeCycle: 2500 }]]);
  });

  it('un membre sans budget complet ne lit aucun montant réservé et ne décide pas', async () => {
    const ecran = await ouvrirFamille(fiche, porteAvec((d) => { d['CHUB.FAMILLE.FOYER.LIRE'].droits = { configurer: false, gerer: false, voirBudget: false, contribuer: true }; }));
    expect(lire(ecran, '.fam-entete-suivi')).not.toMatch(/€|Enveloppe/);
    await ecran.aller(fiche + '?onglet=finances');
    const finances = lire(ecran, 'famille-projet-finances');
    expect(finances).toContain('Les montants restent entre parents');
    expect(finances).toContain(depassements[0].motif);
    expect(finances).not.toMatch(/150,00|6 000,00|Accorder|Lots du projet/);
  });
});
