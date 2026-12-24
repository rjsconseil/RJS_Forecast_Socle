import { ouvrirFamille, porteFamille, reponsesFamille } from './testing/famille.testing';

const lues = reponsesFamille();
const vue = lues['CHUB.FAMILLE.PROJETS.LIRE'];
const projet = '/famille/projets/' + vue.projet.id;
const votes = projet + '?onglet=votes';
const finances = projet + '?onglet=finances';
const fiche = '/famille/mouvements?fiche=' + lues['CHUB.FAMILLE.MOUVEMENTS.FICHE.LIRE'].mouvement.id;
const membres = lues['CHUB.FAMILLE.FOYER.LIRE'].membres;
const idDe = (nom: string) => membres.find((m) => m.nom === nom)!.id;

interface Geste { page: string; bouton: string; saisie?: Record<string, string | boolean>; demande: string; entree: Record<string, unknown>; dans?: string; revision?: boolean }

/** Chaque geste à fenêtre : le bouton, ce qu'on y écrit, puis la demande qui part au bus. */
const GESTES: Geste[] = [
  { page: '/famille/membres', bouton: 'Inviter un membre', saisie: { nom: 'Mamie', contribue: true, revenuMensuel: '1500,50' }, demande: 'MEMBRES.INVITER', entree: { nom: 'Mamie', role: 'membre_contributeur', vueBudget: 'synthese', contribue: true, revenuMensuel: 1500.5, poidsVote: 1 } },
  { page: '/famille/membres', bouton: 'Modifier', dans: 'famille-membres-page', saisie: { revenuMensuel: '3200' }, demande: 'MEMBRES.MODIFIER', entree: { id: idDe('Alice'), revenuMensuel: 3200 }, revision: true },
  { page: '/famille/membres', bouton: 'Retirer', demande: 'MEMBRES.MODIFIER', entree: { statut: 'retire' }, revision: true },
  { page: '/famille/reglages', bouton: 'Modifier', dans: 'famille-reglages-page', saisie: { nom: 'La tribu' }, demande: 'FOYER.CONFIGURER', entree: { nom: 'La tribu' }, revision: true },
  { page: '/famille/reglages', bouton: 'Ajouter un poste', saisie: { nom: 'Jardin', plafond: '80' }, demande: 'POSTES.CREER', entree: { nom: 'Jardin', sens: 'depense', groupe: 'autre', plafond: 80 } },
  { page: '/famille/reglages', bouton: 'Répartir', saisie: { cle: 'parts_egales' }, demande: 'CLES.CONFIGURER', entree: { cle: 'parts_egales' }, revision: true },
  { page: '/famille/budget', bouton: 'Ajouter une échéance régulière', saisie: { libelle: 'Cantine', montant: '70', posteId: lues['CHUB.FAMILLE.POSTES.EXPLIQUER'].poste.id }, demande: 'SERIES.CREER', entree: { libelle: 'Cantine', montant: 70, cadence: 'monthly', debut: '2026-11-01', fin: null } },
  { page: '/famille/budget', bouton: 'Modifier', dans: 'famille-budget-page', saisie: { montant: '920' }, demande: 'SERIES.MODIFIER', entree: { montant: 920 }, revision: true },
  { page: '/famille/budget', bouton: 'Arrêter', demande: 'SERIES.ARRETER', entree: { fin: '2026-11-30' }, revision: true },
  { page: fiche, bouton: 'Joindre', saisie: { libelle: 'Billets', contenu: 'https://exemple.test' }, demande: 'MOUVEMENTS.JOINDRE', entree: { type: 'note', libelle: 'Billets', contenu: 'https://exemple.test' } },
  { page: fiche, bouton: 'Écarter', saisie: { motif: 'Annulé' }, demande: 'MOUVEMENTS.ECARTER', entree: { motif: 'Annulé', definitif: false }, revision: true },
  { page: fiche, bouton: 'Modifier', dans: 'famille-mouvements-page', saisie: { montant: '850' }, demande: 'MOUVEMENTS.MODIFIER', entree: { montant: 850 }, revision: true },
  { page: '/famille/mouvements', bouton: 'Régler', saisie: { datePaiement: '2026-11-20', montantRegle: '910' }, demande: 'MOUVEMENTS.REGLER', entree: { montantRegle: 910, datePaiement: '2026-11-20', payeurId: idDe('Alice') } },
  { page: '/famille/recapitulatif', bouton: 'Garder une photo', saisie: { titre: 'Avant Noël' }, demande: 'PHOTOS.PRENDRE', entree: { titre: 'Avant Noël' } },
  { page: '/famille/projets', bouton: 'Créer un projet', saisie: { titre: 'Cabane', enveloppeCycle: '500' }, demande: 'PROJETS.CREER', entree: { titre: 'Cabane', gabarit: 'voyage', statut: 'ideation', enveloppeCycle: 500, participants: membres.map((m) => ({ membreId: m.id, cagnotteVisee: null })) } },
  { page: projet, bouton: 'Modifier le projet', saisie: { titre: 'Japon' }, demande: 'PROJETS.MODIFIER', entree: { titre: 'Japon', enveloppeCycle: 2000, enveloppePatrimoine: 4000 }, revision: true },
  { page: projet, bouton: 'Changer le statut', saisie: { statut: 'preparation' }, demande: 'PROJETS.STATUER', entree: { statut: 'preparation' }, revision: true },
  { page: projet, bouton: 'Ajouter un lot', saisie: { nom: 'Repas', montant: '300' }, demande: 'LOTS.CREER', entree: { id: vue.projet.id, nom: 'Repas', montant: 300 } },
  { page: finances, bouton: 'Modifier', dans: '[aria-labelledby="fam-lots-titre"]', saisie: { montant: '1500' }, demande: 'LOTS.MODIFIER', entree: { montant: 1500 }, revision: true },
  { page: projet, bouton: 'Demander un dépassement', saisie: { montant: '100', motif: 'Une nuit de plus' }, demande: 'DEPASSEMENTS.DEMANDER', entree: { montant: 100, motif: 'Une nuit de plus' } },
  { page: finances, bouton: 'Accorder', saisie: { reponse: 'Oui' }, demande: 'DEPASSEMENTS.DECIDER', entree: { accorde: true, reponse: 'Oui' }, revision: true },
  { page: finances, bouton: 'Refuser', demande: 'DEPASSEMENTS.DECIDER', entree: { accorde: false }, revision: true },
  { page: projet + '?onglet=programme', bouton: 'Ajouter une tâche', dans: 'famille-projet-programme', saisie: { titre: 'Visas', jour: '2026-12-10' }, demande: 'JALONS.CREER', entree: { titre: 'Visas', type: 'tache', jour: '2026-12-10', heure: null, dureeMinutes: null } },
  { page: projet + '?onglet=programme', bouton: 'Modifier', dans: 'famille-projet-programme', saisie: { note: 'À la mairie' }, demande: 'JALONS.MODIFIER', entree: { note: 'À la mairie' }, revision: true },
  { page: '/famille/taches', bouton: 'Ajouter une tâche', saisie: { titre: 'Visas' }, demande: 'JALONS.CREER', entree: { titre: 'Visas', type: 'tache' } },
  { page: votes, bouton: 'Ouvrir un vote', saisie: { titre: 'Quel vol ?', secret: true }, demande: 'SUJETS.CREER', entree: { id: vue.projet.id, titre: 'Quel vol ?', mode: 'unique', secret: true, consultatif: false } },
  { page: votes, bouton: 'Modifier', dans: 'famille-sujet', saisie: { quorum: '2' }, demande: 'SUJETS.MODIFIER', entree: { quorum: 2 }, revision: true },
  { page: votes, bouton: 'Annuler le vote', demande: 'SUJETS.MODIFIER', entree: { statut: 'annule' }, revision: true },
  { page: votes, bouton: 'Faire une proposition', saisie: { titre: 'Appartement', cout: '1 100' }, demande: 'OPTIONS.PROPOSER', entree: { titre: 'Appartement', cout: 1100 } },
  { page: votes, bouton: 'Proposer autre chose', saisie: { titre: 'Autre' }, demande: 'OPTIONS.PROPOSER', entree: { titre: 'Autre', contrePropositionDeId: expect.any(String) } },
  { page: votes, bouton: 'Modifier', dans: '.fam-options', saisie: { avantages: 'Près de tout' }, demande: 'OPTIONS.MODIFIER', entree: { avantages: 'Près de tout' }, revision: true },
  { page: votes, bouton: 'Veto motivé', saisie: { commentaire: 'Trop loin' }, demande: 'AVIS.DONNER', entree: { position: 'veto_motive', commentaire: 'Trop loin' } },
  { page: votes, bouton: 'Commenter', saisie: { commentaire: 'Joli' }, demande: 'AVIS.DONNER', entree: { commentaire: 'Joli' } },
  { page: '/famille/patrimoine', bouton: 'Bouger l’épargne', saisie: { montant: '200', jour: '2026-11-20' }, demande: 'PATRIMOINE.MOUVEMENTER', entree: { origine: 'apport', montant: 200, jour: '2026-11-20', objectifId: null } },
  { page: '/famille/objectifs', bouton: 'Créer un objectif', saisie: { nom: 'Vélo', cible: '600' }, demande: 'OBJECTIFS.CREER', entree: { nom: 'Vélo', cible: 600, echeance: null } },
  { page: '/famille/objectifs', bouton: 'Modifier', dans: 'famille-objectifs-page', saisie: { cible: '9000' }, demande: 'OBJECTIFS.MODIFIER', entree: { cible: 9000 }, revision: true },
  { page: '/famille/objectifs', bouton: 'Épargner', dans: 'famille-objectifs-page', saisie: { montant: '100' }, demande: 'PATRIMOINE.MOUVEMENTER', entree: { montant: 100, objectifId: expect.any(String) } },
];

