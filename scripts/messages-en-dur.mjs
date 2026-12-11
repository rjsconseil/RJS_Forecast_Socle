// Messages écrits en dur dans le code TypeScript d'une interface (notices, titres d'état, compteurs…) : chaînes en
// français qui devraient passer par une clé de texte RJSF TM (texteDuSite / pipe texte). Les gabarits (HTML, gabarits
// en ligne) sont contrôlés par scripts/controle-textes.mjs ; ce relevé couvre le reste du code.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Les littéraux de chaîne d'un source TypeScript (hors commentaires), avec leur ligne. */
export function litteraux(src) {
  const out = []; let i = 0; const n = src.length;
  while (i < n) {
    if (src.startsWith('//', i)) { const j = src.indexOf('\n', i); i = j < 0 ? n : j; continue; }
    if (src.startsWith('/*', i)) { const j = src.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; continue; }
    const c = src[i];
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < n) {
        if (src[j] === '\\') { j += 2; continue; }
        if (c === '`' && src.startsWith('${', j)) {
          let d = 1; j += 2;
          while (j < n && d) { if (src[j] === '{') d++; else if (src[j] === '}') d--; j++; }
          continue;
        }
        if (src[j] === c) break;
        j++;
      }
      out.push({ texte: src.slice(i, j + 1), ligne: src.slice(0, i).split('\n').length });
      i = j + 1; continue;
    }
    i++;
  }
  return out;
}

/** Une chaîne lisible par une personne (des mots séparés), pas une clé, un sélecteur ni du balisage. */
export function phraseHumaine(litteral) {
  const corps = litteral.slice(1, -1);
  const texte = corps.replace(/\$\{[^}]*\}/g, '').replace(/\((e|s|es|ent)\)/g, '');
  if (!texte.trim().includes(' ')) return false;
  if (/^(libelle|message|seuil|liste|format|aide|meteo)\./.test(corps)) return false;
  if (!/[a-zà-ÿ]{3,} [a-zà-ÿ]{2,}/i.test(texte)) return false;
  if (/[{};<>=]|^\s*\.[a-z-]+(\s|$)|--|\bvar\(/.test(texte)) return false;
  return true;
}

const fichiers = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? fichiers(p) : p.endsWith('.ts') && !p.endsWith('.spec.ts') ? [p] : [];
});

/** Les messages en dur des fichiers .ts d'un dossier (hors tests, imports et erreurs de programmation). */
export function messagesEnDur(dir) {
  const trouves = [];
  for (const fichier of fichiers(dir)) {
    const src = readFileSync(fichier, 'utf8'); const lignes = src.split('\n');
    for (const { texte, ligne } of litteraux(src)) {
      const l = lignes[ligne - 1];
      if (/^\s*import\b/.test(l) || /throw new Error|console\./.test(l)) continue;
      if (phraseHumaine(texte)) trouves.push(`${fichier}:${ligne}: ${texte.slice(0, 100)}`);
    }
  }
  return trouves;
}
