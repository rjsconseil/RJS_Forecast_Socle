#!/usr/bin/env node
// Générateur de livraison de l'arbre généalogique de la suite Forecast.
// S'appuie sur la note de livraison (`CHANGELOG.md`), les fiches `shared/applications/*.json` et `shared/suite/genealogie-source.mjs`
// pour produire :
//   1. `shared/suite/genealogie-suite.gen.json` (tables éclatées par personne + table de résultat compilée en une fois) ;
//   2. `web/src/app/suite-cadre/contrat/suite-genealogie.gen.ts` (projection TypeScript lue par le cadre commun et le portail).
//
// Usage :
//   npm run genealogie:suite                 régénère les deux fichiers
//   npm run genealogie:suite -- --verifier   vérifie que les fichiers sont à jour (code 1 si dérive)
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compilerGenealogieSuite } from '../shared/suite/genealogie-source.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const JSON_TARGET = join(ROOT, 'shared/suite/genealogie-suite.gen.json');
const TS_TARGET = join(ROOT, 'web/src/app/suite-cadre/contrat/suite-genealogie.gen.ts');

function lireApplicationsExploitation(racine = ROOT) {
  const dir = join(racine, 'shared/applications');
  if (!existsSync(dir)) return [];
  const ids = [];
  for (const nom of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const fiche = JSON.parse(readFileSync(join(dir, nom), 'utf8'));
    if (fiche.moteur === 'exploitation') ids.push(fiche.id);
  }
  return ids;
}

export function construireGenealogie(racine = ROOT) {
  const changelogPath = join(racine, 'CHANGELOG.md');
  const releaseNote = existsSync(changelogPath) ? readFileSync(changelogPath, 'utf8') : '';
  const applicationsInstallees = lireApplicationsExploitation(racine);
  return compilerGenealogieSuite({ releaseNote, applicationsInstallees });
}

export function formaterGenealogieJson(compile) {
  return JSON.stringify(compile, null, 2) + '\n';
}

export function formaterGenealogieTs(compile) {
  return `// Fichier généré automatiquement par \`npm run genealogie:suite\` depuis \`shared/suite/genealogie-source.mjs\`,
// \`CHANGELOG.md\` et \`shared/applications/*.json\`. Ne pas éditer à la main.
import type { SuiteAirDeFamille, SuiteText } from './suite-display';

/** Type de lien de parenté porté en attribut par la personne qui reçoit l'identifiant de l'autre. */
export type SuiteTypeRelationParente =
  | 'mere'
  | 'pere'
  | 'fils_aine'
  | 'fille'
  | 'enfant'
  | 'grand_mere'
  | 'petit_enfant'
  | 'frere_aine'
  | 'soeur'
  | 'frere_soeur_union'
  | 'demi_frere_soeur'
  | 'tante'
  | 'neveu_niece';

/** Une ligne d'une table personne (et de la table de résultat compilée) : même \`personneId\` par personne, \`relationId\` distinct par lien. */
export interface SuiteRelationCompilee {
  readonly relationId: string;
  readonly personneId: string;
  readonly nomTable: string;
  readonly niveau: 0 | 1 | 2;
  readonly niveauCode: 'N0' | 'N1' | 'N2';
  readonly prenom: string;
  readonly nomFamille: string;
  readonly lignee: 'fratrie' | 'maintenance' | 'mco' | 'supervision';
  readonly airDeFamille: SuiteAirDeFamille;
  readonly autreId: string;
  readonly autreMembreId: string;
  readonly autreTable: string;
  readonly autreNiveau: 0 | 1 | 2;
  readonly autrePrenom: string;
  readonly autreNomFamille: string;
  readonly lienParente: SuiteTypeRelationParente;
  readonly union: 'maintenance' | 'mco' | 'supervision' | null;
}

/** Objet-table propre à une personne de l'arbre généalogique (\`N0_InterfaceProgramme\`, \`N1_Programme\`, …, \`N2_Performances\`). */
export interface SuiteTablePersonne {
  readonly nomTable: string;
  readonly personneId: string;
  readonly membreId: string;
  readonly niveau: 0 | 1 | 2;
  readonly niveauCode: 'N0' | 'N1' | 'N2';
  readonly ordre: number;
  readonly prenom: string;
  readonly prenomCle: SuiteText;
  readonly nomFamille: string;
  readonly lignee: 'fratrie' | 'maintenance' | 'mco' | 'supervision';
  readonly parente: 'mere' | 'aine' | 'soeur' | 'enfant';
  readonly parentId: string | null;
  readonly appId: string | null;
  readonly outilId: string | null;
  readonly code: \`OUT-\${string}\` | null;
  readonly airDeFamille: SuiteAirDeFamille;
  readonly fecond: true;
  readonly applicationAutonomeActive: boolean;
  readonly lignes: readonly SuiteRelationCompilee[];
}

export interface SuiteLivraisonGenealogie {
  readonly note: string;
  readonly applicationsSuite: readonly string[];
  readonly totalPersonnes: number;
  readonly totalRelations: number;
}

/** Livraison à l'origine de la compilation généalogique (issue de la note de livraison). */
export const SUITE_LIVRAISON_GENEALOGIE: SuiteLivraisonGenealogie = ${JSON.stringify(compile.livraison, null, 2)} as const;

/** Les 14 objets-tables éclatés, un par personne (niveau + prénom dans le nom ET en attribut). */
export const SUITE_TABLES_PAR_PERSONNE: Readonly<Record<string, SuiteTablePersonne>> = ${JSON.stringify(compile.tablesParPersonne, null, 2).replace(/"((?:aide|libelle)\.[A-Za-z0-9.-]+)"/g, "'$1'")} as const;

/** Table de résultat compilée : pousse en une seule fois toutes les relations possibles de la famille. */
export const SUITE_TABLE_RESULTAT: readonly SuiteRelationCompilee[] = Object.values(SUITE_TABLES_PAR_PERSONNE)
  .flatMap((table) => table.lignes);
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const verifier = process.argv.includes('--verifier');
  const compile = construireGenealogie(ROOT);
  const jsonContenu = formaterGenealogieJson(compile);
  const tsContenu = formaterGenealogieTs(compile);

  if (verifier) {
    const ecarts = [];
    if (!existsSync(JSON_TARGET) || readFileSync(JSON_TARGET, 'utf8') !== jsonContenu) {
      ecarts.push('shared/suite/genealogie-suite.gen.json est désynchronisé');
    }
    if (!existsSync(TS_TARGET) || readFileSync(TS_TARGET, 'utf8') !== tsContenu) {
      ecarts.push('web/src/app/suite-cadre/contrat/suite-genealogie.gen.ts est désynchronisé');
    }
    if (ecarts.length) {
      console.error(`✗ Généalogie de la suite pas à jour (${ecarts.join(' ; ')}) : lancer « npm run genealogie:suite ».`);
      process.exit(1);
    }
    console.log(`✓ Généalogie de la suite à jour : ${compile.livraison.totalPersonnes} tables personne, ${compile.livraison.totalRelations} relations compilées.`);
  } else {
    writeFileSync(JSON_TARGET, jsonContenu, 'utf8');
    writeFileSync(TS_TARGET, tsContenu, 'utf8');
    console.log(`✓ Généalogie de la suite compilée : ${compile.livraison.totalPersonnes} tables personne, ${compile.livraison.totalRelations} relations (${compile.livraison.note}).`);
  }
}
