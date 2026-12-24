// Calculs du serveur — famille Budget Famille (zone FB_) : les projets et leurs lots,
// les options mises au vote, l'épargne encore libre. Le cycle et les comptes entre membres sont dans partage.mjs. La base les applique par leur nom (`@formule`, `@somme`).
import { declarerAgregat, declarerCalcul } from '../../moteur/m_reglages/m_calculs.mjs';
import { montantSeul } from './formes.mjs';

const F = 'Budget Famille';
const e = (label, exemple, unite) => ({ label, exemple, ...(unite ? { unite } : {}) });

/** Une somme de montants déjà triés par la base. */
const somme = (cle, label, champs, description, quoi) => declarerAgregat({
  key: `famille.${cle}`, famille: F, label, champs, description, regle: `Somme des montants ${quoi}.`, ligne: montantSeul(label, (x) => x), formule: 'montant',
});
const formule = (cle, label, champs, description, entrees, texte, plus = {}) => declarerCalcul({ key: `famille.${cle}`, famille: F, label, champs, description, entrees, formule: texte, ...plus });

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
formule('resteReserve', 'Réservé, pas encore engagé', ['resteReserveCents'], 'Ce que les lots réservent et les dépenses hors lot, moins ce qui est déjà réglé et engagé.',
  { reserve: e('Réservé par les lots', 4650), horsLot: e('Dépenses hors lot', 0), regle: e('Réglé', 1450), engage: e('Engagé', 300) }, 'max(0, reserve + horsLot - regle - engage)');
formule('siAccord', 'Si la demande est accordée', ['enveloppeSiAccordCents', 'disponibleSiAccordCents'], 'Enveloppe ou disponible, plus les dépassements demandés et pas encore décidés.',
  { montant: e('Enveloppe ou disponible', 6000), demande: e('Dépassements demandés', 470) }, 'montant + demande');
somme('regleParSource', 'Réglé par cette source', ['regleCycleCents', 'reglePatrimoineCents', 'regleCagnotteCents'], 'Dépenses du projet réglées par une source : cycle, patrimoine ou cagnotte.', 'des dépenses réglées par la source');
formule('resteDeLaSource', 'Reste à prendre sur la source', ['resteCycleCents', 'restePatrimoineCents'], 'Ce que le projet peut encore prendre sur le cycle ou le patrimoine.',
  { prevu: e('Prévu sur la source', 4000), regle: e('Déjà réglé par la source', 1450) }, 'max(0, prevu - regle)');
formule('avancement', 'Avancement', ['avancement'], 'Étapes faites sur le total des étapes du programme.',
  { faites: e('Étapes faites', 3, 'étapes'), etapes: e('Étapes', 12, 'étapes') }, 'si(etapes > 0, faites / etapes * 100, 0)', { unite: '%' });
formule('parPersonne', 'Coût par personne', ['parPersonneCents'], 'Coût de l’option divisé entre les participants.',
  { cout: e('Coût de l’option', 1450), participants: e('Participants', 4, 'personnes') }, 'si(participants > 0, cout / participants, inconnu())');
formule('resteApresOption', 'Reste après l’option', ['resteApresCents'], 'Ce qui resterait à répartir si l’option remplaçait le budget du lot.',
  { disponible: e('Disponible', 1600), reserve: e('Réservé par le lot', 1200), cout: e('Coût de l’option', 1450) }, 'disponible + reserve - cout');

// ---------- l'épargne ----------

formule('epargneLibre', 'Épargne libre', ['libreCents'], 'Épargne non placée moins ce que les projets peuvent encore y prendre.',
  { nonPlacee: e('Épargne non placée', 5000), reserve: e('Réservé aux projets', 4000) }, 'nonPlacee - reserve');

// ---------- les regroupements d'un cycle et le budget type ----------

somme('aRecevoir', 'Reste à recevoir', ['aRecevoirCents'], 'Revenus du cycle attendus, pas encore reçus.', 'des revenus attendus');
somme('aRegler', 'Reste à payer', ['aReglerCents'], 'Dépenses saisies ou prévues, pas encore payées.', 'des dépenses à payer');
somme('horsCycle', 'Payé hors du cycle', ['horsCycleCents'], 'Dépenses que l’épargne ou une cagnotte paie : elles ne pèsent pas sur le cycle.', 'des dépenses payées par l’épargne ou une cagnotte');
somme('interne', 'Entre nous', ['internesCents'], 'Versements au pot commun et remboursements entre membres : l’argent reste dans le foyer.', 'des versements et des remboursements');
formule('ecartAvecAvant', 'Écart avec le cycle d’avant', ['ecartCents'], 'Dépenses de ce cycle moins celles du cycle d’avant. Inconnu pour le premier cycle.',
  { depenses: e('Dépenses du cycle', 836), precedent: e('Dépenses du cycle d’avant', 588) }, 'depenses - precedent');
formule('moyenneParMois', 'Moyenne par mois', ['moyenneCents'], 'Montant d’une échéance régulière, ramené à un mois et arrondi au centime.',
  { montant: e('Montant', 90), parAn: e('Fois par an', 4, 'nombre') }, 'montant * parAn / 12');
somme('entreesTypes', 'Entrées types', ['entreesCents'], 'Ce qui rentre régulièrement, en moyenne par mois.', 'moyens des revenus réguliers');
somme('chargesTypes', 'Charges types', ['chargesCents'], 'Ce qui sort régulièrement, en moyenne par mois.', 'moyens des dépenses régulières');
formule('poidsDesCharges', 'Poids des charges régulières', ['partCharges'], 'Charges types rapportées aux entrées types. Inconnu sans entrée régulière.',
  { charges: e('Charges types', 1699), entrees: e('Entrées types', 5142) }, 'si(entrees > 0, pourcentage(charges, entrees), inconnu())', { unite: '%', decimales: 1 });
