// Schémas déclaratifs M_EXT_C_schema de la brique EXP-P3 (Catalogue & Distribution d'Applications N3 — Lot D) :
//   - 4 tables isolées dans le schéma "Operations" sous le sous-préfixe exclusif `EXP_D_*` ;
//   - Préfixes OM uniques `edp`, `edr`, `edi`, `edc` (zéro collision avec P1/P2/programme/socle) ;
//   - Aucune colonne nommée `kind` (réservée à M_OM_BASE).

/** Collections EXP-P3 résidant physiquement dans le schéma "Operations". */
export const COLLECTIONS_EXP_P3 = Object.freeze([
  'expPackages',
  'expReleases',
  'expInstallations',
  'expCompatChecks',
]);

/** Constantes nommées des catégories et statuts de distribution N3 (zéro chaîne répétée en dur). */
export const STATUTS_EXP_P3 = Object.freeze({
  categorie: Object.freeze({
    metier: 'metier',
    programme: 'programme',
    exploitation: 'exploitation',
  }),
  installation: Object.freeze({
    planifie: 'planifie',
    installe: 'installe',
    majDispo: 'maj_dispo',
    desinstalleCode: 'desinstalle_code',
    retire: 'retire',
    nonInstalle: 'non_installe',
  }),
});

/** Natures d'objets EXP-P3 avec préfixes OM uniques (`edp`, `edr`, `edi`, `edc`). */
export const KINDS_EXP_P3 = Object.freeze({
  expPackage: {
    prefix: 'edp',
    collection: 'expPackages',
    label: 'Paquet applicatif N3',
  },
  expRelease: {
    prefix: 'edr',
    collection: 'expReleases',
    label: 'Version de paquet N3',
    references: {
      packageId: { kind: 'expPackage', required: true },
    },
  },
  expInstallation: {
    prefix: 'edi',
    collection: 'expInstallations',
    label: 'Installation applicative N3',
    references: {
      instanceId: { kind: 'expInstance', required: true },
      releaseId: { kind: 'expRelease', required: true },
      packageId: { kind: 'expPackage', required: true },
    },
  },
  expCompatCheck: {
    prefix: 'edc',
    collection: 'expCompatChecks',
    label: 'Contrôle de compatibilité N3',
    references: {
      instanceId: { kind: 'expInstance', required: true },
      releaseId: { kind: 'expRelease', required: true },
    },
  },
});

/** Schémas déclaratifs M_EXT_C_schema (4 tables `EXP_D_*` dans `"Operations"`). */
export const SCHEMAS_EXP_P3 = Object.freeze({
  expPackages: {
    table: 'EXP_D_packages',
    champs: {
      appId: 'text!',
      label: 'text!',
      categorie: 'enum:metier|programme|exploitation',
      description: 'text',
      sqlSchema: 'text',
      sqlPrefix: 'text',
      chubPrefix: 'text',
      basePath: 'text',
      latestVersion: 'text',
      servicesN2: 'text[]',
    },
    index: [{ field: 'appId', parUtilisateur: true, unique: true }],
  },
  expReleases: {
    table: 'EXP_D_releases',
    champs: {
      packageId: 'fk!:expPackages',
      version: 'text!',
      archiveName: 'text!',
      sizeBytes: 'int>=0',
      sha256: 'text!',
      manifest: 'jsonb',
      releaseNotes: 'text',
      publishedAt: 'timestamptz',
    },
    index: [{ field: 'packageId', parUtilisateur: true }],
  },
  expInstallations: {
    table: 'EXP_D_installations',
    champs: {
      instanceId: 'fk!:expInstances',
      releaseId: 'fk!:expReleases',
      packageId: 'fk!:expPackages',
      status: 'enum:planifie|installe|maj_dispo|desinstalle_code|retire',
      installedAt: 'timestamptz',
      backupRef: 'text',
      dryRunReport: 'jsonb',
    },
    index: [
      { field: 'instanceId', parUtilisateur: true },
      { field: 'packageId', parUtilisateur: true },
    ],
  },
  expCompatChecks: {
    table: 'EXP_D_compat_checks',
    champs: {
      instanceId: 'fk!:expInstances',
      releaseId: 'fk!:expReleases',
      compatible: 'boolean',
      conflicts: 'jsonb',
      missingDeps: 'jsonb',
      checkedAt: 'timestamptz',
    },
    index: [
      { field: 'instanceId', parUtilisateur: true },
      { field: 'releaseId', parUtilisateur: true },
    ],
  },
});
