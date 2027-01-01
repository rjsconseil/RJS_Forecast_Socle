// L'arbre de la suite : une table par personne et la table de résultat, tirées des notes de version (docs/socle/GENEALOGIE.md).
//   1. Calcul : les deux côtés de chaque lien se répondent, aussi quand une sœur fonde sa propre famille ;
//   2. Base PostgreSQL : noms, identité constante, contradictions refusées, écarts signalés, réinstallation sans reste ;
//   3. Notes livrées : chacune a son texte au journal, chaque application et chaque écran cités existent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import pg from 'pg';
import { NOTES_FAMILLE, installerGenealogie, schemaGenealogieDe, verifierGenealogie } from '../../base-de-donnees/installation/ops-genealogie.mjs';
import { LIENS, dresserArbre } from '../../base-de-donnees/installation/ops-genealogie/parente.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import opsGenealogie, { composerFamille } from '../src/modules/exploitation/ops-genealogie/index.mjs';

const RACINE = new URL('../../', import.meta.url);
const lire = (chemin) => readFileSync(new URL(chemin, RACINE), 'utf8');

/** La livraison d'après : Ticketing devient mère, et sa fille a elle-même une fille. */
const SUITE = {
  titre: 'Livraison d’essai', date: '2027-02-01',
  naissances: [
    { id: 'support', prenom: 'Support', nom: 'Forecast-Support', genre: 'm', conjoint: 'ticketing' },
    { id: 'demandes', prenom: 'Demandes', nom: 'Forecast-Support', genre: 'f', mere: 'ticketing', pere: 'support' },
    { id: 'urgences', prenom: 'Urgences', nom: 'Forecast-Support', genre: 'f', mere: 'demandes' },
  ],
  changements: [{ id: 'ticketing', application: 'ticketing', ecran: 'ticketing-accueil' }],
};
const lienDe = (arbre, moi, autre) => arbre.find((p) => p.id === moi).relations.find((r) => r.relationId === autre).lien;

test('Parenté : toute relation existe des deux côtés et les deux se répondent, même quand la famille grandit', () => {
  for (const notes of [NOTES_FAMILLE, [...NOTES_FAMILLE, SUITE]]) {
    const arbre = dresserArbre(notes);
    for (const moi of arbre) {
      assert.equal(moi.relations.length, arbre.length - 1);
      for (const { relationId, lien } of moi.relations) {
        assert.ok(LIENS[lien][1].includes(lienDe(arbre, relationId, moi.id)), `${moi.id} → ${relationId} : ${lien} / ${lienDe(arbre, relationId, moi.id)}`);
      }
    }
  }
});

test('Parenté : les liens que Roosevelt a décrits, et les tables gardent leur nom quand une sœur devient mère', () => {
  const avant = dresserArbre(NOTES_FAMILLE);
  const apres = dresserArbre([...NOTES_FAMILLE, SUITE]);
  assert.equal(lienDe(avant, 'ticketing', 'programme'), 'frere_aine');
  assert.equal(lienDe(avant, 'programme', 'interface'), 'mere');
  assert.equal(lienDe(avant, 'programme', 'maintenance'), 'epouse');
  assert.equal(lienDe(avant, 'installation', 'programme'), 'pere');
  assert.equal(lienDe(avant, 'installation', 'forge'), 'tante');
  assert.equal(lienDe(avant, 'installation', 'catalogue'), 'frere');
  assert.equal(lienDe(avant, 'installation', 'alertes'), 'demi_soeur');
  assert.deepEqual(apres.slice(0, avant.length).map((p) => p.table), avant.map((p) => p.table));
  assert.equal(apres.find((p) => p.id === 'demandes').table, 'GEN_3_enfant_demandes');
  assert.equal(apres.find((p) => p.id === 'ticketing').application, 'ticketing');
  assert.equal(lienDe(apres, 'installation', 'demandes'), 'cousine');
  assert.equal(lienDe(apres, 'installation', 'support'), 'oncle');
  assert.equal(lienDe(apres, 'interface', 'urgences'), 'descendant');

  const { racine, personnes } = composerFamille(apres.map((p) => ({ ...p, relations: p.relations.map((r) => ({ id: r.relationId, lien: r.lien })) })));
  const par = new Map(personnes.map((p) => [p.id, p]));
  assert.equal(racine, 'interface');
  assert.deepEqual(par.get('installation').herite, ['interface', 'maintenance', 'installation']);
  assert.deepEqual(par.get('ticketing').herite, ['interface', 'ticketing']);
  assert.deepEqual(par.get('urgences').herite, ['interface', 'ticketing', 'demandes', 'urgences']);
  assert.deepEqual(par.get('ticketing').enfants, ['demandes']);
});

