// Schémas du document de méthode et de trajectoire (RJSF-ST-01).
import { Scene } from '../outils/scene.mjs';

export default () => ({
  boucle: () => {
    const s = new Scene(627, 176);
    s.boite('m', 0, 0, 176, 62, 'La méthode', 'GIAM : douze règles', { ton: 'v', plein: true });
    s.boite('p', 226, 0, 176, 62, 'La plateforme', 'Code et base', { ton: 'b', plein: true });
    s.boite('r', 451, 0, 176, 62, 'Le réel', 'Usage, pannes, mesures', { ton: 'g', plein: true });
    s.boite('d', 226, 110, 176, 62, 'La documentation', 'Relue contre le code', { ton: 'o', plein: true });
    s.fleche('m', 'p', { par: 'd g', ton: 'v' });
    s.fleche('p', 'r', { par: 'd g', ton: 'b' });
    s.fleche('p', 'd', { par: 'b h', ton: 'o', double: true });
    s.fleche('r', 'd', { par: 'b d', ton: 'g' });
    s.fleche('d', 'm', { par: 'g b', ton: 'v' });
    return s;
  },
  ordre: () => {
    const s = new Scene(627, 74);
    const l = [['1 Base', 'Mise à niveau sur place', 'm'], ['2 CHUB', 'Charge et bascule', 'o'], ['3 Exploitation', 'Épreuves réelles', 'r'], ['4 Fabrique', 'Forge et 2IAM', 'v']];
    l.forEach(([a, b, ton], i) => { s.boite(`o${i}`, i * 164, 0, 135, 68, a, b, { ton, plein: i === 0 }); if (i) s.fleche(`o${i - 1}`, `o${i}`, { par: 'd g', ton: 'n' }); });
    return s;
  },
});
