// Schémas du manuel des applications (RJSF-MA-01).
import { Scene } from '../outils/scene.mjs';

export default () => ({
  carte: () => {
    const s = new Scene(627, 236);
    s.zone(0, 0, 300, 236, 'CHUB principal', { ton: 'b', sous: 'la vie et l’argent' });
    s.boite('mpv', 16, 50, 268, 48, 'Mon projet de vie', '91 demandes', { ton: 'b', plein: true });
    s.boite('fam', 16, 112, 268, 48, 'Budget Famille', '72 demandes', { ton: 'v', plein: true });
    s.boite('fin', 16, 174, 268, 48, 'Financement', '12 demandes', { ton: 'g', plein: true });
    s.zone(327, 0, 300, 236, 'Jambe 2', { ton: 'o', sous: 'faire vivre la plateforme' });
    s.boite('prg', 343, 50, 268, 48, 'Pilotage Programme', '63 demandes', { ton: 'o', plein: true });
    s.boite('exp', 343, 112, 268, 48, 'Maintenance, MCO, Supervision', '58 demandes', { ton: 'r', plein: true });
    s.boite('frg', 343, 174, 268, 48, 'Forge Forecast', '24 demandes', { ton: 'n', plein: true });
    return s;
  },
  cycle: () => {
    const s = new Scene(627, 176);
    const l = [['Budget récurrent', 'Ce qui revient', 'b'], ['Mouvements', 'Ce qui arrive', 'b'], ['Clôture', 'Le cycle est figé', 'v'], ['Patrimoine', 'Il reçoit le résultat', 'g']];
    l.forEach(([a, b, ton], i) => { s.boite(`c${i}`, i * 164, 0, 135, 60, a, b, { ton, plein: i === 2 }); if (i) s.fleche(`c${i - 1}`, `c${i}`, { par: 'd g', ton: 'n' }); });
    s.boite('p', 123, 112, 217, 60, 'Projets de la vie', 'Leurs tâches portent les dépenses', { ton: 'o' });
    s.fleche('p', 'c1', { par: 'h b', ton: 'o' });
    return s;
  },
});
