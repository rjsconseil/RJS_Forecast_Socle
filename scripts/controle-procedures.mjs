// Garde-fou de la base (règles de Roosevelt du 17/12/2026). Le contrôle relit les objets SQL (base-de-donnees/objets)
// et le code du site (api/src) :
//   - NOMS : chaque objet porte sa sorte puis sa section : PROC_<SEC>_…, FUNC_<SEC>_…, VIEW_<SEC>_…, TRIG_PRE_<SEC>_…
//     (avant écriture), TRIG_AFT_<SEC>_… (après écriture), TRIG_UPD_<SEC>_… (sur mise à jour) ; la boîte à outils commune
//     (schéma outils) n'a pas de section : outils."FUNC_…", outils."PROC_…" ;
//   - PROCÉDURES : chaque procédure « PROC_<SEC>_<traitement> » commence par (profil text, jour date, mode text), n'a
//     comme autres paramètres d'entrée que des « input_… » typés, et finit par les sorties resultat, issue, empreinte ;
//     elle a sa fonction d'entrées « FUNC_<SEC>_<traitement>_entrees », ses tables « <SEC>_ent_<traitement> » et
//     « <SEC>_res_<traitement> », et passe par la boîte à outils ; chaque section a son lot complet « PROC_<SEC>_lot » ;
//   - INSTALLATION À PART : aucune DDL (CREATE, ALTER, DROP de table, vue, fonction, procédure, déclencheur, index,
//     schéma…) dans le code du site : la base est mise en place par son installateur (base-de-donnees/) ;
//   - les anciennes formes (vues de calcul, lectures en SELECT) ne peuvent que diminuer : plafond dans
//     scripts/controle-procedures-plafond.json. Toute nouvelle lecture passe par une procédure.
//   npm run controle:procedures -- --verifier   échoue si une règle n'est pas suivie ou si un plafond est dépassé
//   npm run controle:procedures -- --abaisser   abaisse les plafonds au compte actuel (après une migration)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SQL_DIR = path.join(here, '..', 'base-de-donnees', 'objets');
const SITE_DIR = path.join(here, '..', 'api', 'src');
export const CEILING_PATH = path.join(here, 'controle-procedures-plafond.json');
/** Préfixes de section admis (sections du site, Financement, Réglages, système, technique du site). */
export const SECTIONS = ['MQ', 'MP', 'MB', 'PT', 'CL', 'FN', 'REG', 'SY', 'PARAM'];
/** Préfixe de sorte de chaque objet. */
export const SORTES = { VIEW: ['VIEW'], FUNCTION: ['FUNC'], PROCEDURE: ['PROC'], TRIGGER: ['TRIG_PRE', 'TRIG_AFT', 'TRIG_UPD'] };
const OUTILS = ['mode_valide', 'empreinte', 'resultat_a_jour', 'verrou'].map((n) => `outils."FUNC_${n}"`).concat('outils."PROC_noter_resultat"');

/** Le nom d'un objet suit-il la règle « sorte puis section » ? Rend le problème, ou null. */
export function problemeDeNom(sorte, nomComplet) {
  const outils = nomComplet.startsWith('outils.');
  const nom = nomComplet.replace(/^outils\./, '').replace(/"/g, '');
  const affiche = (outils ? 'outils.' : '') + nom;
  const prefixes = SORTES[sorte];
  const prefixe = prefixes.find((p) => nom.startsWith(`${p}_`));
  if (!prefixe) return `${affiche} : une ${sorte.toLowerCase()} se nomme ${prefixes.map((p) => `${p}_<SECTION>_…`).join(' ou ')}.`;
  if (outils) return null;
  const section = nom.slice(prefixe.length + 1).split('_')[0];
  if (!SECTIONS.includes(section)) return `${affiche} : section « ${section} » inconnue (${SECTIONS.join(', ')}) ; la boîte à outils commune s'écrit outils."${prefixe}_…".`;
  return null;
}

/** Instructions DDL dans un texte de code (hors commentaires de ligne). */
const DDL = /\b(?:CREATE(?:\s+OR\s+REPLACE)?|ALTER|DROP)\s+(?:UNIQUE\s+)?(?:TABLE|VIEW|FUNCTION|PROCEDURE|TRIGGER|INDEX|SCHEMA|SEQUENCE|TYPE|EXTENSION|DATABASE)\b|\bCOMMENT\s+ON\s+(?:COLUMN|TABLE|VIEW)\b/i;

export function ddlDuSite(dir = SITE_DIR) {
  const trouves = [];
  const parcourir = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) parcourir(p);
      else if (/\.(mjs|js|sql)$/.test(e.name)) {
        fs.readFileSync(p, 'utf8').split('\n').forEach((ligne, i) => {
          if (/^\s*(\/\/|\*|--)/.test(ligne)) return;
          if (DDL.test(ligne)) trouves.push(`${path.relative(path.join(here, '..'), p)}:${i + 1}`);
        });
      }
    }
  };
  parcourir(dir);
  return trouves;
}

