// Adaptateur mince du Moteur Autonome de Financement (`f_moteur/`) sur le Pivot générique (`rjs-moteur-autonome-v1`).
// 100 % hermétique vis-à-vis des applications appelantes (`"public"`, `"Program"`, `"Operations"`, ou toute app externe) :
//   1. Entrées statiques standardisées : boîtes d'entrée `F_links`, `F_movements`, `F_series`, `F_items`, `F_setting_values`, `F_formula_values` ;
//   2. Traitements exécutés exclusivement dans le schéma `"Financement"` (`F_PROC_*`, 12 pistons `F_EXT_1..5_*`) ;
//   3. Sorties standardisées exposées sur les 6 tables de résultats `"Financement"."F_res_*"` (individuel & partagé).
// Passe exclusivement par l'enveloppe officielle `f_moteur/f_shell/f_shell.mjs`.
import pg from 'pg';
import {
  F_DEFAULT_SCHEMA,
  F_ENGINE_VERSION,
  f_assemble,
  f_createEngine,
  f_createScript,
  f_install,
  f_installedVersion,
} from '../../f_moteur/f_shell/f_shell.mjs';
import { MoteurAutonomeError } from './contrat-pivot.mjs';

export const DEMANDES_AUTONOMES_FINANCEMENT = Object.freeze({
  'CHUB.MOTEUR_FINANCEMENT.CONTRAT.LIRE': Object.freeze({ effet: 'lecture', publique: true }),
  'CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE': Object.freeze({ effet: 'lecture', publique: true }),
  'CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER': Object.freeze({ effet: 'mutation' }),
  'CHUB.MOTEUR_FINANCEMENT.CALCULER': Object.freeze({ effet: 'mutation' }),
  'CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE': Object.freeze({ effet: 'lecture' }),
  'CHUB.MOTEUR_FINANCEMENT.LEVIER.EXECUTER': Object.freeze({ effet: 'mutation' }),
});

/** Extension de schéma/vocabulaire standard du contrat Financement (100 % autonome, zéro branche SQL hôte `F_EXT_sql: []`). */
export const EXTENSION_CONTRAT_FINANCEMENT = Object.freeze({
  id: 'contrat_autonome',
  F_EXT_C_schema: Object.freeze({
    envelope: Object.freeze({
      details: Object.freeze({
        abandonment: Object.freeze({
          paidCents: 'bigint',
          toPayCents: 'bigint',
          cancelledEntries: 'integer>=0',
          stoppedRecurrences: 'integer>=0',
          cancelledRequests: 'integer>=0',
          cancelledOverruns: 'integer>=0',
        }),
      }),
    }),
  }),
  F_EXT_T_vocabulary: Object.freeze({
    source: Object.freeze({
      cagnotte: Object.freeze({
        label: Object.freeze({ en: 'Pool', fr: 'Cagnotte' }),
        groups: Object.freeze(['single']),
      }),
    }),
  }),
});

/** Construit l'assemblage 100 % hermétique du Moteur de Financement (boîtes d'entrée `F_*` + capteurs internes `sensors: true`). */
export function assemblerFinancementAutonome({ locale = 'fr', nu = false } = {}) {
  return f_assemble({
    locale,
    providers: nu ? [] : [EXTENSION_CONTRAT_FINANCEMENT],
  });
}

function traduireErreurMoteur(err) {
  if (err instanceof MoteurAutonomeError) return err;
  const code = err?.code || 'ENGINE_ERROR';
  const statuts = {
    VALIDATION: 400,
    FORMULA_INVALID: 400,
    CONTEXT_REQUIRED: 401,
    NOT_FOUND: 404,
    UNIQUENESS_VIOLATION: 409,
    STALE_VERSION: 409,
    IDEMPOTENCY_CONFLICT: 409,
    STORAGE_CONFLICT: 409,
    FORBIDDEN: 403,
    FORBIDDEN_BY_RULE: 422,
    STORAGE_UNAVAILABLE: 503,
    STORAGE_NOT_READY: 503,
  };
  // Une panne garde son message brut (texte SQL, noms internes) pour le journal du service, jamais pour la réponse.
  if (!Object.hasOwn(statuts, code)) return err;
  return new MoteurAutonomeError(code, err?.message || 'Erreur du moteur de Financement.', {
    status: statuts[code],
    details: err?.details ?? {},
  });
}

