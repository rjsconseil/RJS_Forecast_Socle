// Schémas du manuel de CHUB (RJSF-MR-04).
import { Scene } from '../outils/scene.mjs';

export default () => ({
  trajet: () => {
    const s = new Scene(627, 190);
    const l = [['Écran', 'Une intention', 'b', false], ['1 Débit', 'Pas trop vite', 'o', true], ['2 Catalogue', 'Demande connue', 'o', true], ['3 Droits', 'Session et rôle', 'o', true]];
    l.forEach(([a, b, ton, plein], i) => { s.boite(`h${i}`, i * 164, 0, 135, 62, a, b, { ton, plein }); if (i) s.fleche(`h${i - 1}`, `h${i}`, { par: 'd g', ton: 'o' }); });
    const r = [['4 Forme', 'Champs valides', 'o', true], ['5 Clé, révision', 'Ni doublon ni écrasement', 'o', true], ['6 Module', 'Ses règles', 'n', true], ['Base', '', 'm', false]];
    r.forEach(([a, b, ton, plein], i) => { s.boite(`b${i}`, 492 - i * 164, 118, 135, 62, a, b, { ton, plein, ...(i === 3 ? { forme: 'base' } : {}) }); if (i) s.fleche(`b${i - 1}`, `b${i}`, { par: 'g d', ton: i === 3 ? 'm' : 'o' }); });
    s.fleche('h3', 'b0', { par: 'b h', ton: 'o' });
    return s;
  },
  classes: () => {
    const s = new Scene(627, 150);
    s.zone(0, 0, 150, 150, 'Écran', { ton: 'b' });
    s.boite('v', 14, 34, 122, 44, '1 Vue', '', { ton: 'b' });
    s.boite('c', 14, 92, 122, 44, '2 Collecte', '', { ton: 'b' });
    s.zone(230, 0, 170, 150, 'Zone tampon', { ton: 'v' });
    s.boite('p', 244, 34, 142, 44, '4 Pilotage', '', { ton: 'v', plein: true });
    s.boite('x', 244, 92, 142, 44, '3 Contexte', '', { ton: 'v', plein: true });
    s.boite('h', 480, 34, 147, 102, 'CHUB', 'Réponse et demande', { ton: 'o', plein: true });
    s.fleche('p', 'v', { par: 'g d', ton: 'b' });
    s.fleche('c', 'x', { par: 'd g', ton: 'b' });
    s.fleche('h', 'p', { par: 'g0.215 d', ton: 'v' });
    s.fleche('x', 'h', { par: 'd g0.785', ton: 'o' });
    return s;
  },
});
