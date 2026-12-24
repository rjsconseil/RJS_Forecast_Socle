// Ce que Budget Famille branche sur le middleware Financement : un projet du foyer est une cible financée, et chacun de ses
// lots un sous-élément de son enveloppe. Les mouvements du budget partagé désignent déjà le projet et le lot qu'ils paient.
import { estDansGroupe } from '../../../../shared/produit/etats.mjs';

export const PROJET_FINANCE = 'familleProjet';

/** Une demande de dépassement dans les mots du foyer : elle attend, elle est accordée, ou refusée. */
export const STATUTS_DEPASSEMENT = Object.freeze([
  { code: 'demande', libelle: 'En attente de décision', groupe: 'en_attente' },
  { code: 'accorde', libelle: 'Accordé', groupe: 'engage' },
  { code: 'refuse', libelle: 'Refusé', groupe: null },
]);
export const statutDuDepassement = (statut) => STATUTS_DEPASSEMENT.find((s) => s.groupe === null || estDansGroupe('M_envelope_overruns', 'status', statut, s.groupe)).code;

export const familleFinancementSql = [
  {
    bus: 'M_EXT_0_liens_enveloppes',
    tablesRequises: ['FB_projets'],
    sql: `SELECT p.user_id, p."envelopeId" AS enveloppe_id, p.id AS conteneur_id, true AS partage
          FROM "FB_projets" p`,
  },
  {
    // La part d'un lot est son montant prévu ; un lot n'a ni heures ni jauge.
    bus: 'M_EXT_0_elements',
    tablesRequises: ['FB_projets', 'FB_lots'],
    sql: `SELECT p.user_id, p."envelopeId" AS enveloppe_id, 'ligne'::text AS element_type, l.id AS element_id,
                 l."montantCents" AS part_allouee, NULL::numeric AS unite_prevue, NULL::numeric AS unite_passee,
                 (l.statut = 'clos') AS termine, NULL::bigint AS jauge_stockee, NULL::bigint AS depense_stockee
          FROM "FB_projets" p
          JOIN "FB_lots" l ON (l.user_id, l."projetId") = (p.user_id, p.id)`,
  },
];

/** Le projet derrière une enveloppe, pour les écrans du middleware. */
export const familleCibles = (socle) => ({
  [PROJET_FINANCE]: {
    label: 'Projet du foyer',
    resolveTarget(etat, _userId, envelopeId) {
      const [projet] = socle.om.by(etat, 'projet', 'envelopeId', envelopeId);
      return projet ? { targetType: PROJET_FINANCE, projectId: projet.id, title: projet.titre } : null;
    },
  },
});
