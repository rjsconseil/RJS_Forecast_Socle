// Jeu de données initial idempotent EXP-P3 (Lot D) :
// Peuple le catalogue des 5 applications N3 du socle (`mon-projet-de-vie`, `famille`, `financer`, `programme`, `exp`),
// leur version `1.3.0` avec manifeste structuré (`requires`/`database`/`chubPrefix`/`basePath`)
// et leur installation active sur l'instance `MAC-LOCAL` lors de `CHUB.EXP.INITIALISER`.
import { createHash } from 'node:crypto';
import { EP_DST_STATUTS } from './schemas-p3.mjs';

const empreinteDeterministe = (appId, version) =>
  createHash('sha256').update(`rjs-forecast-n3:${appId}@${version}`).digest('hex');

const creerManifesteInitial = (app) => ({
  schema: 'rjs-forecast-app-package/1.0',
  protocoleOutils: 'rjs-forecast-tool/1.0',
  id: app.appId,
  libelle: app.label,
  version: app.latestVersion,
  socleVersion: '1.3.0',
  categorie: app.categorie,
  requires: {
    socle: '>=1.3.0 <2.0.0',
    moteurSite: '>=3.0.0 <4.0.0',
    moteurFinancement: '>=1.0.0 <2.0.0',
    chubProtocol: '1.0.0',
    servicesN2: [...app.servicesN2],
    groupesN3Optionnels: [],
  },
  database: {
    schema: app.sqlSchema,
    prefix: app.sqlPrefix || null,
    proceduresPrefix: app.sqlPrefix ? `PROC_${app.sqlPrefix}_` : null,
  },
  chubPrefix: app.chubPrefix,
  basePath: app.basePath,
});

export const EP_DST_CATALOGUE_INITIAL = Object.freeze([
  Object.freeze({
    appId: 'mon-projet-de-vie',
    label: 'Mon projet de vie',
    categorie: EP_DST_STATUTS.categorie.metier,
    description: 'Interface standard de RJS Forecast : parcours guidé autour du quotidien, des projets de la vie, des cycles et du patrimoine.',
    sqlSchema: 'public',
    sqlPrefix: 'MPV',
    chubPrefix: 'CHUB.MPV.',
    basePath: '/mon-projet-de-vie',
    latestVersion: '1.3.0',
    servicesN2: Object.freeze(['budget', 'patrimoine', 'financement', 'cycle']),
    sizeBytes: 184320,
    releaseNotes: 'Version socle 1.3.0 — interface standard protégée (non désinstallable).',
  }),
  Object.freeze({
    appId: 'famille',
    label: 'Budget Famille',
    categorie: EP_DST_STATUTS.categorie.metier,
    description: 'Application du foyer : budget partagé, comptes de chacun, projets décidés ensemble et patrimoine commun.',
    sqlSchema: 'public',
    sqlPrefix: 'FB',
    chubPrefix: 'CHUB.FAMILLE.',
    basePath: '/famille',
    latestVersion: '1.3.0',
    servicesN2: Object.freeze(['budget', 'patrimoine', 'financement', 'cycle']),
    sizeBytes: 142800,
    releaseNotes: 'Version 1.3.0 — isolation section FB et services N2 signés.',
  }),
  Object.freeze({
    appId: 'financer',
    label: 'Financement',
    categorie: EP_DST_STATUTS.categorie.metier,
    description: 'Vitrine du moteur de Financement : ses deux parties, ses organes, ses pistons et les enveloppes du compte.',
    sqlSchema: 'public',
    sqlPrefix: 'FIN',
    chubPrefix: 'CHUB.FINANCER.',
    basePath: '/financement',
    latestVersion: '1.3.0',
    servicesN2: Object.freeze(['financement']),
    sizeBytes: 58400,
    releaseNotes: 'Version 1.3.0 — application autonome de vitrine du moteur de Financement.',
  }),
  Object.freeze({
    appId: 'programme',
    label: 'Pilotage Programme & Exploitation',
    categorie: EP_DST_STATUTS.categorie.programme,
    description: 'Poste de commandement du Programme Exploitation, livrables L0–L4, tickets/incidents, Base de Connaissance vivante et ordonnanceur MCO.',
    sqlSchema: 'Program',
    sqlPrefix: 'PRG',
    chubPrefix: 'CHUB.PRG.',
    basePath: '/programme',
    latestVersion: '1.3.0',
    servicesN2: Object.freeze([]),
    sizeBytes: 216500,
    releaseNotes: 'Version 1.3.0 — Moteur 2 isolé (Program + Operations), 21 projets et 18 livrables.',
  }),
  Object.freeze({
    appId: 'exp',
    label: 'Maintenance, MCO et Supervision',
    categorie: EP_DST_STATUTS.categorie.exploitation,
    description: 'Les trois unions de Programme, servies par un même module : inventaire, manifestes YAML, déploiements, MCO 3-2-1, 12 runbooks I-01 à I-12 et catalogue N3.',
    sqlSchema: 'Operations',
    sqlPrefix: 'EP',
    chubPrefix: 'CHUB.EXP.',
    basePath: '/maintenance',
    latestVersion: '1.3.0',
    servicesN2: Object.freeze([]),
    sizeBytes: 198400,
    releaseNotes: 'Version 1.3.0 — Suite Exploitation P1 + Catalogue & Distribution N3 (P3).',
  }),
]);

