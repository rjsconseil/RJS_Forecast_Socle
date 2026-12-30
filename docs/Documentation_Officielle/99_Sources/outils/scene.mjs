// Les schémas : des boîtes posées au pixel près (le navigateur écrit et coupe le texte) et des flèches à angle droit.
// Une scène connaît ses boîtes par leur nom ; une flèche se demande de l'une à l'autre. construire.mjs vérifie ensuite dans
// le navigateur qu'aucun texte ne déborde et qu'aucune flèche ne traverse une boîte.
import { enLigne } from './texte.mjs';

export const TONS = {
  m: { fond: '#eaf1fe', trait: '#94b2f0', encre: '#1e3a8a', fort: '#1e40af' },
  f: { fond: '#e4f4f1', trait: '#84c7be', encre: '#134e4a', fort: '#0f766e' },
  v: { fond: '#f1edfd', trait: '#bda9f2', encre: '#4c1d95', fort: '#5b21b6' },
  p: { fond: '#fdf4dc', trait: '#e0bd62', encre: '#713f12', fort: '#a16207' },
  n: { fond: '#f8fafc', trait: '#cbd5e1', encre: '#0f172a', fort: '#475569' },
  b: { fond: '#ffffff', trait: '#cbd5e1', encre: '#0f172a', fort: '#475569' },
  r: { fond: '#fdecec', trait: '#eaa6a6', encre: '#7f1d1d', fort: '#b91c1c' },
  g: { fond: '#e9f6ec', trait: '#9ccfa6', encre: '#14532d', fort: '#15803d' },
  o: { fond: '#fdeee2', trait: '#eeb287', encre: '#7c2d12', fort: '#c2410c' },
};

let compteur = 0;
const COTE = { h: [0.5, 0], b: [0.5, 1], g: [0, 0.5], d: [1, 0.5] };

export class Scene {
  constructor(largeur, hauteur) {
    this.l = largeur;
    this.h = hauteur;
    this.uid = `s${(compteur += 1)}`;
    this.boites = new Map();
    this.fonds = [];
    this.devant = [];
    this.traits = [];
    this.etiquettes = [];
    this.tonsEmployes = new Set();
    /** Les flèches se tracent à la fin : elles peuvent viser une boîte posée après elles. */
    this.attente = [];
  }

  /** Un cadre qui regroupe des boîtes ; son titre est en haut à gauche (ou `place: 'bas' | 'milieu'`). */
  zone(x, y, l, h, titre = '', { ton = 'n', tirets = false, place = 'haut', fort = false, rayon = 10, sous = '' } = {}) {
    const t = TONS[ton];
    const style = `left:${x}px;top:${y}px;width:${l}px;height:${h}px;border-radius:${rayon}px;background:${fort ? t.fort : t.fond};border:1.2px ${tirets ? 'dashed' : 'solid'} ${fort ? t.fort : t.trait};color:${fort ? '#fff' : t.encre}`;
    this.fonds.push(`<div class="zone z-${place}" style="${style}">${titre ? `<b>${enLigne(titre)}</b>` : ''}${sous ? `<span>${enLigne(sous)}</span>` : ''}</div>`);
    return this;
  }

