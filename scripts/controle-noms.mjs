// Contrôle des noms des chiffres : le titre écrit à côté d'un chiffre est le nom du chiffre, réglable dans Réglages ›
// Calculs de base, et le site le lit par le pipe `chiffre` (`{{ 'champ.paidCents' | chiffre }}`). Un titre écrit en
// dur dans un gabarit, qui reprend le nom d'un chiffre du registre (métrique, calcul du serveur ou champ du
// dictionnaire) juste avant un chiffre affiché, échappe au renommage.
//   npm run controle:noms                 liste les titres de chiffres écrits en dur
//   npm run controle:noms -- --verifier   échoue si leur nombre dépasse le plafond (il ne peut que baisser), ou si
//                                         web/src/app/core/noms-des-chiffres.ts ne suit pas les noms du serveur
//   npm run controle:noms -- --abaisser   abaisse le plafond au compte actuel (PR en mode socle)
//   npm run controle:noms -- --ecrire     réécrit web/src/app/core/noms-des-chiffres.ts (noms d'origine)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHAMPS } from '../api/src/moteur/m_reglages/m_champs.mjs';
import { calculsDeclares } from '../api/src/produit/calculs/index.mjs';
import { METRICS } from '../api/src/modules/bpm/metrics.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLAFOND_PATH = path.join(root, 'scripts/controle-noms-plafond.json');
export const NOMS_TS = path.join(root, 'web/src/app/core/noms-des-chiffres.ts');
/** Formats de chiffre du site : un titre écrit juste avant l'un d'eux est le titre d'un chiffre. */
const PIPE = /\|\s*(cents|signedCents|pct|euros|hours|plannedTotal|figureValue)\b/;
/**
 * Titres qui ressemblent au nom d'un chiffre du registre sans le désigner : ils restent écrits, avec leur raison.
 */
export const EXCEPTIONS = [
  { fichier: 'web/src/app/bpm/pages/act-simulation.ts', titre: 'Écart', raison: 'Colonne : écart entre deux scénarios de la simulation, pas l’écart à l’objectif.' },
  { fichier: 'web/src/app/shared/calc-trace.ts', titre: 'Résultat', raison: 'Trace d’un calcul quelconque : le résultat de la formule montrée, quel que soit le chiffre.' },
  { fichier: 'web/src/app/projects/project-detail.ts', titre: 'Prévu', raison: 'Temps prévu (heures), pas le montant prévu.' },
  { fichier: 'web/src/app/tasks/tasks-board.ts', titre: 'Prévu', raison: 'Temps prévu (heures), pas le montant prévu.' },
];

/** Distance (en caractères du gabarit) entre le titre et le chiffre qu'il nomme. */
const PORTEE = 400;

/**
 * Noms d'origine des calculs du serveur et des champs du dictionnaire (les métriques sont dans figure-labels.ts). Les
 * calculs déclarés par une application autonome (`aa.<appli>.…`, son donnees.json) en sont exclus : ils vivent dans
 * l'application, et la liste ne dépend pas de ce qui est chargé dans le processus.
 */
export function nomsDOrigine() {
  return {
    ...Object.fromEntries(calculsDeclares().filter((d) => !d.key.startsWith('aa.')).map((d) => [d.key, d.label])),
    ...Object.fromEntries(Object.entries(CHAMPS).map(([c, d]) => ['champ.' + c, d.nom])),
  };
}

/** Chaque nom de chiffre → les clés qui le portent : métriques, calculs du serveur, champs. */
export function clesParNom() {
  const out = new Map();
  const add = (nom, cle) => out.set(nom, [...(out.get(nom) ?? []), cle]);
  for (const m of METRICS) add(m.label, m.key);
  for (const [cle, nom] of Object.entries(nomsDOrigine())) add(nom, cle);
  return out;
}

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

