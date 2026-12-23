// Calculs du serveur — famille Budget Famille (zone FB_) : le cycle du foyer, ses postes, les comptes entre membres, les
// projets et leurs lots, les options mises au vote, le patrimoine. La base les applique par leur nom (`@formule`, `@somme`).
import { declarerAgregat, declarerCalcul } from '../../moteur/m_reglages/m_calculs.mjs';
import { montantSeul } from './formes.mjs';

const F = 'Budget Famille';
const e = (label, exemple, unite) => ({ label, exemple, ...(unite ? { unite } : {}) });

/** Une somme de montants déjà triés par la base. */
const somme = (cle, label, champs, description, quoi) => declarerAgregat({
  key: `famille.${cle}`, famille: F, label, champs, description, regle: `Somme des montants ${quoi}.`, ligne: montantSeul(label, (x) => x), formule: 'montant',
});
const formule = (cle, label, champs, description, entrees, texte, plus = {}) => declarerCalcul({ key: `famille.${cle}`, famille: F, label, champs, description, entrees, formule: texte, ...plus });

// ---------- le cycle et ses postes ----------

somme('revenusRecus', 'Revenus reçus', ['revenusRecusCents', 'revenusCents'], 'Revenus du foyer déjà reçus pendant le cycle.', 'des revenus reçus');
somme('revenusAttendus', 'Revenus attendus', ['revenusAttendusCents'], 'Tous les revenus du cycle, reçus ou encore attendus.', 'de tous les revenus du cycle');
somme('depensesReglees', 'Dépenses réglées', ['depensesRegleesCents', 'depensesCents', 'regleCents'], 'Dépenses payées à la date lue.', 'des dépenses réglées');
somme('depensesEngagees', 'Dépenses engagées', ['depensesEngageesCents', 'engageCents'], 'Dépenses saisies, pas encore payées.', 'des dépenses engagées');
somme('depensesPrevues', 'Dépenses prévues', ['depensesPrevuesCents', 'prevuCents'], 'Dépenses attendues des échéances régulières.', 'des dépenses prévues');
somme('projetsRegles', 'Payé pour les projets', ['projetsReglesCents', 'projetsCents'], 'Dépenses de projets payées pendant le cycle.', 'des dépenses de projets réglées');
formule('depensesTotal', 'Dépenses du cycle', ['depensesTotalCents', 'totalCents', 'precedentCents'], 'Ce qui est réglé, engagé et prévu, compté une seule fois.',
  { reglees: e('Dépenses réglées', 900), engagees: e('Dépenses engagées', 200), prevues: e('Dépenses prévues', 300) }, 'reglees + engagees + prevues');
formule('soldeRealise', 'Solde à ce jour', ['soldeRealiseCents', 'soldeCents'], 'Revenus reçus moins dépenses réglées.',
  { recus: e('Revenus reçus', 3000), reglees: e('Dépenses réglées', 900) }, 'recus - reglees');
formule('soldeProjete', 'Solde prévu en fin de cycle', ['soldeProjeteCents'], 'Revenus attendus moins toutes les dépenses du cycle.',
  { attendus: e('Revenus attendus', 3200), depenses: e('Dépenses du cycle', 1400) }, 'attendus - depenses');
formule('margeDuPoste', 'Marge du poste', ['margeCents'], 'Ce qui reste sous le plafond du poste. Inconnue sans plafond.',
  { plafond: e('Plafond', 300), total: e('Dépenses du poste', 250) }, 'plafond - total');
formule('depassement', 'Dépassement', ['depassementCents', 'depassementLotCents'], 'Ce qui dépasse un plafond ou le budget d’un lot. Zéro sans limite.',
  { limite: e('Plafond ou budget', 300), total: e('Dépenses', 350) }, 'max(0, total - siInconnu(limite, total))');

// ---------- les comptes entre membres ----------

formule('partAttendue', 'Part attendue', ['attenduCents', 'attenduRegleCents'], 'Montant fixe du membre, plus sa part dans les charges communes.',
  { fixe: e('Montant fixe', 0), parts: e('Parts des charges communes', 810) }, 'fixe + parts');
somme('verse', 'Versé au pot commun', ['verseCents'], 'Versements du membre au pot commun.', 'des versements du membre');
formule('apporte', 'Apporté au foyer', ['apporteCents'], 'Ce que le membre a versé, payé pour tous et remboursé.',
  { verse: e('Versé', 300), paye: e('Payé pour tous', 500), rembourse: e('Remboursé', 10) }, 'verse + paye + rembourse');
