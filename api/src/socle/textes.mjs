// Textes de l'interface (Réglages › Vocabulaire › Textes de l'interface) : les phrases que le serveur écrit pour les
// écrans (explications de la météo, aides des signaux…) se déclarent ici une fois, par une clé, et se règlent depuis
// Réglages, avec le même vocabulaire que le reste du site. Une phrase peut porter des valeurs entre accolades
// (`{montant}`) : le code les remplit ; un texte réglé ne peut employer que les valeurs de son texte d'origine.
// Table vivante, comme les listes système : alignée sur le réglage à chaque lecture de l'état.
import { fail } from './errors.mjs';

export const TEXTES_PARAMETER = 'vocabulaire.textes';

/** Familles des textes, dans l'ordre de la page. */
export const FAMILLES_DE_TEXTES = ['Météo : règle du temps', 'Météo : projet de vie', 'Météo : patrimoine', 'Météo : projets de la vie'];

const t = (famille, cle, texte) => ({ cle, famille, texte });

export const TEXTES_ORIGINE = [
  t(FAMILLES_DE_TEXTES[0], 'meteo.regle.eclaircies', 'Aucune alerte, mais au moins un signal à surveiller ou à renseigner.'),
  t(FAMILLES_DE_TEXTES[0], 'meteo.regle.soleil', 'Tous les signaux sont en règle.'),
  t(FAMILLES_DE_TEXTES[1], 'meteo.cycle.etat', '{cycle} : {recu} reçus, {depense} dépensés.'),
  t(FAMILLES_DE_TEXTES[1], 'meteo.plafond.marge', 'Plafond {plafond} · marge {marge}.'),
  t(FAMILLES_DE_TEXTES[1], 'meteo.plafond.sans', 'Dans le cadre fixé.'),
  t(FAMILLES_DE_TEXTES[1], 'meteo.resultats.moyen', 'Résultat moyen {montant} par cycle clos.'),
  t(FAMILLES_DE_TEXTES[1], 'meteo.resultats.aucun', 'Aucun cycle clos pour l’instant.'),
  t(FAMILLES_DE_TEXTES[1], 'meteo.echeances.aucune', 'Aucun règlement en retard ni attendu cette semaine.'),
  t(FAMILLES_DE_TEXTES[1], 'meteo.cycle.cloture', 'Le résultat rejoindra le patrimoine à la clôture.'),
  t(FAMILLES_DE_TEXTES[2], 'meteo.patrimoine.stock', 'Stock initial + résultats déjà capitalisés + gains directs − dépenses directes validées. Le cycle ouvert n’est pas encore capitalisé.'),
  t(FAMILLES_DE_TEXTES[2], 'meteo.patrimoine.mouvements', '{aRecevoir} à recevoir ; stock après ces mouvements : {apres}. Aucun résultat de cycle futur n’est ajouté ici.'),
  t(FAMILLES_DE_TEXTES[2], 'meteo.cap.aFixer', 'Fixez le stock que vous souhaitez construire.'),
  t(FAMILLES_DE_TEXTES[2], 'meteo.cap.stockInconnu', 'Renseignez le stock pour mesurer la progression.'),
  t(FAMILLES_DE_TEXTES[2], 'meteo.cap.reste', '{reste} restent à constituer. Un objectif ne réserve pas d’argent.'),
  t(FAMILLES_DE_TEXTES[3], 'meteo.projet.enveloppeDepassee', 'L’enveloppe est dépassée.'),
  t(FAMILLES_DE_TEXTES[3], 'meteo.projet.depassementEnAttente', 'Un dépassement attend votre décision.'),
  t(FAMILLES_DE_TEXTES[3], 'meteo.projet.sansTache', 'Aucune tâche : le projet n’avance pas encore.'),
  t(FAMILLES_DE_TEXTES[3], 'meteo.taches.dansLesTemps', 'Toutes les tâches datées sont dans les temps.'),
];

const VALEUR = /\{([A-Za-z]+)\}/g;
const valeursDe = (texte) => new Set([...texte.matchAll(VALEUR)].map((m) => m[1]));
const ORIGINE = new Map(TEXTES_ORIGINE.map((x) => [x.cle, x]));

export function validateTextes(v) {
  const ok = Array.isArray(v) && v.length === TEXTES_ORIGINE.length
    && v.every((x) => x && typeof x === 'object' && ORIGINE.has(x.cle) && typeof x.texte === 'string' && x.texte.trim() && x.texte.length <= 400)
    && new Set(v.map((x) => x.cle)).size === v.length;
  if (!ok) fail('VALIDATION', 'Textes de l’interface : les mêmes textes qu’à l’origine (on ne peut ni en ajouter ni en retirer), chacun non vide, 400 caractères au plus.', { field: 'value' });
  for (const x of v) {
    const admises = valeursDe(ORIGINE.get(x.cle).texte);
    for (const n of valeursDe(x.texte)) {
      if (!admises.has(n)) fail('VALIDATION', `Texte « ${x.cle} » : la valeur {${n}} n’existe pas. Valeurs admises : ${[...admises].map((a) => `{${a}}`).join(', ') || 'aucune'}.`, { field: 'value', cle: x.cle });
    }
  }
}

export function registerTextes(parameters) {
  parameters.register({ key: TEXTES_PARAMETER, type: 'list', default: TEXTES_ORIGINE.map(({ cle, texte }) => ({ cle, texte })), validate: validateTextes,
    module: 'administration', group: 'Vocabulaire', label: 'Textes de l’interface',
    description: 'Les phrases que le serveur écrit pour les écrans (explications de la météo…), réglables avec le vocabulaire du site. Les valeurs entre accolades sont remplies par le site.' });
  reinitialiserTextes();
}

const EN_VIGUEUR = new Map();
let signature = null;

/** Un texte de l'interface en vigueur, ses valeurs `{nom}` remplies (une valeur absente reste écrite telle quelle). */
export function texteDuSite(cle, valeurs = {}) {
  const brut = EN_VIGUEUR.get(cle) ?? ORIGINE.get(cle)?.texte;
  if (brut === undefined) throw new Error(`Texte de l’interface inconnu : ${cle}`);
  return brut.replace(VALEUR, (m, n) => (Object.hasOwn(valeurs, n) ? String(valeurs[n]) : m));
}

/** Aligne la table vivante sur le réglage de l'état lu (une comparaison de révision tant que rien ne change). */
export function synchroniserTextes(parameters, state) {
  if (!parameters.defs.has(TEXTES_PARAMETER)) return;
  const s = String(state.parameters?.[TEXTES_PARAMETER]?.revision ?? 0);
  if (s === signature) return;
  signature = s;
  EN_VIGUEUR.clear();
  for (const x of parameters.value(state, TEXTES_PARAMETER)) EN_VIGUEUR.set(x.cle, x.texte);
}

export function reinitialiserTextes() {
  signature = null;
  EN_VIGUEUR.clear();
}

/** Les textes en vigueur, avec leur famille, leur texte d'origine et leurs valeurs (pour la page de réglage). */
export function textesOf(parameters, state) {
  const p = parameters.effective(state, TEXTES_PARAMETER);
  const actuels = new Map(p.value.map((x) => [x.cle, x.texte]));
  return {
    familles: FAMILLES_DE_TEXTES,
    textes: TEXTES_ORIGINE.map((o) => ({ cle: o.cle, famille: o.famille, texte: actuels.get(o.cle) ?? o.texte, origine: o.texte, valeurs: [...valeursDe(o.texte)] })),
    parameter: { key: p.key, label: p.label, description: p.description, revision: p.revision, origin: p.origin },
  };
}
