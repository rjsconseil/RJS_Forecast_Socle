// Registre générique d'interface active CHUB (Enveloppe JS Moteur N-1 — 100 % agnostique produit).
// Enregistre le paramètre site `chub.interfaceActive` dans l'administration et garantit un repli déterministe
// vers l'interface standard déclarée par le produit si aucune sélection n'a encore été configurée.
import { fail } from '../m_erreurs.mjs';

export const CHUB_INTERFACE_PARAM = 'chub.interfaceActive';

export function registerChubInterface(parameters, { interfaces = [], defaut = '' } = {}) {
  if (!interfaces.length) return;
  const fallback = interfaces.some((i) => i.id === defaut) ? defaut : interfaces[0].id;
  const choices = interfaces.map((i) => i.id);
  const choiceLabels = Object.fromEntries(interfaces.map((i) => [i.id, i.label]));
  parameters.register({
    key: CHUB_INTERFACE_PARAM,
    module: 'administration',
    group: 'CHUB',
    scope: 'global',
    type: 'text',
    default: fallback,
    choices,
    choiceLabels,
    label: 'Interface active de l’application',
    description: 'Interface chargée par la page d’accueil neutre lorsque l’on ouvre l’application. Sans réglage explicite, le back-office sélectionne automatiquement l’interface standard.',
    validate: (v) => {
      if (!choices.includes(v)) {
        fail('VALIDATION', `Interface active inconnue : choix admis (${interfaces.map((i) => i.label).join(', ')}).`, { field: 'value' });
      }
    },
  });
}

/** Retourne l'interface active résolue côté back-office, avec repli garanti sur l'interface standard. */
export function chubInterfaceOf(parameters, state, { interfaces = [], defaut = '' } = {}) {
  const fallback = interfaces.some((i) => i.id === defaut) ? defaut : (interfaces[0]?.id ?? null);
  const eff = parameters.defs.has(CHUB_INTERFACE_PARAM) ? parameters.effective(state, CHUB_INTERFACE_PARAM) : null;
  const candidate = eff?.value;
  const active = interfaces.some((i) => i.id === candidate) ? candidate : fallback;
  return {
    active,
    default: fallback,
    origin: eff?.origin ?? 'default',
    interfaces: interfaces.map(({ id, label, role, basePath, description }) => ({ id, label, role, basePath, description })),
  };
}
