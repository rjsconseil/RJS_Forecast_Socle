// Dessins en perspective isométrique (couvertures et vues éclatées) : des volumes, leurs faces, et du texte posé dessus.
// Repère : x part vers le bas à droite, y vers le bas à gauche, z vers le haut. L'ordre d'appel est l'ordre de peinture.
const C = Math.cos(Math.PI / 6);
const S = 0.5;
const n2 = (v) => Math.round(v * 100) / 100;

export class Iso {
  constructor(largeur, hauteur, { ox = largeur / 2, oy = hauteur / 2, echelle = 1 } = {}) {
    Object.assign(this, { largeur, hauteur, ox, oy, e: echelle, sortie: [] });
  }

  /** Le point de l'écran d'un point de l'espace. */
  p(x, y, z = 0) {
    return [n2(this.ox + (x - y) * C * this.e), n2(this.oy + (x + y) * S * this.e - z * this.e)];
  }

  #poly(points, fond, trait, epais, plus = '') {
    this.sortie.push(`<polygon points="${points.map((q) => q.join(',')).join(' ')}" fill="${fond}" stroke="${trait}" stroke-width="${epais}" stroke-linejoin="round" ${plus}/>`);
  }

  /** Un volume posé en (x, y, z), de taille (dx, dy, dz). `tons` : [dessus, face gauche, face droite, trait]. */
  volume(x, y, z, dx, dy, dz, tons, { epais = 1, opacite = 1 } = {}) {
    const [haut, gauche, droite, trait] = tons;
    const o = opacite < 1 ? `opacity="${opacite}"` : '';
    this.#poly([this.p(x, y + dy, z), this.p(x + dx, y + dy, z), this.p(x + dx, y + dy, z + dz), this.p(x, y + dy, z + dz)], gauche, trait, epais, o);
    this.#poly([this.p(x + dx, y, z), this.p(x + dx, y + dy, z), this.p(x + dx, y + dy, z + dz), this.p(x + dx, y, z + dz)], droite, trait, epais, o);
    this.#poly([this.p(x, y, z + dz), this.p(x + dx, y, z + dz), this.p(x + dx, y + dy, z + dz), this.p(x, y + dy, z + dz)], haut, trait, epais, o);
    return this;
  }

  /** Un cylindre debout, centre du pied en (x, y, z). */
  cylindre(x, y, z, r, dz, [haut, corps, ombre, trait], { epais = 1 } = {}) {
    const [cx, cy] = this.p(x, y, z);
    const [, ty] = this.p(x, y, z + dz);
    const rx = n2(r * 1.2247 * this.e);
    const ry = n2(r * 0.7071 * this.e);
    const id = `cy${this.sortie.length}-${Math.round(cx)}-${Math.round(cy)}`;
    this.sortie.push(`<defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${corps}"/><stop offset="1" stop-color="${ombre}"/></linearGradient></defs>`
      + `<path d="M${cx - rx} ${ty} V${cy} A${rx} ${ry} 0 0 0 ${cx + rx} ${cy} V${ty} Z" fill="url(#${id})" stroke="${trait}" stroke-width="${epais}"/>`
      + `<ellipse cx="${cx}" cy="${ty}" rx="${rx}" ry="${ry}" fill="${haut}" stroke="${trait}" stroke-width="${epais}"/>`);
    return this;
  }

  /** Un texte couché sur une face : 'haut', 'gauche' ou 'droite' ; (x, y, z) est son point d'ancrage. */
  texte(face, x, y, z, contenu, { taille = 11, couleur = '#fff', graisse = 600, ancre = 'middle', police = 'Inter', opacite = 1, espace = 0 } = {}) {
    const [px, py] = this.p(x, y, z);
    const m = face === 'haut' ? [C, S, -C, S] : face === 'gauche' ? [C, S, 0, 1] : face === 'hautd' ? [C, -S, C, S] : [C, -S, 0, 1];
    this.sortie.push(`<text transform="matrix(${m.map(n2).join(' ')} ${px} ${py})" text-anchor="${ancre}" dominant-baseline="central" font-family="${police}, sans-serif" font-size="${taille}" font-weight="${graisse}" fill="${couleur}" ${opacite < 1 ? `opacity="${opacite}"` : ''} ${espace ? `letter-spacing="${espace}"` : ''}>${contenu}</text>`);
    return this;
  }

  /** Une ligne brisée entre des points de l'espace. */
  trait(points, couleur, { epais = 1.2, tirets = '', opacite = 1, rond = false } = {}) {
    const d = points.map((q, i) => `${i ? 'L' : 'M'}${this.p(...q).join(' ')}`).join(' ');
    this.sortie.push(`<path d="${d}" fill="none" stroke="${couleur}" stroke-width="${epais}" ${tirets ? `stroke-dasharray="${tirets}"` : ''} ${opacite < 1 ? `opacity="${opacite}"` : ''} ${rond ? 'stroke-linecap="round" stroke-linejoin="round"' : ''}/>`);
    return this;
  }

  /** Du SVG libre. */
  brut(svg) { this.sortie.push(svg); return this; }

  /** Une légende reliée à un point de l'espace par un filet : (lx, ly) sur l'écran, à droite ou à gauche du trait. */
  legende(point, lx, ly, titre, sous = '', { couleur = '#fff', align = 'gauche', taille = 11, opacite = 0.82 } = {}) {
    const [px, py] = this.p(...point);
    const a = align === 'gauche' ? 'start' : 'end';
    const dx = align === 'gauche' ? 7 : -7;
    this.sortie.push(`<path d="M${px} ${py} L${lx} ${ly}" stroke="${couleur}" stroke-width=".8" opacity=".55" fill="none"/><circle cx="${px}" cy="${py}" r="2.3" fill="${couleur}"/>`
      + `<text x="${lx + dx}" y="${ly}" text-anchor="${a}" dominant-baseline="central" font-family="Inter, sans-serif" font-size="${taille}" font-weight="600" fill="${couleur}">${titre}</text>`
      + (sous ? `<text x="${lx + dx}" y="${ly + taille * 1.35}" text-anchor="${a}" dominant-baseline="central" font-family="Inter, sans-serif" font-size="${taille * 0.86}" font-weight="400" fill="${couleur}" opacity="${opacite}">${sous}</text>` : ''));
    return this;
  }

  html({ style = '' } = {}) {
    return `<svg class="iso" viewBox="0 0 ${this.largeur} ${this.hauteur}" width="${this.largeur}" height="${this.hauteur}" style="display:block;margin:0 auto;${style}">${this.sortie.join('')}</svg>`;
  }
}