/** Descripteur canonique du Moteur Autonome de Financement pour le Pivot HTTP générique (`rjs-moteur-autonome-v1`). */
export const DESCRIPTEUR_MOTEUR_FINANCEMENT = Object.freeze({
  id: 'financement',
  moteurId: 'moteur-financement',
  nom: 'Moteur Autonome de Financement (Boîtes d’entrée F_* → Calculs → Tables F_res_* · Hors-Jambe)',
  version: F_ENGINE_VERSION,
  schemaDefaut: F_DEFAULT_SCHEMA,
  portDefaut: 3440,
  domaine: 'moteur-financement',
  demandes: DEMANDES_AUTONOMES_FINANCEMENT,

  async monter({ pool = null, pgUrl = null, schema = F_DEFAULT_SCHEMA, config = {} }) {
    let poolProprietaire = false;
    let poolEffectif = pool;
    if (!poolEffectif) {
      const urlSql = pgUrl || process.env.SOCLE_PG_URL_FINANCEMENT || process.env.SOCLE_PG_URL;
      if (!urlSql) {
        throw new MoteurAutonomeError(
          'SERVICE_UNAVAILABLE',
          'Moteur Autonome de Financement : aucune connexion PostgreSQL configurée (SOCLE_PG_URL_FINANCEMENT ou SOCLE_PG_URL).',
          { status: 503 },
        );
      }
      poolEffectif = new pg.Pool({ connectionString: urlSql, max: 6, options: '-c search_path=' });
      poolProprietaire = true;
    }

    const schemaEffectif = schema || F_DEFAULT_SCHEMA;
    const assembly = config?.assembly ?? assemblerFinancementAutonome({ nu: Boolean(config?.nu) });
    const sensors = config?.sensors !== false;
    const autoInstall = Boolean(config?.autoInstall);

    if (autoInstall) {
      const client = await poolEffectif.connect();
      try {
        await f_install(client, { assembly, schema: schemaEffectif, sensors, transaction: true });
      } finally {
        client.release();
      }
    }

    const engine = f_createEngine({
      assembly,
      pool: poolEffectif,
      schema: schemaEffectif,
      sensors,
      keepResults: true,
    });
    const qi = (s) => `"${String(s).replaceAll('"', '""')}"`;
    const versionAttendue = f_createScript({ assembly, schema: schemaEffectif, sensors }).version;

    return {
      version: engine.version,
      schema: schemaEffectif,
      engine,
      assembly,
      pool: poolEffectif,

      async verifierSante() {
        const client = await poolEffectif.connect();
        try {
          const installed = await f_installedVersion(client, schemaEffectif);
          if (!installed) {
            return { ok: false, anomalies: 1, installed: false, schema: schemaEffectif, agnostiqueJambe: true };
          }
          const { rows: [integ] } = await client.query(
            `SELECT count(*)::int AS n FROM ${qi(schemaEffectif)}."F_VIEW_integrity"`,
          );
          const { rows: [deps] } = await client.query(`
            SELECT count(*)::int AS n
            FROM pg_depend d
            JOIN pg_rewrite rw ON rw.oid = d.objid
            JOIN pg_class src ON src.oid = rw.ev_class
            JOIN pg_namespace sn ON sn.oid = src.relnamespace
            JOIN pg_class ref ON ref.oid = d.refobjid
            JOIN pg_namespace rn ON rn.oid = ref.relnamespace
            WHERE sn.nspname = $1 AND rn.nspname NOT IN ($1, 'pg_catalog', 'information_schema')
          `, [schemaEffectif]);
          // Une autre version installée : le moteur refuse toutes ses opérations (STORAGE_NOT_READY), la santé doit le dire.
          const aJour = installed === versionAttendue;
          const anomalies = Number(integ?.n ?? 0) + (aJour ? 0 : 1);
          return {
            ok: anomalies === 0,
            anomalies,
            versionInstallee: installed,
            versionAttendue,
            schema: schemaEffectif,
            dependancesExternesSql: Number(deps?.n ?? 0),
            hermetique: Number(deps?.n ?? 0) === 0,
            agnostiqueJambe: true,
            baseDediee: Boolean(process.env.SOCLE_PG_URL_FINANCEMENT),
          };
        } finally {
          client.release();
        }
      },

      async executerDemande(demande, entree = {}, ctx = {}) {
        // Ce que tous partagent (réglage commun, formule) ne change que par un administrateur.
        const fCtx = ctx.userId ? { userId: String(ctx.userId), sharedChanges: ctx.administrateur !== false && ctx.administrateur !== null } : null;
        try {
          switch (demande) {
            case 'CHUB.MOTEUR_FINANCEMENT.CONTRAT.LIRE': {
              return {
                donnees: {
                  source: 'moteur-financement-autonome',
                  schema: schemaEffectif,
                  version: engine.version,
                  boitesEntree: engine.storage.intakeContract(),
                  tablesResultats: Object.entries(assembly.catalog.readings).map(([name, cfg]) => ({
                    reading: name,
                    table: `F_res_${name}`,
                    procedure: `F_PROC_${name}`,
                    onDemand: Boolean(cfg.onDemand),
                  })),
                  description: engine.services.describe(),
                },
              };
            }

            case 'CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE': {
              const sante = await this.verifierSante();
              return {
                donnees: {
                  source: 'moteur-financement-autonome',
                  ...sante,
                },
              };
            }

            case 'CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER': {
              if (!fCtx) throw new MoteurAutonomeError('AUTH_REQUIRED', 'Utilisateur requis pour alimenter les boîtes d’entrée.', { status: 401 });
              if (entree.into) {
                const res = await engine.storage.feed(fCtx, {
                  into: entree.into,
                  rows: entree.rows ?? [],
                  remove: entree.remove ?? [],
                  replace: Boolean(entree.replace),
                });
                return { ecritureEffective: true, donnees: { source: 'moteur-financement-autonome', schema: schemaEffectif, ...res } };
              }
              const res = await engine.storage.feedBatch(fCtx, { entries: entree.entries ?? {} });
              const settingsUpdated = [];
              if (entree.settings && typeof entree.settings === 'object') {
                for (const [key, spec] of Object.entries(entree.settings)) {
                  const payload = (spec && typeof spec === 'object' && ('value' in spec || 'everyone' in spec))
                    ? spec
                    : { value: spec };
                  settingsUpdated.push(await engine.calculations.changeSetting(fCtx, key, payload));
                }
              }
              const formulasUpdated = [];
              if (entree.formulas && typeof entree.formulas === 'object') {
                for (const [key, expression] of Object.entries(entree.formulas)) {
                  formulasUpdated.push(await engine.calculations.changeFormula(fCtx, key, { expression }));
                }
              }
              return {
                ecritureEffective: true,
                donnees: {
                  source: 'moteur-financement-autonome',
                  schema: schemaEffectif,
                  ...res,
                  ...(settingsUpdated.length ? { settings: settingsUpdated } : {}),
                  ...(formulasUpdated.length ? { formulas: formulasUpdated } : {}),
                },
              };
            }

            case 'CHUB.MOTEUR_FINANCEMENT.CALCULER': {
              if (!fCtx) throw new MoteurAutonomeError('AUTH_REQUIRED', 'Utilisateur requis pour exécuter les calculs.', { status: 401 });
              const out = await engine.calculations.compute(fCtx, {
                day: entree.day ?? undefined,
                readings: entree.readings ?? undefined,
                shared: Boolean(entree.shared),
                store: entree.store !== false,
                inputs: entree.inputs ?? null,
                persist: Boolean(entree.persist),
              });
              return {
                ecritureEffective: !out.ephemeral && out.mode === 'store',
                donnees: {
                  source: 'moteur-financement-autonome',
                  schema: schemaEffectif,
                  ...out,
                },
              };
            }

            case 'CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE': {
              if (!fCtx) throw new MoteurAutonomeError('AUTH_REQUIRED', 'Utilisateur requis pour lire les tables de résultats.', { status: 401 });
              if (entree.reading) {
                const res = await engine.calculations.readResult(fCtx, String(entree.reading), { shared: Boolean(entree.shared) });
                return { donnees: { source: 'moteur-financement-autonome', schema: schemaEffectif, ...res } };
              }
              const res = await engine.calculations.readResults(fCtx, {
                readings: entree.readings ?? undefined,
                shared: Boolean(entree.shared),
              });
              return { donnees: { source: 'moteur-financement-autonome', schema: schemaEffectif, ...res } };
            }

            case 'CHUB.MOTEUR_FINANCEMENT.LEVIER.EXECUTER': {
              if (!fCtx) throw new MoteurAutonomeError('AUTH_REQUIRED', 'Utilisateur requis pour exécuter un levier du moteur.', { status: 401 });
              const method = String(entree.method ?? 'GET').toUpperCase();
              const path = String(entree.path ?? '/');
              const resultat = await engine.services.handle(fCtx, {
                method,
                path,
                query: entree.query ?? {},
                body: entree.body ?? {},
              });
              return {
                ecritureEffective: method !== 'GET',
                donnees: {
                  source: 'moteur-financement-autonome',
                  schema: schemaEffectif,
                  method,
                  path,
                  resultat,
                },
              };
            }

            default:
              throw new MoteurAutonomeError('NOT_FOUND', `Demande inconnue : ${demande}`, { status: 404 });
          }
        } catch (err) {
          if (err?.code === 'FORBIDDEN' && ctx.administrateur === null) {
            throw new MoteurAutonomeError('SERVICE_UNAVAILABLE', 'Les droits de ce compte ne peuvent pas être vérifiés pour le moment : réessaie dans un instant.', { status: 503 });
          }
          throw traduireErreurMoteur(err);
        }
      },

      async fermer() {
        if (poolProprietaire && poolEffectif) {
          await poolEffectif.end().catch(() => {});
        }
      },
    };
  },
});