/**
 * Peuple de manière idempotente les 5 applications N3 du socle, leur version 1.3.0
 * et leur installation active sur l'instance cible (`MAC-LOCAL`).
 */
export function ep_dst_peuplerCatalogue(om, tx, instanceId) {
  const existants = om.list(tx.draft, 'ep_dst_package');
  const parAppId = new Map(existants.map((p) => [p.appId, p]));
  const packagesCreated = [];
  const releasesCreated = [];
  const installationsCreated = [];

  for (const app of EP_DST_CATALOGUE_INITIAL) {
    let pkg = parAppId.get(app.appId) ?? null;
    if (!pkg) {
      pkg = om.create(tx, 'ep_dst_package', {
        appId: app.appId,
        label: app.label,
        categorie: app.categorie,
        description: app.description,
        sqlSchema: app.sqlSchema,
        sqlPrefix: app.sqlPrefix,
        chubPrefix: app.chubPrefix,
        basePath: app.basePath,
        latestVersion: app.latestVersion,
        servicesN2: [...app.servicesN2],
      });
      packagesCreated.push(pkg.id);
    }

    const existReleases = om.by(tx.draft, 'ep_dst_release', 'packageId', pkg.id);
    let rel = existReleases.find((r) => r.version === app.latestVersion) ?? null;
    if (!rel) {
      rel = om.create(tx, 'ep_dst_release', {
        packageId: pkg.id,
        version: app.latestVersion,
        archiveName: `${app.appId}-${app.latestVersion}.tgz`,
        sizeBytes: app.sizeBytes,
        sha256: empreinteDeterministe(app.appId, app.latestVersion),
        manifest: creerManifesteInitial(app),
        releaseNotes: app.releaseNotes,
        publishedAt: tx.now,
      });
      releasesCreated.push(rel.id);
    }

    if (instanceId) {
      const existInst = om.by(tx.draft, 'ep_dst_installation', 'instanceId', instanceId)
        .find((ins) => ins.packageId === pkg.id);
      if (!existInst) {
        const instObj = om.create(tx, 'ep_dst_installation', {
          instanceId,
          releaseId: rel.id,
          packageId: pkg.id,
          status: EP_DST_STATUTS.installation.installe,
          installedAt: tx.now,
          backupRef: 'socle-local-initial',
          dryRunReport: {
            source: 'initialisation-socle',
            compatible: true,
            conflicts: [],
            missingDeps: [],
          },
        });
        installationsCreated.push(instObj.id);
      }
    }
  }

  return {
    packagesCreated: packagesCreated.length,
    releasesCreated: releasesCreated.length,
    installationsCreated: installationsCreated.length,
  };
}