  /** Une boîte nommée : titre, et une ligne plus petite dessous. `fond` : du texte libre peut s'écrire dessus. */
  boite(nom, x, y, l, h, titre, sous = '', { ton = 'b', forme = 'carte', taille = '', plein = false, align = 'centre', fond = false } = {}) {
    const t = TONS[ton];
    if (nom) this.boites.set(nom, { x, y, l, h });
    const couleurs = plein ? `background:${t.fort};border-color:${t.fort};color:#fff` : `background:${ton === 'b' ? '#fff' : t.fond};border-color:${t.trait};color:${t.encre}`;
    const dessus = forme === 'base'
      ? `<svg class="cyl" viewBox="0 0 ${l} ${h}" width="${l}" height="${h}"><path d="M1 9 C1 -1.5 ${l - 1} -1.5 ${l - 1} 9 V${h - 9} C${l - 1} ${h + 1.5} 1 ${h + 1.5} 1 ${h - 9} Z" fill="${plein ? t.fort : t.fond}" stroke="${plein ? t.fort : t.trait}" stroke-width="1.2"/><path d="M1 9 C1 19.5 ${l - 1} 19.5 ${l - 1} 9" fill="none" stroke="${plein ? '#fff' : t.trait}" stroke-width="1.2" opacity="${plein ? 0.6 : 1}"/></svg>`
      : '';
    this.devant.push(`<div class="boite f-${forme} a-${align} ${taille ? `t-${taille}` : ''}" data-nom="${nom ?? ''}"${fond ? ' data-fond="1"' : ''} style="left:${x}px;top:${y}px;width:${l}px;height:${h}px;${forme === 'base' ? `color:${plein ? '#fff' : t.encre}` : couleurs}">${dessus}<div class="dedans">${titre ? `<b>${enLigne(titre)}</b>` : ''}${sous ? `<span>${enLigne(sous)}</span>` : ''}</div></div>`);
    return this;
  }

  /** Un texte libre. */
  texte(x, y, l, contenu, { taille = 'petit', align = 'gauche', ton = 'n', gras = false, fort = false } = {}) {
    this.devant.push(`<div class="libre t-${taille} a-${align}${gras ? ' gras' : ''}" style="left:${x}px;top:${y}px;width:${l}px;color:${fort ? TONS[ton].fort : TONS[ton].encre}">${enLigne(contenu)}</div>`);
    return this;
  }

  /** Un numéro d'étape. */
  pastille(x, y, n, { ton = 'm' } = {}) {
    this.devant.push(`<div class="pastille" style="left:${x - 9}px;top:${y - 9}px;background:${TONS[ton].fort}">${n}</div>`);
    return this;
  }

  /** Du SVG dessiné à la main, sous les boîtes. */
  brut(svg) { this.traits.push(svg); return this; }
  /** Du SVG dessiné à la main, au-dessus des boîtes. */
  brutDevant(svg) { this.devant.push(`<svg class="sur" viewBox="0 0 ${this.l} ${this.h}" width="${this.l}" height="${this.h}">${svg}</svg>`); return this; }

