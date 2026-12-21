#!/usr/bin/env node
// RJSF Texte Management — changer la CLÉ GÉNÉRIQUE d'un terme standard (version majeure de l'application).
//
// Au quotidien, on change la VALEUR d'un terme (Réglages › Vocabulaire : TS_Cycle → « Révolution ») et la clé reste.
// Quand la vision de l'application change de fond, on peut aussi changer la clé elle-même :
//
//   npm run rjsf:renommer-cle -- TS_Cycle TS_Revolution     renomme une clé partout
//   npm run rjsf:renommer-cle -- --toutes-en-generique       donne sa clé générique (TS_ + le mot) à chaque terme qui n'en a pas
//
// Le script réécrit le dictionnaire (dictionnaire-du-socle.json), les trous {terme:…} du catalogue (textes-du-site.json)
// et des ambiguïtés (ambiguites.json), et note l'ancienne clé dans `clesRenommees` (ancienne → nouvelle) : les réglages
// déjà enregistrés (mots, textes réglés, points de restauration) qui portent l'ancienne clé suivent la nouvelle à la lecture.
import { readFileSync, writeFileSync } from 'node:fs';
import { ecrireCatalogueDuSite } from '../api/src/moteur/m_services/m_texte/m_catalogue_du_site.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLE_GENERIQUE, cleEnVigueur, cleGenerique, migrerTrous } from '../shared/moteur/m_texte.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOSSIER = join(ROOT, 'api', 'src', 'socle', 'rjsf-texte');
const FICHIERS = {
  dictionnaire: join(ROOT, 'shared', 'rjsf-texte', 'dictionnaire-du-socle.json'),
  catalogue: join(DOSSIER, 'contenus', 'standard', 'textes-du-site.json'),
  ambiguites: join(DOSSIER, 'contenus', 'standard', 'ambiguites.json'),
};
const lire = (f) => JSON.parse(readFileSync(f, 'utf8'));
const ecrire = (f, v) => writeFileSync(f, JSON.stringify(v, null, 2) + '\n');

/** Applique des renommages (ancienne → nouvelle) au dictionnaire, au catalogue et aux ambiguïtés, en mémoire. */
export function renommer({ dictionnaire, catalogue, ambiguites }, renommages) {
  const cles = new Set(dictionnaire.mots.map((m) => m.cle));
  for (const [ancienne, nouvelle] of Object.entries(renommages)) {
    if (!cles.has(ancienne)) throw new Error(`Aucun terme n’a la clé « ${ancienne} ».`);
    if (!CLE_GENERIQUE.test(nouvelle)) throw new Error(`« ${nouvelle} » n’est pas une clé générique (TS_ puis des lettres et chiffres sans accent).`);
    if (cles.has(nouvelle) && !Object.hasOwn(renommages, nouvelle)) throw new Error(`La clé « ${nouvelle} » est déjà prise.`);
  }
  const anciennes = dictionnaire.clesRenommees ?? {};
  const clesRenommees = {};
  // Les anciennes clés déjà notées suivent aussi le renommage (cycle → TS_Cycle → TS_Revolution donne cycle → TS_Revolution).
  for (const [a, n] of Object.entries(anciennes)) clesRenommees[a] = cleEnVigueur(n, renommages);
  for (const [a, n] of Object.entries(renommages)) clesRenommees[a] = n;
  const motsRenommes = dictionnaire.mots.map((m) => ({ ...m, cle: renommages[m.cle] ?? m.cle }));
  return {
    dictionnaire: { ...dictionnaire, mots: motsRenommes, clesRenommees },
    catalogue: { ...catalogue, textes: catalogue.textes.map((t) => ({ ...t, texte: migrerTrous(t.texte, renommages) })) },
    ambiguites: {
      ...ambiguites,
      ambiguites: ambiguites.ambiguites.map((a) => ({ ...a, terme: renommages[a.terme] ?? a.terme })),
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const donnees = { dictionnaire: lire(FICHIERS.dictionnaire), catalogue: lire(FICHIERS.catalogue), ambiguites: lire(FICHIERS.ambiguites) };
  let renommages;
  if (args[0] === '--toutes-en-generique') {
    renommages = Object.fromEntries(donnees.dictionnaire.mots.filter((m) => !CLE_GENERIQUE.test(m.cle)).map((m) => [m.cle, cleGenerique(m.mot)]));
  } else if (args.length === 2) {
    renommages = { [args[0]]: args[1] };
  } else {
    console.error('Usage : npm run rjsf:renommer-cle -- <ancienne clé> <nouvelle clé>  |  -- --toutes-en-generique');
    process.exit(2);
  }
  if (!Object.keys(renommages).length) { console.log('Rien à renommer.'); process.exit(0); }
  const r = renommer(donnees, renommages);
  ecrire(FICHIERS.dictionnaire, r.dictionnaire);
  ecrire(FICHIERS.catalogue, r.catalogue);
  ecrireCatalogueDuSite(r.catalogue);
  ecrire(FICHIERS.ambiguites, r.ambiguites);
  for (const [a, n] of Object.entries(renommages)) console.log(`${a} → ${n}`);
  console.log(`${Object.keys(renommages).length} clé(s) renommée(s). Les réglages enregistrés avec l’ancienne clé la suivent (clesRenommees).`);
}
