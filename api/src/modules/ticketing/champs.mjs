// Champs saisis propres à Ticketing Forecast (`champs` reste vide : les chiffres SQL viennent d'ops-tickets).
const s = (nom, description) => ({ nom, description });

export const champs = {};

export const saisies = {
  assignee: s('Assigné à', 'Opérateur ou rôle désigné pour prendre en charge le ticket.'),
  watchers: s('Observateurs', 'Personnes ou rôles tenus informés de l’avancement du ticket.'),
  incidentCode: s('Code d’incident lié', 'Code court de l’incident MCO associé (ex. INC-001).'),
};
