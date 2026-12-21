// RJSF Texte Management › sources du contenu : d'où vient chaque morceau d'un texte du site, et quel réglage le pilote.
//
// Réglages classe le contenu affiché selon sa source ; RJSF TM s'appuie sur cette classification pour gérer le texte :
//   statique   un texte du catalogue sans trou                       → Écriture › Textes des pages
//   terme      un terme standard ({terme:TS_…})                       → Écriture › Vocabulaire
//   saisi      une valeur que l'utilisateur a saisie                  → Calculs › Champs saisis
//   base       une valeur lue telle quelle (base ou serveur)          → Calculs › Champs calculés
//   calcule    une valeur calculée (registre, serveur, site)          → Calculs › Formules et Champs calculés
//   ecran      une valeur comptée ou calculée par l'écran lui-même    → Calculs › Contrôle des écrans
//   liste      un libellé de liste système                            → Écriture › Formats et listes
//   format     la mise en forme d'un nombre (montant, %, date, heure) → Écriture › Formats et listes
//   accord     l'accord au nombre ({accord:…})                        → RJSF TM (accord du zéro)
//
// Tiré du dépôt à chaque lecture, comme la carte des réglages : pour chaque texte du catalogue, ses trous, et pour chaque
// trou de valeur, l'expression que le code lui donne (gabarit `'clé' | texte: { nom: expr }`, serveur
// `texteDuSite('clé', { nom: expr })` ou `phrase(…)`), rangée par les mêmes règles que le contrôle des écrans et les
// dictionnaires des champs calculés et saisis.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHAMPS } from '../../m_reglages/m_champs.mjs';
import { SAISIES } from '../../m_reglages/m_champs_saisis.mjs';
import { blankStrings, classifyOperand, componentsOf, pipedOperands } from '../m_introspection/m_controle_ecrans.mjs';
import { TEXTES_DE_TOUT_LE_SITE } from './m_catalogue.mjs';
import { trousDe } from '../../../../../shared/moteur/m_texte.mjs';
import { manifestSection, webAppDir } from '../m_manifeste.mjs';
import { lignesParamDiagnostics } from '../../../../../shared/moteur/m_diagnostics.mjs';

const CLE_TEXTE_DIAGNOSTIC = new Map(lignesParamDiagnostics().filter((d) => d.cleTexte).map((d) => [d.cle, d.cleTexte]));

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');
const API_DIR = path.join(root, 'api/src');

/** Les sources du contenu, dans l'ordre de la page, avec la page de Réglages qui les pilote. */
export const SOURCES = Object.freeze({
  statique: { label: 'Texte statique', reglage: 'contenus', lead: 'Écrit une fois au catalogue, réglable texte par texte.' },
  terme: { label: 'Terme standard', reglage: 'vocabulaire', lead: 'Un mot du dictionnaire par sa clé générique (TS_…) ; sa valeur se règle.' },
  saisi: { label: 'Valeur saisie', reglage: 'calculs-saisis', lead: 'Ce que l’utilisateur a saisi ; son nom et sa description se règlent.' },
  base: { label: 'Valeur lue en base', reglage: 'calculs-champs', lead: 'Un champ lu tel quel, sans calcul ; son nom se règle.' },
  calcule: { label: 'Valeur calculée', reglage: 'calculs', lead: 'Un calcul du registre, du serveur ou du site, à partir de saisies, d’autres calculs ou de la base.' },
  ecran: { label: 'Calculée par l’écran', reglage: 'calculs-ecrans', lead: 'Un compte ou une opération faite par l’écran lui-même : à faire passer par le registre.' },
  liste: { label: 'Libellé de liste', reglage: 'formats', lead: 'Le libellé d’une valeur de liste système.' },
  format: { label: 'Format appliqué', reglage: 'formats', lead: 'La mise en forme d’un nombre, d’un montant, d’un pourcentage, d’une date ou d’une heure.' },
  accord: { label: 'Accord au nombre', reglage: 'rjsf-generation', lead: 'Le singulier ou le pluriel selon un nombre (règle du zéro réglable).' },
});

