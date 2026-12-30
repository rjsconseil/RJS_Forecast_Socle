// Extension V2 Maintenance (T2A · OUT-MNT-01 / OUT-MNT-03) de l'application N3 « Suite Exploitation » (`exp`).
// Expose la lecture sécurisée de la topologie des 4 schémas PostgreSQL 17, des moteurs et du SBOM CycloneDX.
// Zéro commande shell, zéro secret, zéro calcul métier ni contrôle de type JavaScript.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { EP_EXP_COLLECTIONS_OPERATIONS } from './schemas.mjs';

const RACINE_PROJET = resolve(import.meta.dirname, '../../../..');

const CHEMINS_SBOM = Object.freeze([
  '.livraison/sbom-cyclonedx-1.5.json',
  'docs/sbom-rjs-forecast.cdx.json',
  'api/generated/sbom.cdx.json',
]);

const SCHEMAS_FORECAST = Object.freeze([
  Object.freeze({
    nom: 'public',
    role: 'Moteur 1 · Socle & applications métier',
    moteur: 'Moteur Principal',
  }),
  Object.freeze({
    nom: 'Financement',
    role: 'Moteur de financement isolé',
    moteur: 'Moteur Financement',
  }),
  Object.freeze({
    nom: 'Program',
    role: 'Moteur 2 · Pilotage Programme',
    moteur: 'Moteur Exploitation',
  }),
  Object.freeze({
    nom: 'Operations',
    role: 'Moteur 2 · Suite Exploitation & MCO',
    moteur: 'Moteur Exploitation',
  }),
]);

const LIENS_ADMIN = Object.freeze([
  Object.freeze({ code: 'ADMIN', label: 'Administration Modules', route: '/admin' }),
  Object.freeze({ code: 'REGLAGES', label: 'Réglages Forecast', route: '/reglages' }),
  Object.freeze({ code: 'PORTAIL', label: 'Portail Programme', route: '/programme/portail' }),
]);

export const EP_INS_DEMANDES_V2 = Object.freeze([
  Object.freeze({
    demande: 'CHUB.EXP.CORE.TOPOLOGIE.LIRE',
    domaine: 'exp-core',
    methode: 'GET',
    route: '/core/topologie',
    exigeUtilisateur: true,
  }),
]);

function detecterSbom(racine) {
  for (const cheminRelatif of CHEMINS_SBOM) {
    if (existsSync(join(racine, cheminRelatif))) {
      return { sbomPresent: true, sbomPath: cheminRelatif };
    }
  }
  return { sbomPresent: false, sbomPath: CHEMINS_SBOM[0] };
}

function formaterVersionPg(brut) {
  const texte = String(brut ?? '').trim();
  if (!texte) return 'PostgreSQL 17';
  if (/^postgresql/i.test(texte)) return texte;
  return `PostgreSQL ${texte}`;
}

function extraireInfosSchemas(santeSql) {
  const infos = new Map();
  if (Array.isArray(santeSql?.schemas)) {
    for (const item of santeSql.schemas) {
      const nom = item?.nom ?? item?.schemaname;
      if (!nom) continue;
      infos.set(nom, {
        present: item.present ?? true,
        tablesCount: item.tablesCount ?? 0,
        status: item.status ?? null,
      });
    }
    return infos;
  }

  if (santeSql?.tablesParSchema && typeof santeSql.tablesParSchema === 'object') {
    for (const [nom, compte] of Object.entries(santeSql.tablesParSchema)) {
      const valeur = compte ?? 0;
      infos.set(nom, {
        present: Boolean(valeur),
        tablesCount: valeur,
        status: null,
      });
    }
    return infos;
  }

  if (Array.isArray(santeSql?.topBloat)) {
    const parSchema = new Map();
    for (const row of santeSql.topBloat) {
      if (!row?.schemaname || !row?.relname) continue;
      let ensemble = parSchema.get(row.schemaname);
      if (!ensemble) {
        ensemble = new Set();
        parSchema.set(row.schemaname, ensemble);
      }
      ensemble.add(row.relname);
    }
    for (const [nom, ensemble] of parSchema.entries()) {
      infos.set(nom, {
        present: true,
        tablesCount: ensemble.size,
        status: null,
      });
    }
  }

  return infos;
}

function statutSchema(present, tablesCount, explicite) {
  if (explicite === 'ok' || explicite === 'warning' || explicite === 'missing') return explicite;
  if (!present) return 'missing';
  return tablesCount > 0 ? 'ok' : 'warning';
}

export function ep_ins_creerServiceMaintenanceV2({ om, stateOf, observabilite, exige, racine = RACINE_PROJET } = {}) {
  return {
    async lireTopologie(ctx) {
      exige(ctx);

      let santeSql = null;
      const lecteurSante = observabilite?.lireSanteSql ?? observabilite?.pgSante;
      if (typeof lecteurSante === 'function') {
        try {
          santeSql = await lecteurSante();
        } catch {
          santeSql = null;
        }
      }

      let instances = [];
      if (om && stateOf) {
        try {
          const state = stateOf(ctx);
          instances = om.list(state, 'ep_exp_instance') ?? [];
        } catch {
          instances = [];
        }
      }

      const instanceReference = instances.find((inst) => inst?.isLocal) ?? instances[0] ?? null;
      const pgVersion = formaterVersionPg(santeSql?.pgVersion ?? instanceReference?.pgVersion);
      const { sbomPresent, sbomPath } = detecterSbom(racine);
      const infosSql = extraireInfosSchemas(santeSql);
      const tablesOperationsConnues = EP_EXP_COLLECTIONS_OPERATIONS.length;

      const schemas = SCHEMAS_FORECAST.map((def) => {
        const releve = infosSql.get(def.nom);
        const present = releve ? Boolean(releve.present) : true;
        const tablesDefaut = def.nom === 'Operations' ? tablesOperationsConnues : 0;
        const tablesCount = releve ? (releve.tablesCount ?? 0) : tablesDefaut;
        const status = statutSchema(present, tablesCount, releve?.status ?? null);
        return {
          nom: def.nom,
          role: def.role,
          moteur: def.moteur,
          present,
          tablesCount,
          status,
        };
      });

      const moteurPrincipalOk = santeSql?.moteurPrincipalOk === false ? false : true;
      const moteurExploitationOk = santeSql?.moteurExploitationOk === false ? false : true;

      return {
        pgVersion,
        nodeVersion: process.version,
        moteurPrincipalOk,
        moteurExploitationOk,
        sbomPresent,
        sbomPath,
        schemas,
        liensAdmin: LIENS_ADMIN.map((lien) => ({ ...lien })),
      };
    },
  };
}

export function ep_ins_routesMaintenanceV2(s) {
  return [
    ['GET', '/api/exp/core/topologie', ({ ctx }) => s().lireTopologie(ctx)],
  ];
}
