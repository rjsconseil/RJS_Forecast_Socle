#!/usr/bin/env node
// Donne au site l'arbre de la suite, tel que l'installation le pose en base : mêmes notes de version, même calcul des liens
// (`base-de-donnees/installation/ops-genealogie/`). Le menu et le portail le lisent sans attendre le serveur.
//   npm run genealogie:suite                 réécrit web/src/app/suite-cadre/contrat/suite-genealogie.gen.ts
//   npm run genealogie:suite -- --verifier   échoue si le fichier ne suit plus les notes (`controle:poupees` le vérifie aussi)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOTES_FAMILLE } from '../base-de-donnees/installation/ops-genealogie.mjs';
import { LIENS, dresserArbre } from '../base-de-donnees/installation/ops-genealogie/parente.mjs';

const CIBLE = resolve(import.meta.dirname, '../web/src/app/suite-cadre/contrat/suite-genealogie.gen.ts');

export const arbreDuSite = (notes = NOTES_FAMILLE) => dresserArbre(notes);

const cite = (valeur) => (typeof valeur === 'string' ? `'${valeur.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'` : String(valeur));
const personne = (p) => `  {
    id: ${cite(p.id)}, table: ${cite(p.table)}, prenom: ${cite(p.prenom)}, nom: ${cite(p.nom)},
    niveau: ${p.niveau}, parente: ${cite(p.parente)}, ordre: ${p.ordre}, mere: ${cite(p.mere)}, pere: ${cite(p.pere)}, conjoint: ${cite(p.conjoint)}, heriteDe: ${cite(p.heriteDe)},
    application: ${cite(p.application)}, ecran: ${cite(p.ecran)}, code: ${cite(p.codeOutil)},
    relations: { ${p.relations.map((r) => `${r.relationId}: ${cite(r.lien)}`).join(', ')} },
  },`;

export const ecrireArbre = (arbre = arbreDuSite()) => `// Fichier généré par \`npm run genealogie:suite\` depuis les notes de version de la base (docs/socle/GENEALOGIE.md). Ne pas l'éditer.

/** Ce que l'autre est pour une personne : les mêmes mots que la table \`GEN_liens\`. */
export type SuiteLien =
${Object.keys(LIENS).map((lien) => `  | '${lien}'`).join('\n')};

/** Une personne de la suite : sa table en base, ses liens directs, l'écran qui l'ouvre et ce que chacun est pour elle. */
export interface SuiteMembre {
  readonly id: string;
  readonly table: string;
  readonly prenom: string;
  readonly nom: string;
  readonly niveau: number;
  readonly parente: 'mere' | 'pere' | 'frere_aine' | 'soeur_ainee' | 'frere' | 'soeur' | 'union' | 'enfant';
  readonly ordre: number;
  readonly mere: string | null;
  readonly pere: string | null;
  readonly conjoint: string | null;
  /** De qui elle tient son cadre. */
  readonly heriteDe: string | null;
  readonly application: string | null;
  readonly ecran: string | null;
  readonly code: string | null;
  readonly relations: Readonly<Record<string, SuiteLien>>;
}

/** Toute la famille, dans l'ordre des naissances. */
export const SUITE_GENEALOGIE: readonly SuiteMembre[] = [
${arbre.map(personne).join('\n')}
];
`;

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const arbre = arbreDuSite();
  if (!process.argv.includes('--verifier')) writeFileSync(CIBLE, ecrireArbre(arbre));
  else if (readFileSync(CIBLE, 'utf8') !== ecrireArbre(arbre)) {
    console.error('✗ L’arbre de la suite ne suit plus les notes de version : lancer « npm run genealogie:suite ».');
    process.exit(1);
  }
  console.log(`✓ Arbre de la suite : ${arbre.length} personnes, ${arbre.reduce((n, p) => n + p.relations.length, 0)} relations.`);
}
