import { ApiError } from '../core/api-error';
import { ouvrirFamille, porteFamille, reponsesFamille } from './testing/famille.testing';

const lues = reponsesFamille();
const projet = '/famille/projets/' + lues['CHUB.FAMILLE.PROJETS.LIRE'].projet.id;
const fiche = lues['CHUB.FAMILLE.MOUVEMENTS.FICHE.LIRE'].mouvement.id;
const courses = lues['CHUB.FAMILLE.POSTES.EXPLIQUER'].poste.id;
const [photoA, photoB] = lues['CHUB.FAMILLE.PHOTOS.LISTER'].photos;

/** Chaque adresse, la demande qu'elle envoie et ce que la personne doit y lire. */
const PAGES: [string, string, string[]][] = [
  ['/famille', 'COCKPIT', ['1–30 nov. 2026', 'Notre mois, pas à pas', 'Ce qu’on attend de toi', 'Quel hôtel à Kyoto ?', 'Qui fait quoi', 'Voyage au Japon en famille', 'Ouvrir le conseil']],
  ['/famille/membres', 'MEMBRES', ['Alice', 'Parent pilote', 'Qui doit combien', '210,00 €']],
  ['/famille/reglages', 'BUDGET', ['Les Martin', 'sur 100 €, 60 €', 'sur 100 €, 40 €', 'Les postes du budget', 'sans plafond']],
  ['/famille/calendrier?jour=2026-11-20', 'CALENDRIER', ['Novembre 2026', 'Fin du mois', 'Quel hôtel à Kyoto ?', 'Courses de la semaine']],
  ['/famille/calendrier?jour=2026-11-20&vue=semaine', 'CALENDRIER', ['Semaine', 'Acompte des vols']],
  ['/famille/calendrier?jour=2026-11-20&vue=annee', 'CALENDRIER', ['Ce qui reste', 'Avant le début du suivi', 'Refaire les passeports']],
  ['/famille/budget', 'BUDGET', ['0 revenu·1 charge', 'Sort chaque mois900,00 €', 'Aucun revenu régulier', 'Loyer', 'Qui verse quoi', 'Les postes de ce cycle', '50 € de trop sur 300 €']],
  ['/famille/conseil', 'COCKPIT', ['Qui est là ?', 'Notre mois', 'On retient']],
  ['/famille/budget?poste=' + courses, 'POSTES.EXPLIQUER', ['Pourquoi Courses en est là', 'De trop50,00 €', 'Qui paie', 'Voir dans Mouvements']],
  ['/famille/plafonds', 'BUDGET', ['1 plafond·1 dépassé', 'Reste à dépenser−50,00 €', 'Postes avec un plafond', '50 € de trop sur 300 €', '+350,00 € cette fois', 'Sans plafond', 'Fixer un plafond']],
  ['/famille/plafonds?poste=' + courses, 'POSTES.EXPLIQUER', ['Pourquoi Courses en est là']],
  ['/famille/mouvements', 'MOUVEMENTS.LISTER', ['6 mouvements·2 à payer', 'Régler le retard · Loyer', 'Mouvements par poste', '50 € de trop sur 300 €', '1 mouvement écarté']],
  ['/famille/mouvements?fiche=' + fiche, 'MOUVEMENTS.FICHE', ['Acompte des vols', 'Notes et liens', 'Devis', 'Écarter']],
  ['/famille/recapitulatif', 'RECAPITULATIF', ['20 jours écoulés, 10 jours restants', 'Où est parti l’argent', 'Voir les retards', 'Qui verse quoi', 'Points d’attention', 'Chiffres vivants']],
  [`/famille/recapitulatif?a=${photoA.id}&b=${photoB.id}`, 'RECAPITULATIF', ['L’album de la famille']],
  ['/famille/projets', 'PROJETS.LISTER', ['Voyage au Japon en famille', 'Disponible à répartir', '2 votes ouverts']],
  ['/famille/taches', 'JALONS.LISTER', ['Tâches par statut', 'À faire', 'En cours', 'Fait', 'Voyage au Japon en famille', 'Déplacer vers']],
  ['/famille/votes', 'SUJETS.LISTER', ['2 questions attendent ton avis.', 'Quel hôtel à Kyoto ?', '1 sur 4 votes']],
  [projet, 'PROJETS.LIRE', ['Tâches du projet', '0 sur 3 tâches faites', '0,00 € réglés sur 6 000,00 €', '800,00 € à répartir', 'Déplacer vers', 'Quel hôtel à Kyoto ?']],
  [projet + '?onglet=finances', 'PROJETS.LIRE', ['Disponible à répartir', 'Engagé, à payer', 'D’où vient l’argent', 'Hébergement Kyoto', 'Le ryokan plutôt que la gare', 'Accorder']],
  [projet + '?onglet=votes', 'PROJETS.LIRE', ['Ryokan de Gion', 'Bain chaud', 'On dormirait sur des futons !', 'Veto motivé', '1 sur 4 votes', 'Avril, pour les cerisiers', 'Chacun note les propositions de 1 à 5.']],
  [projet + '?onglet=programme', 'PROJETS.LIRE', ['Programme jour par jour', 'Pendant le projet', 'Mardi 1 décembre 2026', 'Temple d’or', 'Sans date', 'choisi par vote']],
  ['/famille/cloture', 'CLOTURE', ['Vérifier', 'Régler ce qui reste', 'Partager les comptes', 'Mettre de côté', 'Clore novembre', 'Reçu', 'Il reste']],
  [`/famille/bilans?a=${photoA.id}&b=${photoB.id}`, 'PHOTOS.COMPARER', ['1 sur 2 cycles clôturés', 'Reçu en 2026', 'Octobre 2026', 'Début novembre', 'Deux photos côte à côte', 'Ce qui va moins bien', 'L’album de la famille']],
  ['/famille/patrimoine', 'PATRIMOINE', ['Promis à rien', '6 000 €', 'Livret de la famille', 'Cycle après cycle']],
  ['/famille/objectifs', 'PATRIMOINE', ['Fonds de sécurité', 'Reste à réunir', 'Il faudrait615 €par cycle']],
];

