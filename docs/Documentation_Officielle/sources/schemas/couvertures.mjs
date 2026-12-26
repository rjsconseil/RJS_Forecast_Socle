// Le moteur éclaté, vu en perspective : couvertures (fond sombre) et pages de partie (fond clair, une couche mise en avant).
// Le même dessin pour les deux moteurs, à leurs couleurs.
import { Iso } from '../outils/iso.mjs';

/**
 * @param {{ bloc: string[], equipement: string[], enveloppe: string, nomGeneral?: string, legendes?: { titre: string, sous: string }[],
 *   tons: { bloc: string[], equipement: string[], socle: string[] }, clair?: boolean, avant?: string[] | null, echelle?: number }} m
 * `clair` : dessin pour une page claire. `avant` : les couches mises en avant (`socle`, `bloc`, `equipement`, `enveloppe`), les autres en filigrane.
 */
export function moteurEclate({ bloc, equipement, enveloppe, nomGeneral = 'GÉNÉRAL', legendes = [], tons, prises = 6, clair = false, avant = null, echelle = 0.92 }) {
  const L = clair ? 390 : 794;
  const d = new Iso(L, clair ? 400 : 640, { ox: clair ? 138 : 236, oy: clair ? 222 : 346, echelle: clair ? 0.53 : echelle });
  const f = clair ? 0.53 : echelle;
  const vif = (nom) => !avant || avant.includes(nom);
  const fil = clair ? 'rgba(18,35,92,' : 'rgba(255,255,255,';
  const pale = ['rgba(255,255,255,.75)', 'rgba(255,255,255,.55)', 'rgba(255,255,255,.4)', `${fil}.22)`];
  const ton = (nom, t) => (vif(nom) ? t : pale);
  const encre = (nom, o) => (vif(nom) ? `rgba(255,255,255,${o})` : `${fil}.28)`);
  const verre = vif('enveloppe')
    ? clair ? ['rgba(30,64,175,.16)', 'rgba(30,64,175,.30)', 'rgba(30,64,175,.22)', 'rgba(30,64,175,.85)'].map((c) => c.replace('30,64,175', tons.verre ?? '30,64,175')) : ['rgba(255,255,255,.13)', 'rgba(255,255,255,.22)', 'rgba(255,255,255,.10)', 'rgba(255,255,255,.8)']
    : pale;
  const cable = vif('enveloppe') ? (clair ? `rgba(${tons.verre ?? '30,64,175'},.75)` : 'rgba(255,255,255,.62)') : `${fil}.2)`;
  // Le châssis : la base PostgreSQL.
  d.volume(-24, -24, -46, 368, 220, 16, clair && vif('socle') ? ['#c9d4ec', '#a9b9dc', '#94a7d1', '#fff'] : ton('socle', tons.socle), { epais: 1 });
  const g = clair ? 'rgba(18,35,92,.10)' : 'rgba(255,255,255,.16)';
  d.trait([[-24, 40, -30], [344, 40, -30]], g).trait([[-24, 120, -30], [344, 120, -30]], g);
  for (const x of [68, 160, 252]) d.trait([[x, -24, -30], [x, 196, -30]], g);
  // Le bloc : la partie générale.
  const l = 320 / bloc.length;
  bloc.forEach((nom, i) => {
    d.volume(i * l, 0, 24, l, 172, 74, ton('bloc', tons.bloc), { epais: 1 });
    d.texte('gauche', i * l + l / 2, 172, 61, nom, { taille: 20 * f, graisse: 700, couleur: encre('bloc', 0.95) });
  });
  d.texte('droite', 320, 86, 61, nomGeneral, { taille: 14.5 * f, graisse: 600, couleur: encre('bloc', 0.86), espace: 1.4 });
  // L'équipement : la partie orientée prévision.
  const n = equipement.length;
  const pas = 320 / n;
  const large = pas - 14;
  equipement.forEach((nom, i) => {
    const x = i * pas + 7;
    for (const [dx, dy] of [[10, 44], [large - 10, 44], [10, 128], [large - 10, 128]]) d.trait([[x + dx, dy, 98], [x + dx, dy, 142]], `${fil}.34)`, { tirets: '3 3' });
    d.volume(x, 30, 142, large, 112, 52, ton('equipement', tons.equipement), { epais: 1 });
    d.texte('gauche', x + large / 2, 142, 168, nom, { taille: (n > 4 ? 16 : 18) * f, graisse: 700, couleur: encre('equipement', 0.96) });
    const e = ton('equipement', tons.equipement);
    d.cylindre(x + large / 2, 86, 194, 15, 9, vif('equipement') ? [e[3], e[1], e[2], 'rgba(255,255,255,.7)'] : pale);
  });
  // L'enveloppe de câbles : le JavaScript, une plaque de verre et ses fils.
  const zv = 322;
  for (let i = 0; i < prises; i += 1) {
    const x = (320 / prises) * (i + 0.5);
    d.trait([[x, 86, 203], [x, 86, zv]], cable, { epais: 1.3 });
  }
  for (const [x, y] of [[320, 172], [0, 172], [320, 0]]) d.trait([[x, y, 98], [x, y, zv]], cable, { epais: 1.1, opacite: 0.7 });
  d.volume(-8, -8, zv, 336, 188, 9, verre, { epais: 1 });
  d.texte('haut', 160, 86, zv + 9, enveloppe, { taille: 33 * f, graisse: 600, couleur: vif('enveloppe') ? (clair ? `rgb(${tons.verre ?? '30,64,175'})` : '#fff') : `${fil}.3)`, police: 'IBM Plex Mono' });
  const broche = vif('enveloppe') ? (clair ? ['#fff', '#dbe4f7', '#b9c8e8', cable] : ['rgba(255,255,255,.9)', 'rgba(255,255,255,.55)', 'rgba(255,255,255,.3)', 'rgba(255,255,255,.75)']) : pale;
  for (let i = 0; i < prises; i += 1) {
    const x = (320 / prises) * (i + 0.5);
    for (const y of [22, 150]) d.cylindre(x, y, zv + 9, 6, 5, broche);
  }
  const points = [[328, 40, zv + 5], [313, 60, 172], [320, 40, 62], [344, 60, -38]];
  const ys = [66, 214, 350, 462];
  legendes.forEach((x, i) => d.legende(points[i], 552, ys[i], x.titre, x.sous, { taille: 12.6 }));
  return d.html({ style: 'margin:0;' });
}
