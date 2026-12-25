// Apparence du site : le style de l'interface et la page d'accueil. Paramètres du grand noyau de portée `profil` :
// l'administration règle la valeur du site (Réglages › Paramètres du site), et chaque profil peut choisir la sienne
// (Mon compte › Mes préférences). Le site les lit au démarrage (GET /api/reglages/apparence).
import { fail } from '../m_erreurs.mjs';
import { toutesLesListes } from './m_listes_systeme.mjs';

/** Styles de l'interface : classique (clair), sombre éditorial, contrasté (textes et traits renforcés), automatique (suit l'appareil). */
export const STYLES = [
  { value: 'classic', label: 'Classique (clair)' },
  { value: 'editorial', label: 'Sombre éditorial' },
  { value: 'contraste', label: 'Contrasté (textes et traits renforcés)' },
  { value: 'auto', label: 'Automatique (clair ou sombre selon l’appareil)' },
];

/** Pages d'accueil possibles : résolues dynamiquement depuis la liste système `navigation.onglets`. */
export function accueilsPossibles() {
  return (toutesLesListes().find((l) => l.key === 'navigation.onglets')?.valeurs ?? [])
    .filter((v) => !v.cle.includes(':'))
    .map((v) => ({ value: v.cle, label: v.libelle }));
}

const choixValide = (fournirChoix, quoi) => (v) => {
  const choix = typeof fournirChoix === 'function' ? fournirChoix() : fournirChoix;
  if (!choix.some((c) => c.value === v)) fail('VALIDATION', `${quoi} : ${choix.map((c) => c.label).join(', ')}.`, { field: 'value' });
};

export const APPARENCE_PARAMETERS = [
  { key: 'apparence.style', field: 'style', type: 'text', default: 'classic', choix: STYLES,
    label: 'Style de l’interface', description: 'Classique (clair), sombre éditorial, contrasté (textes et traits renforcés pour une meilleure lisibilité), ou automatique : clair ou sombre selon le réglage de l’appareil.',
    validate: choixValide(STYLES, 'Style de l’interface') },
  { key: 'apparence.accueil', field: 'accueil', type: 'text', default: 'accueil', choix: accueilsPossibles,
    label: 'Page d’accueil', description: 'La page de l’interface standard ouverte à l’arrivée sur le site (adresse racine).',
    validate: choixValide(accueilsPossibles, 'Page d’accueil') },
];

const resoudreChoix = (c) => (typeof c === 'function' ? c() : c);

export function registerApparence(parameters) {
  for (const { field, choix, ...def } of APPARENCE_PARAMETERS) {
    const liste = resoudreChoix(choix);
    parameters.register({ ...def, module: 'administration', group: 'Apparence', scope: 'profil', choices: liste.map((c) => c.value), choiceLabels: Object.fromEntries(liste.map((c) => [c.value, c.label])) });
  }
}

/** Les choix proposés pour une préférence d'apparence (Mon compte). */
export const choixDApparence = (key) => {
  const p = APPARENCE_PARAMETERS.find((d) => d.key === key);
  return p ? resoudreChoix(p.choix) : null;
};

/** L'apparence lue par le site : celle du profil connecté (ses préférences), sinon celle du site. */
export function apparenceOf(parameters, state, userId = null) {
  return Object.fromEntries(APPARENCE_PARAMETERS.map((d) => [d.field, parameters.effectivePourProfil(state, d.key, userId).value]));
}