describe('Budget Famille · écrans', () => {
  for (const [adresse, demande, attendus] of PAGES) {
    it(`${adresse} montre les chiffres du serveur`, async () => {
      const ecran = await ouvrirFamille(adresse);
      const texte = ecran.texte().replace(/\u202f|\u00a0/g, ' ');
      for (const attendu of attendus) expect(texte).toContain(attendu);
      expect(ecran.porte.lire.mock.calls.some(([d]) => d.startsWith('CHUB.FAMILLE.' + demande))).toBe(true);
      expect(texte).not.toMatch(/libelle\.|undefined|NaN|\[object/);
      const liens = [...ecran.page().querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '').filter((h) => !h.startsWith('https://exemple.test'));
      expect(liens.filter((h) => !h.startsWith('/famille'))).toEqual([]);
      expect(ecran.porte.executer).not.toHaveBeenCalled();
    });
  }

  it('sans foyer, propose de créer le sien ou de rejoindre celui d’un proche', async () => {
    const donnees = reponsesFamille();
    donnees['CHUB.FAMILLE.FOYER.LIRE'] = { ...donnees['CHUB.FAMILLE.FOYER.LIRE'], foyer: null, moi: null, membres: [], droits: { configurer: false, gerer: false, voirBudget: false, contribuer: false } };
    const ecran = await ouvrirFamille('/famille', porteFamille(donnees));
    expect(ecran.page().querySelector('.astra-new')).toBeNull();
    await ecran.cliquer('Créer mon foyer');
    await ecran.saisir('nom', 'Les Martin');
    await ecran.valider();
    expect(ecran.porte.executer).not.toHaveBeenCalled();
    expect(ecran.page().querySelector('.fam-faute')?.textContent).toBeTruthy();
    await ecran.saisir('monNom', 'Alice');
    await ecran.saisir('revenuMensuel', '3000');
    await ecran.saisir('demarrage', '2026-10-01');
    await ecran.valider();
    const [demande, entree] = ecran.porte.executer.mock.calls[0];
    expect(demande).toBe('CHUB.FAMILLE.FOYER.CREER');
    expect(entree).toMatchObject({ nom: 'Les Martin', devise: 'EUR', ancrage: 1, demarrage: '2026-10-01', cle: 'parts_egales', pilote: { nom: 'Alice', revenuMensuel: 3000 } });
    await ecran.cliquer('Rejoindre un foyer');
    await ecran.saisir('code', 'CODE-ESSAI');
    await ecran.valider();
    expect(ecran.porte.executer.mock.calls[1].slice(0, 2)).toEqual(['CHUB.FAMILLE.MEMBRES.REJOINDRE', { code: 'CODE-ESSAI' }]);
  });

  it('un enfant lit la synthèse et vote, sans aucun geste réservé aux parents', async () => {
    const donnees = reponsesFamille();
    const foyer = donnees['CHUB.FAMILLE.FOYER.LIRE'];
    foyer.droits = { configurer: false, gerer: false, voirBudget: false, contribuer: true };
    foyer.moi = { ...foyer.moi!, ...foyer.membres.find((m) => m.nom === 'Dany')! };
    const porte = porteFamille(donnees);
    const ecran = await ouvrirFamille('/famille/reglages', porte);
    expect(ecran.boutons().some((b) => /Ajouter un poste|Répartir/.test(b.textContent ?? ''))).toBe(false);
    await ecran.aller('/famille/cloture');
    expect(ecran.boutons().some((b) => /^\s*(Régler|Clore novembre|C’est fait|Bouger l’épargne)\s*$/.test(b.textContent ?? '') && b.classList.contains('btn'))).toBe(false);
    await ecran.aller(projet + '?onglet=votes');
    expect(ecran.boutons().some((b) => /Prendre la décision/.test(b.textContent ?? ''))).toBe(false);
    expect(ecran.boutons().some((b) => /Je choisis|Ton choix/.test(b.textContent ?? ''))).toBe(true);
  });

  it('dit qu’une lecture a échoué et la reprend', async () => {
    const porte = porteFamille();
    porte.lire.mockImplementation(async (demande) => { if (demande.includes('PATRIMOINE')) throw new Error('coupure'); return porte.donnees[demande]; });
    const ecran = await ouvrirFamille('/famille/patrimoine', porte);
    expect(ecran.page().querySelector('famille-patrimoine-page [role="alert"]')).toBeTruthy();
    porte.lire.mockImplementation(async (demande) => porte.donnees[demande]);
    ecran.page().querySelector<HTMLButtonElement>('famille-patrimoine-page famille-lecture button')!.click();
    await ecran.poser();
    expect(ecran.texte()).toContain('Livret de la famille');
  });

  it('dit qu’une page est réservée aux parents, sans proposer de réessayer', async () => {
    const porte = porteFamille();
    porte.lire.mockImplementation(async (demande) => {
      if (demande.includes('CLOTURE')) throw new ApiError(403, { code: 'FORBIDDEN', action: null, message: 'Les comptes détaillés du foyer ne te sont pas ouverts.' });
      return porte.donnees[demande];
    });
    const page = (await ouvrirFamille('/famille/cloture', porte)).page().querySelector('famille-cloture-page')!;
    expect(page.textContent).toContain('Cette page montre les comptes de toute la famille');
    expect(page.querySelector('[role="alert"], button')).toBeNull();
  });

  it('les filtres, les onglets et la période vivent dans l’adresse', async () => {
    const ecran = await ouvrirFamille('/famille/mouvements');
    await ecran.cliquer('En retard');
    await vi.waitFor(async () => { await ecran.poser(); expect(ecran.porte.lire).toHaveBeenCalledWith('CHUB.FAMILLE.MOUVEMENTS.LISTER', expect.objectContaining({ vue: 'retards', groupe: 'poste' })); });
    await ecran.aller(projet);
    await ecran.cliquer('Programme', ecran.page().querySelector('[role="tablist"]')!);
    expect(ecran.page().querySelector('famille-projet-programme')).toBeTruthy();
    await ecran.aller('/famille/calendrier?jour=2026-11-20');
    await ecran.cliquer('Période suivante');
    expect(ecran.porte.lire).toHaveBeenLastCalledWith('CHUB.FAMILLE.CALENDRIER.LIRE', { debut: '2026-11-30', fin: '2027-01-03' });
    await ecran.cliquer('Semaine');
    // Le serveur décide des jours rendus : l'écran, lui, doit demander une semaine de sept jours, puis celle du jour.
    const demandee = () => ecran.porte.lire.mock.lastCall![1] as { debut: string; fin: string };
    const duree = () => (Date.parse(demandee().fin) - Date.parse(demandee().debut)) / 86400000;
    await vi.waitFor(async () => { await ecran.poser(); expect(duree()).toBe(6); });
    const avant = demandee().debut;
    await ecran.cliquer('Aujourd’hui');
    await vi.waitFor(async () => { await ecran.poser(); expect(duree()).toBe(6); expect(demandee().debut).not.toBe(avant); });
  });
});
