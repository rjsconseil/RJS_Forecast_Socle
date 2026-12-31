// Schémas de l'architecture multi-CHUB (RJSF-DA-02).
import { Scene } from '../outils/scene.mjs';

export default () => ({
  ensemble: () => {
    const s = new Scene(627, 330);
    s.boite('fac', 114, 0, 399, 44, 'Façade', 'Une adresse pour tous', { ton: 'o', plein: true });
    const chub = (n, x, nom, lot) => {
      s.zone(x, 84, 130, 150, nom, { ton: 'm' });
      s.boite(`${n}a`, x + 10, 114, 110, 32, lot, '', { ton: 'v', plein: true, taille: 'mini' });
      s.boite(`${n}b`, x + 10, 152, 110, 32, 'Services, moteur', '', { ton: 'b', taille: 'mini' });
      s.boite(`${n}c`, x + 10, 190, 110, 32, 'Financement', '', { ton: 'f', taille: 'mini' });
      s.boite(`${n}d`, x + 10, 270, 110, 54, 'Ses données', '', { ton: 'm', forme: 'base' });
      s.fleche(`${n}c`, `${n}d`, { par: 'b h', double: true, ton: 'm' });
    };
    chub('p', 0, 'Principal', 'Vie, Famille…');
    chub('r', 144, 'retail', 'Famille');
    chub('n', 288, 'Un autre', 'Son lot');
    s.zone(446, 84, 181, 150, 'Communs', { ton: 'n', tirets: true });
    s.boite('j2', 458, 114, 157, 48, 'Jambe 2', 'Programme, Exploitation, Forge', { ton: 'n', taille: 'mini' });
    s.boite('ia', 458, 174, 157, 48, 'Moteur 2IAM', 'Un seul pour tous', { ton: 'v', taille: 'mini' });
    s.boite('cd', 458, 270, 157, 54, 'Leurs schémas', '', { ton: 'n', forme: 'base' });
    s.fleche('ia', 'cd', { par: 'b h', double: true, ton: 'n' });
    s.fleche('fac', 'pa', { par: 'b0.05 h', ton: 'o', via: 64 });
    s.fleche('fac', 'ra', { par: 'b0.24 h', ton: 'o', via: 64 });
    s.fleche('fac', 'na', { par: 'b0.6 h', ton: 'o', via: 64 });
    s.fleche('fac', 'j2', { par: 'b0.95 h', ton: 'o', via: 64 });
    return s;
  },
  'pile-d-un-chub': () => {
    const s = new Scene(627, 254);
    const r = [['Lot d’applications (N3)', 'Le seul étage qui varie', 'v'], ['Services et noyau (N0 à N2)', 'Budget, patrimoine, cycle, projets, comptes', 'n'], ['Moteur du site', 'Calcule, écrit, lit', 'm'], ['Moteur de Financement', 'Une copie propre à ce CHUB', 'f']];
    r.forEach(([t, u, ton], i) => { s.boite(`p${i}`, 0, i * 52, 400, 40, t, u, { ton, plein: i === 0 }); if (i) s.fleche(`p${i - 1}`, `p${i}`, { par: 'b h', ton }); });
    s.boite('bd', 0, 208, 400, 46, 'Comptes et données', '', { ton: 'm', forme: 'base' });
    s.fleche('p3', 'bd', { par: 'b h', double: true, ton: 'm' });
    s.zone(424, 0, 203, 92, 'Choisi par la fiche', { ton: 'v', tirets: true, sous: '`applications` : la liste, ou toutes si le champ manque' });
    s.zone(424, 104, 203, 150, 'Identique partout', { ton: 'n', tirets: true, sous: 'Même code dans tous les CHUB. Une réplique est une seconde copie de la pile sur la même base.' });
    return s;
  },
  aiguillage: () => {
    const s = new Scene(627, 176);
    s.boite('d', 0, 58, 92, 60, 'Demande', '', { ton: 'b' });
    s.boite('q1', 122, 38, 140, 100, 'Quel CHUB ?', 'Adresse, en-tête, porte, sinon principal', { ton: 'o', plein: true });
    s.boite('q2', 292, 38, 140, 100, 'Quel service ?', 'Adresse, puis nom de la demande', { ton: 'o', plein: true });
    s.boite('s1', 476, 0, 151, 48, 'CHUB', 'La réplique de la session', { ton: 'm', taille: 'mini' });
    s.boite('s2', 476, 64, 151, 48, 'Jambe 2', 'Unique', { ton: 'n', taille: 'mini' });
    s.boite('s3', 476, 128, 151, 48, 'Moteur', '2IAM, ou Financement du CHUB', { ton: 'f', taille: 'mini' });
    s.fleche('d', 'q1', { par: 'd g', ton: 'o' });
    s.fleche('q1', 'q2', { par: 'd g', ton: 'o' });
    s.fleche('q2', 's1', { par: 'd0.3 g', ton: 'm' });
    s.fleche('q2', 's2', { par: 'd g', ton: 'n' });
    s.fleche('q2', 's3', { par: 'd0.7 g', ton: 'f' });
    return s;
  },
  annuaire: () => {
    const s = new Scene(627, 150);
    s.boite('p', 0, 30, 130, 76, 'Une personne', 'Connectée à un CHUB', { ton: 'b' });
    s.boite('j', 212, 30, 160, 76, 'Jambe 2', 'Garde la réponse 30 s', { ton: 'n', plein: true });
    s.boite('c', 486, 30, 141, 76, 'Annuaire du CHUB', 'Vérifie la signature', { ton: 'm', plein: true });
    s.fleche('p', 'j', { par: 'd g', ton: 'n', texte: 'écran', dy: -10 });
    s.fleche('j', 'c', { par: 'd0.3 g0.3', ton: 'm', texte: 'qui est-ce ?', dy: -10 });
    s.fleche('c', 'j', { par: 'g0.75 d0.75', ton: 'm', texte: 'nom, rôle', dy: 11 });
    s.texte(0, 124, 627, 'La question est signée et datée. Elle ne passe jamais par la façade.', { align: 'centre' });
    return s;
  },
  rangements: () => {
    const s = new Scene(627, 178);
    const z = (x, t) => s.zone(x, 0, 197, 178, t, { ton: 'n' });
    z(0, 'Un schéma par CHUB');
    s.boite('a', 20, 40, 157, 120, 'Une base', '`public` · `chub_a` · `chub_b`', { ton: 'm', forme: 'base' });
    z(215, 'Une base par CHUB');
    s.zone(227, 34, 173, 132, 'Un serveur', { ton: 'b', tirets: true });
    s.boite('b1', 237, 66, 72, 88, 'Base A', '', { ton: 'm', forme: 'base', taille: 'mini' });
    s.boite('b2', 318, 66, 72, 88, 'Base B', '', { ton: 'f', forme: 'base', taille: 'mini' });
    z(430, 'Un serveur par CHUB');
    s.zone(440, 34, 84, 132, 'Serveur', { ton: 'b', tirets: true });
    s.zone(533, 34, 84, 132, 'Serveur', { ton: 'b', tirets: true });
    s.boite('c1', 447, 66, 70, 88, 'Base A', '', { ton: 'm', forme: 'base', taille: 'mini' });
    s.boite('c2', 540, 66, 70, 88, 'Base B', '', { ton: 'f', forme: 'base', taille: 'mini' });
    return s;
  },
});