formule('ecartDuMembre', 'Écart', ['ecartCents', 'cumulCents'], 'Apporté moins attendu : positif, le membre est en avance ; négatif, il doit encore.',
  { apporte: e('Apporté', 810), attendu: e('Part attendue', 800) }, 'apporte - attendu');
formule('pocheReste', 'Argent de poche restant', ['pocheResteCents'], 'Argent de poche du cycle moins les dépenses privées.',
  { poche: e('Argent de poche', 40), depense: e('Dépenses privées', 15) }, 'poche - depense');

// ---------- les projets et leurs lots ----------

formule('enveloppeDuProjet', 'Enveloppe du projet', ['enveloppeCents'], 'Budget des cycles, patrimoine, cagnotte et dépassements accordés.',
  { cycle: e('Budget des cycles', 2000), patrimoine: e('Patrimoine', 4000), cagnotte: e('Cagnotte', 0), accorde: e('Dépassements accordés', 0) }, 'cycle + patrimoine + cagnotte + accorde');
formule('nonRegle', 'Non réglé', ['nonRegleCents'], 'Budget du projet ou du lot, moins ce qui est déjà réglé.',
  { budget: e('Enveloppe ou budget du lot', 6000), regle: e('Réglé', 1450) }, 'budget - regle');
formule('reserveDuLot', 'Réservé par le lot', ['reserveCents'], 'Le budget du lot, ou ce qui y est réglé et engagé quand cela le dépasse.',
  { budget: e('Budget du lot', 1450), regle: e('Réglé', 1450), engage: e('Engagé', 0) }, 'max(budget, regle + engage)');
formule('libreDuLot', 'Reste libre dans le lot', ['libreCents'], 'Budget du lot moins ce qui y est réglé et engagé.',
  { budget: e('Budget du lot', 1450), regle: e('Réglé', 400), engage: e('Engagé', 600) }, 'budget - regle - engage');
formule('disponible', 'Disponible à répartir', ['disponibleCents'], 'Enveloppe moins ce que les lots réservent et les dépenses hors lot.',
  { enveloppe: e('Enveloppe', 6000), reserve: e('Réservé par les lots', 4650), horsLot: e('Dépenses hors lot', 0) }, 'enveloppe - reserve - horsLot');
somme('regleParSource', 'Réglé par cette source', ['regleCycleCents', 'reglePatrimoineCents', 'regleCagnotteCents'], 'Dépenses du projet réglées par une source : cycle, patrimoine ou cagnotte.', 'des dépenses réglées par la source');
formule('resteDeLaSource', 'Reste à prendre sur la source', ['resteCycleCents', 'restePatrimoineCents'], 'Ce que le projet peut encore prendre sur le cycle ou le patrimoine.',
  { prevu: e('Prévu sur la source', 4000), regle: e('Déjà réglé par la source', 1450) }, 'max(0, prevu - regle)');
formule('avancement', 'Avancement', ['avancement'], 'Étapes faites sur le total des étapes du programme.',
  { faites: e('Étapes faites', 3, 'étapes'), etapes: e('Étapes', 12, 'étapes') }, 'si(etapes > 0, faites / etapes * 100, 0)', { unite: '%' });
formule('parPersonne', 'Coût par personne', ['parPersonneCents'], 'Coût de l’option divisé entre les participants.',
  { cout: e('Coût de l’option', 1450), participants: e('Participants', 4, 'personnes') }, 'si(participants > 0, cout / participants, inconnu())');
formule('resteApresOption', 'Reste après l’option', ['resteApresCents'], 'Ce qui resterait à répartir si l’option remplaçait le budget du lot.',
  { disponible: e('Disponible', 1600), reserve: e('Réservé par le lot', 1200), cout: e('Coût de l’option', 1450) }, 'disponible + reserve - cout');

// ---------- le patrimoine ----------

formule('variation', 'Variation du patrimoine', ['variationCents'], 'Épargne du cycle moins les dépenses de projets payées par le patrimoine.',
  { epargne: e('Épargne du cycle', 400), projets: e('Projets payés par le patrimoine', 1450) }, 'epargne - projets');
somme('place', 'Placé sur un objectif', ['affecteCents', 'placeCents'], 'Épargne placée sur les objectifs du foyer.', 'des écritures rattachées à un objectif');
formule('epargneLibre', 'Épargne libre', ['libreCents'], 'Patrimoine moins ce que les projets peuvent encore y prendre et ce qui est placé sur un objectif.',
  { stock: e('Patrimoine', 5000), reserve: e('Réservé aux projets', 4000), place: e('Placé sur les objectifs', 0) }, 'stock - reserve - place');