/** Formats du site et du serveur, par nom de pipe ou de fonction, et le réglage qui les règle. */
const FORMATS = {
  cents: 'montant', signedCents: 'montant', euros: 'montant', plannedTotal: 'montant', figureValue: 'chiffre',
  pct: 'pourcentage', hours: 'heures', date: 'date', heure: 'heure', nombre: 'nombre',
  centsTexte: 'montant', centsInsecables: 'montant', eur: 'montant', signed: 'montant', eurosAbreges: 'montant', pourcentage: 'pourcentage', percentText: 'pourcentage',
};
const FONCTION_DE_FORMAT = new RegExp(String.raw`^(${Object.keys(FORMATS).join('|')})\s*\(([\s\S]*)\)$`);

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const rel = (f) => path.relative(root, f).split(path.sep).join('/');

/** Les entrées `nom: expression` d'un objet littéral (séparées au premier niveau). */
export function entreesDeLObjet(objet) {
  const corps = objet.trim().replace(/^\{|\}$/g, '');
  const blanc = blankStrings(corps);
  const out = [];
  let profondeur = 0;
  let debut = 0;
  const pousser = (fin) => {
    const morceau = corps.slice(debut, fin).trim();
    const m = /^([\w$]+)\s*(?::\s*([\s\S]+))?$/.exec(morceau);
    if (m) out.push({ nom: m[1], expression: (m[2] ?? m[1]).trim() });
  };
  for (let i = 0; i < blanc.length; i += 1) {
    const c = blanc[i];
    if ('([{'.includes(c)) profondeur += 1;
    else if (')]}'.includes(c)) profondeur -= 1;
    else if (c === ',' && profondeur === 0) { pousser(i); debut = i + 1; }
  }
  pousser(blanc.length);
  return out;
}

/** L'objet littéral qui commence à `ouvrante` (accolade), en tenant compte des imbrications. */
function objetA(texte, ouvrante) {
  const blanc = blankStrings(texte);
  let profondeur = 0;
  for (let i = ouvrante; i < blanc.length; i += 1) {
    if (blanc[i] === '{') profondeur += 1;
    else if (blanc[i] === '}' && --profondeur === 0) return texte.slice(ouvrante, i + 1);
  }
  return null;
}

/** Le champ d'un nom lu : un champ saisi (avec ou sans Cents), sinon un champ du dictionnaire des champs. */
function sourceDuChamp(champ) {
  if (!champ) return null;
  const nu = champ.replace(/Cents$/, '');
  if (Object.hasOwn(SAISIES, champ) || Object.hasOwn(SAISIES, nu)) return { source: 'saisi', champ: Object.hasOwn(SAISIES, champ) ? champ : nu };
  if (Object.hasOwn(CHAMPS, champ)) {
    const nature = CHAMPS[champ].nature;
    if (nature === 'saisi') return { source: 'saisi', champ };
    if (nature === 'ecran') return { source: 'ecran', champ };
    if (nature === 'cloture') return { source: 'base', champ };
    return { source: 'calcule', champ };
  }
  return null;
}

/**
 * Range la valeur d'un trou : les formats qui l'enveloppent, puis sa source (saisie, lue, calculée, comptée par l'écran).
 * `code` : le code du composant (ou du fichier serveur) pour suivre une fonction ou un computed.
 */
