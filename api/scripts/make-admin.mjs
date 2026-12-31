// Donne (ou retire) le rôle d'administration à un compte, par son adresse e-mail : seul un administrateur ouvre
// l'administration quand la connexion est exigée (SOCLE_AUTH=required). Outil d'exploitation, hors du site, sur la base
// PostgreSQL du site (SOCLE_PG_URL, lue dans api/data/site.env).
//   node api/scripts/make-admin.mjs <email> [--retirer]
import { loadSiteConfig } from '../src/config.mjs';

loadSiteConfig();

const [{ createSocle }, { SOCLE_MODULES }, { normalizeLogin }] = await Promise.all([
  import('../../m_moteur/api/m_index.mjs'),
  import('../src/modules/index.mjs'),
  import('../../m_moteur/api/m_services/m_auth.mjs'),
]);

const [email, flag] = process.argv.slice(2);
if (!process.env.SOCLE_PG_URL) throw new Error('SOCLE_PG_URL manque (api/data/site.env).');
const socle = await createSocle({ pgUrl: process.env.SOCLE_PG_URL, modules: SOCLE_MODULES });
try {
  const login = normalizeLogin(email);
  const [c] = await socle.store.findBy('credentials', 'login', login, { unique: true });
  if (!c) throw new Error(`Aucun compte pour ${login}.`);
  const role = flag === '--retirer' ? 'member' : 'admin';
  await socle.store.mutate((draft) => {
    const current = draft.credentials[c.id];
    current.role = role;
    current.revision += 1;
    current.updatedAt = new Date().toISOString();
    current.lastChange = { command: 'make-admin', at: current.updatedAt };
    return { value: null };
  }, { partition: c.userId });
  console.log(`${login} : rôle ${role}.`);
} finally {
  await socle.close();
}
