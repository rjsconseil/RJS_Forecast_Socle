// Lancé par `applications-inscription.test.mjs`, avec la fiche du carnet dans `SOCLE_APPLICATIONS_ESSAI` : installe une base
// d'essai, sert le site, parle au CHUB, et écrit en JSON ce qu'il a vu.
import { createServer } from 'node:http';
import { createChubClient } from '../../../../m_moteur/api/m_services/m_chub_client.mjs';
import { createHttpHandler } from '../../../../m_moteur/api/m_services/m_http.mjs';
import { SECTION_LIST } from '../../../../m_moteur/api/m_services/m_sections.mjs';
import { CHAMPS_PRODUIT } from '../../../src/produit/champs.mjs';
import { CHUB_CATALOGUE } from '../../../src/produit/chub-catalogue.mjs';
import { SAISIES_PRODUIT } from '../../../src/produit/saisies.mjs';
import { auditerChub } from '../../../../scripts/controle-chub.mjs';
import { construireInterfacesTs } from '../../../../scripts/generer-contrats-chub.mjs';
import { key, makeSocle, makeUser, sqlEssai } from '../../helpers.mjs';

const { socle, pgUrl } = await makeSocle();
const { ctx: { userId } } = await makeUser(socle, { label: 'Alice' });
const handler = createHttpHandler(socle, { authMode: 'local' });
const server = createServer(handler);
await handler.ready;
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const client = createChubClient({ base, catalogue: CHUB_CATALOGUE });

const creee = await client.demande('CHUB.CARNET.VISITES.CREER', {
  userId, entree: { praticien: 'Dr Martin', jour: '2026-11-10', coutCents: 6000, rembourseCents: 4200 }, contexte: { requestKey: key('visite') },
});
if (creee.status >= 400) throw new Error(JSON.stringify(creee));
const { donnees } = await client.demande('CHUB.CARNET.VISITES.LISTER', { userId });
const page = await client.demande('CHUB.ADMIN.MODULE.LIRE', { userId, entree: { moduleId: 'carnet' } });

const lignes = (texte) => sqlEssai(pgUrl, texte);
const vu = {
  base: {
    table: (await lignes(`SELECT table_name FROM "M_tables" WHERE collection = 'visites'`))[0]?.table_name,
    etats: (await lignes(`SELECT code FROM "M_states" WHERE "table" = 'CS_visites' ORDER BY ordre`)).map((l) => l.code),
    procedures: (await lignes(`SELECT p.proname FROM pg_proc p WHERE p.pronamespace = current_schema()::regnamespace AND p.proname LIKE 'PROC\\_CS\\_%' ORDER BY p.proname`)).map((l) => l.proname),
    interface: (await lignes(`SELECT id, code FROM "M_interfaces" WHERE id = 90`))[0],
    formule: (await lignes(`SELECT formule FROM "M_formulas" WHERE cle = 'carnet.resteACharge' AND origine`))[0]?.formule,
  },
  visites: donnees.visites.map(({ praticien, aVenir, resteAChargeCents }) => ({ praticien, aVenir, resteAChargeCents })),
  demandes: CHUB_CATALOGUE.filter((d) => d.acteur === 'carnet').map((d) => d.demande),
  noms: {
    champ: CHAMPS_PRODUIT.resteAChargeCents.nom, saisie: SAISIES_PRODUIT.praticien.nom,
    section: SECTION_LIST.find((s) => s.prefix === 'CS')?.label, page: page.status,
  },
  anomalies: (await auditerChub()).anomalies,
  site: construireInterfacesTs(),
};
await handler.close();
server.closeAllConnections();
await new Promise((r) => server.close(r));
await socle.close();
console.log(`\n${JSON.stringify(vu)}`);
process.exit(0);