export function rangerLaValeur(expression, code = '', cote = 'site') {
  const formats = [];
  let e = expression.trim();
  for (const p of pipedOperands(e)) { if (FORMATS[p.pipe]) formats.push(FORMATS[p.pipe]); e = p.operand; }
  for (let m = FONCTION_DE_FORMAT.exec(e); m; m = FONCTION_DE_FORMAT.exec(e)) {
    formats.push(FORMATS[m[1]]);
    e = m[2].split(',')[0].trim();
  }
  if (/\b(listeDuSite|listeDApplication|libelleDeListe)\b|\bLISTES?\b|Labels?\[/.test(e)) return { source: 'liste', formats, detail: e };
  if (/\.length$|\.size$/.test(e.replace(/\(\)$/, ''))) return { source: 'ecran', formats, detail: 'Compté par l’écran' };
  const r = classifyOperand(e, null, code);
  if (r.kind === 'registre') return { source: 'calcule', formats, detail: r.reason };
  if (r.kind === 'calcul') return { source: cote === 'serveur' ? 'calcule' : 'ecran', formats, detail: r.reason };
  const champ = sourceDuChamp(r.field);
  if (champ) return { ...champ, formats, detail: r.reason };
  // Côté serveur, une variable calculée dans la fonction (opération sur un montant) est un calcul du serveur.
  if (cote === 'serveur' && r.field && new RegExp(String.raw`\b${r.field}\s*=\s*[^;\n]*[-+*/]`).test(code)) return { source: 'calcule', formats, detail: 'Calculé par le serveur' };
  return { source: 'base', formats, detail: r.reason };
}

/** Les clés du catalogue nommées dans une expression : 'clé', ou cond ? 'a' : 'b' (une clé a au moins un point). */
const clesNommees = (expression) => [...expression.matchAll(/'([\w-]+(?:\.[\w-]+)+)'/g)].map((m) => m[1]);

/** Le texte où seules les chaînes entre apostrophes sont vidées (les valeurs d'attributs entre guillemets restent lisibles). */
const sansApostrophes = (texte) => texte.replace(/'(?:[^'\\\n]|\\.)*'/g, (s) => `'${' '.repeat(s.length - 2)}'`);

/** La parenthèse ouvrante qui répond à la fermante placée à `fermante` (-1 si aucune). */
function parentheseOuvrante(blanc, fermante) {
  for (let i = fermante, p = 0; i >= 0; i -= 1) {
    if (blanc[i] === ')') p += 1;
    else if (blanc[i] === '(' && --p === 0) return i;
  }
  return -1;
}

/** La fin du premier argument d'un appel ouvert à `ouvrante` : sa virgule, ou la parenthèse qui ferme l'appel (-1 si aucune). */
function finDuPremierArgument(blanc, ouvrante) {
  for (let i = ouvrante + 1, p = 0; i < blanc.length; i += 1) {
    const c = blanc[i];
    if ('([{'.includes(c)) p += 1;
    else if (')]}'.includes(c)) { if (p === 0) return i; p -= 1; } else if (c === ',' && p === 0) return i;
  }
  return -1;
}

/** Les noms sous lesquels un fichier appelle texteDuSite : le sien, et ses alias (`const t = texteDuSite;`, `texteDuSite as t`). */
const nomsDeTexteDuSite = (code) => ['texteDuSite', ...[...code.matchAll(/\b(?:const|let)\s+([\w$]+)\s*=\s*texteDuSite\s*;|\btexteDuSite\s+as\s+([\w$]+)/g)].map((m) => m[1] ?? m[2])];

/**
 * Les appels d'un texte du catalogue avec des valeurs : gabarits du site (`'clé' | texte: {…}`, ou une clé choisie
 * `(cond ? 'a' : 'b') | texte: {…}`), code du site (`texteDuSite('clé', {…})` et ses alias) et serveur.
 */
