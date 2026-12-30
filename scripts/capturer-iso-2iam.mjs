#!/usr/bin/env node
// Utilitaire autonome Forecast (Jambe 2) de capture & preuve 100 % ISO en amont de CHUB (`#1`, `#6`, `#19`).
// Passe EXCLUSIVEMENT par la coquille publique fermée `2m_moteur/2m_shell/2m_shell.mjs` (Règle 8 CI).
import { fileURLToPath } from 'node:url';
import {
  _2m_assemble,
  _2m_compareIsoExchange,
  _2m_createEngine,
  _2m_install,
} from '../2m_moteur/2m_shell/2m_shell.mjs';

/**
 * Exécute une campagne ponctuelle de capture & vérification ISO contre un transport amont CHUB (ou HTTP)
 * et stocke les résultats dans le schéma `"2IAM"` du moteur.
 */
export async function executerCampagneCaptureIso({
  pool,
  schema = '2IAM',
  idProjet,
  nomProjet = idProjet,
  cas = [],
  simulateurIhm = null,
  transportAmont,
  champsVolatils = undefined,
}) {
  const providers = [];
  if (typeof simulateurIhm === 'function') providers.push({ id: 'forecast-sim', '2M_EXT_R_capturerIhm': simulateurIhm });
  if (typeof transportAmont === 'function') providers.push({ id: 'forecast-amont', '2M_EXT_T_host': transportAmont });

  const assembly = _2m_assemble({ providers, locale: 'fr' });
  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema, sensors: true });
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema });
  const ctx = { scopeId: idProjet, actorId: 'capturer-iso' };
  await moteur.mapping.creerProjet(ctx, { idProjet, nomProjet });
  return moteur.protocole.executerCampagneIso(ctx, idProjet, { cas, champsVolatils });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const demo = _2m_compareIsoExchange({
    captureIhm: { methode: 'POST', cibleAmont: '/chub/demo', requete: { a: 1 }, reponse: { ok: true, horodate: 't1' }, statutSortie: 200 },
    rejeu2iam: { methode: 'POST', cibleAmont: '/chub/demo', requete: { a: 1 }, reponse: { ok: true, horodate: 't2' }, statutSortie: 200 },
  });
  console.log(JSON.stringify({ mode: 'auto-test', estIso: demo.estIso, rapport: demo.rapportEpuration }, null, 2));
}
