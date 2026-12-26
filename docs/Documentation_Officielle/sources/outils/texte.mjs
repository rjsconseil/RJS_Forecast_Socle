// Du texte des chapitres (Markdown réduit) à la page : titres, paragraphes, listes, tableaux, encadrés, figures.
// Un nom de pièce entre accents graves prend la couleur de sa famille : le lecteur sait à qui il appartient sans le lire.

const INSECABLE = '\u00a0';
const FINE = '\u202f';

/** Ce que la fabrique veut savoir pendant la mise en forme : chaque pièce citée, chaque renvoi à un chapitre. */
export const suivi = { piece: /** @type {null | ((nom: string) => string | null)} */ (null), chapitre: /** @type {null | ((n: number) => string | null)} */ (null), renvoi: /** @type {null | ((doc: string, num: string) => void)} */ (null) };

export const echapper = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Typographie française : apostrophes, guillemets, espaces insécables. */
export function typographie(t) {
  return t
    .replace(/'/g, '’')
    .replace(/« /g, `«${INSECABLE}`).replace(/ »/g, `${INSECABLE}»`)
    .replace(/ ([;!?])/g, `${FINE}$1`)
    .replace(/ :/g, `${INSECABLE}:`)
    .replace(/(\d) (\d{3})(?!\d)/g, `$1${FINE}$2`)
    .replace(/(\d) (%|€|ms|s|min|h|j|jours|Mo|Ko|lignes|tables|colonnes)\b/g, `$1${INSECABLE}$2`)
    .replace(/(\d) (€|%)/g, `$1${INSECABLE}$2`)
    .replace(/§ (\d)/g, `§${INSECABLE}$1`)
    .replace(/\b(chapitre|figure|partie|document|niveau|étage|organe|PDF|Tome) (\d|[IVX]+\b|M\d|F\d|N\d)/gi, `$1${INSECABLE}$2`);
}

/** La famille d'un nom de pièce : le moteur du site, le moteur de Financement, le programme, ou le reste. */
export function familleDe(nom) {
  if (/^"?[Mm]_/.test(nom)) return 'm';
  if (/^"?[Ff]_/.test(nom)) return 'f';
  if (/^"?(REG|SY)_/.test(nom)) return 'p';
  return 'x';
}

/** Un nom long se coupe après un séparateur, jamais juste après un préfixe court ni en laissant un bout trop court. */
const coupures = (nom) => [...String(nom)].map((c, i, tous) => echapper(c) + (/[_./~:-]/.test(c) && i >= 5 && tous.length - i > 5 && /\w/.test(tous[i + 1] ?? '') ? '<wbr>' : '')).join('');
export const code = (c) => {
  const id = suivi.piece?.(c);
  return `<code class="c-${familleDe(c)}"${id ? ` id="${id}"` : ''}>${coupures(c)}</code>`;
};

/** Met en forme une ligne : code, gras, italique, liens, doubles renvois [[F_x <- M_y]], renvois à un autre document {{MR-01 § 8.2}}. */
export function enLigne(t) {
  const gardes = [];
  const garder = (html) => `\u0001${gardes.push(html) - 1}\u0002`;
  let s = String(t)
    .replace(/\[\[([^\]]+?)\s*<-\s*([^\]]+?)\]\]/g, (_, neuf, origine) => garder(`<span class="double">${code(neuf)}<i>issu de</i>${code(origine)}</span>`))
    .replace(/\{\{([A-Z]{2}-\d{2}) § ([\d.]+)\}\}/g, (_, doc, num) => { suivi.renvoi?.(doc, num); return garder(`<span class="renvoi">${doc}, §${INSECABLE}${num}</span>`); })
    .replace(/`([^`]+)`/g, (_, c) => garder(code(c)));
  s = typographie(echapper(s))
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, l, u) => `<a href="${u}">${l}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/ -&gt; /g, ' → ')
    .replace(new RegExp(`(chapitre)${INSECABLE}(\\d+)`, 'g'), (tout, mot, n) => { const id = suivi.chapitre?.(Number(n)); return id ? `<a href="#${id}">${mot}${INSECABLE}${n}</a>` : tout; });
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => gardes[Number(i)]);
}

export const ancre = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const ENCADRES = {
  image: 'Dans l’image',
  retenir: 'À retenir',
  exemple: 'Exemple',
  attention: 'Attention',
  origine: 'D’où ça vient',
  detail: 'Où trouver le détail',
  note: 'À savoir',
  limite: 'Limite connue',
  branchement: 'État du branchement',
};

/** Sépare l'en-tête `---` d'un chapitre et son corps. */
export function lireChapitre(source) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source);
  if (!m) throw new Error('Un chapitre commence par un en-tête entre deux lignes « --- ».');
  const tete = {};
  let cle = null;
  for (const ligne of m[1].split('\n')) {
    const p = /^([a-z_]+):\s*(.*)$/.exec(ligne);
    if (p) { cle = p[1]; tete[cle] = p[2]; } else if (cle) tete[cle] += ' ' + ligne.trim();
  }
  return { tete, corps: m[2] };
}