/** Les gestes qui partent au clic. */
const DIRECTS: [string, string, string, Record<string, unknown>][] = [
  ['/famille/mouvements', 'Annuler le règlement', 'MOUVEMENTS.ANNULER_REGLEMENT', {}],
  ['/famille/mouvements', 'Rétablir', 'MOUVEMENTS.RETABLIR', {}],
  ['/famille', 'C’est fait', 'JALONS.MODIFIER', { statut: 'fait' }],
  [votes, 'Relancer', 'SUJETS.RELANCER', {}],
  [votes, 'Coup de cœur', 'AVIS.DONNER', { position: 'coup_de_coeur' }],
  [votes, '❤️', 'AVIS.DONNER', { reaction: '❤️' }],
];

/** Les gestes d'une liste de choix ou d'une ligne à écrire, sans fenêtre. */
const changer = (champ: HTMLInputElement | HTMLSelectElement, valeur: string, evenement = 'change') => { champ.value = valeur; champ.dispatchEvent(new Event(evenement, { bubbles: true })); };

describe('Budget Famille · gestes', () => {
  for (const { page, bouton, saisie = {}, demande, entree, dans, revision } of GESTES) {
    it(`« ${bouton} » (${page.split('?')[0]}) envoie ${demande}`, async () => {
      const ecran = await ouvrirFamille(page);
      await ecran.cliquer(bouton, dans ? ecran.page().querySelector(dans)! : undefined);
      expect(ecran.page().querySelector('form.fam-geste')).toBeTruthy();
      for (const [cle, valeur] of Object.entries(saisie)) await ecran.saisir(cle, valeur);
      await ecran.valider();
      expect([...ecran.page().querySelectorAll('.fam-faute')].map((f) => f.textContent)).toEqual([]);
      const [code, envoi, technique] = ecran.porte.executer.mock.calls[0];
      expect(code).toBe('CHUB.FAMILLE.' + demande);
      expect(envoi).toMatchObject(entree);
      expect(technique.requestKey).toBeTruthy();
      if (revision) expect(technique.expectedRevision).toBeGreaterThan(0);
      expect(ecran.page().querySelector('form.fam-geste')).toBeNull();
      expect(ecran.page().querySelector('.astra-toast')?.textContent).toBeTruthy();
    });
  }

  for (const [page, bouton, demande, entree] of DIRECTS) {
    it(`« ${bouton} » part au clic : ${demande}`, async () => {
      const ecran = await ouvrirFamille(page);
      await ecran.cliquer(bouton);
      expect(ecran.porte.executer).toHaveBeenCalledTimes(1);
      expect(ecran.porte.executer.mock.calls[0][0]).toBe('CHUB.FAMILLE.' + demande);
      expect(ecran.porte.executer.mock.calls[0][1]).toMatchObject(entree);
    });
  }

  it('un plafond se règle au curseur ou au clavier, et se retire', async () => {
    const ecran = await ouvrirFamille('/famille/plafonds');
    const fenetre = () => ecran.page().querySelector('famille-plafond')!;
    const champ = <T extends HTMLElement>(nom: string) => fenetre().querySelector<T>(`[name="${nom}"]`)!;
    await ecran.cliquer('Modifier le plafond de Courses');
    expect(fenetre().querySelector('.jauge')!.getAttribute('data-niveau')).toBe('over');
    changer(champ<HTMLInputElement>('plafond'), 'beaucoup', 'input');
    await ecran.poser();
    expect(fenetre().querySelector('.fam-faute')?.textContent).toBeTruthy();
    changer(champ<HTMLInputElement>('curseur'), '50000', 'input');
    await ecran.poser();
    expect(champ<HTMLInputElement>('plafond').value).toBe('500');
    expect(fenetre().querySelector('.resultat')!.textContent!.replace(/\s/g, ' ')).toContain('150,00 €');
    await ecran.valider();
    expect(ecran.porte.executer.mock.calls[0].slice(0, 2)).toEqual(['CHUB.FAMILLE.POSTES.MODIFIER', expect.objectContaining({ plafond: 500 })]);
    expect(fenetre()).toBeNull();
    await ecran.cliquer('Modifier le plafond de Courses');
    await ecran.cliquer('Retirer le plafond');
    expect(ecran.porte.executer.mock.calls[1][1]).toMatchObject({ plafond: null });
  });

  it('un projet et une tâche changent de statut depuis leur carte', async () => {
    const ecran = await ouvrirFamille('/famille/projets');
    const carte = () => ecran.page().querySelector<HTMLSelectElement>('.fam-statuts select')!;
    expect([...carte().options].map((o) => o.value)).toEqual(['ideation', 'preparation', 'en_cours', 'abandonne'].filter((s) => [...carte().options].some((o) => o.value === s)));
    changer(carte(), 'preparation');
    await ecran.poser();
    expect(ecran.porte.executer.mock.calls[0].slice(0, 2)).toEqual(['CHUB.FAMILLE.PROJETS.STATUER', expect.objectContaining({ statut: 'preparation' })]);
    await ecran.aller('/famille/taches');
    changer(carte(), 'fait');
    await ecran.poser();
    expect(ecran.porte.executer.mock.calls[1].slice(0, 2)).toEqual(['CHUB.FAMILLE.JALONS.MODIFIER', expect.objectContaining({ statut: 'fait' })]);
  });

  it('une tâche se note en une ligne depuis la fiche du projet', async () => {
    const ecran = await ouvrirFamille(projet);
    changer(ecran.page().querySelector<HTMLInputElement>('.fam-rapide [name="tache"]')!, 'Acheter les adaptateurs', 'input');
    await ecran.poser();
    ecran.page().querySelector('.fam-rapide')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await ecran.poser();
    expect(ecran.porte.executer.mock.calls[0].slice(0, 2)).toEqual(['CHUB.FAMILLE.JALONS.CREER', expect.objectContaining({ id: vue.projet.id, titre: 'Acheter les adaptateurs', type: 'tache' })]);
    expect(ecran.page().querySelector<HTMLInputElement>('.fam-rapide [name="tache"]')!.value).toBe('');
  });

  it('vote : un seul choix, puis une note par option', async () => {
    const ecran = await ouvrirFamille(votes);
    const [hotel, activites] = [...ecran.page().querySelectorAll('famille-sujet')];
    const choisir = (el: HTMLInputElement | HTMLSelectElement) => el.dispatchEvent(new Event('change', { bubbles: true }));
    for (const radio of hotel.querySelectorAll<HTMLInputElement>('input[type="radio"]')) choisir(radio);
    await ecran.poser();
    await ecran.cliquer('Voter', hotel);
    const sujets = vue.sujets.filter((s) => s.statut === 'ouvert');
    expect(ecran.porte.executer.mock.calls[0][1]).toEqual({ id: sujets[0].id, choix: [{ optionId: expect.any(String), valeur: 1 }] });
    const notes = [...activites.querySelectorAll<HTMLSelectElement>('.fam-bulletin select')];
    notes.forEach((n, i) => { n.value = String(5 - i); choisir(n); });
    await ecran.poser();
    await ecran.cliquer('Voter', activites);
    expect(ecran.porte.executer.mock.calls[1][1]['choix']).toEqual([{ optionId: expect.any(String), valeur: 5 }, { optionId: expect.any(String), valeur: 4 }]);
  });

  it('avant de décider ou de saisir, montre l’effet calculé par le serveur sans rien envoyer', async () => {
    const ecran = await ouvrirFamille(votes);
    await ecran.cliquer('Prendre la décision');
    await vi.waitFor(async () => { await ecran.poser(); expect(ecran.page().querySelectorAll('.fam-effets tbody tr').length).toBeGreaterThan(3); });
    expect(ecran.porte.apercevoir.mock.calls[0][0]).toBe('CHUB.FAMILLE.SUJETS.APERCEVOIR');
    expect(ecran.porte.executer).not.toHaveBeenCalled();
    await ecran.saisir('forcer', true);
    await ecran.valider();
    expect(ecran.porte.executer.mock.calls[0][1]).toMatchObject({ optionIds: [expect.any(String)], forcer: true, depassement: null });

    await ecran.aller('/famille/mouvements');
    await ecran.cliquer('Nouveau');
    ecran.page().querySelector<HTMLButtonElement>('.astra-new-menu button')!.click();
    await ecran.poser();
    await ecran.saisir('libelle', 'Traiteur');
    await ecran.saisir('montant', '90');
    await vi.waitFor(async () => { await ecran.poser(); expect(ecran.page().querySelector('.fam-effets table')).toBeTruthy(); });
    expect(ecran.page().querySelector('.fam-effets')!.textContent).toMatch(/plafond/i);
    await ecran.saisir('dejaRegle', true);
    await ecran.valider();
    expect(ecran.porte.executer.mock.calls[1][1]).toMatchObject({ nature: 'depense', libelle: 'Traiteur', montant: 90, statut: 'regle', prive: false });
  });

  it('la simulation montre et n’enregistre jamais', async () => {
    const ecran = await ouvrirFamille('/famille/objectifs');
    await ecran.cliquer('Simuler un ajout');
    await ecran.saisir('cible', 'objectif');
    await ecran.saisir('objectifId', lues['CHUB.FAMILLE.PATRIMOINE.LIRE'].objectifs[0].id);
    await ecran.saisir('montant', '300');
    await vi.waitFor(async () => { await ecran.poser(); expect(ecran.page().querySelector('.fam-effets table')).toBeTruthy(); });
    expect(ecran.porte.apercevoir.mock.lastCall![1]).toEqual({ montant: 300, objectifId: expect.any(String) });
    await ecran.valider();
    expect(ecran.porte.executer).not.toHaveBeenCalled();
  });

  it('un refus du serveur reste dans la fenêtre, un nombre illisible ne part pas', async () => {
    const porte = porteFamille();
    porte.executer.mockRejectedValue({ status: 422, error: { error: { code: 'OVERRUN_AUTHORIZATION_REQUIRED', message: 'L’enveloppe serait dépassée de 100 €.', details: {} } } });
    const ecran = await ouvrirFamille(projet, porte);
    await ecran.cliquer('Ajouter un lot');
    await ecran.saisir('nom', 'Repas');
    await ecran.saisir('montant', 'beaucoup');
    await ecran.valider();
    expect(porte.executer).not.toHaveBeenCalled();
    await ecran.saisir('montant', '900');
    await ecran.valider();
    expect(porte.executer).toHaveBeenCalledTimes(1);
    expect(ecran.page().querySelector('form.fam-geste [role="alert"]')?.textContent).toBeTruthy();
    porte.apercevoir.mockRejectedValue(new Error('refus'));
    await ecran.aller('/famille/mouvements');
    await ecran.cliquer('Régler');
    await vi.waitFor(async () => { await ecran.poser(); expect(ecran.page().querySelector('.fam-effets .fam-message')).toBeTruthy(); });
  });

  it('télécharge le récapitulatif par la porte des fichiers', async () => {
    const ecran = await ouvrirFamille('/famille/recapitulatif?perimetre=hors_projets');
    for (const [bouton, format] of [['Page à imprimer', 'HTML'], ['Texte', 'MARKDOWN'], ['Tableur', 'CSV']]) {
      await ecran.cliquer(bouton);
      expect(ecran.porte.telecharger).toHaveBeenLastCalledWith('CHUB.FAMILLE.RECAPITULATIF.EXPORTER_' + format, expect.objectContaining({ perimetre: 'hors_projets' }));
    }
    ecran.porte.telecharger.mockRejectedValue(new Error('coupure'));
    await ecran.cliquer('Tableur');
    expect(ecran.page().querySelector('.astra-toast')?.getAttribute('role')).toBe('alert');
  });

  it('clôture un cycle prêt avec le résultat relu', async () => {
    const donnees = reponsesFamille();
    Object.assign(donnees['CHUB.FAMILLE.CLOTURE.LIRE'], { pret: true, points: [], aFermer: [donnees['CHUB.FAMILLE.CLOTURE.LIRE'].cycle] });
    const ecran = await ouvrirFamille('/famille/cloture', porteFamille(donnees));
    await ecran.cliquer('Clôturer le cycle');
    await ecran.saisir('note', 'Bon mois');
    await ecran.valider();
    const [demande, entree, , contexte] = ecran.porte.executer.mock.calls[0];
    expect([demande, entree, contexte]).toEqual(['CHUB.FAMILLE.CLOTURE.VALIDER', { cycle: '2026-11', note: 'Bon mois' }, { expectedResultCents: donnees['CHUB.FAMILLE.CLOTURE.LIRE'].resultatCents }]);
  });
});
