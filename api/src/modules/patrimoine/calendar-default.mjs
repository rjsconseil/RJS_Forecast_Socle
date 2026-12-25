// Configuration livrée du calendrier du patrimoine (ouverture, versements et objectifs) — déclarée par
// le module `patrimoine` via l'extension `calendarDefaults` (sens unique P1).
const TYPES_OBJECTIF = { etudes: 'Études', retraite: 'Retraite', achat: 'Achat', securite: 'Sécurité', transmission: 'Transmission', autre: 'Autre' };

const VERSEMENT_PATRIMOINE = {
  id: 'versement-patrimoine',
  libelle: 'Versement au patrimoine',
  nature: 'capitalization',
  objet: ['versement', 'versements'],
  date: 'date',
  titre: '{label}',
  repere: 'ponctuel',
  couleur: 'violet',
  affiche: true,
  termine: {},
  statut: { texte: 'Capitalisé' },
  montant: { champ: 'amountCents', sens: { fixe: 'entree' } },
  groupe: { champ: 'patrimoineId', reference: { nature: 'patrimoine', champ: 'label' } },
  lien: '/mon-projet-de-vie/patrimoine',
  cible: { kind: 'page', page: 'patrimoine' },
  survol: [
    { libelle: 'Montant', champ: 'amountCents', format: 'montantSigne' },
    { libelle: 'Patrimoine', champ: 'patrimoineId', reference: { nature: 'patrimoine', champ: 'label' } },
  ],
};

export const CALENDAR_PATRIMOINE = {
  libelle: 'Calendrier du patrimoine',
  description: 'L’ouverture du patrimoine, les résultats de période qui l’alimentent et les objectifs de vie datés.',
  vue: 'annee',
  reperesParCase: 2,
  reperesAuSurvol: 4,
  delaiFermetureSurvol: 260,
  indicateurs: ['elements', 'flux'],
  elements: [
    {
      id: 'ouverture',
      libelle: 'Ouverture du patrimoine',
      nature: 'patrimoine',
      objet: ['patrimoine', 'patrimoines'],
      date: 'openingDate',
      titre: '{label} · ouverture',
      repere: 'debut',
      couleur: 'sarcelle',
      affiche: true,
      termine: {},
      statut: { texte: 'Ouvert' },
      montant: { champ: 'openingStockCents' },
      lien: '/mon-projet-de-vie/patrimoine',
      cible: { kind: 'page', page: 'patrimoine' },
      survol: [
        { libelle: 'Stock d’ouverture', champ: 'openingStockCents', format: 'montant', vide: 'Non renseigné' },
        { libelle: 'Objectif de stock', champ: 'objectiveCents', format: 'montant', vide: 'Non défini' },
      ],
    },
    VERSEMENT_PATRIMOINE,
    {
      id: 'objectif',
      libelle: 'Objectif de vie',
      nature: 'lifeGoal',
      objet: ['objectif', 'objectifs'],
      filtre: { removed: [false] },
      date: 'date',
      titre: '{label}',
      repere: 'echeance',
      couleur: 'ambre',
      affiche: true,
      statut: { champ: 'type', valeurs: TYPES_OBJECTIF },
      lien: '/mon-projet-de-vie/objectif/echeances',
      cible: { kind: 'goal', id: '{id}' },
      survol: [
        { libelle: 'Type', champ: 'type', valeurs: TYPES_OBJECTIF },
        { libelle: 'Montant visé (valeur du jour)', champ: 'targetTodayCents', format: 'montant' },
      ],
    },
  ],
};