/**
 * Le corps d'un chapitre en HTML.
 * @param {string} source
 * @param {{ figure: (nom: string, legende: string) => string, section?: (t: { niveau: number, texte: string, id: string }) => string | void, encadre?: (t: { type: string, titre: string }) => string | null, directive?: (nom: string) => string, prefixe?: string }} outils
 */
export function versHtml(source, { figure, section = () => {}, encadre = () => null, directive = (nom) => { throw new Error(`Directive inconnue : ${nom}`); }, prefixe = '' }) {
  const lignes = source.split('\n');
  const out = [];
  let i = 0;
  const outils = { figure, section, encadre, directive, prefixe };
  const paragraphe = (l) => l !== undefined && l.trim() !== '' && !/^(#{2,4} |[-*] |\d+\. |\||```|:::|\{\{(figure|liste):|> )/.test(l);
  while (i < lignes.length) {
    const l = lignes[i];
    if (!l.trim()) { i += 1; continue; }
    let m;
    if ((m = /^(#{2,4}) (.+)$/.exec(l))) {
      const niveau = m[1].length;
      const id = `${prefixe}${ancre(m[2])}`;
      const num = section({ niveau, texte: m[2], id });
      out.push(`<h${niveau} id="${id}">${num ? `<span class="num">${num}</span>` : ''}${enLigne(m[2])}</h${niveau}>`);
      i += 1;
    } else if ((m = /^\{\{figure:\s*([\w-]+)\s*\|\s*(.+)\}\}$/.exec(l))) {
      out.push(figure(m[1], m[2]));
      i += 1;
    } else if ((m = /^\{\{liste:\s*([\w-]+)\s*\}\}$/.exec(l))) {
      out.push(directive(m[1]));
      i += 1;
    } else if ((m = /^:::(\w+)\s*(.*)$/.exec(l))) {
      const [, type, titre] = m;
      if (!ENCADRES[type]) throw new Error(`Encadré inconnu : ${type}`);
      const dedans = [];
      i += 1;
      while (i < lignes.length && lignes[i].trim() !== ':::') dedans.push(lignes[i++]);
      if (i >= lignes.length) throw new Error(`Encadré non fermé : ${type} ${titre}`);
      i += 1;
      const id = encadre({ type, titre: titre || ENCADRES[type] });
      const surtitre = type === 'branchement' && titre ? `<span class="e-sur">${ENCADRES[type]}</span>` : '';
      out.push(`<aside class="encadre e-${type}"${id ? ` id="${id}"` : ''}><p class="e-titre">${surtitre}${enLigne(titre || ENCADRES[type])}</p>${versHtml(dedans.join('\n'), outils)}</aside>`);
    } else if (l.startsWith('```')) {
      const langue = l.slice(3).trim();
      const corps = [];
      i += 1;
      while (i < lignes.length && !lignes[i].startsWith('```')) corps.push(lignes[i++]);
      i += 1;
      out.push(`<pre class="bloc" data-langue="${echapper(langue)}">${echapper(corps.join('\n'))}</pre>`);
    } else if (l.startsWith('|')) {
      const rangs = [];
      while (i < lignes.length && lignes[i].startsWith('|')) rangs.push(lignes[i++]);
      const cellules = (r) => r.replace(/^\||\|\s*$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      const tete = cellules(rangs[0]);
      const sens = cellules(rangs[1]).map((c) => (/^-+:$/.test(c) ? 'fin' : /^:-+:$/.test(c) ? 'mil' : ''));
      const corps = rangs.slice(2).map((r) => `<tr>${cellules(r).map((c, k) => `<td${sens[k] ? ` class="${sens[k]}"` : ''}>${enLigne(c)}</td>`).join('')}</tr>`);
      out.push(`<table class="col-${tete.length}"><thead><tr>${tete.map((c, k) => `<th${sens[k] ? ` class="${sens[k]}"` : ''}>${enLigne(c)}</th>`).join('')}</tr></thead><tbody>${corps.join('')}</tbody></table>`);
    } else if (/^([-*]|\d+\.) /.test(l)) {
      const ordonnee = /^\d+\. /.test(l);
      const items = [];
      while (i < lignes.length && (/^([-*]|\d+\.) /.test(lignes[i]) || /^ {2,}\S/.test(lignes[i]))) {
        if (/^([-*]|\d+\.) /.test(lignes[i])) items.push(lignes[i].replace(/^([-*]|\d+\.) /, ''));
        else items[items.length - 1] += ' ' + lignes[i].trim();
        i += 1;
      }
      const balise = ordonnee ? 'ol' : 'ul';
      out.push(`<${balise}>${items.map((x) => `<li>${enLigne(x)}</li>`).join('')}</${balise}>`);
    } else if (l.startsWith('> ')) {
      const cite = [];
      while (i < lignes.length && lignes[i].startsWith('> ')) cite.push(lignes[i++].slice(2));
      out.push(`<blockquote>${enLigne(cite.join(' '))}</blockquote>`);
    } else {
      const p = [];
      while (paragraphe(lignes[i])) p.push(lignes[i++].trim());
      if (!p.length) throw new Error(`Ligne illisible : ${l}`);
      out.push(`<p>${enLigne(p.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}
