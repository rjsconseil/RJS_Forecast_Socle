// Les compositions communes aux manuels : la même figure peut servir aux deux moteurs, à leurs noms et à leurs couleurs.
// Chaque fonction reçoit ses textes et rend une scène ; `site.mjs`, `financement.mjs` et `plateforme.mjs` les remplissent.
import { Iso } from '../outils/iso.mjs';
import { Scene, TONS } from '../outils/scene.mjs';

const INTER = 'font-family="Inter, sans-serif"';
const MONO = 'font-family="IBM Plex Mono, monospace"';
export const t = (x, y, s, { taille = 11, gras = 400, ton = '#334155', ancre = 'start', mono = false } = {}) => `<text x="${x}" y="${y}" font-size="${taille}" font-weight="${gras}" fill="${ton}" text-anchor="${ancre}" ${mono ? MONO : INTER}>${s}</text>`;
export { TONS };

/** La grande image : la voiture, son moteur éclaté et le calculateur qui porte la cartographie. */
export function voiture(m) {
  const d = new Iso(627, 486, { ox: 196, oy: 134, echelle: 1 });
  const n = m.bloc.length;
  const c = 180 / n;
  const bleu = m.tonsBloc;
  const violet = m.tonsEquipement;
  const cable = (dd, w = 2.4, o = 1) => d.brut(`<path d="${dd}" fill="none" stroke="${m.cable}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`);
  d.brut(`<path d="M92 380 L20 268 L352 268 L196 380 Z" fill="${m.halo}" opacity=".55"/><path d="M92 380 L20 268 M196 380 L352 268" stroke="${m.trait}" stroke-width="1" stroke-dasharray="3 3" fill="none"/>`);
  m.bloc.forEach((nom, i) => {
    d.volume(i * c, 0, 0, c, 78, 48, bleu, { epais: 1 });
    d.texte('gauche', i * c + c / 2, 78, 24, nom, { taille: 12.5, graisse: 700, couleur: '#fff' });
  });
  const k = m.equipement.length;
  const pas = 180 / k;
  const large = pas - 8;
  m.equipement.forEach((nom, i) => {
    const x = i * pas + 4;
    for (const [dx, dy] of [[5, 66], [large - 5, 66]]) d.trait([[x + dx, dy, 48], [x + dx, dy, 80]], '#a9b7d3', { tirets: '2.5 2.5' });
    d.volume(x, 12, 80, large, 56, 30, violet, { epais: 1 });
    d.texte('gauche', x + large / 2, 68, 95, nom, { taille: k > 4 ? 10 : 11.5, graisse: 700, couleur: '#fff' });
    d.cylindre(x + large / 2, 40, 110, 7.5, 6, ['#fff', '#dfe6f3', '#b9c6de', '#7d8db0'], { epais: 0.9 });
  });
  const [ax, ay] = d.p(180, 60, 30);
  const [bx, by] = d.p(180, 40, 30);
  const [ex, ey] = d.p(180, 20, 30);
  cable(`M${bx} ${by} C${bx + 40} ${by - 6} 392 168 424 98`);
  cable(`M${ax} ${ay} C${ax + 34} ${ay + 10} 392 252 372 300 C352 344 300 352 262 358`);
  cable(`M${ex} ${ey} C${ex + 30} ${ey - 6} 384 236 366 292 C344 338 296 346 262 352`, 1.6, 0.7);
  for (const [px, py] of [[ax, ay], [bx, by], [ex, ey]]) d.brut(`<circle cx="${px}" cy="${py}" r="3.4" fill="#fff" stroke="${m.cable}" stroke-width="1.6"/>`);
  const g = new Iso(0, 0, { ox: 462, oy: 52, echelle: 0.88 });
  g.volume(0, 0, 0, 74, 52, 13, ['#fbe3a4', '#e2b54b', '#cf9f33', '#fff3d1'], { epais: 1 });
  g.volume(20, 14, 13, 30, 22, 4, ['#8a5a06', '#6d4604', '#5c3b03', '#c99a3f'], { epais: 0.8 });
  for (let i = 0; i < 4; i += 1) g.trait([[24 + i * 7.5, 14, 13], [24 + i * 7.5, 5, 13]], '#8a5a06', { epais: 1.4 }).trait([[24 + i * 7.5, 36, 13], [24 + i * 7.5, 45, 13]], '#8a5a06', { epais: 1.4 });
  d.brut(g.sortie.join(''));
  d.brut(t(530, 74, 'Le calculateur', { gras: 600, taille: 11.5, ton: '#713f12' }) + t(530, 87, m.calculateur, { taille: 9.6, ton: '#8a5a06' }));
  const haut = 137;
  const saut = 26;
  m.programme.forEach(([nom, sens], i) => {
    const y = haut + i * saut;
    d.brut(`<circle cx="440" cy="${y - 3.4}" r="2.6" fill="#cf9f33"/>${t(449, y, nom, { mono: true, taille: 9.8, gras: 500, ton: '#713f12' })}${t(449, y + 11.6, sens, { taille: 9.4, ton: '#5b6779' })}`);
  });
  d.brut(`<path d="M440 ${haut - 16} V${haut - 4 + (m.programme.length - 1) * saut}" stroke="#e0bd62" stroke-width="1"/>`);
  const leg = (x, y, titre, sous, [px, py], ton) => d.brut(`<path d="M${x + 4} ${y + 5} L${px} ${py}" stroke="${ton}" stroke-width=".9" opacity=".7"/><circle cx="${px}" cy="${py}" r="2" fill="${ton}"/>${t(x, y, titre, { gras: 600, taille: 11.5, ton, ancre: 'end' })}${t(x, y + 13, sous, { taille: 9.6, ton: '#5b6779', ancre: 'end' })}`);
  leg(112, 66, m.nomEquipement, 'l’équipement', d.p(4, 68, 96), violet[2]);
  leg(112, 156, m.nomBloc, 'le bloc', d.p(0, 78, 28), bleu[2]);
  const [sx, sy] = d.p((k - 1) * pas + 4 + large / 2, 40, 116);
  d.brut(`<path d="M${sx + 6} ${sy - 3} L322 34" stroke="#64748b" stroke-width=".9"/>${t(326, 27, m.nomPrises, { gras: 600, taille: 10.6, ton: '#334155', mono: true })}${t(326, 40, 'les emplacements', { taille: 9.6, ton: '#5b6779' })}`);
  d.brut(`<g transform="translate(0 58)">
    <ellipse cx="312" cy="407" rx="282" ry="8" fill="#e8edf6"/>
    <path d="M44 368 C39 346 44 327 60 319 C92 306 142 298 206 293 C240 268 276 250 324 247 C378 244 432 251 472 277 C504 284 546 289 567 301 C581 311 585 342 580 368 L517 368 A39 39 0 0 0 439 368 L189 368 A39 39 0 0 0 111 368 Z" fill="#f7f9fd" stroke="#8fa2c9" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M224 292 C251 272 284 258 322 256 L322 292 Z M333 256 C376 254 419 260 451 281 L457 292 L333 292 Z" fill="#dfe8f8" stroke="#8fa2c9" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M327 298 V362 M206 293 L200 366 M466 296 L470 340" stroke="#c4d0e6" stroke-width="1.1" fill="none"/>
    <path d="M343 312 h16" stroke="#8fa2c9" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M47 334 C56 330 66 329 74 330 L70 341 C62 343 53 343 46 342 Z" fill="#fff6da" stroke="#e0bd62" stroke-width="1"/>
    <path d="M578 322 L562 320 L563 336 L581 337 Z" fill="#fbdcdc" stroke="#eaa6a6" stroke-width="1"/>
    <path d="M86 322 C120 312 160 306 198 303 L195 360 L190 360 A39 39 0 0 0 110 360 L86 360 Z" fill="#fff" stroke="${m.trait}" stroke-width="1.2" stroke-dasharray="3.5 2.6"/>
    <g>${m.bloc.map((_, i) => `<rect x="${101 + i * 13.4}" y="333" width="12.6" height="17" rx="1.5" fill="${bleu[1]}"/>`).join('')}${m.equipement.map((_, i) => `<rect x="${102 + i * (66 / k)}" y="322" width="${66 / k - 2.4}" height="8.6" rx="1.4" fill="${violet[1]}"/>`).join('')}</g>
    <rect x="177" y="313" width="14" height="10" rx="1.6" fill="#e2b54b" stroke="#8a5a06" stroke-width=".7"/>
    <path d="M169 341 C188 341 196 324 214 316 C224 311 234 305 243 300" fill="none" stroke="${m.cable}" stroke-width="2"/>
    <path d="M184 323 V333 H169" fill="none" stroke="#cf9f33" stroke-width="1.3"/>
    <rect x="240" y="286" width="24" height="15" rx="2.4" fill="#1e293b" transform="rotate(-14 252 293)"/><path d="M245 296 l5 -4 l4 2 l6 -6" stroke="#8fd3a5" stroke-width="1.4" fill="none"/>
    <circle cx="296" cy="277" r="8.5" fill="#cfd9ec" stroke="#8fa2c9" stroke-width="1.1"/><path d="M283 312 C283 296 288 288 296 288 C304 288 311 296 312 312" fill="#cfd9ec" stroke="#8fa2c9" stroke-width="1.1"/><path d="M288 298 C278 300 270 300 262 303" stroke="#8fa2c9" stroke-width="3" stroke-linecap="round" fill="none"/>
    ${[150, 478].map((x) => `<circle cx="${x}" cy="372" r="33" fill="#334155"/><circle cx="${x}" cy="372" r="21" fill="#e2e8f0"/><circle cx="${x}" cy="372" r="5" fill="#64748b"/>${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M${x} 372 L${x + 19 * Math.cos((a * Math.PI) / 180)} ${372 + 19 * Math.sin((a * Math.PI) / 180)}" stroke="#94a3b8" stroke-width="2.4"/>`).join('')}`).join('')}
  </g>`);
  const lv = (x, y, titre, sous, px, py, ancre = 'start') => d.brut(`<path d="M${px} ${py} L${x + (ancre === 'start' ? -4 : 4)} ${y - 4}" stroke="#94a3b8" stroke-width=".9"/><circle cx="${px}" cy="${py}" r="1.8" fill="#64748b"/>${t(x, y, titre, { gras: 600, taille: 10.6, ton: '#334155', ancre })}${t(x, y + 12.5, sous, { taille: 9.4, ton: '#5b6779', ancre })}`);
  lv(396, 292, m.nomEnveloppe, 'les câbles', 374, 294);
  lv(300, 398, 'Les écrans', 'le tableau de bord', 258, 359);
  return d.html();
}

/** Deux moteurs identiques, deux cartographies : la même mesure, deux conduites. */
export function deuxCartographies({ ton, piece, cas }) {
  const s = new Scene(627, 214);
  cas.forEach((c, i) => {
    const x = i * 327;
    s.zone(x, 0, 299, 214, c.titre, { ton: 'n' });
    s.boite(`c${i}`, x + 14, 34, 128, 58, c.programme[0], c.programme[1], { ton: 'p' });
    s.boite(`b${i}`, x + 14, 130, 128, 62, piece, 'la même mécanique', { ton, plein: true });
    s.boite(`d${i}`, x + 180, 34, 106, 58, c.mesure[0], c.mesure[1], { ton: 'b' });
    s.boite(`v${i}`, x + 180, 130, 106, 62, c.verdict[0], c.verdict[1], { ton: c.verdict[2] });
    s.fleche(`c${i}`, `b${i}`, { par: 'b h', ton: 'p' });
    s.fleche(`b${i}`, `v${i}`, { par: 'd0.62 g0.62', ton });
    s.fleche(`d${i}`, `b${i}`, { par: 'g d0.25', ton: 'n', via: x + 161 });
  });
  return s;
}

/** Des colonnes de cartes, chacune sous un titre et une question. */
export function colonnes({ cols, haut = 58, carte = 34, ecart = 6, pied = 0, l = 627 }) {
  const n = Math.max(...cols.map((c) => c.items.length));
  const H = haut + n * (carte + ecart) + 8 + pied;
  const s = new Scene(l, H);
  const large = (l - (cols.length - 1) * 14) / cols.length;
  cols.forEach((c, i) => {
    const x = i * (large + 14);
    s.zone(x, 0, large, H, c.titre, { ton: c.ton, sous: c.sous });
    c.items.forEach(([a, b, o = {}], k) => s.boite(`${i}-${k}`, x + 9, haut + k * (carte + ecart), large - 18, carte, a, b, { ton: 'b', align: 'gauche', taille: 'mini', ...o }));
  });
  return s;
}

/** Un nom de pièce démonté : chaque morceau et ce qu'il dit. */
export function anatomie(exemples) {
  const H = exemples.length * 104 - 14;
  const s = new Scene(627, H);
  exemples.forEach((ex, i) => {
    const y = i * 104;
    let x = 0;
    const larg = ex.map((p) => p.l);
    const total = larg.reduce((a, b) => a + b, 0) + (ex.length - 1) * 5;
    x = (627 - total) / 2;
    ex.forEach((p) => {
      s.brut(`<rect x="${x}" y="${y}" width="${p.l}" height="34" rx="5" fill="${TONS[p.ton].fond}" stroke="${TONS[p.ton].trait}" stroke-width="1.2"/>${t(x + p.l / 2, y + 22.5, p.texte, { mono: true, gras: 600, taille: 15.5, ton: TONS[p.ton].fort, ancre: 'middle' })}<path d="M${x + p.l / 2} ${y + 34} V${y + 44}" stroke="${TONS[p.ton].fort}" stroke-width="1.1"/>`);
      s.texte(x + p.l / 2 - (p.note ?? p.l) / 2, y + 47, p.note ?? p.l, p.sens, { align: 'centre', ton: p.ton });
      x += p.l + 5;
    });
  });
  return s;
}

/** La carte des organes : une carte par organe, et où il vit. */
export function organes({ cartes, parties, tags }) {
  const h = 60;
  const lignes = Math.ceil(cartes.length / 2);
  const s = new Scene(627, lignes * (h + 8) + 26);
  parties.forEach((p, i) => s.zone(i * 317, 0, 310, lignes * (h + 8) + 26, p.titre, { ton: p.ton }));
  cartes.forEach((c, i) => {
    const col = c.col ?? (i < lignes ? 0 : 1);
    const rang = c.rang ?? (i < lignes ? i : i - lignes);
    const x = col * 317 + 9;
    const y = 27 + rang * (h + 8);
    const ton = parties[col].ton;
    s.zone(x, y, 292, h, '', { ton: 'b', rayon: 7 });
    s.boite(null, x + 7, y + 11, 38, 38, c.code, '', { ton, plein: true });
    s.texte(x + 53, y + 7, 178, c.titre, { taille: 'moyen', gras: true, ton });
    s.texte(x + 53, y + 23, 178, c.sens, { taille: 'mini' });
    tags.forEach((nom, k) => s.boite(null, x + 238, y + 10 + k * 22, 47, 18, nom, '', { ton: c.vit[k] ? ton : 'n', forme: 'tag', taille: 'mini' }));
    tags.forEach((nom, k) => { if (!c.vit[k]) s.brutDevant(`<path d="M${x + 243} ${y + 19 + k * 22} h37" stroke="#94a3b8" stroke-width="1"/>`); });
  });
  return s;
}

/** Une suite d'étapes numérotées, en lacet : la ligne suivante repart dans l'autre sens. */
export function chaine({ etapes, parLigne = 4, h = 62, ecart = 22, saut = 30, ton = 'm', l = 627 }) {
  const lignes = Math.ceil(etapes.length / parLigne);
  const s = new Scene(l, lignes * h + (lignes - 1) * saut + 9);
  const large = (l - (parLigne - 1) * ecart) / parLigne;
  etapes.forEach((e, i) => {
    const r = Math.floor(i / parLigne);
    const k = i % parLigne;
    const col = r % 2 ? parLigne - 1 - k : k;
    const x = col * (large + ecart);
    const y = 9 + r * (h + saut);
    s.boite(`e${i}`, x, y, large, h, e.t, e.s ?? '', { ton: e.ton ?? 'b', plein: e.plein });
    s.pastille(x + 13, y, i + 1, { ton });
    if (i) {
      const memeLigne = Math.floor((i - 1) / parLigne) === r;
      s.fleche(`e${i - 1}`, `e${i}`, { par: memeLigne ? (r % 2 ? 'g d' : 'd g') : 'b h', ton });
    }
  });
  return s;
}

/**
 * Un échange dans le temps : des acteurs en colonnes, des messages de haut en bas.
 * message : { de, a, texte, retour } ; travail sur place : { chez, t, s, h, ton }.
 */
export function sequence({ acteurs, messages, pas = 31, l = 627, numeros = true }) {
  const n = acteurs.length;
  const large = Math.min(128, l / n - 12);
  const cx = (i) => (l / n) * (i + 0.5);
  const hauteur = messages.reduce((y, m) => y + (m.chez !== undefined ? (m.h ?? 34) + 12 : pas), 58);
  const s = new Scene(l, hauteur + 4);
  acteurs.forEach((a, i) => {
    s.brut(`<path d="M${cx(i)} 38 V${hauteur}" stroke="${TONS[a.ton].trait}" stroke-width="1.2" stroke-dasharray="3 3"/>`);
    s.boite(`a${i}`, cx(i) - large / 2, 0, large, 38, a.nom, a.sous ?? '', { ton: a.ton, plein: a.plein });
  });
  let y = 62;
  let num = 0;
  for (const m of messages) {
    if (m.chez !== undefined) {
      const h = m.h ?? 34;
      const w = m.l ?? Math.min(170, (l / n) * 1.25);
      const x = Math.max(2, Math.min(l - w - 2, cx(m.chez) - w / 2 + (m.dx ?? 0)));
      s.boite(`t${y}`, x, y - 8, w, h, m.t, m.s ?? '', { ton: m.ton ?? acteurs[m.chez].ton, taille: 'mini' });
      if (numeros && !m.muet) { num += 1; s.pastille(x, y - 8, num, { ton: acteurs[m.chez].ton === 'b' || acteurs[m.chez].ton === 'n' ? 'n' : acteurs[m.chez].ton }); }
      y += h + 12;
      continue;
    }
    const [x1, x2] = [cx(m.de), cx(m.a)];
    const sens = Math.sign(x2 - x1);
    const decale = numeros && !m.retour ? 9 : 0;
    s.ligne([[x1 + sens * decale, y + 8], [x2, y + 8]], { ton: m.ton ?? (m.retour ? 'n' : acteurs[m.de].ton === 'b' ? 'n' : acteurs[m.de].ton), tirets: m.retour, sans: false, texte: m.texte, dy: -8.5, dx: sens * decale * 0.5 });
    if (numeros && !m.retour) { num += 1; s.pastille(x1, y + 8, num, { ton: acteurs[m.de].ton === 'b' ? 'n' : acteurs[m.de].ton }); }
    y += pas;
  }
  return s;
}

/** Une machine à états : des états posés, des passages permis. */
export function machine({ l = 627, h, etats, passages, notes = [] }) {
  const s = new Scene(l, h);
  for (const e of etats) s.boite(e.nom, e.x, e.y, e.l ?? 118, e.h ?? 38, e.t, e.s ?? '', { ton: e.ton ?? 'm', forme: 'pilule', plein: e.plein });
  for (const p of passages) s.fleche(p[0], p[1], { ton: 'n', ...p[2] });
  for (const n of notes) s.texte(...n);
  return s;
}

/** Une décision de haut en bas : à chaque marche, on répond ou on descend. */
export function marches({ niveaux, sortie, h = 58, saut = 26, l = 627, larg = 292 }) {
  const s = new Scene(l, niveaux.length * h + (niveaux.length - 1) * saut);
  niveaux.forEach((n, i) => {
    const y = i * (h + saut);
    s.boite(`n${i}`, 0, y, larg, h, n.t, n.s, { ton: n.ton, align: 'gauche', plein: n.plein });
    s.boite(`r${i}`, l - 196, y + 7, 196, h - 14, n.r, n.rs ?? '', { ton: n.rton ?? 'g' });
    s.fleche(`n${i}`, `r${i}`, { par: 'd g', ton: 'g', texte: n.oui });
    if (i) s.fleche(`n${i - 1}`, `n${i}`, { par: 'b0.3 h0.3', ton: 'n', texte: niveaux[i - 1].non, dx: 0 });
  });
  if (sortie) s.texte(0, niveaux.length * h + (niveaux.length - 1) * saut + 8, l, sortie);
  return s;
}

/**
 * Une frise : un axe, des repères au-dessus ou au-dessous, des bandes. Les positions sont en pixels.
 * points : { x, t, s, ton, plein, bas, creux } ; bandes : { x1, x2, y, h, t, s, ton, fort }.
 */
export function frise({ l = 627, h, axe, points = [], bandes = [], fleche = true, l1 = 0, l2 = l }) {
  const s = new Scene(l, h);
  for (const b of bandes) s.zone(b.x1, b.y, b.x2 - b.x1, b.h, b.t, { ton: b.ton ?? 'm', sous: b.s, fort: b.fort, rayon: b.rayon ?? 6, place: b.place ?? 'milieu', tirets: b.tirets });
  s.brut(`<path d="M${l1} ${axe} H${l2 - (fleche ? 7 : 0)}" stroke="#64748b" stroke-width="1.4"/>${fleche ? `<path d="M${l2 - 8} ${axe - 4} L${l2} ${axe} L${l2 - 8} ${axe + 4} Z" fill="#64748b"/>` : ''}`);
  for (const p of points) {
    const c = TONS[p.ton ?? 'm'];
    s.brut(`<circle cx="${p.x}" cy="${axe}" r="${p.r ?? 5.5}" fill="${p.creux ? '#fff' : c.fort}" stroke="${c.fort}" stroke-width="1.6" ${p.tirets ? 'stroke-dasharray="2.4 2"' : ''}/>`);
    const w = p.l ?? 74;
    const haut = p.bas ? axe + 11 : axe - (p.s ? 37 : 25) - (p.dy ?? 0);
    s.texte(p.x - w / 2, haut, w, `**${p.t}**`, { align: 'centre', ton: p.ton ?? 'm' });
    if (p.s) s.texte(p.x - w / 2, haut + 13.5, w, p.s, { align: 'centre', taille: 'mini' });
  }
  return s;
}

/** Une grandeur sur une barre : des parts qui se suivent, et des repères. */
export function barre({ l = 627, h, y = 34, haut = 34, max, parts, reperes = [], x0 = 0, larg = 627 }) {
  const s = new Scene(l, h);
  const px = (v) => x0 + (v / max) * larg;
  let cumul = 0;
  for (const p of parts) {
    const a = px(cumul);
    const b = px(cumul + p.v);
    const c = TONS[p.ton];
    s.brut(`<rect x="${a}" y="${y}" width="${b - a}" height="${haut}" fill="${p.plein ? c.fort : c.fond}" stroke="${c.trait}" stroke-width="1.2" ${p.tirets ? 'stroke-dasharray="4 3"' : ''}/>`);
    s.texte(a + 4, y + haut / 2 - 13, b - a - 8, `**${p.t}**`, { align: 'centre', ton: p.ton, taille: 'petit' });
    if (p.s) s.texte(a + 4, y + haut / 2 + 1, b - a - 8, p.s, { align: 'centre', ton: p.ton, taille: 'mini' });
    cumul += p.v;
  }
  for (const r of reperes) {
    const x = px(r.v);
    const c = TONS[r.ton ?? 'n'];
    s.brut(`<path d="M${x} ${r.bas ? y + haut : y - 8} V${r.bas ? y + haut + 8 : y + haut}" stroke="${c.fort}" stroke-width="1.6" ${r.tirets ? 'stroke-dasharray="3 2.4"' : ''}/>`);
    const w = r.l ?? 110;
    const xt = Math.max(0, Math.min(l - w, x - w / 2 + (r.dx ?? 0)));
    s.texte(xt, r.bas ? y + haut + 11 : y - 34, w, `**${r.t}**`, { align: r.align ?? 'centre', ton: r.ton ?? 'n' });
    if (r.s) s.texte(xt, r.bas ? y + haut + 24 : y - 21, w, r.s, { align: r.align ?? 'centre', taille: 'mini' });
  }
  return s;
}

/** Une décision en arbre : des questions en colonne, une réponse à droite pour chaque « oui ». */
export function questions({ l = 627, items, fin, h = 46, saut = 26, larg = 250, rep = 236 }) {
  const s = new Scene(l, items.length * (h + saut) + h);
  items.forEach((q, i) => {
    const y = i * (h + saut);
    s.boite(`q${i}`, 0, y, larg, h, q.q, q.s ?? '', { ton: q.ton ?? 'n' });
    s.boite(`r${i}`, l - rep, y, rep, h, q.r, q.rs ?? '', { ton: q.rton ?? 'm' });
    s.fleche(`q${i}`, `r${i}`, { par: 'd g', ton: q.rton ?? 'm', texte: q.oui ?? 'oui' });
    if (i) s.fleche(`q${i - 1}`, `q${i}`, { par: 'b h', texte: items[i - 1].non ?? 'non' });
  });
  const y = items.length * (h + saut);
  s.boite('fin', 0, y, larg, h, fin.t, fin.s ?? '', { ton: fin.ton ?? 'g' });
  s.fleche(`q${items.length - 1}`, 'fin', { par: 'b h', texte: items[items.length - 1].non ?? 'non' });
  return s;
}
