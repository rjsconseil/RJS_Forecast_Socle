// Garde-fou de la base : relit les objets SQL (m_moteur/base-de-donnees et base-de-donnees/objets) et le code du site (api/src) :
//   - NOMS :
//       * Moteur (priorité absolue, schéma unique) : M_FUNC_…, M_PROC_…, M_VIEW_…, M_TRIG_…, M_EXT_…
//       * Sections métier : PROC_<SEC>_…, FUNC_<SEC>_…, VIEW_<SEC>_…, TRIG_PRE|AFT|UPD_<SEC>_…
//   - PROCÉDURES : chaque procédure déclarée (via M_PROC_declare_procedure ou écrite à la main) suit le cadre unique
//     (M_PROC_run_treatment) et appartient à un lot complet PROC_<SEC>_lot ;
//   - INSTALLATION À PART : aucune DDL dans api/src ;
//   - Aucune lecture hors procédure et aucune vue métier : plafonds à zéro dans scripts/controle-procedures-plafond.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FICHES } from '../m_moteur/shared/m_registrations.mjs';
import { estNomMExtValide } from './controle-moteur.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SQL_DIR = path.join(here, '..', 'base-de-donnees', 'objets');
const MOTEUR_SQL_DIR = path.join(here, '..', 'm_moteur', 'base-de-donnees');
const SITE_DIR = path.join(here, '..', 'api', 'src');
const MOTEUR_API_DIR = path.join(here, '..', 'm_moteur', 'api');
export const CEILING_PATH = path.join(here, 'controle-procedures-plafond.json');
/** Préfixes de section admis : ceux du socle, ceux du Moteur 2 (PRG, EXP) et celui de chaque application inscrite. */
export const SECTIONS = ['MQ', 'MP', 'MB', 'PT', 'CL', 'FN', 'PRG', 'EXP', ...FICHES.flatMap((f) => (f.section ? [f.section.prefix] : [])), 'REG', 'SY', 'PARAM'];
/** Préfixe de sorte de chaque objet (section métier et moteur M_). */
export const SORTES = { VIEW: ['VIEW'], FUNCTION: ['FUNC'], PROCEDURE: ['PROC'], TRIGGER: ['TRIG_PRE', 'TRIG_AFT', 'TRIG_UPD'] };
const SORTES_MOTEUR = { VIEW: ['M_VIEW', 'M_EXT'], FUNCTION: ['M_FUNC', 'M_EXT'], PROCEDURE: ['M_PROC'], TRIGGER: ['M_TRIG'] };
const OUTILS_M = ['mode_is_valid', 'fingerprint', 'result_is_current', 'lock'].map((n) => `"M_FUNC_${n}"`).concat('"M_PROC_record_result"');

