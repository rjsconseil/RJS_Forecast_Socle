// Catalogue de départ d’un budget partagé : les postes courants d'une famille, rangés par groupe. Chacun se renomme, s'archive ou
// reçoit un plafond ; le budget ajoute les siens.
export const POSTES_STANDARD = Object.freeze([
  ['Salaires', 'recette', 'revenus'], ['Allocations et aides', 'recette', 'revenus'], ['Autres revenus', 'recette', 'revenus'],
  ['Logement', 'depense', 'logement'], ['Énergie et eau', 'depense', 'logement'], ['Assurances', 'depense', 'logement'],
  ['Courses', 'depense', 'quotidien'], ['Restaurants et sorties', 'depense', 'quotidien'], ['Transports', 'depense', 'quotidien'],
  ['Abonnements et téléphone', 'depense', 'quotidien'], ['École et crèche', 'depense', 'enfants'], ['Activités des enfants', 'depense', 'enfants'],
  ['Argent de poche', 'depense', 'enfants'], ['Santé', 'depense', 'sante'], ['Vêtements', 'depense', 'quotidien'],
  ['Cadeaux et fêtes', 'depense', 'loisirs'], ['Vacances et loisirs', 'depense', 'loisirs'], ['Imprévus', 'depense', 'imprevus'],
].map(([nom, sens, groupe]) => Object.freeze({ nom, sens, groupe })));

export const GROUPES_POSTES = Object.freeze(['revenus', 'logement', 'quotidien', 'enfants', 'sante', 'loisirs', 'imprevus', 'autre']);
