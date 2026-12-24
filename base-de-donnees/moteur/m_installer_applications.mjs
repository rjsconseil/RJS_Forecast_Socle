// CODE D'INSTALLATION DU MOTEUR — applications et services : signatures (M_app_signatures) et profils livrés
// (M_app_module_params), tirés des déclarations des modules (api/src/moteur/m_reglages/m_services_apps.mjs).
// Une nouvelle application ou un nouveau service s'ajoute ; ce que l'administration a réglé (signature désactivée, valeur
// propre d'une application, groupes) n'est jamais touché ; une valeur livrée suit le code tant qu'elle n'a pas été réglée.

/** @param {Array<{signature: string, appId: string, libelle: string, niveau: number, parametres: Array<{moduleId: string, paramKey: string, value: unknown}>}>} applications */
export async function installerApplications(client, applications) {
  if (!applications.length) return;
  await client.query(`INSERT INTO "M_app_signatures" (signature, "appId", libelle, niveau)
    SELECT a.signature, a."appId", a.libelle, a.niveau
    FROM jsonb_to_recordset($1::jsonb) AS a(signature text, "appId" text, libelle text, niveau integer)
    ON CONFLICT ("appId") DO UPDATE SET signature = EXCLUDED.signature, libelle = EXCLUDED.libelle, niveau = EXCLUDED.niveau`,
  [JSON.stringify(applications.map(({ signature, appId, libelle, niveau }) => ({ signature, appId, libelle, niveau })))]);
  await client.query(`INSERT INTO "M_app_module_params" AS p ("appId", "moduleId", "paramKey", value, "isDefault")
    SELECT x."appId", x."moduleId", x."paramKey", x.value, true
    FROM jsonb_to_recordset($1::jsonb) AS x("appId" text, "moduleId" text, "paramKey" text, value jsonb)
    ON CONFLICT ("appId", "moduleId", "paramKey") DO UPDATE
      SET value = EXCLUDED.value, revision = p.revision + 1, "updatedAt" = now()
      WHERE p."isDefault" AND p.value IS DISTINCT FROM EXCLUDED.value`,
  [JSON.stringify(applications.flatMap((a) => a.parametres.map((p) => ({ appId: a.appId, ...p }))))]);
}
