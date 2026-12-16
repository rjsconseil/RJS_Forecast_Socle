// Lecteur historique lecture seule des anciens stockages JSON (disposition 1 / disposition 2 / bloc).
// Conservé uniquement pour la migration automatique JSON → SQLite (`sqlite.mjs`) et `readStoredState()`.
// Purgé du code d'écriture/verrouillage mort (Palier 4B) : seul SQLite et PostgreSQL (« sgbd ») écrivent.
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export class JsonFilesEngine {
  static id = 'json-fichiers';
  static label = 'Fichiers JSON (lecture historique uniquement)';
  static coded = true;

  constructor({ path }) {
    this.path = path;
    this.chunks = new Map();
    this.legacy = null;
  }

  /** Lit tous les morceaux et rend l'état logique à plat ; `null` si le stockage n'existe pas. */
  async read() {
    let parsed;
    try {
      parsed = JSON.parse(await readFile(this.path, 'utf8'));
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
    const storage = parsed.storage;
    delete parsed.storage;
    const dir = dirname(this.path);
    if (storage?.layout === 2) {
      for (const [space, ref] of Object.entries(storage.spaces ?? {})) {
        for (const [collection, file] of Object.entries(ref.collections ?? {})) {
          const text = await readFile(join(dir, file), 'utf8');
          parsed[collection] = JSON.parse(text).data;
          this.chunks.set(collection, { space, file });
        }
      }
    } else if (storage?.spaces) {
      const files = [];
      for (const ref of Object.values(storage.spaces)) {
        const stored = JSON.parse(await readFile(join(dir, ref.file), 'utf8'));
        for (const [collection, objects] of Object.entries(stored.collections ?? {})) parsed[collection] ??= objects;
        files.push(ref.file);
      }
      this.legacy = { kind: 'espaces', files };
    } else {
      this.legacy = { kind: 'bloc', files: [] };
    }
    return parsed;
  }
}
