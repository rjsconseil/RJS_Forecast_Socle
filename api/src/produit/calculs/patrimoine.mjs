// Calculs du serveur — famille Patrimoine : projection du patrimoine (rendement, inflation, objectifs datés),
// provisions des objectifs et patrimoine des bilans de cycle.
import { declarerAgregat, declarerCalcul } from '../../../../m_moteur/api/m_settings/m_calculations.mjs';
import { DEPENSE_FINANCEE, montantSeul } from './formes.mjs';

const F = 'Patrimoine';
const e = (label, exemple, unite) => ({ label, exemple, ...(unite ? { unite } : {}) });

// ---------- projection ----------

declarerCalcul({ key: 'patrimoine.rendementReel', famille: F, label: 'Rendement réel', unite: '%', decimales: null, champs: ['realReturnPct'],
  description: 'Rendement annuel net de l’inflation (rendement et inflation composés, non arrondi).',
  entrees: { taux: e('Rendement annuel', 4, '%'), inflation: e('Inflation annuelle', 2, '%') }, formule: '((1 + taux / 100) / (1 + inflation / 100) - 1) * 100' });
declarerCalcul({ key: 'patrimoine.apportAnnuel', famille: F, label: 'Contribution annuelle', champs: ['annualContributionCents'],
  description: 'Apport d’une période multiplié par le nombre de périodes dans l’année.',
  entrees: { apport: e('Apport par période', 300), frequence: e('Périodes par an', 12, 'nombre') }, formule: 'apport * frequence' });
declarerCalcul({ key: 'patrimoine.capitalApresRendement', famille: F, label: 'Valeur en euros courants', champs: ['nominalCents', 'nominalAtHorizonCents'],
  description: 'Capital après le rendement du temps écoulé (composé), arrondi au centime. L’apport de la période s’y ajoute ensuite.',
  entrees: { capital: e('Capital', 10000), taux: e('Rendement annuel', 4, '%'), annees: e('Années écoulées', 1, 'nombre') }, formule: 'arrondi(capital * puissance(1 + taux / 100, annees))' });
declarerCalcul({ key: 'patrimoine.indicePrix', famille: F, label: 'Indice des prix', unite: 'nombre', decimales: null, champs: ['priceIndex'],
  description: 'Indice des prix après l’inflation du temps écoulé (1 au départ de la projection).',
  entrees: { indice: e('Indice précédent', 1, 'nombre'), inflation: e('Inflation annuelle', 2, '%'), annees: e('Années écoulées', 1, 'nombre') }, formule: 'indice * puissance(1 + inflation / 100, annees)' });
declarerCalcul({ key: 'patrimoine.valeurReelle', famille: F, label: 'Valeur en euros constants', champs: ['realCents', 'realAtHorizonCents'],
  description: 'Capital ramené au pouvoir d’achat du départ : capital divisé par l’indice des prix, arrondi au centime.',
  entrees: { capital: e('Capital', 10400), indice: e('Indice des prix', 1.02, 'nombre') }, formule: 'arrondi(capital / indice)' });
declarerCalcul({ key: 'patrimoine.erosion', famille: F, label: 'Érosion sans rendement', champs: ['erosionWithoutReturnCents'],
  description: 'Pouvoir d’achat que le capital de départ perdrait à l’horizon s’il ne rapportait rien.',
  entrees: { depart: e('Capital de départ', 10000), indice: e('Indice des prix à l’horizon', 1.1, 'nombre') }, formule: 'depart - arrondi(depart / indice)' });
declarerCalcul({ key: 'patrimoine.objectifEnEurosCourants', famille: F, label: 'Objectif en euros courants', champs: ['nominalTargetCents'],
  description: 'Montant d’un objectif daté exprimé aux prix de son échéance : objectif d’aujourd’hui multiplié par l’indice des prix.',
  entrees: { objectif: e('Objectif en euros d’aujourd’hui', 5000), indice: e('Indice des prix à l’échéance', 1.04, 'nombre') }, formule: 'arrondi(objectif * indice)' });
declarerCalcul({ key: 'patrimoine.couvert', famille: F, label: 'Couvert', champs: ['coveredCents'],
  description: 'Part d’un objectif que le capital disponible (non réservé à un objectif plus proche) couvre à son échéance.',
  entrees: { capital: e('Capital', 8000), reserve: e('Déjà réservé', 2000), objectif: e('Objectif en euros courants', 5200) }, formule: 'min(max(0, capital - reserve), objectif)' });