/** Gabarits du site : fichiers .html, et gabarits en ligne (`template: \`…\``) des .ts, avec leur position. */
export function gabarits() {
  const out = [];
  for (const file of walk(path.join(root, 'web/src/app')).filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts'))) {
    const text = fs.readFileSync(file, 'utf8');
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (file.endsWith('.html')) out.push({ fichier: rel, text, debut: 0, fin: text.length });
    else for (const m of text.matchAll(/template:\s*`/g)) {
      const debut = m.index + m[0].length;
      out.push({ fichier: rel, text, debut, fin: text.indexOf('`', debut) });
    }
  }
  return out;
}

/** Les titres de chiffres écrits en dur : texte d'un élément égal au nom d'un chiffre, suivi d'un chiffre affiché. */
export function releveTitres(noms = clesParNom()) {
  const out = [];
  for (const g of gabarits()) {
    const t = g.text.slice(g.debut, g.fin);
    for (const m of t.matchAll(/>([^<>{}`]+)</g)) {
      const brut = m[1];
      const titre = brut.trim().replace(/\s*:$/, '');
      if (!titre || !noms.has(titre) || EXCEPTIONS.some((e) => e.fichier === g.fichier && e.titre === titre)) continue;
      const suite = t.slice(m.index, m.index + PORTEE);
      const pipe = PIPE.exec(suite);
      if (!pipe) continue;
      const debut = g.debut + m.index + 1 + brut.indexOf(titre);
      const ligne = g.text.slice(0, debut).split('\n').length;
      // Le chiffre nommé : le dernier segment de la valeur passée au format (`x.paidCents | cents` → paidCents).
      const avant = suite.slice(0, pipe.index);
      const champ = /([\w$]+)\s*(?:\(\))?\s*!?\s*$/.exec(avant.slice(avant.lastIndexOf('{{') + 2))?.[1] ?? null;
      out.push({ fichier: g.fichier, ligne, debut, titre, cles: noms.get(titre), champ });
    }
  }
  return out;
}

/** La clé de chiffre d'un titre : le champ affiché s'il porte ce nom, sinon la seule clé possible, sinon la métrique. */
export function cleDuTitre(r) {
  if (r.champ && r.cles.includes('champ.' + r.champ)) return 'champ.' + r.champ;
  if (r.cles.length === 1) return r.cles[0];
  return r.cles.find((c) => c.startsWith('bpm.')) ?? null;
}

export function nomsTs(noms = nomsDOrigine()) {
  const lignes = Object.entries(noms).map(([k, v]) => `  '${k}': '${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}',`);
  return `// Généré par \`npm run controle:noms -- --ecrire\` d'après le serveur (calculs du serveur, dictionnaire des champs) :
// ne pas modifier. Noms d'origine affichés avant la réponse du serveur ; le nom réglé dans Réglages › Calculs de base
// les remplace ensuite (pipe \`chiffre\`).
export const NOMS_D_ORIGINE: Readonly<Record<string, string>> = {
${lignes.join('\n')}
};
`;
}

export const plafond = () => JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')).titresEnDur;

export function verifier(releve = releveTitres()) {
  const out = [];
  const max = plafond();
  if (releve.length > max) out.push(`${releve.length} titres de chiffres écrits en dur, plus que le plafond (${max}). Écris {{ '<clé>' | chiffre }} : le nom se règle dans Réglages › Calculs de base.`);
  if (!fs.existsSync(NOMS_TS) || fs.readFileSync(NOMS_TS, 'utf8') !== nomsTs()) out.push('web/src/app/core/noms-des-chiffres.ts ne suit pas les noms du serveur : lance npm run controle:noms -- --ecrire.');
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes('--ecrire')) fs.writeFileSync(NOMS_TS, nomsTs());
  const releve = releveTitres();
  const max = fs.existsSync(PLAFOND_PATH) ? plafond() : Infinity;
  console.log(`Contrôle des noms : ${releve.length} titre(s) de chiffre écrit(s) en dur (plafond ${max}).`);
  if (!process.argv.includes('--verifier')) for (const r of releve) console.log(`  ${r.fichier}:${r.ligne}  « ${r.titre} » → ${cleDuTitre(r) ?? r.cles.join(' | ')}`);
  if (process.argv.includes('--abaisser') && releve.length < max) {
    fs.writeFileSync(PLAFOND_PATH, JSON.stringify({ titresEnDur: releve.length }, null, 2) + '\n');
    console.log(`Plafond abaissé à ${releve.length}.`);
  }
  const problemes = verifier(releve);
  for (const p of problemes) console.error(p);
  if (problemes.length) process.exit(1);
}
