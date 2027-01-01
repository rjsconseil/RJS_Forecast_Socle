// Ce que Programme branche sur le middleware Financement : un projet du programme est une cible financée.
// L'enveloppe vit dans la copie du moteur de Financement propre à la Jambe 2, le projet n'en garde que la référence.
export const PROJET_DE_PROGRAMME = 'prgProject';

export const programmeFinancementSql = [
  {
    // Le lien entre une enveloppe et le projet qu'elle finance : chaque ligne appartient à l'espace de l'équipe.
    bus: 'M_EXT_0_envelope_links',
    tablesRequises: ['PRG_projects'],
    sql: `SELECT p.user_id, p."envelopeId" AS enveloppe_id, p.id AS conteneur_id, false AS partage
          FROM "PRG_projects" p
          WHERE p."envelopeId" IS NOT NULL`,
  },
];

/** Le projet derrière une enveloppe, pour les écrans du middleware. */
export const programmeCibles = (socle) => ({
  [PROJET_DE_PROGRAMME]: {
    label: 'Projet du programme',
    resolveTarget(etat, _userId, envelopeId) {
      const projet = socle.om.list(etat, PROJET_DE_PROGRAMME, (p) => p.envelopeId === envelopeId)[0];
      return projet ? { targetType: PROJET_DE_PROGRAMME, projectId: projet.id, title: projet.title } : null;
    },
  },
});
