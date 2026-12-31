// Schémas du manuel du moteur 2IAM (RJSF-MR-03).
import { Scene } from '../outils/scene.mjs';

export default () => ({
  organes: () => {
    const s = new Scene(627, 196);
    s.zone(0, 0, 627, 88, 'Partie 2IAM', { ton: 'v' });
    s.zone(0, 108, 627, 88, 'Partie générale', { ton: 'b' });
    const l = (prefixe, y, ton, noms) => noms.forEach(([c, n], i) => s.boite(`${prefixe}${i}`, 12 + i * 122, y, 115, 44, c, n, { ton, taille: 'mini', plein: ton === 'v' }));
    l('h', 32, 'v', [['2M6', 'Correspondance'], ['2M7', 'Réconciliation'], ['2M8', 'Cartographie'], ['2M9', 'Protocole'], ['2M10', 'Cohérence']]);
    l('g', 140, 'b', [['2M1', 'Registre'], ['2M2', 'Stockage'], ['2M3', 'Objets'], ['2M4', 'Calculs'], ['2M5', 'Services']]);
    for (let i = 1; i < 5; i += 1) s.fleche(`h${i}`, `g${i}`, { par: 'b h', ton: 'v' });
    return s;
  },
  identifiant: () => {
    const s = new Scene(627, 84);
    [['N3', 'Application', 84, 'b'], ['FRG', 'Forge', 98, 'v'], ['452', 'Numéro 45', 98, 'm'], ['AND', 'Continue', 98, 'n'], ['ACT_CHUB_SIMULER', 'Nom dans le code', 209, 'f']].reduce((x, [a, b, w, ton], i) => { s.boite(`i${i}`, x, 12, w, 60, a, b, { ton }); return x + w + 10; }, 0);
    return s;
  },
  trajet: () => {
    const s = new Scene(627, 176);
    s.boite('ia', 0, 0, 120, 60, 'Une IA', 'Numéro et données', { ton: 'b' });
    s.boite('f', 168, 0, 120, 60, 'Façade', 'Même adresse', { ton: 'o', plein: true });
    s.boite('m', 336, 0, 140, 60, 'Moteur 2IAM', 'Retrouve et contrôle', { ton: 'v', plein: true });
    s.boite('j', 507, 0, 120, 60, 'Son journal', 'Chaque action', { ton: 'v' });
    s.boite('c', 168, 116, 120, 60, 'CHUB', 'Droits et règles', { ton: 'm', plein: true });
    s.boite('b', 336, 116, 140, 60, 'Base du CHUB', '', { ton: 'm', forme: 'base' });
    s.fleche('ia', 'f', { par: 'd g', ton: 'o' });
    s.fleche('f', 'm', { par: 'd0.3 g0.3', ton: 'v' });
    s.fleche('m', 'f', { par: 'g0.75 d0.75', ton: 'o' });
    s.fleche('m', 'j', { par: 'd g', ton: 'v' });
    s.fleche('f', 'c', { par: 'b h', ton: 'm' });
    s.fleche('c', 'b', { par: 'd g', double: true, ton: 'm' });
    return s;
  },
});
