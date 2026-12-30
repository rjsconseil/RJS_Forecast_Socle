// MOTEUR 2IAM (2M7) — Moteur pur de capture d'interaction IHM, rejeu amont 2IAM, diff canonique & rapport d'épuration (`#1`, `#6`, `#19`).
// 100 % agnostique de l'hôte (zéro mot hôte) : compare exactement ce que l'IHM envoie en amont de la passerelle
// avec ce que 2IAM rejoue en amont, puis produit un diff chemin par chemin et un bilan d'épuration conjointe.
import { isDeepStrictEqual } from 'node:util';

export const _2M_DEFAULT_VOLATILE_KEYS = Object.freeze([
  'horodate',
  'timestamp',
  'traceId',
  'requestId',
  'dureeMs',
  'durationMs',
  'date',
  'etag',
]);

/** Normalise récursivement une valeur JSON en retirant les clés volatiles déclarées et en triant les clés. */
export function _2m_canonicalNormalize(value, volatileSet = new Set(_2M_DEFAULT_VOLATILE_KEYS)) {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map((item) => _2m_canonicalNormalize(item, volatileSet));
  if (typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      if (volatileSet.has(key)) continue;
      const v = value[key];
      if (v === undefined) continue;
      out[key] = _2m_canonicalNormalize(v, volatileSet);
    }
    return out;
  }
  return value;
}

/** Produit un diff structuré chemin par chemin entre deux valeurs déjà normalisées. */
export function _2m_diffCanonical(attendu, observe, chemin = '$') {
  if (isDeepStrictEqual(attendu, observe)) return [];
  if (
    attendu === null || observe === null
    || typeof attendu !== 'object' || typeof observe !== 'object'
    || Array.isArray(attendu) !== Array.isArray(observe)
  ) {
    return [{ chemin, type: 'different', attendu, observe }];
  }
  if (Array.isArray(attendu)) {
    const diffs = [];
    const maxLen = Math.max(attendu.length, observe.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (i >= attendu.length) diffs.push({ chemin: `${chemin}[${i}]`, type: 'superflu', attendu: undefined, observe: observe[i] });
      else if (i >= observe.length) diffs.push({ chemin: `${chemin}[${i}]`, type: 'manquant', attendu: attendu[i], observe: undefined });
      else diffs.push(..._2m_diffCanonical(attendu[i], observe[i], `${chemin}[${i}]`));
    }
    return diffs;
  }

  const diffs = [];
  const allKeys = [...new Set([...Object.keys(attendu), ...Object.keys(observe)])].sort();
  for (const key of allKeys) {
    const nextPath = `${chemin}.${key}`;
    if (!Object.hasOwn(attendu, key)) {
      diffs.push({ chemin: nextPath, type: 'superflu', attendu: undefined, observe: observe[key] });
    } else if (!Object.hasOwn(observe, key)) {
      diffs.push({ chemin: nextPath, type: 'manquant', attendu: attendu[key], observe: undefined });
    } else {
      diffs.push(..._2m_diffCanonical(attendu[key], observe[key], nextPath));
    }
  }
  return diffs;
}

/**
 * Compare un échange capturé côté IHM avec le rejeu effectué par 2IAM en amont de la passerelle hôte
 * et produit le verdict ISO + le rapport d'épuration conjointe (`#6`).
 */
export function _2m_compareIsoExchange({
  captureIhm,
  rejeu2iam,
  champsVolatils = _2M_DEFAULT_VOLATILE_KEYS,
  verifierEntetes = true,
}) {
  const volatileSet = new Set(champsVolatils ?? _2M_DEFAULT_VOLATILE_KEYS);
  const methodeIdentique = String(captureIhm.methode).toUpperCase() === String(rejeu2iam.methode).toUpperCase();
  const cibleIdentique = String(captureIhm.cibleAmont) === String(rejeu2iam.cibleAmont);
  const statutIdentique = Number(captureIhm.statutSortie) === Number(rejeu2iam.statutSortie);

  const reqIhm = _2m_canonicalNormalize(captureIhm.requete ?? {}, volatileSet);
  const req2iam = _2m_canonicalNormalize(rejeu2iam.requete ?? {}, volatileSet);
  const repIhm = _2m_canonicalNormalize(captureIhm.reponse ?? {}, volatileSet);
  const rep2iam = _2m_canonicalNormalize(rejeu2iam.reponse ?? {}, volatileSet);
  const entIhm = _2m_canonicalNormalize(captureIhm.entetes ?? {}, volatileSet);
  const ent2iam = _2m_canonicalNormalize(rejeu2iam.entetes ?? {}, volatileSet);

  const ecartsRequete = _2m_diffCanonical(reqIhm, req2iam);
  const ecartsReponse = _2m_diffCanonical(repIhm, rep2iam);
  const ecartsEntetes = _2m_diffCanonical(entIhm, ent2iam);

  const estIso = methodeIdentique
    && cibleIdentique
    && statutIdentique
    && (!verifierEntetes || ecartsEntetes.length === 0)
    && ecartsRequete.length === 0
    && ecartsReponse.length === 0;

  const rapportEpuration = Object.freeze({
    methodeIdentique,
    cibleIdentique,
    statutIdentique,
    entetesIdentiques: ecartsEntetes.length === 0,
    champsSuperflus2iam: ecartsRequete.filter((d) => d.type === 'superflu').map((d) => d.chemin),
    champsManquants2iam: ecartsRequete.filter((d) => d.type === 'manquant').map((d) => d.chemin),
    entetesDivergents: ecartsEntetes.map((d) => d.chemin),
    nbEcartsRequete: ecartsRequete.length,
    nbEcartsReponse: ecartsReponse.length,
  });

  return Object.freeze({
    estIso,
    methodeIdentique,
    cibleIdentique,
    statutIdentique,
    ecartsRequete: Object.freeze(ecartsRequete),
    ecartsReponse: Object.freeze(ecartsReponse),
    ecartsEntetes: Object.freeze(ecartsEntetes),
    rapportEpuration,
  });
}
