// Une tentative de commande possède au plus une connexion et une photo PostgreSQL.
// Le premier besoin SQL la réserve. Les états simulés sont isolés par un point de
// reprise et annulés AVANT la passe suivante, y compris pour un aperçu autonome.
export class UniteSql {
  #pool;
  /** @type {import('pg').PoolClient | null} */
  #client = null;
  #terminee = false;
  #apercu = false;

  constructor(pool) {
    this.#pool = pool;
  }

  async ouvrir(apercu) {
    if (this.#terminee || this.#apercu) throw new Error('Unité SQL fermée ou aperçu déjà en cours.');
    if (!this.#client) {
      this.#client = await this.#pool.connect();
      await this.#client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    }
    if (apercu) {
      await this.#client.query('SAVEPOINT rjs_apercu');
      this.#apercu = true;
    }
    return this.#client;
  }

  async annulerApercu() {
    if (!this.#apercu) throw new Error('Aucun aperçu à annuler.');
    await this.#client.query('ROLLBACK TO SAVEPOINT rjs_apercu');
    await this.#client.query('RELEASE SAVEPOINT rjs_apercu');
    this.#apercu = false;
  }

  async valider() {
    if (!this.#client || this.#terminee || this.#apercu) throw new Error('Validation sans écriture définitive.');
    await this.#client.query('COMMIT');
    this.#terminee = true;
  }

  async fermer() {
    const client = this.#client;
    if (!client) return;
    this.#client = null;
    let erreur;
    if (!this.#terminee) {
      try {
        await client.query('ROLLBACK');
      } catch (e) {
        // Une connexion dont on ignore l'état ne retourne jamais au pool.
        erreur = e;
      }
    }
    this.#terminee = true;
    client.release(erreur);
  }
}