test('Parenté : une note fausse est refusée avec sa raison', () => {
  const avec = (naissance, changements = []) => () => dresserArbre([...NOTES_FAMILLE, { titre: 't', date: '2027-02-01', naissances: naissance ? [naissance] : [], changements }]);
  const base = { id: 'essai', prenom: 'Essai', nom: 'Forecast', genre: 'f' };
  assert.throws(avec(base), /relié à personne/);
  assert.throws(avec({ ...base, mere: 'inconnue' }), /pas encore né/);
  assert.throws(avec({ ...base, mere: 'programme' }), /genre m/);
  assert.throws(avec({ ...base, mere: 'interface', pere: 'programme' }), /ne sont pas unis/);
  assert.throws(avec({ ...base, mere: 'interface', aine: true }), /aîné/);
  assert.throws(avec({ ...base, id: 'forge', mere: 'interface' }), /déjà né/);
  assert.throws(avec({ ...base, mere: 'interface', niveau: 4 }), /niveau/);
  assert.throws(avec(null, [{ id: 'forge', mere: 'maintenance' }]), /pas permis/);
  assert.throws(avec(null, [{ id: 'inconnue', ecran: 'x' }]), /pas né/);
});

test('Base : une table par personne, une table de résultat, et aucune contradiction possible', async (t) => {
  const client = new pg.Client({ connectionString: adresseDesEssais() });
  await client.connect();
  const hostSchema = `gen_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const schema = schemaGenealogieDe(hostSchema);
  const schemaProgram = `Program_${hostSchema}`;
  t.after(async () => {
    await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE; DROP SCHEMA IF EXISTS "${schemaProgram}" CASCADE`);
    await client.end();
  });
  await client.query(`CREATE SCHEMA "${schemaProgram}"`);
  const installer = (notes = NOTES_FAMILLE) => installerGenealogie(client, { hostSchema, schemaProgram, notes });
  const verifier = (notes = NOTES_FAMILLE) => verifierGenealogie(client, hostSchema, { notes });

  const compte = await installer();
  assert.equal(compte.relations, compte.personnes * (compte.personnes - 1));
  assert.deepEqual((await verifier()).ecarts, []);

  const { rows } = await client.query(`SELECT personne_id, relation_id, lien, niveau, parente FROM "${schema}"."GEN_2_frere_aine_programme"`);
  assert.equal(rows.length, compte.personnes - 1);
  assert.deepEqual([...new Set(rows.map((r) => `${r.personne_id} ${r.niveau} ${r.parente}`))], ['programme 2 frere_aine']);
  assert.equal(new Set(rows.map((r) => r.relation_id)).size, rows.length);

  // L'identité et le niveau d'une table ne se changent pas.
  await assert.rejects(client.query(`UPDATE "${schema}"."GEN_2_soeur_forge" SET niveau = 3`), /check constraint/);
  await assert.rejects(client.query(`UPDATE "${schema}"."GEN_2_soeur_forge" SET personne_id = 'programme'`), /check constraint/);
  // La table de résultat refuse un retour qui contredit le lien.
  await assert.rejects(client.query(`UPDATE "${schema}"."GEN_res_famille" SET lien = 'soeur' WHERE personne_id = 'installation' AND relation_id = 'forge'`), /GEN_res_famille_concorde/);
  // Une table changée à la main se voit, des trois côtés.
  await client.query(`UPDATE "${schema}"."GEN_3_enfant_installation" SET lien = 'soeur' WHERE relation_id = 'forge'`);
  const { ecarts } = await verifier();
  assert.ok(ecarts.includes('les deux côtés ne concordent pas : installation → forge'), ecarts.join('\n'));
  assert.ok(ecarts.includes('note et table ne concordent pas : installation → forge'));
  assert.ok(ecarts.includes('table et résultat ne concordent pas : installation → forge'));

  // La livraison suivante : réinstallation complète, puis retour, sans table oubliée.
  assert.ok((await verifier([...NOTES_FAMILLE, SUITE])).ecarts.includes('table absente : GEN_3_enfant_demandes'));
  await installer([...NOTES_FAMILLE, SUITE]);
  assert.equal((await verifier([...NOTES_FAMILLE, SUITE])).anomalies, 0);
  assert.ok((await verifier()).ecarts.includes('table inconnue des notes de version : GEN_3_enfant_demandes'));
  // Une note fausse laisse l'arbre en place.
  await assert.rejects(installer([...NOTES_FAMILLE, { titre: 'x', date: '2027-03-01', naissances: [{ id: 'seul', prenom: 'Seul', nom: 'X', genre: 'm' }] }]), /relié à personne/);
  assert.equal((await verifier([...NOTES_FAMILLE, SUITE])).anomalies, 0);
  await installer();
  assert.equal((await verifier()).anomalies, 0);

  // Ce que lit le site.
  const { rows: lues } = await client.query(`SELECT id, ecran, relations FROM "${schemaProgram}"."FUNC_GEN_famille"()`);
  assert.equal(lues.length, compte.personnes);
  const famille = composerFamille(lues.map((l) => ({ ...l, heriteDe: dresserArbre(NOTES_FAMILLE).find((p) => p.id === l.id).heriteDe })));
  assert.deepEqual(famille.personnes.find((p) => p.id === 'programme').unions, ['maintenance', 'mco', 'supervision']);
  assert.deepEqual(famille.personnes.find((p) => p.id === 'interface').enfants, ['programme', 'ticketing', 'connaissance', 'forge']);
});

