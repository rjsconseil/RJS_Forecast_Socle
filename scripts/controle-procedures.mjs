// Garde-fou des procédures de calcul (règle de Roosevelt du 17/12/2026) : tout calcul en base est une procédure de
// section qui suit le même mécanisme (08-procedures.sql). Le contrôle relit les fichiers SQL du moteur :
//   - chaque procédure « <SEC>_<traitement> » commence par (profil text, jour date, mode text), n'a comme autres
//     paramètres d'entrée que des « input_… » typés, et finit par les sorties resultat, issue, empreinte ;
//   - elle a sa fonction d'entrées « <SEC>_<traitement>_entrees », ses tables « <SEC>_ent_<traitement> » et
//     « <SEC>_res_<traitement> », et passe par la boîte à outils (outils.empreinte, outils.resultat_a_jour) ;
//   - chaque section qui a des procédures a son lot complet « <SEC>_lot » qui les appelle toutes ;
//   - les anciennes formes (vues de calcul, lectures en SELECT) ne peuvent que diminuer : plafond dans
//     scripts/controle-procedures-plafond.json. Toute nouvelle lecture passe par une procédure.
//   npm run controle:procedures -- --verifier   échoue si une règle n'est pas suivie ou si un plafond est dépassé
//   npm run controle:procedures -- --abaisser   abaisse les plafonds au compte actuel (après une migration)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SQL_DIR = path.join(here, '..', 'api', 'src', 'socle', 'data', 'engines', 'sql');
export const CEILING_PATH = path.join(here, 'controle-procedures-plafond.json');
/** Préfixes de section admis pour une procédure (sections du site, Réglages, système, technique du site). */
export const SECTIONS = ['MQ', 'MP', 'MB', 'PT', 'CL', 'REG', 'SY', 'PARAM'];

export function analyser(dir = SQL_DIR) {
  const fichiers = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const tout = fichiers.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  const problemes = [];
  const procedures = [];
  const re = /CREATE OR REPLACE PROCEDURE "(\w+)"\(([\s\S]*?)\)\s*LANGUAGE \w+ AS \$\$([\s\S]*?)\$\$;/g;
  for (const [, nom, signature, corps] of tout.matchAll(re)) {
    const params = signature.split(',').map((p) => p.trim().replace(/\s+DEFAULT\s+.*$/i, '').replace(/\s+/g, ' '));
    const m = nom.match(/^([A-Z]+)_(\w+)$/);
    if (!m || !SECTIONS.includes(m[1])) { problemes.push(`${nom} : nom attendu <SECTION>_<traitement> (${SECTIONS.join(', ')}).`); continue; }
    const [, section, traitement] = m;
    if (traitement === 'lot') { procedures.push({ nom, section, lot: true, corps }); continue; }
    procedures.push({ nom, section, lot: false });
    const attendu = ['profil text', 'jour date', 'mode text'];
    if (params.slice(0, 3).join(', ') !== attendu.join(', ')) problemes.push(`${nom} : doit commencer par (${attendu.join(', ')}).`);
    const sorties = ['INOUT resultat refcursor', 'INOUT issue text', 'INOUT empreinte text'];
    if (params.slice(-3).join(', ') !== sorties.join(', ')) problemes.push(`${nom} : doit finir par (${sorties.join(', ')}).`);
    for (const p of params.slice(3, -3)) if (!/^input_\w+ \w+/.test(p)) problemes.push(`${nom} : paramètre « ${p} » : une entrée calculée ailleurs se nomme input_… et a son type.`);
    for (const outil of ['outils.mode_valide', 'outils.empreinte', 'outils.resultat_a_jour', 'outils.verrou', 'outils.noter_resultat']) {
      if (!corps.includes(outil)) problemes.push(`${nom} : doit passer par ${outil} (boîte à outils commune).`);
    }
    for (const objet of [`FUNCTION "${nom}_entrees"`, `TABLE IF NOT EXISTS "${section}_ent_${traitement}"`, `TABLE IF NOT EXISTS "${section}_res_${traitement}"`]) {
      if (!tout.includes(objet)) problemes.push(`${nom} : ${objet.replace('TABLE IF NOT EXISTS', 'table').replace('FUNCTION', 'fonction')} manquante.`);
    }
  }
  const sections = [...new Set(procedures.filter((p) => !p.lot).map((p) => p.section))];
  for (const s of sections) {
    const lot = procedures.find((p) => p.lot && p.section === s);
    if (!lot) { problemes.push(`Section ${s} : lot complet « ${s}_lot » manquant.`); continue; }
    for (const p of procedures.filter((x) => !x.lot && x.section === s)) if (!lot.corps.includes(`"${p.nom}"`)) problemes.push(`${s}_lot n'appelle pas ${p.nom}.`);
  }
  const lectures = fs.readFileSync(path.join(dir, '03-lectures.sql'), 'utf8').split(/^-- lecture (\w+)\s*$/m).slice(1);
  const lecturesSelect = [];
  for (let i = 0; i < lectures.length; i += 2) if (!/^CALL\b/im.test(lectures[i + 1])) lecturesSelect.push(lectures[i]);
  const vues = Array.from(tout.matchAll(/CREATE OR REPLACE VIEW (\w+)/g), (x) => x[1]);
  return { procedures: procedures.map((p) => p.nom), problemes, totaux: { lecturesSansProcedure: lecturesSelect.length, vues: vues.length }, lecturesSelect, vues };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const rapport = analyser();
  const max = JSON.parse(fs.readFileSync(CEILING_PATH, 'utf8'));
  const problemes = [...rapport.problemes];
  for (const [sorte, n] of Object.entries(rapport.totaux)) {
    if (n > (max[sorte] ?? 0)) problemes.push(`${n} ${sorte}, plus que le plafond (${max[sorte] ?? 0}) : un nouveau calcul en base s'écrit en procédure de section (08-procedures.sql).`);
  }
  console.log(`Contrôle des procédures : ${rapport.procedures.length} procédures (${rapport.procedures.join(', ')}) ; ${Object.entries(rapport.totaux).map(([s, n]) => `${n} ${s} (plafond ${max[s] ?? 0})`).join(', ')}.`);
  if (!process.argv.includes('--verifier')) console.log(`  Lectures encore en SELECT : ${rapport.lecturesSelect.join(', ')}`);
  if (process.argv.includes('--abaisser')) {
    const next = Object.fromEntries(Object.entries(rapport.totaux).map(([s, n]) => [s, Math.min(n, max[s] ?? n)]));
    fs.writeFileSync(CEILING_PATH, JSON.stringify(next, null, 2) + '\n');
  }
  for (const p of problemes) console.error(`✖ ${p}`);
  if (problemes.length) process.exit(1);
}
