// CODE D'INSTALLATION DE LA BASE — Migration Lot 1.1 (consolidation CHUB · renommage N3 `bpm` → `mon-projet-de-vie`) :
//   Sur une base existante, le module applicatif N3 des finances personnelles portait l'identifiant `bpm` et la signature
//   `sig:app:bpm` dans les 4 tables de signatures/profils/groupes (`M_app_signatures`, `M_app_module_params`,
//   `M_app_group_members`, et les entrées `app:bpm/*` du journal `REG_settings_journal`).
//   Cette migration transfère en une transaction et sans perte tous les profils réglés, l'état d'activation, les groupes
//   et l'historique vers `mon-projet-de-vie` (`sig:app:mon-projet-de-vie`), avant la synchronisation par `installerApplications`.
import { existe } from './introspection.mjs';

const ANCIEN_ID = 'bpm';
const NOUVEAU_ID = 'mon-projet-de-vie';
const NOUVELLE_SIG = 'sig:app:mon-projet-de-vie';

async function executerConsolidationChubMpv({ neuve }) {
  if (!(await existe(neuve, 'M_app_signatures'))) return null;
  const { rows: [ancienne] } = await neuve.query(
    'SELECT signature, libelle, niveau, actif, "updatedAt" FROM "M_app_signatures" WHERE "appId" = $1',
    [ANCIEN_ID],
  );
  if (!ancienne) return null;

  // 1. Créer la nouvelle ligne de signature (en conservant actif & updatedAt) avant de déplacer les FK enfants.
  await neuve.query(
    `INSERT INTO "M_app_signatures" (signature, "appId", libelle, niveau, actif, "updatedAt")
     VALUES ($1, $2, 'Mon projet de vie', $3, $4, $5)
     ON CONFLICT ("appId") DO UPDATE SET
       signature = EXCLUDED.signature,
       libelle = EXCLUDED.libelle,
       actif = EXCLUDED.actif`,
    [NOUVELLE_SIG, NOUVEAU_ID, ancienne.niveau, ancienne.actif, ancienne.updatedAt],
  );

  // 2. Transférer tous les paramètres personnalisés ou par défaut de M_app_module_params.
  let parametresMigres = 0;
  if (await existe(neuve, 'M_app_module_params')) {
    const r = await neuve.query(
      `INSERT INTO "M_app_module_params" ("appId", "moduleId", "paramKey", value, "isDefault", revision, note, "updatedAt")
       SELECT $2, "moduleId", "paramKey", value, "isDefault", revision, note, "updatedAt"
       FROM "M_app_module_params" WHERE "appId" = $1
       ON CONFLICT ("appId", "moduleId", "paramKey") DO UPDATE SET
         value = EXCLUDED.value,
         "isDefault" = EXCLUDED."isDefault",
         revision = EXCLUDED.revision,
         note = EXCLUDED.note,
         "updatedAt" = EXCLUDED."updatedAt"
       WHERE NOT EXCLUDED."isDefault"`,
      [ANCIEN_ID, NOUVEAU_ID],
    );
    parametresMigres = r.rowCount;
    await neuve.query('DELETE FROM "M_app_module_params" WHERE "appId" = $1', [ANCIEN_ID]);
  }

  // 3. Transférer l'appartenance aux groupes d'applications (M_app_group_members).
  let groupesMigres = 0;
  if (await existe(neuve, 'M_app_group_members')) {
    const r = await neuve.query(
      `INSERT INTO "M_app_group_members" ("groupId", "appId")
       SELECT "groupId", $2 FROM "M_app_group_members" WHERE "appId" = $1
       ON CONFLICT ("groupId", "appId") DO NOTHING`,
      [ANCIEN_ID, NOUVEAU_ID],
    );
    groupesMigres = r.rowCount;
    await neuve.query('DELETE FROM "M_app_group_members" WHERE "appId" = $1', [ANCIEN_ID]);
  }

  // 4. Retirer l'ancienne signature `bpm` devenue orpheline.
  await neuve.query('DELETE FROM "M_app_signatures" WHERE "appId" = $1', [ANCIEN_ID]);

  // 5. Aligner l'historique du journal des réglages (`app:bpm/...` → `app:mon-projet-de-vie/...`).
  let journalMigre = 0;
  if (await existe(neuve, 'REG_settings_journal')) {
    const r = await neuve.query(
      `UPDATE "REG_settings_journal"
       SET key = regexp_replace(key, '^app:bpm/', 'app:mon-projet-de-vie/')
       WHERE key LIKE 'app:bpm/%'`,
    );
    journalMigre = r.rowCount;
  }

  return {
    consolidationChubMpv: {
      signature: `${ANCIEN_ID} → ${NOUVEAU_ID}`,
      parametresMigres,
      groupesMigres,
      journalMigre,
    },
  };
}

export const MIGRATION_CONSOLIDATION_CHUB_MPV = Object.freeze({
  id: 'consolidation-chub-mpv',
  estActive: () => true,
  tablesMigrees: new Set(),
  colonnesMigrees: new Map(),
  executer: executerConsolidationChubMpv,
});