/** @param {{webDir?:string, apiDir?:string, fresh?:boolean}} [options] */
export function appelsDesTextes({ webDir, apiDir, fresh = false } = {}) {
  if (webDir === undefined && apiDir === undefined) {
    const fromManifest = manifestSection('appelsTextes', { fresh });
    if (fromManifest) return new Map(Object.entries(fromManifest));
  }
  const dirWeb = webDir ?? webAppDir();
  const dirApi = apiDir ?? API_DIR;
  if (!fs.existsSync(dirWeb)) return null;
  const appels = new Map();
  const noter = (cle, a) => { if (!appels.has(cle)) appels.set(cle, []); appels.get(cle).push(a); };
  const valeursDe = (objet, code, cote) => entreesDeLObjet(objet).map((x) => ({ ...x, ...rangerLaValeur(x.expression, code, cote) }));
  for (const f of walk(dirWeb).filter((x) => x.endsWith('.ts') && !x.endsWith('.spec.ts'))) {
    const texte = fs.readFileSync(f, 'utf8');
    if (texte.includes('@Component(')) {
      for (const c of componentsOf(f, texte)) {
        if (!c.template.includes('| texte')) continue;
        // Ligne dans le fichier du gabarit (templateUrl) ou dans le fichier du composant (gabarit en ligne).
        const debut = c.templateFile ? 0 : texte.slice(0, texte.indexOf(c.template)).split('\n').length - 1;
        const appel = (cles, index, accolade) => {
          const objet = objetA(c.template, accolade);
          if (!objet) return;
          const ligne = debut + c.template.slice(0, index).split('\n').length;
          for (const cle of cles) noter(cle, { cote: 'site', fichier: rel(c.templateFile ?? f), ligne, composant: c.name, valeurs: valeursDe(objet, texte, 'site') });
        };
        for (const m of c.template.matchAll(/'([\w.-]+)'\s*\|\s*texte\s*:\s*\{/g)) appel([m[1]], m.index, m.index + m[0].length - 1);
        // Une clé choisie selon l'état : (cond ? 'a' : 'b') | texte: {…} appelle chacune des clés nommées.
        const blanc = sansApostrophes(c.template);
        for (const m of blanc.matchAll(/\)\s*\|\s*texte\s*:\s*\{/g)) {
          const ouvrante = parentheseOuvrante(blanc, m.index);
          if (ouvrante >= 0) appel(clesNommees(c.template.slice(ouvrante, m.index)), ouvrante, m.index + m[0].length - 1);
        }
      }
    }
    // Le code du site : texteDuSite('clé', {…}), texteDuSite(cond ? 'a' : 'b', {…}) et les alias du fichier.
    if (!texte.includes('texteDuSite')) continue;
    const blanc = blankStrings(texte);
    for (const m of blanc.matchAll(new RegExp(String.raw`(?<![\w$.])(?:${nomsDeTexteDuSite(texte).join('|')})\(`, 'g'))) {
      const ouvrante = m.index + m[0].length - 1;
      const fin = finDuPremierArgument(blanc, ouvrante);
      if (fin < 0 || blanc[fin] !== ',') continue;
      const accolade = fin + 1 + blanc.slice(fin + 1).search(/\S/);
      if (blanc[accolade] !== '{') continue;
      const objet = objetA(texte, accolade);
      if (!objet) continue;
      const ligne = texte.slice(0, m.index).split('\n').length;
      for (const cle of clesNommees(texte.slice(ouvrante + 1, fin))) noter(cle, { cote: 'site', fichier: rel(f), ligne, composant: null, valeurs: valeursDe(objet, texte, 'site') });
    }
  }
  for (const f of walk(dirApi).filter((x) => x.endsWith('.mjs') && !x.includes(`${path.sep}rjsf-texte${path.sep}`))) {
    const texte = fs.readFileSync(f, 'utf8');
    const fichier = rel(f);
    for (const m of texte.matchAll(/\b(?:texteDuSite|phrase)\(\s*'([\w.-]+)'\s*,\s*\{/g)) {
      const objet = objetA(texte, m.index + m[0].length - 1);
      if (!objet) continue;
      noter(m[1], { cote: 'serveur', fichier, ligne: texte.slice(0, m.index).split('\n').length, composant: null, valeurs: valeursDe(objet, texte, 'serveur') });
    }
    for (const m of texte.matchAll(/\btexteDiagnostic\(\s*'([\w.-]+)'\s*,\s*\{/g)) {
      const cleTexte = CLE_TEXTE_DIAGNOSTIC.get(m[1]);
      if (!cleTexte) continue;
      const objet = objetA(texte, m.index + m[0].length - 1);
      if (!objet) continue;
      noter(cleTexte, { cote: 'serveur', fichier, ligne: texte.slice(0, m.index).split('\n').length, composant: null, valeurs: valeursDe(objet, texte, 'serveur') });
    }
    for (const m of texte.matchAll(/\{\s*cle\s*:\s*'([\w.-]+)'/g)) {
      const cleTexte = CLE_TEXTE_DIAGNOSTIC.get(m[1]);
      if (!cleTexte) continue;
      const prop = objetA(texte, m.index);
      if (!prop) continue;
      let objet = null;
      const pm = /\bparametres\s*:\s*(?:\(\s*\)\s*=>\s*\(\s*)?\{/.exec(prop);
      if (pm) {
        objet = objetA(prop, pm.index + pm[0].length - 1);
      } else if (/\bparametres\b(?=\s*[,}])/.test(prop)) {
        const avant = texte.slice(Math.max(0, m.index - 400), m.index);
        const defs = [...avant.matchAll(/\b(?:const|let)\s+parametres\s*=\s*\{/g)];
        const derniere = defs.at(-1);
        if (derniere) objet = objetA(avant, derniere.index + derniere[0].length - 1);
      }
      if (!objet) continue;
      noter(cleTexte, { cote: 'serveur', fichier, ligne: texte.slice(0, m.index).split('\n').length, composant: null, valeurs: valeursDe(objet, texte, 'serveur') });
    }
  }
  return appels;
}

/**
 * Les sources de chaque texte du catalogue : ses termes standard, ses accords et, pour chaque valeur, la source et les
 * formats que le code lui donne. Un texte sans trou est statique.
 */
export function sourcesDesTextes(textes = TEXTES_DE_TOUT_LE_SITE, appels = appelsDesTextes()) {
  if (!appels) return null;
  const lignes = textes.map((t) => {
    const tr = trousDe(t.texte);
    const ap = appels.get(t.cle) ?? [];
    const valeurs = [...tr.valeurs].map((nom) => {
      const vues = ap.flatMap((a) => a.valeurs.filter((v) => v.nom === nom).map((v) => ({ ...v, cote: a.cote, fichier: a.fichier, ligne: a.ligne, composant: a.composant })));
      // Les trous branchés sur les réglages disent eux-mêmes leur format ({v|montant}) ou leur liste ({liste:clé|v}).
      const formats = [...new Set([...vues.flatMap((v) => v.formats), ...(tr.formats.has(nom) ? [tr.formats.get(nom)] : [])])];
      const deLaListe = tr.listes.has(nom) ? ['liste'] : [];
      return { nom, appels: vues, sources: [...new Set([...deLaListe, ...vues.map((v) => v.source)])], formats, ...(deLaListe.length ? { liste: tr.listes.get(nom) } : {}) };
    });
    const sources = new Set();
    // {nom:…} : le nom réglé d'une saisie, d'un champ ou d'un calcul (Réglages › Calculs).
    const noms = [...tr.noms].map((cle) => ({ cle, source: cle.startsWith('saisie.') ? 'saisi' : cle.startsWith('champ.') ? (sourceDuChamp(cle.slice(6))?.source ?? 'base') : 'calcule' }));
    for (const n of noms) sources.add(n.source);
    if (tr.termes.size) sources.add('terme');
    if (tr.accords) sources.add('accord');
    for (const v of valeurs) { for (const s of v.sources) sources.add(s); if (v.formats.length) sources.add('format'); }
    if (!sources.size && !tr.valeurs.size) sources.add('statique');
    return { cle: t.cle, famille: t.famille, termes: [...tr.termes], accords: tr.accords, valeurs, noms, sources: Object.keys(SOURCES).filter((s) => sources.has(s)) };
  });
  const parSource = Object.fromEntries(Object.keys(SOURCES).map((s) => [s, lignes.filter((l) => l.sources.includes(s)).length]));
  return {
    sources: Object.entries(SOURCES).map(([cle, s]) => ({ cle, ...s, textes: parSource[cle] })),
    textes: lignes,
    totaux: {
      textes: lignes.length,
      statiques: parSource.statique,
      avecValeurs: lignes.filter((l) => l.valeurs.length).length,
      valeursSansAppel: lignes.reduce((n, l) => n + l.valeurs.filter((v) => !v.appels.length).length, 0),
    },
  };
}
