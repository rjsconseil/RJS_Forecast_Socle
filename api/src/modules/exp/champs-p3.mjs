// Suite Exploitation (`exp`, EXP-P3 / Lot D) : champs et saisies opérateur du Catalogue & Distribution N3.
const s = (nom, description) => ({ nom, description });

export const EP_DST_CHAMPS = {};

export const EP_DST_SAISIES = {
  appId: s('Identifiant d’application N3', 'L’identifiant canonique d’une application N3 du catalogue (ex. programme, financer, famille).'),
  sqlSchema: s('Schéma PostgreSQL', 'Le schéma PostgreSQL dans lequel résident les tables de l’application N3 (public, Program ou Operations).'),
  sqlPrefix: s('Préfixe de tables SQL', 'Le préfixe exclusif des tables et procédures de l’application (ex. FB, PRG, EP, 2M).'),
  chubPrefix: s('Préfixe de demandes CHUB', 'L’espace de nommage CHUB exclusif de l’application (ex. CHUB.PRG., CHUB.FINANCER.).'),
  basePath: s('Route frontale de base', 'Le chemin URL racine de l’interface Angular de l’application N3 (ex. /programme, /financement).'),
  archiveName: s('Archive de distribution (.tgz)', 'Le nom du fichier d’archive portable contenant le paquet applicatif N3 et son manifeste SHA-256.'),
  releaseNotes: s('Notes de version', 'Le résumé des évolutions, prérequis et vérifications associés à une version d’application N3.'),
  backupRef: s('Référence de sauvegarde préalable', 'L’identifiant ou le fichier de sauvegarde vérifiée avant l’installation ou la mise à jour d’une application N3.'),
  releaseId: s('Version cible (release)', 'L’identifiant de la version d’application N3 ciblée par un contrôle de compatibilité ou un plan d’installation.'),
  sha256: s('Empreinte SHA-256', 'La somme de contrôle SHA-256 vérifiant l’intégrité de l’archive de sauvegarde ou du paquet .tgz.'),
};