/** Le nom d'un objet suit-il la règle « M_ (moteur) » ou « sorte puis section » ? Rend le problème, ou null. */
export function problemeDeNom(sorte, nomComplet) {
  if (nomComplet.startsWith('outils.')) return `${nomComplet} : le schéma « outils » est supprimé ; un objet moteur se nomme "M_…" dans current_schema().`;
  const nom = nomComplet.replace(/"/g, '');
  if (nom.startsWith('M_')) {
    if (nom.startsWith('M_EXT_')) {
      return estNomMExtValide(nom) ? null : `${nom} : nom M_EXT_ non conforme à la grammaire.`;
    }
    const prefixesM = SORTES_MOTEUR[sorte] ?? [];
    if (prefixesM.some((p) => nom.startsWith(`${p}_`))) return null;
    return `${nom} : une ${sorte.toLowerCase()} du moteur se nomme ${prefixesM.map((p) => `${p}_…`).join(' ou ')}.`;
  }
  const prefixes = SORTES[sorte];
  const prefixe = prefixes.find((p) => nom.startsWith(`${p}_`));
  if (!prefixe) return `${nom} : une ${sorte.toLowerCase()} se nomme ${prefixes.map((p) => `${p}_<SECTION>_…`).join(' ou ')}.`;
  const section = nom.slice(prefixe.length + 1).split('_')[0];
  if (!SECTIONS.includes(section)) return `${nom} : section « ${section} » inconnue (${SECTIONS.join(', ')}) ; un objet moteur s'écrit "M_${prefixe}_…".`;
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

function lireSql(dir) {
  if (!dir || !fs.existsSync(dir)) return '';
  return fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
    .map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
}

export function analyser(dir = SQL_DIR, { site = SITE_DIR, moteurDir = (dir === SQL_DIR ? MOTEUR_SQL_DIR : null) } = {}) {
  const tout = [lireSql(moteurDir), lireSql(dir)].filter(Boolean).join('\n');
  const problemes = [];
  const procedures = [];

  const objets = /CREATE (?:OR REPLACE )?(VIEW|FUNCTION|PROCEDURE|TRIGGER) ((?:outils\.)?"?\w+"?)/g;
  for (const [, sorte, nom] of tout.matchAll(objets)) {
    const p = problemeDeNom(sorte, nom);
    if (p) problemes.push(p);
  }

  const cadreM = /CREATE OR REPLACE PROCEDURE "M_PROC_run_treatment"\([\s\S]*?\)\s*LANGUAGE \w+(?:\s+SET\s+[\w.]+\s*=\s*\S+)*\s+AS \$\$([\s\S]*?)\$\$;/m.exec(tout);
  if (cadreM) {
    for (const outil of OUTILS_M) {
      if (!cadreM[1].includes(outil)) {
        problemes.push(`"M_PROC_run_treatment" : doit passer par ${outil}.`);
      }
    }
  }

  const autoSections = new Set();
  for (const m of tout.matchAll(/CALL\s+"M_PROC_declare_procedure"\(\s*'([A-Z]+)'\s*,\s*'(\w+)'/g)) {
    const [, section, traitement] = m;
    if (!SECTIONS.includes(section)) {
      problemes.push(`M_PROC_declare_procedure : section « ${section} » inconnue.`);
      continue;
    }
    const nom = `PROC_${section}_${traitement}`;
    const fn = `FUNC_${section}_${traitement}`;
    if (!tout.includes(`FUNCTION "${fn}"`) && !tout.includes(`'${fn}'`)) {
      problemes.push(`${nom} : fonction de calcul "${fn}" manquante.`);
    }
    autoSections.add(section);
    procedures.push({ nom, section, lot: false, auto: true });
  }
  for (const s of autoSections) {
    procedures.push({ nom: `PROC_${s}_lot`, section: s, lot: true, auto: true, corps: '' });
  }

  const re = /CREATE OR REPLACE PROCEDURE "(\w+)"\(([\s\S]*?)\)\s*LANGUAGE \w+ AS \$\$([\s\S]*?)\$\$;/g;
  for (const [, nom, signature, corps] of tout.matchAll(re)) {
    if (nom.startsWith('M_PROC_')) continue;
    const params = signature.split(',').map((p) => p.trim().replace(/\s+DEFAULT\s+.*$/i, '').replace(/\s+/g, ' '));
    const m = nom.match(/^PROC_([A-Z]+)_(\w+)$/);
    if (!m || !SECTIONS.includes(m[1])) continue;
    const [, section, traitement] = m;
    if (traitement === 'lot') { procedures.push({ nom, section, lot: true, corps }); continue; }
    procedures.push({ nom, section, lot: false });
    const attendu = ['profil text', 'jour date', 'mode text'];
    if (params.slice(0, 3).join(', ') !== attendu.join(', ')) problemes.push(`${nom} : doit commencer par (${attendu.join(', ')}).`);
    const sorties = ['INOUT resultat refcursor', 'INOUT issue text', 'INOUT empreinte text'];
    if (params.slice(-3).join(', ') !== sorties.join(', ')) problemes.push(`${nom} : doit finir par (${sorties.join(', ')}).`);
    for (const p of params.slice(3, -3)) if (!/^input_\w+ \w+/.test(p)) problemes.push(`${nom} : paramètre « ${p} » : une entrée calculée ailleurs se nomme input_… et a son type.`);
    const viaCadreM = cadreM && corps.includes(`"M_PROC_run_treatment"('${nom}'`);
    if (viaCadreM) {
      if (!new RegExp(`"M_PROC_declare_procedure"\\(\\s*'${section}'\\s*,\\s*'${traitement}'`).test(tout)) {
        problemes.push(`${nom} : déclaration M_procedures manquante ("M_PROC_declare_procedure").`);
      }
    } else {
      for (const outil of OUTILS_M) if (!corps.includes(outil)) problemes.push(`${nom} : doit passer par ${outil}.`);
      if (!tout.includes(`TABLE IF NOT EXISTS "${section}_res_${traitement}"`)) {
        problemes.push(`${nom} : table "${section}_res_${traitement}" manquante.`);
      }
    }
  }
  const sections = [...new Set(procedures.filter((p) => !p.lot).map((p) => p.section))];
  for (const s of sections) {
    const lot = procedures.find((p) => p.lot && p.section === s);
    if (!lot) { problemes.push(`Section ${s} : lot complet « PROC_${s}_lot » manquant.`); continue; }
    if (lot.auto) continue;
    const lotViaCadre = lot.corps.includes(`"M_PROC_run_batch"('${s}'`);
    for (const p of procedures.filter((x) => !x.lot && x.section === s)) {
      if (lotViaCadre) {
        if (!new RegExp(`"M_PROC_declare_procedure"\\(\\s*'${s}'`).test(tout)) {
          problemes.push(`PROC_${s}_lot ne couvre pas ${p.nom}.`);
        }
      } else if (!lot.corps.includes(`"${p.nom}"`)) {
        problemes.push(`PROC_${s}_lot n'appelle pas ${p.nom}.`);
      }
    }
  }
  const ddl = site ? [...ddlDuSite(site), ...(site === SITE_DIR ? ddlDuSite(MOTEUR_API_DIR) : [])] : [];
  for (const ou of ddl) problemes.push(`${ou} : instruction DDL dans le code du site ; la base se met en place par son installateur (base-de-donnees/).`);
  // Une lecture passe par une procédure (p_lecture) : un objet métier qui écrit lui-même dans M_readings la contourne.
  const lecturesSelect = Array.from(lireSql(dir).matchAll(/INSERT INTO "M_readings"[^;]*?VALUES\s*\(\s*'(\w+)'/g), (x) => x[1]);
  const vues = Array.from(tout.matchAll(/CREATE OR REPLACE VIEW "?(\w+)"?/g), (x) => x[1])
    .filter((v) => !v.startsWith('M_'));
  return { procedures: [...new Set(procedures.map((p) => p.nom))], problemes, totaux: { lecturesSansProcedure: lecturesSelect.length, vues: vues.length }, lecturesSelect, vues, ddl };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const rapport = analyser();
  const max = JSON.parse(fs.readFileSync(CEILING_PATH, 'utf8'));
  const problemes = [...rapport.problemes];
  for (const [sorte, n] of Object.entries(rapport.totaux)) {
    if (n > (max[sorte] ?? 0)) problemes.push(`${n} ${sorte}, plus que le plafond (${max[sorte] ?? 0}) : un nouveau calcul en base s'écrit en procédure de section.`);
  }
  console.log(`Contrôle de la base : ${rapport.procedures.length} procédures (${rapport.procedures.join(', ')}) ; ${Object.entries(rapport.totaux).map(([s, n]) => `${n} ${s} (plafond ${max[s] ?? 0})`).join(', ')} ; ${rapport.ddl.length} DDL dans le code du site.`);
  if (rapport.lecturesSelect.length) console.log(`  Lectures hors procédure : ${rapport.lecturesSelect.join(', ')}`);
  if (process.argv.includes('--abaisser')) {
    const next = Object.fromEntries(Object.entries(rapport.totaux).map(([s, n]) => [s, Math.min(n, max[s] ?? n)]));
    fs.writeFileSync(CEILING_PATH, JSON.stringify(next, null, 2) + '\n');
  }
  for (const p of problemes) console.error(`✖ ${p}`);
  if (problemes.length) process.exit(1);
}
