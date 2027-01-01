// Arbre généalogique de la suite Forecast : vérifie le modèle relationnel par personne (un objet-table par personne
// portant son niveau hiérarchique et son prénom dans le nom ET en attribut, personneId constant par table, relationId
// distinct par lien, lienParente porté en attribut par le receveur) ainsi que la table de résultat compilée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compilerGenealogieSuite, PERSONNES_SUITE } from '../../shared/suite/genealogie-source.mjs';
import { construireGenealogie, formaterGenealogieJson, formaterGenealogieTs } from '../../scripts/generer-genealogie-suite.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

test('généalogie : chaque personne a son objet-table (niveau + prénom dans le nom et en attribut), personneId constant, relationId distinct', () => {
  const compile = compilerGenealogieSuite({
    releaseNote: '## Socle — Test livraison — 1er janvier 2027\n',
    applicationsInstallees: ['programme', 'exp', 'forge'],
  });
  const tables = Object.values(compile.tablesParPersonne);
  assert.equal(tables.length, PERSONNES_SUITE.length);
  assert.equal(tables.length, 14);
  assert.equal(compile.livraison.note, 'Socle — Test livraison — 1er janvier 2027');

  const idsPersonnes = new Set(tables.map((t) => t.personneId));
  assert.equal(idsPersonnes.size, 14, 'chaque personne porte un identifiant unique');

  const idsRelations = new Set();
  for (const table of tables) {
    assert.match(table.nomTable, new RegExp(`^N${table.niveau}_[A-Z]`));
    assert.equal(table.niveauCode, `N${table.niveau}`);
    assert.ok(table.lignes.length > 0, `${table.nomTable} doit porter ses relations familiales`);
    for (const ligne of table.lignes) {
      assert.equal(ligne.personneId, table.personneId, `${table.nomTable} : même personneId sur chaque ligne`);
      assert.equal(ligne.niveau, table.niveau, `${table.nomTable} : niveau porté en attribut`);
      assert.equal(ligne.nomTable, table.nomTable);
      assert.ok(idsPersonnes.has(ligne.autreId), `${table.nomTable} : autreId valide`);
      assert.notEqual(ligne.autreId, table.personneId);
      assert.ok(!idsRelations.has(ligne.relationId), `relationId unique : ${ligne.relationId}`);
      idsRelations.add(ligne.relationId);
    }
  }
  assert.equal(compile.tableResultat.length, idsRelations.size, 'tableResultat pousse toutes les relations en une fois');
});

test('généalogie : réciprocité exacte des liens de parenté sur toute la famille', () => {
  const compile = compilerGenealogieSuite();
  const parId = new Map(Object.values(compile.tablesParPersonne).map((t) => [t.personneId, t]));
  const reciproque = {
    mere: ['fils_aine', 'fille'],
    fils_aine: ['mere'],
    fille: ['mere'],
    pere: ['enfant'],
    enfant: ['pere'],
    grand_mere: ['petit_enfant'],
    petit_enfant: ['grand_mere'],
    frere_aine: ['soeur'],
    soeur: ['frere_aine', 'soeur'],
    frere_soeur_union: ['frere_soeur_union'],
    demi_frere_soeur: ['demi_frere_soeur'],
    tante: ['neveu_niece'],
    neveu_niece: ['tante'],
  };

  for (const r of compile.tableResultat) {
    const cible = parId.get(r.autreId);
    assert.ok(cible, `cible introuvable pour ${r.relationId}`);
    const retour = cible.lignes.find((l) => l.autreId === r.personneId);
    assert.ok(retour, `lien réciproque manquant : ${r.nomTable} → ${cible.nomTable}`);
    assert.ok(
      reciproque[r.lienParente].includes(retour.lienParente),
      `réciprocité incohérente : ${r.nomTable} (${r.lienParente}) ↔ ${cible.nomTable} (${retour.lienParente})`,
    );
  }
});

test('généalogie : les fichiers générés (JSON + TypeScript) sont synchronisés avec la source et la note de livraison', () => {
  const compile = construireGenealogie(ROOT);
  const jsonPath = resolve(ROOT, 'shared/suite/genealogie-suite.gen.json');
  const tsPath = resolve(ROOT, 'web/src/app/suite-cadre/contrat/suite-genealogie.gen.ts');
  assert.ok(existsSync(jsonPath), 'shared/suite/genealogie-suite.gen.json manquant');
  assert.ok(existsSync(tsPath), 'web/src/app/suite-cadre/contrat/suite-genealogie.gen.ts manquant');
  assert.equal(readFileSync(jsonPath, 'utf8'), formaterGenealogieJson(compile));
  assert.equal(readFileSync(tsPath, 'utf8'), formaterGenealogieTs(compile));
});