export function analyser(dir = SQL_DIR, { site = SITE_DIR } = {}) {
  const fichiers = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const tout = fichiers.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  const problemes = [];
  const procedures = [];
  // Noms de tous les objets.
  const objets = /CREATE (?:OR REPLACE )?(VIEW|FUNCTION|PROCEDURE|TRIGGER) ((?:outils\.)?"?\w+"?)/g;
  for (const [, sorte, nom] of tout.matchAll(objets)) {
    const p = problemeDeNom(sorte, nom);
    if (p) problemes.push(p);
  }
  // Cadre unique d'exécution (outils."PROC_executer_traitement") : doit porter les 5 outils de la boîte à outils commune.
  const cadreMatch = /CREATE OR REPLACE PROCEDURE outils\."PROC_executer_traitement"\([\s\S]*?\)\s*LANGUAGE \w+(?:\s+SET\s+[\w.]+\s*=\s*\S+)*\s+AS \$\$([\s\S]*?)\$\$;/m.exec(tout);
  if (cadreMatch) {
    for (const outil of OUTILS) {
      if (!cadreMatch[1].includes(outil)) problemes.push(`outils."PROC_executer_traitement" : doit passer par ${outil} (boîte à outils commune).`);
    }
  }
  // Mécanisme commun des procédures de section.
  const re = /CREATE OR REPLACE PROCEDURE "(\w+)"\(([\s\S]*?)\)\s*LANGUAGE \w+ AS \$\$([\s\S]*?)\$\$;/g;
  for (const [, nom, signature, corps] of tout.matchAll(re)) {
    const params = signature.split(',').map((p) => p.trim().replace(/\s+DEFAULT\s+.*$/i, '').replace(/\s+/g, ' '));
    const m = nom.match(/^PROC_([A-Z]+)_(\w+)$/);
    if (!m || !SECTIONS.includes(m[1])) continue; // nom déjà signalé ci-dessus
    const [, section, traitement] = m;
    if (traitement === 'lot') { procedures.push({ nom, section, lot: true, corps }); continue; }
    procedures.push({ nom, section, lot: false });
    const attendu = ['profil text', 'jour date', 'mode text'];
    if (params.slice(0, 3).join(', ') !== attendu.join(', ')) problemes.push(`${nom} : doit commencer par (${attendu.join(', ')}).`);
    const sorties = ['INOUT resultat refcursor', 'INOUT issue text', 'INOUT empreinte text'];
    if (params.slice(-3).join(', ') !== sorties.join(', ')) problemes.push(`${nom} : doit finir par (${sorties.join(', ')}).`);
    for (const p of params.slice(3, -3)) if (!/^input_\w+ \w+/.test(p)) problemes.push(`${nom} : paramètre « ${p} » : une entrée calculée ailleurs se nomme input_… et a son type.`);
    const viaCadre = cadreMatch && corps.includes(`outils."PROC_executer_traitement"('${nom}'`);
    if (viaCadre) {
      if (!new RegExp(`outils\\."PROC_declarer_procedure"\\(\\s*'${nom}'`).test(tout)) {
        problemes.push(`${nom} : déclaration PARAM_procedures manquante (outils."PROC_declarer_procedure").`);
      }
    } else {
      for (const outil of OUTILS) if (!corps.includes(outil)) problemes.push(`${nom} : doit passer par ${outil} (boîte à outils commune).`);
    }
    for (const objet of [`FUNCTION "FUNC_${section}_${traitement}_entrees"`, `TABLE IF NOT EXISTS "${section}_ent_${traitement}"`, `TABLE IF NOT EXISTS "${section}_res_${traitement}"`]) {
      if (!tout.includes(objet)) problemes.push(`${nom} : ${objet.replace('TABLE IF NOT EXISTS', 'table').replace('FUNCTION', 'fonction')} manquante.`);
    }
  }
  const sections = [...new Set(procedures.filter((p) => !p.lot).map((p) => p.section))];
  for (const s of sections) {
    const lot = procedures.find((p) => p.lot && p.section === s);
    if (!lot) { problemes.push(`Section ${s} : lot complet « PROC_${s}_lot » manquant.`); continue; }
    const lotViaCadre = lot.corps.includes(`outils."PROC_executer_lot"('${s}'`);
    for (const p of procedures.filter((x) => !x.lot && x.section === s)) {
      if (lotViaCadre) {
        if (!new RegExp(`outils\\."PROC_declarer_procedure"\\(\\s*'${p.nom}',\\s*'${s}'`).test(tout)) {
          problemes.push(`PROC_${s}_lot (via PARAM_procedures) ne couvre pas ${p.nom}.`);
        }
      } else if (!lot.corps.includes(`"${p.nom}"`)) {
        problemes.push(`PROC_${s}_lot n'appelle pas ${p.nom}.`);
      }
    }
  }
  // L'installation de la base est à part : aucune DDL dans le code du site.
  const ddl = site ? ddlDuSite(site) : [];
  for (const ou of ddl) problemes.push(`${ou} : instruction DDL dans le code du site ; la base se met en place par son installateur (base-de-donnees/).`);
  const lectures = fs.readFileSync(path.join(dir, '03-lectures.sql'), 'utf8').split(/^-- lecture (\w+)\s*$/m).slice(1);
  const lecturesSelect = [];
  for (let i = 0; i < lectures.length; i += 2) if (!/^CALL\b/im.test(lectures[i + 1])) lecturesSelect.push(lectures[i]);
  const vues = Array.from(tout.matchAll(/CREATE OR REPLACE VIEW "?(\w+)"?/g), (x) => x[1]);
  return { procedures: procedures.map((p) => p.nom), problemes, totaux: { lecturesSansProcedure: lecturesSelect.length, vues: vues.length }, lecturesSelect, vues, ddl };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const rapport = analyser();
  const max = JSON.parse(fs.readFileSync(CEILING_PATH, 'utf8'));
  const problemes = [...rapport.problemes];
  for (const [sorte, n] of Object.entries(rapport.totaux)) {
    if (n > (max[sorte] ?? 0)) problemes.push(`${n} ${sorte}, plus que le plafond (${max[sorte] ?? 0}) : un nouveau calcul en base s'écrit en procédure de section (08-procedures.sql).`);
  }
  console.log(`Contrôle de la base : ${rapport.procedures.length} procédures (${rapport.procedures.join(', ')}) ; ${Object.entries(rapport.totaux).map(([s, n]) => `${n} ${s} (plafond ${max[s] ?? 0})`).join(', ')} ; ${rapport.ddl.length} DDL dans le code du site.`);
  if (!process.argv.includes('--verifier')) console.log(`  Lectures encore en SELECT : ${rapport.lecturesSelect.join(', ')}`);
  if (process.argv.includes('--abaisser')) {
    const next = Object.fromEntries(Object.entries(rapport.totaux).map(([s, n]) => [s, Math.min(n, max[s] ?? n)]));
    fs.writeFileSync(CEILING_PATH, JSON.stringify(next, null, 2) + '\n');
  }
  for (const p of problemes) console.error(`✖ ${p}`);
  if (problemes.length) process.exit(1);
}