test('Lecture : l’arbre est lu une fois puis gardé, un échec n’est pas gardé', async () => {
  let appels = 0;
  let panne = true;
  const service = opsGenealogie.setup({
    configService: () => ({}), registry: { extensions: () => [] }, modules: {},
    observabilite: { appelerFonctionSql: async () => { appels += 1; if (panne) throw new Error('coupé'); return [{ id: 'interface', heriteDe: null, relations: [] }]; } },
  });
  assert.throws(() => service.lireFamille({}), /utilisateur actif/);
  await assert.rejects(service.lireFamille({ userId: 'u' }), /coupé/);
  panne = false;
  await service.lireFamille({ userId: 'u' });
  assert.equal((await service.lireFamille({ userId: 'v' })).racine, 'interface');
  assert.equal(appels, 2);
});

test('Notes livrées : un texte au journal pour chacune, et chaque application et chaque écran cités existent', () => {
  const journal = lire('CHANGELOG.md');
  for (const note of NOTES_FAMILLE) assert.ok(journal.includes(`## Socle — ${note.titre} — `), `CHANGELOG.md n'a pas de titre « ${note.titre} ».`);
  const fiches = readdirSync(new URL('shared/applications/', RACINE)).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(lire(`shared/applications/${f}`)));
  const ecrans = new Map(fiches.map((f) => [f.id, (f.interfaces ?? []).map((i) => lire(i.site.split('#')[0])).join('\n')]));
  for (const p of dresserArbre(NOTES_FAMILLE)) {
    if (!p.application) continue;
    assert.ok(ecrans.has(p.application), `${p.id} : application « ${p.application} » inconnue.`);
    const fiche = ecrans.get(p.application);
    assert.ok(fiche.includes(`id: '${p.ecran}'`), `${p.id} : l'écran « ${p.ecran} » n'est pas dans la fiche ${p.application}.`);
    if (p.codeOutil) assert.ok(fiche.includes(`code: '${p.codeOutil}'`), `${p.id} : le code ${p.codeOutil} n'est pas dans la fiche ${p.application}.`);
  }
});
