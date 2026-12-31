// Schémas du manuel d'installation (RJSF-ME-01).
import { Scene } from '../outils/scene.mjs';

export default () => ({
  parcours: () => {
    const s = new Scene(627, 190);
    const h = [['1 Préparer', 'Node, PostgreSQL', 'b'], ['2 Base', 'Schémas installés', 'm'], ['3 Régler', 'site.env, topologie', 'v'], ['4 Construire', 'Site et manifeste', 'b']];
    h.forEach(([a, b, ton], i) => { s.boite(`h${i}`, i * 164, 0, 135, 62, a, b, { ton }); if (i) s.fleche(`h${i - 1}`, `h${i}`, { par: 'd g', ton: 'n' }); });
    const r = [['5 Démarrer', 'Sous superviseur', 'o'], ['6 Administrer', 'Premier compte', 'o'], ['7 Contrôler', 'deploy:check', 'r'], ['Ouvert', '', 'r']];
    r.forEach(([a, b, ton], i) => { s.boite(`b${i}`, 492 - i * 164, 118, 135, 62, a, b, { ton, ...(i > 1 ? { plein: true } : {}) }); if (i) s.fleche(`b${i - 1}`, `b${i}`, { par: 'g d', ton: 'n' }); });
    s.fleche('h3', 'b0', { par: 'b h', ton: 'n' });
    return s;
  },
  enLigne: () => {
    const s = new Scene(627, 236);
    s.boite('nav', 0, 84, 104, 62, 'Navigateur', '', { ton: 'b' });
    s.boite('px', 148, 84, 112, 62, 'Proxy', 'HTTPS', { ton: 'g' });
    s.zone(296, 0, 331, 236, 'Machine du site, réseau privé', { ton: 'n' });
    s.boite('site', 312, 84, 112, 62, 'Site', ':4300', { ton: 'b', plein: true });
    s.boite('a1', 476, 34, 136, 52, 'Serveur', ':3410', { ton: 'o', plein: true });
    s.boite('a2', 476, 100, 136, 52, 'Autre exemplaire', ':3411', { ton: 'o', tirets: true });
    s.boite('pg', 476, 170, 136, 56, 'PostgreSQL 17', '', { ton: 'm', forme: 'base' });
    s.fleche('nav', 'px', { par: 'd g', ton: 'b' });
    s.fleche('px', 'site', { par: 'd g', ton: 'b' });
    s.fleche('site', 'a1', { par: 'd0.3 g', ton: 'o' });
    s.fleche('site', 'a2', { par: 'd0.6 g', ton: 'o' });
    s.fleche('a2', 'pg', { par: 'b h', ton: 'm' });
    return s;
  },
});
