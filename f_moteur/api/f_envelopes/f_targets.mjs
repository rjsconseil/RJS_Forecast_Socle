// MOTEUR DE FINANCEMENT F7 — Cibles : ce que les enveloppes financent chez l'hôte (F_EXT_C_targets), par type.
//   { <type>: {
//       label,                                              nom montré
//       resolveTarget(view, userId, envelopeId, context)    la cible d'une enveloppe, telle que l'hôte la montre
//       syncEnvelope(tx, envelope, context)                 l'enveloppe a changé
//       onRequestApproved(tx, envelope, request, context)   une demande est accordée
//       onReturnTriggered(tx, envelope, ret, context)       un retour arrive ; rend { createdEntryType, createdEntryId, effects }
//       onEnvelopeAbandoned(tx, envelope, preview, context)
//       onEnvelopeClosed(tx, envelope, context)
//   } }
// Tout est facultatif : une enveloppe peut financer une cible que l'hôte n'a pas branchée.
import { f_localized } from '../../shared/f_messages.mjs';

const F_TARGET_TYPE = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;
const F_CALLBACKS = ['resolveTarget', 'syncEnvelope', 'onRequestApproved', 'onReturnTriggered', 'onEnvelopeAbandoned', 'onEnvelopeClosed'];

export function f_createTargets({ registry: { fail, locale }, declared = {}, context }) {
  for (const [type, { label: _label, ...callbacks }] of Object.entries(declared)) {
    if (!F_TARGET_TYPE.test(type)) throw new Error(`F_EXT_C_targets : type de cible incorrect « ${type} ».`);
    const wrong = Object.keys(callbacks).find((name) => !F_CALLBACKS.includes(name) || typeof callbacks[name] !== 'function');
    if (wrong) throw new Error(`F_EXT_C_targets.${type} : « ${wrong} » n’est pas une fonction attendue (${F_CALLBACKS.join(', ')}).`);
  }
  const callbackOf = (type, name) => (Object.hasOwn(declared, type) ? declared[type][name] : undefined);

  return {
    checkType(value, field = 'targetType') {
      const type = typeof value === 'string' ? value.trim() : '';
      if (!F_TARGET_TYPE.test(type)) fail('VALIDATION', 'target.type', { field });
      return type;
    },
    /** Prévient la cible d'une enveloppe, dans l'écriture en cours, et rend sa réponse. */
    tell: (tx, envelope, callback, ...more) => callbackOf(envelope.targetType, callback)?.(tx, envelope, ...more, context),
    resolve: (view, envelope) => callbackOf(envelope.targetType, 'resolveTarget')?.(view, envelope.userId, envelope.id, context) ?? null,
    /** F_EXT_L_listTargets — ce qui peut être financé, et ce que chaque cible sait faire. */
    list: () => Object.entries(declared).map(([targetType, target]) => ({
      targetType,
      label: f_localized(target.label, locale).trim() || targetType,
      capabilities: Object.fromEntries(F_CALLBACKS.map((name) => [name, Boolean(target[name])])),
    })),
  };
}