  #point(nom, cote) {
    const b = this.boites.get(nom);
    if (!b) throw new Error(`Schéma : boîte « ${nom} » inconnue.`);
    const [, c, f] = /^([hbgd])([\d.]+)?$/.exec(cote) ?? [];
    if (!c) throw new Error(`Schéma : côté « ${cote} » illisible.`);
    let [fx, fy] = COTE[c];
    if (f !== undefined) { if (c === 'h' || c === 'b') fx = Number(f); else fy = Number(f); }
    return { x: b.x + b.l * fx, y: b.y + b.h * fy, c };
  }

  /**
   * Une flèche de `de` vers `a`. `par` : côtés de départ et d'arrivée (« d g » : sort à droite, entre à gauche ;
   * « b0.25 h » : sort en bas, au quart). `via` : la coordonnée du tronçon du milieu.
   */
  fleche(de, a, options = {}) {
    this.attente.push(() => this.#flecher(de, a, options));
    return this;
  }

  #flecher(de, a, { par = 'd g', texte = '', ton = 'n', tirets = false, via, double = false, sans = false, place = 0.5, epais = 1.4, dx = 0, dy = 0 }) {
    const [c1, c2] = par.split(' ');
    const p = this.#point(de, c1);
    const q = this.#point(a, c2);
    const horizontal = (c) => c === 'g' || c === 'd';
    let pts;
    if (horizontal(p.c) && horizontal(q.c)) {
      const mx = via ?? (p.x + q.x) / 2;
      pts = Math.abs(p.y - q.y) < 0.6 && via === undefined ? [p, q] : [p, { x: mx, y: p.y }, { x: mx, y: q.y }, q];
    } else if (!horizontal(p.c) && !horizontal(q.c)) {
      const my = via ?? (p.y + q.y) / 2;
      pts = Math.abs(p.x - q.x) < 0.6 && via === undefined ? [p, q] : [p, { x: p.x, y: my }, { x: q.x, y: my }, q];
    } else pts = horizontal(p.c) ? [p, { x: q.x, y: p.y }, q] : [p, { x: p.x, y: q.y }, q];
    this.#tracer(pts, { ton, tirets, double, sans, epais, texte, place, dx, dy, liees: [de, a] });
  }

  /** Une ligne libre par une suite de points [x, y]. */
  ligne(points, { ton = 'n', tirets = false, double = false, sans = true, epais = 1.4, texte = '', place = 0.5, dx = 0, dy = 0 } = {}) {
    this.#tracer(points.map(([x, y]) => ({ x, y })), { ton, tirets, double, sans, epais, texte, place, dx, dy, liees: [] });
    return this;
  }

  #tracer(pts, { ton, tirets, double, sans, epais, texte, place, dx, dy, liees }) {
    this.tonsEmployes.add(ton);
    const R = 6;
    let d = `M${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length - 1; i += 1) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
      const r1 = Math.min(R, Math.hypot(b.x - a.x, b.y - a.y) / 2);
      const r2 = Math.min(R, Math.hypot(c.x - b.x, c.y - b.y) / 2);
      const u = (m, n, r) => { const k = Math.hypot(n.x - m.x, n.y - m.y) || 1; return { x: m.x + ((n.x - m.x) / k) * r, y: m.y + ((n.y - m.y) / k) * r }; };
      const e = u(b, a, r1);
      const s = u(b, c, r2);
      d += ` L${e.x} ${e.y} Q${b.x} ${b.y} ${s.x} ${s.y}`;
    }
    const fin = pts[pts.length - 1];
    d += ` L${fin.x} ${fin.y}`;
    this.traits.push(`<path class="fl" data-liees="${liees.join(' ')}" d="${d}" fill="none" stroke="${TONS[ton].fort}" stroke-width="${epais}" ${tirets ? 'stroke-dasharray="4 3.2"' : ''} ${sans ? '' : `marker-end="url(#${this.uid}-${ton})"`} ${double ? `marker-start="url(#${this.uid}-${ton}-r)"` : ''}/>`);
    if (texte) {
      const long = pts.slice(1).map((q, i) => ({ i, k: Math.hypot(q.x - pts[i].x, q.y - pts[i].y) })).sort((a, b) => b.k - a.k)[0].i;
      const [a, b] = [pts[long], pts[long + 1]];
      this.etiquettes.push(`<div class="etiquette" style="left:${a.x + (b.x - a.x) * place + dx}px;top:${a.y + (b.y - a.y) * place + dy}px;color:${TONS[ton].encre}">${enLigne(texte)}</div>`);
    }
  }

  html() {
    for (const tracer of this.attente.splice(0)) tracer();
    const pointe = (ton) => `<marker id="${this.uid}-${ton}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6.4" markerHeight="6.4" orient="auto"><path d="M0.5 0.6 L7.4 4 L0.5 7.4 Z" fill="${TONS[ton].fort}"/></marker><marker id="${this.uid}-${ton}-r" viewBox="0 0 8 8" refX="1" refY="4" markerWidth="6.4" markerHeight="6.4" orient="auto"><path d="M7.5 0.6 L0.6 4 L7.5 7.4 Z" fill="${TONS[ton].fort}"/></marker>`;
    return `<div class="scene" style="width:${this.l}px;height:${this.h}px">${this.fonds.join('')}<svg class="traits" viewBox="0 0 ${this.l} ${this.h}" width="${this.l}" height="${this.h}"><defs>${[...this.tonsEmployes].map(pointe).join('')}</defs>${this.traits.join('')}</svg>${this.devant.join('')}${this.etiquettes.join('')}</div>`;
  }
}
