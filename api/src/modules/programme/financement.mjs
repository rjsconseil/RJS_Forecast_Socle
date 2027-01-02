// Ce que Programme branche sur le middleware Financement. L'enveloppe d'un projet est celle que le noyau lui ouvre à sa
// création (cible `coreProject`, portée par Budget) : Programme n'en crée pas une seconde, il lui donne un montant.
export const programmeFinancementSql = [
  {
    // Le lien entre une enveloppe et son projet, quand aucun budget ne le porte encore : chaque ligne appartient à l'espace de l'équipe.
    bus: 'M_EXT_0_envelope_links',
    tablesRequises: ['MP_core_projects', 'MB_budgets', 'PRG_projects'],
    sql: `SELECT p.user_id, p."envelopeId" AS enveloppe_id, p.id AS conteneur_id, false AS partage
          FROM "MP_core_projects" p
          WHERE p."envelopeId" IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM "MB_budgets" b WHERE b.user_id = p.user_id AND b."coreProjectId" = p.id)`,
  },
];
