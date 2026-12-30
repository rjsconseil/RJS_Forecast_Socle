// Schémas déclaratifs M_EXT_C_schema de la brique EXP-P3 (Catalogue & Distribution d'Applications N3 — Lot D) :
//   - 4 tables isolées dans le schéma "Operations" sous le sous-préfixe exclusif `EP_DST_*` ;
//   - Préfixes OM uniques `edp`, `edr`, `edi`, `edc` (zéro collision avec P1/P2/programme/socle) ;
//   - Aucune colonne nommée `kind` (réservée à M_OM_BASE).

/** Collections EXP-P3 résidant physiquement dans le schéma "Operations". */
export const EP_DST_COLLECTIONS = Object.freeze([
  'ep_dst_packages',
  'ep_dst_releases',
  'ep_dst_installations',
  'ep_dst_compat_checks',
]);

/** Constantes nommées des catégories et statuts de distribution N3 (zéro chaîne répétée en dur). */
export const EP_DST_STATUTS = Object.freeze({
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
export const EP_DST_KINDS = Object.freeze({
  ep_dst_package: {
    prefix: 'edp',
    collection: 'ep_dst_packages',
    label: 'Paquet applicatif N3',
  },
  ep_dst_release: {
    prefix: 'edr',
    collection: 'ep_dst_releases',
    label: 'Version de paquet N3',
    references: {
      packageId: { kind: 'ep_dst_package', required: true },
    },
  },
  ep_dst_installation: {
    prefix: 'edi',
    collection: 'ep_dst_installations',
    label: 'Installation applicative N3',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
      releaseId: { kind: 'ep_dst_release', required: true },
      packageId: { kind: 'ep_dst_package', required: true },
    },
  },
  ep_dst_compat_check: {
    prefix: 'edc',
    collection: 'ep_dst_compat_checks',
    label: 'Contrôle de compatibilité N3',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
      releaseId: { kind: 'ep_dst_release', required: true },
    },
  },
});

/** Schémas déclaratifs M_EXT_C_schema (4 tables `EP_DST_*` dans `"Operations"`). */
export const EP_DST_SCHEMAS = Object.freeze({
  ep_dst_packages: {
    table: 'EP_DST_packages',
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
  ep_dst_releases: {
    table: 'EP_DST_releases',
    champs: {
      packageId: 'fk!:ep_dst_packages',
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
  ep_dst_installations: {
    table: 'EP_DST_installations',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      releaseId: 'fk!:ep_dst_releases',
      packageId: 'fk!:ep_dst_packages',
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
  ep_dst_compat_checks: {
    table: 'EP_DST_compat_checks',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      releaseId: 'fk!:ep_dst_releases',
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