declarerCalcul({ key: 'patrimoine.couverture', famille: F, label: 'Couverture', unite: '%', decimales: 1, champs: ['coveragePct'],
  description: 'Couvert rapporté à l’objectif en euros courants. Inconnue pour un objectif hors horizon.',
  entrees: { couvert: e('Couvert', 5200), objectif: e('Objectif en euros courants', 5200) }, formule: 'pourcentage(couvert, objectif)' });
declarerAgregat({ key: 'patrimoine.reserve', famille: F, label: 'Réservé', champs: ['reservedCents'],
  description: 'Capital mis de côté pour des objectifs qui ne le consomment pas (réservé jusqu’à leur échéance).',
  regle: 'Somme des montants réservés aux objectifs.', ligne: montantSeul('Montant réservé à l’objectif', (r) => r.cents), formule: 'montant' });

// ---------- objectifs datés ----------

declarerCalcul({ key: 'patrimoine.coutFutur', famille: F, label: 'Coût à venir', champs: ['futureCostCents'],
  description: 'Montant d’un objectif à son échéance : objectif d’aujourd’hui augmenté de l’inflation des années restantes.',
  entrees: { objectif: e('Objectif en euros d’aujourd’hui', 5000), inflation: e('Inflation annuelle', 2, '%'), annees: e('Années jusqu’à l’échéance', 3, 'nombre') }, formule: 'arrondi(objectif * puissance(1 + inflation / 100, max(0, annees)))' });
declarerCalcul({ key: 'patrimoine.provisionParPeriode', famille: F, label: 'Provision par période', champs: ['provisionPerPeriodCents'],
  description: 'Montant à mettre de côté chaque mois pour couvrir le coût à venir, arrondi au centime supérieur. Inconnue quand l’échéance est dans la période courante.',
  entrees: { cout: e('Coût à venir', 5306), periodes: e('Mois disponibles', 36, 'nombre') }, formule: 'si(periodes > 0, arrondiSup(cout / periodes), inconnu())' });

// ---------- patrimoine des bilans ----------

declarerAgregat({ key: 'patrimoine.retenuParLeCycle', famille: F, label: 'Projets de la vie', champs: ['projectsCents'],
  description: 'Dépenses des projets financés par le cycle : elles ont réduit le résultat versé au patrimoine.',
  regle: 'Somme des dépenses de la période des projets financés par le cycle.', ligne: DEPENSE_FINANCEE, formule: 'si(financeParLeCycle, depense, 0)' });
declarerAgregat({ key: 'patrimoine.preleveHorsCycle', famille: F, label: 'Prélevé par les projets', champs: ['withdrawnCents'],
  description: 'Dépenses des projets financés par le patrimoine : prélevées directement sur le patrimoine, hors du cycle.',
  regle: 'Somme des dépenses de la période des projets financés par le patrimoine.', ligne: DEPENSE_FINANCEE, formule: 'si(financeParLePatrimoine, depense, 0)' });
declarerCalcul({ key: 'patrimoine.stockApres', famille: F, label: 'Patrimoine après la clôture', champs: ['stockAfterCents'],
  description: 'Patrimoine avant la période, plus le résultat versé, moins les dépenses prélevées par les projets.',
  entrees: { stockAvant: e('Patrimoine avant la clôture', 12000), resultat: e('Résultat versé', 450), preleve: e('Prélevé par les projets', 200) }, formule: 'stockAvant + resultat - preleve' });
declarerCalcul({ key: 'patrimoine.progression', famille: F, label: 'Part du patrimoine visé', unite: '%', decimales: 1, champs: ['progressBeforePct', 'progressAfterPct'],
  description: 'Patrimoine rapporté au patrimoine visé. Inconnue sans patrimoine visé.',
  entrees: { stock: e('Patrimoine', 12250), objectif: e('Patrimoine visé', 50000) }, formule: 'pourcentage(stock, objectif)' });
