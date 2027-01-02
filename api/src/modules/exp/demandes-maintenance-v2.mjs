// Extension V2 Maintenance (T2A · OUT-MNT-01 / OUT-MNT-03) de l'application N3 « Suite Exploitation » (`exp`).
// Expose la lecture sécurisée de la topologie des 5 schémas PostgreSQL 17, des moteurs et du SBOM CycloneDX.
// Zéro commande shell, zéro secret, zéro calcul métier ni contrôle de type JavaScript.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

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
    role: 'Moteur 2 · Maintenance, MCO et Supervision',
    moteur: 'Moteur Exploitation',
  }),
  Object.freeze({
    nom: 'Ticketing',
    role: 'Moteur 2 · Tickets et leur historique',
    moteur: 'Moteur Exploitation',
  }),
  Object.freeze({
    nom: 'Knowledge',
    role: 'Moteur 2 · Base de connaissance',
    moteur: 'Moteur Exploitation',
  }),
  Object.freeze({
    nom: '2IAM',
    role: 'Moteur 2IAM isolé · Protocole & cartographie des écrans',
    moteur: 'Moteur 2IAM',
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

export function ep_ins_creerServiceMaintenanceV2({ om, stateOf, observabilite, exige, racine = RACINE_PROJET } = {}) {
  return {
    async lireTopologie(ctx) {
      exige(ctx);

      // Le relevé de la base ; `null` quand elle ne répond pas : rien n'est alors annoncé en bon état.
      const releve = await Promise.resolve(observabilite?.schemasSql?.(SCHEMAS_FORECAST.map((s) => s.nom)) ?? null).catch(() => null);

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
      const pgVersion = formaterVersionPg(releve?.pgVersion ?? instanceReference?.pgVersion);
      const { sbomPresent, sbomPath } = detecterSbom(racine);
      const tablesDe = new Map((releve?.schemas ?? []).map((s) => [s.nom, s.tablesCount]));
      const schemas = SCHEMAS_FORECAST.map(({ nom, role, moteur }) => {
        const tablesCount = tablesDe.get(nom) ?? 0;
        const status = !releve ? 'warning' : !tablesDe.has(nom) ? 'missing' : tablesCount > 0 ? 'ok' : 'warning';
        return { nom, role, moteur, present: tablesDe.has(nom), tablesCount, status };
      });
      const enPlace = (nom) => schemas.find((s) => s.nom === nom).status === 'ok';
      const moteurPrincipalOk = enPlace('public');
      const moteurExploitationOk = ['Program', 'Operations', 'Ticketing', 'Knowledge'].every(enPlace);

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
