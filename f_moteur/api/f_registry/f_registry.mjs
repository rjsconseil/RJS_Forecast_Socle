// MOTEUR DE FINANCEMENT F1 — Registre : ce que tous les organes partagent. Un organe refuse, contrôle une saisie, écrit un montant ou
// un jour par ici, dans les mots et avec les erreurs de l'hôte quand il en branche.
import { f_createChecks } from './f_checks.mjs';
import { F_EngineError } from './f_errors.mjs';

/** Écriture des montants et des jours dans une phrase, à défaut de celle de l'hôte (F_EXT_T_format). */
function f_defaultFormat(locale) {
  const amount = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  return { money: (cents) => amount.format(cents / 100), date: (ymd) => day.format(new Date(`${ymd}T00:00:00Z`)) };
}

export function f_mount(_parts, { assembly }) {
  const { vocabulary, messages, plugs, locale } = assembly;
  const errorOf = plugs.F_EXT_T_error ?? ((code, message, details) => new F_EngineError(code, message, details));
  /** Un refus prêt à lancer : `message` est une clé du dictionnaire ; ses repères prennent leurs valeurs dans `details`, puis dans `values`. */
  const refusal = (code, message, details = {}, values = {}) => errorOf(code, messages.text(message, { ...details, ...values }), details);
  const fail = (...refused) => {
    throw refusal(...refused);
  };
  return {
    locale,
    vocabulary,
    codes: vocabulary.codeOf,
    text: messages.text,
    hasMessage: messages.has,
    format: Object.freeze({ ...f_defaultFormat(locale), ...plugs.F_EXT_T_format }),
    errorOf,
    refusal,
    fail,
    checks: Object.freeze(f_createChecks(fail)),
  };
}