declarerAgregat({ key: 'patrimoine.verseDesCyclesClos', famille: F, label: 'Versé au patrimoine', champs: ['capitalizedCents'],
  description: 'Résultats versés au patrimoine par les cycles clos.',
  regle: 'Somme des résultats versés par les cycles clos.', ligne: montantSeul('Résultat versé par le cycle clos', (x) => x.patrimoine.capitalizedCents ?? 0, 100, { cle: 'bilan.verse', objet: 'bilan de cycle' }), formule: 'montant' });
declarerAgregat({ key: 'patrimoine.projetsDesCyclesClos', famille: F, label: 'Projets clos', champs: ['projectsClosedCents'],
  description: 'Dépenses des projets financés par les cycles déjà clos : ce qu’elles ont retenu du patrimoine.',
  regle: 'Somme des dépenses des projets financés par le cycle, sur les cycles clos.', ligne: montantSeul('Dépenses des projets financés par le cycle', (x) => x.patrimoine.projectsCents ?? 0, 100, { cle: 'bilan.projets', objet: 'bilan de cycle' }), formule: 'montant' });
declarerAgregat({ key: 'patrimoine.preleveDesBilans', famille: F, label: 'Prélevé par les projets (toutes périodes)', champs: ['withdrawnCents'],
  description: 'Dépenses des projets financés par le patrimoine, sur toutes les périodes lues.',
  regle: 'Somme des montants prélevés par les projets dans chaque bilan.', ligne: montantSeul('Montant prélevé par les projets', (x) => x.patrimoine.withdrawnCents ?? 0, 100, { cle: 'bilan.preleve', objet: 'bilan de cycle' }), formule: 'montant' });
declarerCalcul({ key: 'patrimoine.retenuParLesProjets', famille: F, label: 'Retenu et prélevé sur le patrimoine', champs: ['projectsRetainedCents'],
  description: 'Ce que les projets de la vie ont coûté au patrimoine : dépenses passées par les cycles clos et prélèvements hors cycle.',
  entrees: { projetsClos: e('Projets clos', 1500), preleve: e('Prélevé par les projets', 600) }, formule: 'projetsClos + preleve' });
declarerCalcul({ key: 'patrimoine.attenduApresCloture', famille: F, label: 'Attendu après la clôture', champs: ['expectedAfterCents'],
  description: 'Patrimoine à date plus le solde attendu du cycle.',
  entrees: { stock: e('Patrimoine à date', 12000), attendu: e('Solde attendu', 400) }, formule: 'stock + attendu' });

// ---------- chiffres que le site calcule sur ses lignes (formules lues par le site) ----------

declarerCalcul({ key: 'patrimoine.ecartAuPatrimoineVise', famille: F, label: 'Manque ou dépassement', champs: [],
  description: 'Écart, en valeur absolue, entre le patrimoine visé et le patrimoine à date (manque s’il reste à constituer, dépassement sinon).',
  entrees: { objectif: e('Patrimoine visé', 50000), stock: e('Patrimoine à date', 12250) }, formule: 'abs(objectif - stock)' });
declarerAgregat({ key: 'patrimoine.ciblesDesObjectifs', famille: F, label: 'Cibles en euros actuels', champs: ['goalsTargetTodayCents'],
  description: 'Somme des montants visés par les objectifs datés, en euros d’aujourd’hui (non réservés).',
  regle: 'Somme des montants visés de tous les objectifs datés.', ligne: montantSeul('Montant visé de l’objectif', (g) => g.targetTodayCents ?? 0), formule: 'montant' });

// Prévisions de la météo. Les montants annoncés ne changent jamais le stock réel.
declarerCalcul({ key: 'patrimoine.apresAnnonces', famille: F, label: 'Patrimoine après les mouvements annoncés',
  description: 'Stock à date augmenté des gains annoncés sur le patrimoine et diminué des achats restant à régler.',
  entrees: { stock: e('Patrimoine à date', 12000), aRecevoir: e('Gains annoncés', 200), aRegler: e('Achats annoncés', 400) },
  formule: 'stock + aRecevoir - aRegler' });
declarerCalcul({ key: 'patrimoine.resteVersLeCap', famille: F, label: 'Reste à constituer vers le cap patrimonial',
  description: 'Montant manquant pour atteindre le patrimoine visé. Au-delà du cap, il ne reste rien à constituer.',
  entrees: { objectif: e('Patrimoine visé', 50000), stock: e('Patrimoine à date', 12250) },
  formule: 'max(0, objectif - stock)' });
