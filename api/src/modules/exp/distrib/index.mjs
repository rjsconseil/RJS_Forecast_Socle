// Sous-module EP_DST_ (EXP-P3 / Lot D) : Catalogue & Distribution d'Applications N3,
// Compatibilité SQL (`FUNC_EP_DST_compatibilite` via `PROC_EP_DST_compatibilite`),
// Matrice Flotte SQL (`PROC_EP_DST_matrice_flotte`) et Plans d'installation / désinstallation 2 temps.
//
// Règles absolues respectées :
//   - Zéro calcul métier en JavaScript : 100 % des contrôles de compatibilité et de matrice flotte viennent de PG 17.
//   - Protection stricte de l'interface standard `mon-projet-de-vie` (refus de désinstallation).
//   - Aucune exécution shell arbitraire : génère les commandes CLI exactes (`app:empaqueter`, `app:installer`, `app:desinstaller`).
import { fail } from '../../../../../m_moteur/api/m_errors.mjs';
import { text } from '../../../../../m_moteur/api/m_validation.mjs';
import { EP_DST_STATUTS } from '../schemas-p3.mjs';

const APP_STANDARD_PROTEGEE = 'mon-projet-de-vie';

const texteOptionnel = (v, defaut = '') => (v === undefined || v === null ? defaut : String(v).trim());
const booleenOptionnel = (v, defaut = false) => (v === undefined || v === null ? defaut : Boolean(v));
const listeTextes = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);
const jsonTableau = (brut) => {
  if (Array.isArray(brut)) return brut;
  if (typeof brut !== 'string' || !brut.trim()) return [];
  try {
    const parsed = JSON.parse(brut);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

function construireCommandesInstallation(pkg, release, { cible = '', remplacer = false } = {}) {
  const archive = release.archiveName || `${pkg.appId}-${release.version}.tgz`;
  const cibleFlag = cible ? ` --cible ${cible}` : '';
  const remplacerFlag = remplacer ? ' --remplacer' : '';
  const aSql = Boolean(pkg.sqlPrefix) || (pkg.sqlSchema && pkg.sqlSchema !== 'public');
  return {
    empaqueter: `npm run app:empaqueter -- --id ${pkg.appId} --tarball`,
    dryRun: `npm run app:installer -- --paquet .livraison/applications/${archive}${cibleFlag}${remplacerFlag} --dry-run`,
    installer: `npm run app:installer -- --paquet .livraison/applications/${archive}${cibleFlag}${remplacerFlag}`,
    etapesApres: [
      'npm run chub:contrats',
      'npm run chub:schemas',
      'npm run textes:site',
      ...(aSql ? ['npm run base:mettre-a-jour'] : []),
      'npm run build',
      'npm run check',
    ],
  };
}

function construirePlanDesinstallation(pkg, { cible = '', tables = [] } = {}) {
  const cibleFlag = cible ? ` --cible ${cible}` : '';
  const schema = pkg.sqlSchema || 'public';
  const tablesPropres = listeTextes(tables);
  const tablesFlag = tablesPropres.length ? ` --tables ${tablesPropres.join(',')}` : '';
  return {
    temps1: {
      titre: 'Temps 1 — Retrait du code applicatif seul (données PostgreSQL préservées)',
      commandeSimulation: `npm run app:desinstaller -- --id ${pkg.appId}${cibleFlag}`,
      commandeApplication: `npm run app:desinstaller -- --id ${pkg.appId}${cibleFlag} --confirmer`,
      donneesPreservees: true,
    },
    temps2: {
      titre: 'Temps 2 — Purge explicite des données PostgreSQL en mode RESTRICT (sans CASCADE)',
      schema,
      sqlPrefix: pkg.sqlPrefix || null,
      tables: tablesPropres,
      sansCascade: true,
      gardeSqlState: '2BP01',
      commandePurge: `npm run app:desinstaller -- --id ${pkg.appId}${cibleFlag} --purger-donnees --schema ${schema}${tablesFlag} --confirmer`,
    },
    etapesApres: [
      'npm run chub:contrats',
      'npm run chub:schemas',
      'npm run textes:site',
      'npm run build',
      'npm run check',
    ],
  };
}

export function ep_dst_creerServiceDistrib({ om, stateOf, lecture, exige }) {
  const lireCompatSql = (state, instanceId, releaseId) => {
    const row = lecture(state, 'epDstCompatibilite').get(`${instanceId}:${releaseId}`);
    if (!row) {
      return {
        compatible: false,
        conflicts: [],
        missingDeps: [{ type: 'not_found', required: `${instanceId} / ${releaseId}`, actual: null, detail: 'Couple instance/release introuvable.' }],
        resume: 'Instance cible ou version introuvable.',
      };
    }
    return {
      compatible: Boolean(row.compatible),
      conflicts: jsonTableau(row.conflictsJson),
      missingDeps: jsonTableau(row.missingDepsJson),
      resume: row.resume,
    };
  };

  return {
    // 1. CHUB.EXP.DISTRIB.CATALOGUE.LIRE
    lireCatalogueDistrib(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const q = String(query.q ?? '').trim().toLowerCase();
      const releasesParPkg = new Map();
      for (const rel of om.list(state, 'ep_dst_release')) {
        const arr = releasesParPkg.get(rel.packageId) ?? [];
        arr.push(rel);
        releasesParPkg.set(rel.packageId, arr);
      }
      for (const arr of releasesParPkg.values()) {
        arr.sort((a, b) => String(b.publishedAt ?? '').localeCompare(String(a.publishedAt ?? '')) || b.version.localeCompare(a.version));
      }

      const items = om.list(state, 'ep_dst_package')
        .filter((p) => (!query.categorie || p.categorie === query.categorie)
          && (!q || `${p.appId} ${p.label} ${p.description} ${p.sqlPrefix} ${p.chubPrefix} ${p.basePath}`.toLowerCase().includes(q)))
        .sort((a, b) => a.categorie.localeCompare(b.categorie) || a.appId.localeCompare(b.appId))
        .map((p) => {
          const releases = releasesParPkg.get(p.id) ?? [];
          return {
            ...p,
            releases,
            latestRelease: releases[0] ?? null,
          };
        });

      const installations = om.list(state, 'ep_dst_installation')
        .filter((ins) => !query.instanceId || ins.instanceId === query.instanceId)
        .sort((a, b) => String(b.installedAt ?? '').localeCompare(String(a.installedAt ?? '')));

      const compatChecks = om.list(state, 'ep_dst_compat_check')
        .filter((chk) => !query.instanceId || chk.instanceId === query.instanceId)
        .sort((a, b) => String(b.checkedAt ?? '').localeCompare(String(a.checkedAt ?? '')));

      return { items, installations, compatChecks };
    },

    // 2. CHUB.EXP.DISTRIB.PAQUET.PUBLIER
    publierPaquetDistrib(ctx, input) {
      exige(ctx);
      return om.M_EXT_L_mutate('exp.distrib.paquet.publier', ctx, input, {
        kind: 'ep_dst_package',
        mode: 'create',
        avant: (tx, donnees) => {
          const doublon = om.list(tx.draft, 'ep_dst_package').find((p) => p.appId === donnees.appId);
          if (doublon) {
            fail('CONFLICT', `Un paquet N3 porte déjà l’identifiant « ${donnees.appId} ».`, { appId: donnees.appId });
          }
        },
        fields: {
          appId: text('appId', input.appId, { required: true }).toLowerCase(),
          label: text('label', input.label, { required: true }),
          categorie: input.categorie ?? EP_DST_STATUTS.categorie.metier,
          description: texteOptionnel(input.description),
          sqlSchema: texteOptionnel(input.sqlSchema, 'public'),
          sqlPrefix: texteOptionnel(input.sqlPrefix),
          chubPrefix: texteOptionnel(input.chubPrefix),
          basePath: texteOptionnel(input.basePath),
          latestVersion: texteOptionnel(input.latestVersion),
          servicesN2: listeTextes(input.servicesN2),
        },
        apres: (_tx, obj) => ({ packageId: obj.id, paquet: obj }),
      });
    },

    // 3. CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER
    enregistrerReleaseDistrib(ctx, input) {
      exige(ctx);
      return om.command('exp.distrib.release.enregistrer', ctx, input, (tx) => {
        let pkg = null;
        if (input.packageId) {
          pkg = om.owned(tx.draft, 'ep_dst_package', input.packageId, tx.userId);
        } else if (input.appId) {
          const code = text('appId', input.appId, { required: true }).toLowerCase();
          pkg = om.list(tx.draft, 'ep_dst_package').find((p) => p.appId === code) ?? null;
          if (!pkg) fail('NOT_FOUND', `Paquet N3 introuvable : « ${code} ».`, { appId: code });
        } else {
          fail('VALIDATION', 'Le champ « packageId » (ou « appId ») est obligatoire.', { field: 'packageId' });
        }

        const version = text('version', input.version, { required: true });
        const archiveName = texteOptionnel(input.archiveName, `${pkg.appId}-${version}.tgz`);
        const sha256 = text('sha256', input.sha256, { required: true });
        const manifest = input.manifest && typeof input.manifest === 'object' && !Array.isArray(input.manifest)
          ? input.manifest
          : {};
        const release = om.create(tx, 'ep_dst_release', {
          packageId: pkg.id,
          version,
          archiveName,
          sizeBytes: input.sizeBytes ?? 0,
          sha256,
          manifest,
          releaseNotes: texteOptionnel(input.releaseNotes),
          publishedAt: input.publishedAt || tx.now,
        });
        const paquetMaj = om.update(tx, pkg, { latestVersion: version });
        return { releaseId: release.id, release, paquet: paquetMaj };
      }, { creation: true });
    },

    // 4. CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER (appelle FUNC_EP_DST_compatibilite via PROC_EP_DST_compatibilite + persiste EP_DST_compat_checks)
    verifierCompatibiliteDistrib(ctx, input) {
      exige(ctx);
      return om.command('exp.distrib.compatibilite.verifier', ctx, input, (tx) => {
        const instance = om.owned(tx.draft, 'ep_exp_instance', text('instanceId', input.instanceId, { required: true }), tx.userId);
        const release = om.owned(tx.draft, 'ep_dst_release', text('releaseId', input.releaseId, { required: true }), tx.userId);
        const bilanSql = lireCompatSql(tx.before, instance.id, release.id);
        const check = om.create(tx, 'ep_dst_compat_check', {
          instanceId: instance.id,
          releaseId: release.id,
          compatible: bilanSql.compatible,
          conflicts: bilanSql.conflicts,
          missingDeps: bilanSql.missingDeps,
          checkedAt: tx.now,
        });
        return {
          checkId: check.id,
          check,
          compatible: bilanSql.compatible,
          conflicts: bilanSql.conflicts,
          missingDeps: bilanSql.missingDeps,
          resume: bilanSql.resume,
        };
      });
    },

    // 5. CHUB.EXP.DISTRIB.MATRICE.LIRE (lecture SQL 100 % issue de PROC_EP_DST_matrice_flotte)
    lireMatriceFlotteDistrib(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const items = [...lecture(state, 'epDstMatriceFlotte').toutes().values()]
        .filter((row) => (!query.instanceId || row.instanceId === query.instanceId)
          && (!query.categorie || row.categorie === query.categorie));
      const instances = om.list(state, 'ep_exp_instance')
        .filter((i) => !query.instanceId || i.id === query.instanceId)
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const paquets = om.list(state, 'ep_dst_package')
        .filter((p) => !query.categorie || p.categorie === query.categorie)
        .sort((a, b) => a.categorie.localeCompare(b.categorie) || a.appId.localeCompare(b.appId));
      return { items, instances, paquets };
    },

    // 6. CHUB.EXP.DISTRIB.INSTALLATION.PLANIFIER (dry-run + rapport SQL + commande CLI exacte)
    planifierInstallationDistrib(ctx, input) {
      exige(ctx);
      const state = stateOf(ctx);
      const instance = om.owned(state, 'ep_exp_instance', text('instanceId', input.instanceId, { required: true }), ctx.userId);
      const release = om.owned(state, 'ep_dst_release', text('releaseId', input.releaseId, { required: true }), ctx.userId);
      const pkg = om.owned(state, 'ep_dst_package', release.packageId, ctx.userId);
      const bilanSql = lireCompatSql(state, instance.id, release.id);
      const cible = texteOptionnel(input.cible);
      const remplacer = booleenOptionnel(input.remplacer, false);
      const commandes = construireCommandesInstallation(pkg, release, { cible, remplacer });
      return {
        instanceId: instance.id,
        instanceCode: instance.code,
        packageId: pkg.id,
        appId: pkg.appId,
        label: pkg.label,
        releaseId: release.id,
        version: release.version,
        archiveName: release.archiveName,
        sha256: release.sha256,
        compatible: bilanSql.compatible,
        conflicts: bilanSql.conflicts,
        missingDeps: bilanSql.missingDeps,
        resume: bilanSql.resume,
        dryRunReport: {
          mode: 'dry-run',
          instanceCode: instance.code,
          appId: pkg.appId,
          version: release.version,
          compatible: bilanSql.compatible,
          conflicts: bilanSql.conflicts,
          missingDeps: bilanSql.missingDeps,
          resume: bilanSql.resume,
        },
        commandes: {
          empaqueter: commandes.empaqueter,
          dryRun: commandes.dryRun,
          installer: commandes.installer,
        },
        etapesApres: commandes.etapesApres,
      };
    },

    // 7. CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER
    enregistrerInstallationDistrib(ctx, input) {
      exige(ctx);
      return om.command('exp.distrib.installation.enregistrer', ctx, input, (tx) => {
        const instance = om.owned(tx.draft, 'ep_exp_instance', text('instanceId', input.instanceId, { required: true }), tx.userId);
        const release = om.owned(tx.draft, 'ep_dst_release', text('releaseId', input.releaseId, { required: true }), tx.userId);
        const pkgId = input.packageId || release.packageId;
        const pkg = om.owned(tx.draft, 'ep_dst_package', pkgId, tx.userId);
        if (release.packageId !== pkg.id) {
          fail('VALIDATION', 'La release choisie n’appartient pas au paquet N3 indiqué.', { field: 'releaseId' });
        }
        const status = input.status ?? EP_DST_STATUTS.installation.installe;
        const bilanSql = lireCompatSql(tx.before, instance.id, release.id);
        const dryRunReport = input.dryRunReport && typeof input.dryRunReport === 'object'
          ? input.dryRunReport
          : {
              compatible: bilanSql.compatible,
              conflicts: bilanSql.conflicts,
              missingDeps: bilanSql.missingDeps,
              resume: bilanSql.resume,
            };
        const installation = om.create(tx, 'ep_dst_installation', {
          instanceId: instance.id,
          releaseId: release.id,
          packageId: pkg.id,
          status,
          installedAt: input.installedAt || tx.now,
          backupRef: texteOptionnel(input.backupRef),
          dryRunReport,
        });
        return { installationId: installation.id, installation };
      }, { creation: true });
    },

    // 8. CHUB.EXP.DISTRIB.DESINSTALLATION.PLANIFIER (plan 2 temps sans CASCADE + refus mon-projet-de-vie)
    planifierDesinstallationDistrib(ctx, input) {
      exige(ctx);
      const state = stateOf(ctx);
      const instance = om.owned(state, 'ep_exp_instance', text('instanceId', input.instanceId, { required: true }), ctx.userId);
      let pkg = null;
      if (input.packageId) {
        pkg = om.owned(state, 'ep_dst_package', input.packageId, ctx.userId);
      } else if (input.appId) {
        const code = text('appId', input.appId, { required: true }).toLowerCase();
        pkg = om.list(state, 'ep_dst_package').find((p) => p.appId === code) ?? null;
        if (!pkg) fail('NOT_FOUND', `Paquet N3 introuvable : « ${code} ».`, { appId: code });
      } else {
        fail('VALIDATION', 'Le champ « packageId » (ou « appId ») est obligatoire.', { field: 'packageId' });
      }

      if (pkg.appId === APP_STANDARD_PROTEGEE) {
        fail(
          'FORBIDDEN_BY_RULE',
          'Refus de désinstallation : « mon-projet-de-vie » porte l’interface standard du socle et ne peut jamais être désinstallée.',
          { appId: pkg.appId },
        );
      }

      const plan = construirePlanDesinstallation(pkg, {
        cible: texteOptionnel(input.cible),
        tables: input.tables,
      });

      return {
        instanceId: instance.id,
        instanceCode: instance.code,
        packageId: pkg.id,
        appId: pkg.appId,
        label: pkg.label,
        temps1: plan.temps1,
        temps2: plan.temps2,
        etapesApres: plan.etapesApres,
      };
    },
  };
}
