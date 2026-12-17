// Domaine PARAM_ : les tables techniques du site lui-même (catalogue des tables et des colonnes, versions, partitions,
// journal des commandes, limites de débit), que personne ne règle à la main. Elles s'appelaient SY_… jusqu'au
// 17/12/2026 ; SY_ ne garde que les comptes (utilisateurs, identifiants, demandes de création) et REG_ les réglages.
// À l'ouverture, les deux moteurs renomment une table encore sous son ancien nom (rien n'est copié ni effacé), avec ses
// index et ses séquences, dans la transaction qui crée le schéma de base.

/** Ancien nom → nouveau nom des tables techniques. */
export const RENOMMAGES = Object.freeze({
  SY_store: 'PARAM_store',
  SY_tables: 'PARAM_tables',
  SY_journal: 'PARAM_journal',
  SY_throttle: 'PARAM_limites',
  SY_partitions: 'PARAM_partitions',
  SY_payload_columns: 'PARAM_colonnes',
});

/** Nouveau nom d'un index ou d'une séquence qui portait l'ancien nom de sa table en préfixe. */
const renommer = (nom, ancien, nouveau) => (nom.startsWith(ancien) ? nouveau + nom.slice(ancien.length) : null);
const q = (s) => `"${s.replace(/"/g, '""')}"`;

/**
 * PostgreSQL : renomme les tables techniques encore sous leur ancien nom, avec leurs index (et donc leurs contraintes)
 * et leurs séquences, puis met à jour le catalogue des colonnes. À appeler sous le verrou du schéma de base.
 * @returns {Promise<string[]>} les tables renommées
 */
export async function renommerTablesTechniquesPg(client) {
  const faits = [];
  for (const [ancien, nouveau] of Object.entries(RENOMMAGES)) {
    const { rows: [t] } = await client.query('SELECT to_regclass($1) AS ancien, to_regclass($2) AS nouveau', [q(ancien), q(nouveau)]);
    if (!t.ancien || t.nouveau) continue;
    const { rows: lies } = await client.query(`
      SELECT c.relname, c.relkind FROM pg_class c JOIN pg_index i ON i.indexrelid = c.oid WHERE i.indrelid = $1::regclass
      UNION ALL
      SELECT s.relname, s.relkind FROM pg_class s JOIN pg_depend d ON d.objid = s.oid AND d.deptype = 'a'
      WHERE s.relkind = 'S' AND d.refobjid = $1::regclass`, [q(ancien)]);
    await client.query(`ALTER TABLE ${q(ancien)} RENAME TO ${q(nouveau)}`);
    for (const { relname, relkind } of lies) {
      const cible = renommer(relname, ancien, nouveau);
      if (cible) await client.query(`ALTER ${relkind === 'S' ? 'SEQUENCE' : 'INDEX'} ${q(relname)} RENAME TO ${q(cible)}`);
    }
    faits.push(ancien);
  }
  if (faits.includes('SY_journal') && (await client.query("SELECT to_regclass('\"PARAM_colonnes\"') AS t")).rows[0].t) {
    await client.query(`UPDATE "PARAM_colonnes" SET table_name = 'PARAM_journal' WHERE table_name = 'SY_journal'`);
  }
  return faits;
}

/**
 * SQLite : même renommage. SQLite ne renomme pas un index : les anciens sont supprimés et le schéma de base les recrée
 * sous leur nouveau nom.
 * @returns {string[]} les tables renommées
 */
export function renommerTablesTechniquesSqlite(db) {
  const faits = [];
  const existe = (nom) => Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(nom));
  for (const [ancien, nouveau] of Object.entries(RENOMMAGES)) {
    if (!existe(ancien) || existe(nouveau)) continue;
    const index = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql IS NOT NULL").all(ancien);
    for (const { name } of index) db.exec(`DROP INDEX IF EXISTS ${q(name)}`);
    db.exec(`ALTER TABLE ${q(ancien)} RENAME TO ${q(nouveau)}`);
    faits.push(ancien);
  }
  return faits;
}
