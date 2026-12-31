// Contrôle du vocabulaire de RJS_Forecast dans les sources du site (Réglages › Vocabulaire).
//   npm run vocabulaire                  relevé : mots refusés et verbes écartés trouvés dans les textes du site
//   npm run vocabulaire -- --verifier    échoue si un mot refusé ou un verbe écarté apparaît (CI)
// Les listes viennent des valeurs d'origine du grand noyau (m_moteur/api/m_settings/m_vocabulary.mjs) : un mot refusé est
// cherché dans tout texte visible (gabarits, libellés), un verbe écarté au début d'un bouton ou d'un libellé d'action.
// Les commentaires ne comptent pas. Une ligne qui doit encore lire un ancien libellé (données déjà enregistrées)
// le dit par le commentaire « vocabulaire: ancien libellé ».
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOTS_ORIGINE, VERBES_ORIGINE } from '../m_moteur/api/m_settings/m_vocabulary.mjs';

const repo = fileURLToPath(new URL('..', import.meta.url));
const ROOTS = ['web/src/app', 'api/src/modules'];
const CATALOGUES_TEXTES = [
  'api/src/produit/textes/contenus/standard/textes-du-site.json',
  'api/src/produit/textes/contenus/mon-projet-de-vie/textes-du-site.json',
];
// Plafond cliquet sur les verbes écartés historiques présents dans les catalogues JSON : verrouillé à 0.
export const VERBES_CATALOGUE_PLAFOND = 0;

const sources = async (dir) => (await Promise.all((await readdir(dir)).map(async (name) => {
  const path = join(dir, name);
  if ((await stat(path)).isDirectory()) return sources(path);
  return /\.(ts|html|mjs)$/.test(name) && !/\.spec\.ts$/.test(name) ? [path] : [];
}))).flat();

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Lignes de code sans les commentaires (// …, /* … *\/, <!-- … -->). */
function sansCommentaires(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
    .split('\n').map((l) => l.replace(/(^|[^:'"`])\/\/.*$/, '$1'));
}

export async function releveVocabulaire({ mots = MOTS_ORIGINE, verbes = VERBES_ORIGINE } = {}) {
  const refuses = mots.flatMap((m) => (m.refuses ?? []).map((r) => ({ refuse: r, mot: m.mot })));
  const ecartes = verbes.flatMap((v) => (v.ecartes ?? []).map((e) => ({ ecarte: e, verbe: v.verbe })));
  // Chaque mot d'un refus se cherche au singulier comme au pluriel (« centre de coût » trouve « centres de coûts »).
  const pluriel = (r) => r.split(' ').map((w) => (w.length > 3 ? `${escape(w)}[sx]?` : escape(w))).join('\\s+');
  const motRe = refuses.length ? new RegExp(`(?<![\\p{L}])(${refuses.map((r) => pluriel(r.refuse)).join('|')})(?![\\p{L}])`, 'giu') : null;
  const verbeRe = ecartes.length ? new RegExp(`(?:class="[^"]*btn[^"]*"[^>]*>\\s*(?:＋\\s*)?|label: ')(${ecartes.map((e) => escape(e.ecarte)).join('|')})(?![\\p{L}])`, 'gu') : null;
  const trouves = [];
  for (const root of ROOTS) {
    for (const file of await sources(join(repo, root))) {
      const brut = (await readFile(file, 'utf8')).split('\n');
      const lignes = sansCommentaires(brut.join('\n'));
      lignes.forEach((ligne, i) => {
        if (brut[i].includes('vocabulaire: ancien libellé')) return;
        const ou = `${relative(repo, file)}:${i + 1}`;
        for (const m of motRe ? ligne.matchAll(motRe) : []) {
          const r = refuses.find((x) => new RegExp(`^${pluriel(x.refuse)}$`, 'iu').test(m[1]));
          trouves.push({ ou, genre: 'mot refusé', texte: m[1], aLaPlace: r?.mot ?? '' });
        }
        for (const m of verbeRe ? ligne.matchAll(verbeRe) : []) {
          trouves.push({ ou, genre: 'verbe écarté', texte: m[1], aLaPlace: ecartes.find((x) => x.ecarte === m[1])?.verbe ?? '' });
        }
      });
    }
  }
  const verbesCatalogue = [];
  const verbeDebutRe = ecartes.length ? new RegExp(`^(?:＋\\s*)?(${ecartes.map((e) => escape(e.ecarte)).join('|')})(?![\\p{L}])`, 'u') : null;
  for (const relFile of CATALOGUES_TEXTES) {
    const raw = await readFile(join(repo, relFile), 'utf8');
    const json = JSON.parse(raw);
    const entries = json.textes ?? json;
    for (const [cle, val] of Object.entries(entries)) {
      const txt = typeof val === 'string' ? val : val?.texte;
      if (typeof txt !== 'string') continue;
      for (const m of motRe ? txt.matchAll(motRe) : []) {
        const r = refuses.find((x) => new RegExp(`^${pluriel(x.refuse)}$`, 'iu').test(m[1]));
        trouves.push({ ou: `${relFile}#${cle}`, genre: 'mot refusé', texte: m[1], aLaPlace: r?.mot ?? '' });
      }
      const vm = verbeDebutRe?.exec(txt);
      if (vm) {
        verbesCatalogue.push({ ou: `${relFile}#${cle}`, genre: 'verbe écarté (catalogue)', texte: vm[1], aLaPlace: ecartes.find((x) => x.ecarte === vm[1])?.verbe ?? '' });
      }
    }
  }
  return { refuses: refuses.length, ecartes: ecartes.length, trouves, verbesCatalogue };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = await releveVocabulaire();
  for (const t of r.trouves) console.log(`${t.ou}  ${t.genre} « ${t.texte} » → ${t.aLaPlace}`);
  console.log(`Vocabulaire : ${r.refuses} mot(s) refusé(s) et ${r.ecartes} verbe(s) écarté(s) cherchés, ${r.trouves.length} trouvé(s) (+ ${r.verbesCatalogue.length}/${VERBES_CATALOGUE_PLAFOND} verbe(s) écarté(s) dans les catalogues JSON).`);
  if (process.argv.includes('--verifier') && (r.trouves.length || r.verbesCatalogue.length > VERBES_CATALOGUE_PLAFOND)) {
    console.error('✗ Le site emploie des mots refusés ou dépasse le plafond de verbes écartés : remplace-les par le mot du site (Réglages › Vocabulaire).');
    process.exit(1);
  }
}
