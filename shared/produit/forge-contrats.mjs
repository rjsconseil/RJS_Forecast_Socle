// Contrats normatifs partagés de Forge Forecast V1 & 2IAM Forecast (zéro dépendance externe).
// Définit :
//   1. Les lois strictes N3 ↔ Lignes de Service (1:1 N2) ↔ N2 Transverses ;
//   2. Le catalogue d'impact performance des middlewares N2 transverses ;
//   3. La validation d'unicité et de complétude d'un Manuel Utilisateur / Registre 2IAM ;
//   4. L'enveloppe canonique de statut remonté au Front et corrélé au Back-Office.

import { analyserId2iam } from './2iam-codec.mjs';

export const REGLES_N3_N2_VERSION = '1.1.0';
export const MANUEL_2IAM_SCHEMA = 'rjs-2iam-manuel-v2';

/**
 * Profils de coût ressource / performance + classification architecturale des middlewares N2 transverses :
 *   - `transverse_commune`    : sert plusieurs lignes de service d'UNE MÊME app N3 (à privilégier) ;
 *   - `transverse_plateforme` : sert plusieurs apps N3 (à limiter au structurant lourd ou boîte à outils).
 */
export const PERFS_TRANSVERSES_N2 = Object.freeze({
  'ops-2iam': Object.freeze({
    id: 'ops-2iam',
    trigramme: 'IAM',
    label: 'Interface IA Machine 2IAM (Manuel RAM + Journal horodaté)',
    jambe: 'jambe2',
    porteeTransverse: 'transverse_plateforme',
    perfTier: 'leger',
    perfScore: 2,
    latencyImpactMs: 1,
    resourceFlags: Object.freeze(['ram-cache', 'pg-audit-async']),
    perfWarning: 'Transverse plateforme structurant. Lecture Manuel/IDs en RAM (< 1 ms). Journal SQL sur actions Classe B.',
  }),
  'dev-introspection': Object.freeze({
    id: 'dev-introspection',
    trigramme: 'INT',
    label: 'Introspection Live N3 / N2 / Transverses',
    jambe: 'jambe2',
    porteeTransverse: 'transverse_commune',
    appParente: 'forge',
    perfTier: 'leger',
    perfScore: 2,
    latencyImpactMs: 1,
    resourceFlags: Object.freeze(['ram-cache', 'fs-read']),
    perfWarning: 'Transverse commune Forge (à privilégier). Cache RAM invalidé à la mutation.',
  }),
  'dev-generateur': Object.freeze({
    id: 'dev-generateur',
    trigramme: 'GEN',
    label: 'Générateur Dry-Run & Écriture atomique de briques N2/N3',
    jambe: 'jambe2',
    porteeTransverse: 'transverse_commune',
    appParente: 'forge',
    perfTier: 'modere',
    perfScore: 5,
    latencyImpactMs: 8,
    resourceFlags: Object.freeze(['fs-write', 'ast-validation']),
    perfWarning: 'Transverse commune Forge (lignes de fabrication/scaffolding). Inutile pour une app métier classique.',
  }),
  'dev-val-coherence-ids': Object.freeze({
    id: 'dev-val-coherence-ids',
    trigramme: 'VCI',
    label: 'Validation Cohérence Base ↔ Code ↔ Pool JSON des IDs 2IAM',
    jambe: 'jambe2',
    porteeTransverse: 'transverse_commune',
    appParente: 'forge',
    perfTier: 'leger',
    perfScore: 3,
    latencyImpactMs: 4,
    resourceFlags: Object.freeze(['pg-read', 'fs-scan', 'regex-audit']),
    perfWarning: 'Transverse commune Forge (à privilégier). Contrôle 0 orphelin dans le code et continuité séquences par espace (N3/N2).',
  }),
  'ops-savoir': Object.freeze({
    id: 'ops-savoir',
    trigramme: 'SAV',
    label: 'Savoir, Base de Connaissance, RBAC 5 rôles, Pièces jointes & Portail',
    jambe: 'jambe2',
    porteeTransverse: 'transverse_plateforme',
    perfTier: 'modere',
    perfScore: 5,
    latencyImpactMs: 4,
    resourceFlags: Object.freeze(['pg-read', 'fts-gin', 'fs-read']),
    perfWarning: 'Transverse plateforme structurant. Ne déclarer que si la ligne consomme KB, RBAC ou pièces jointes.',
  }),
  'ops-etats-outils': Object.freeze({
    id: 'ops-etats-outils',
    trigramme: 'ETA',
    label: 'Pivot 360° États Outils & Directives Programme (EP_OUT_tool_states)',
    jambe: 'jambe2',
    porteeTransverse: 'transverse_plateforme',
    perfTier: 'lourd',
    perfScore: 7,
    latencyImpactMs: 9,
    resourceFlags: Object.freeze(['pg-write', 'sse-broadcast', 'pivot-360']),
    perfWarning: 'Transverse plateforme coûteux : invalide les vues 360° et SSE. À réserver aux lignes *-sync.',
  }),
  calendar: Object.freeze({
    id: 'calendar',
    trigramme: 'CAL',
    label: 'Calendrier transverse (échéances et flux datés)',
    jambe: 'partage',
    porteeTransverse: 'transverse_plateforme',
    perfTier: 'leger',
    perfScore: 3,
    latencyImpactMs: 2,
    resourceFlags: Object.freeze(['pg-read']),
    perfWarning: 'Boîte à outils plateforme légère sur périodes datées.',
  }),
  navigation: Object.freeze({
    id: 'navigation',
    trigramme: 'NAV',
    label: 'Navigation & raccourcis paramétrables',
    jambe: 'partage',
    porteeTransverse: 'transverse_plateforme',
    perfTier: 'leger',
    perfScore: 2,
    latencyImpactMs: 1,
    resourceFlags: Object.freeze(['ram-cache']),
    perfWarning: 'Boîte à outils plateforme minimale (préférences de navigation).',
  }),
  financement: Object.freeze({
    id: 'financement',
    trigramme: 'FIN',
    label: 'Passerelle Moteur de Financement (schéma isolé Financement)',
    jambe: 'partage',
    porteeTransverse: 'transverse_plateforme',
    perfTier: 'lourd',
    perfScore: 8,
    latencyImpactMs: 12,
    resourceFlags: Object.freeze(['cross-schema-pg', 'sql-engine']),
    perfWarning: 'Transverse plateforme lourd : sollicite le moteur financier multi-schémas.',
  }),
});

/** Évalue le niveau d'impact performance d'un ensemble de transverses déclarés sur une Ligne de Service. */
export function evaluerImpactPerformanceTransverses(transverses = [], catalogue = PERFS_TRANSVERSES_N2) {
  const uniques = [...new Set((Array.isArray(transverses) ? transverses : []).map((t) => String(t).trim()).filter(Boolean))];
  const details = uniques.map((id) => catalogue[id] ?? {
    id,
    label: id,
    jambe: 'jambe2',
    perfTier: 'modere',
    perfScore: 4,
    latencyImpactMs: 4,
    resourceFlags: ['custom'],
    perfWarning: 'Transverse non profilé : mesurer sa latence en charge.',
  });
  let totalScore = 0;
  let maxTier = 'leger';
  const alertes = [];
  for (const item of details) {
    totalScore = totalScore + item.perfScore;
    if (item.perfTier === 'lourd') {
      maxTier = 'lourd';
      alertes.push(`Transverse coûteux déclaré (${item.id} · score ${item.perfScore}/10) : ${item.perfWarning}`);
    } else if (item.perfTier === 'modere' && maxTier === 'leger') {
      maxTier = 'modere';
    }
  }
  if (details.length > 3) {
    alertes.push(`Nombre élevé de transverses sur une même ligne (${details.length}) : vérifier qu'aucun n'est superflu ou scinder en deux Lignes de Service.`);
  }
  const niveauGlobal = totalScore >= 12 || maxTier === 'lourd' ? 'lourd' : totalScore >= 6 || maxTier === 'modere' ? 'modere' : 'leger';
  return {
    niveauGlobal,
    scoreTotal: totalScore,
    nombreTransverses: details.length,
    details,
    alertes,
  };
}

const CODE_TECH_RE = /^[a-z][a-z0-9-]{1,40}$/;

/**
 * Valide structurellement une spécification complète d'application N3 + ses Lignes de Service (1:1 N2).
 * Applique strictement les lois fonctionnelles demandées :
 *   - 1 N3 doit avoir au moins 1 Ligne de Service ;
 *   - chaque Ligne de Service est portée par 1 et 1 seul module N2 métier unique ;
 *   - 2 Lignes de Service ne peuvent partager le même code ni le même module N2 ;
 *   - le N3 ne déclare aucun N2 transverse directement : seuls les modules N2 de ses lignes les déclarent.
 */
export function validerSpecApplicationForge(spec, { transversesAutorises = null } = {}) {
  const erreurs = [];
  const avertissements = [];
  const code = String(spec?.code ?? '').trim().toLowerCase();
  const nom = String(spec?.nom ?? '').trim();
  const description = String(spec?.description ?? '').trim();
  const jambe = String(spec?.jambe ?? 'jambe2').trim().toLowerCase();

  if (!CODE_TECH_RE.test(code)) {
    erreurs.push('Le code de l’application N3 doit respecter ^[a-z][a-z0-9-]{1,40}$ (minuscules, chiffres, tirets).');
  }
  if (nom.length < 2) {
    erreurs.push('Le nom de l’application N3 est obligatoire (minimum 2 caractères).');
  }
  if (description.length < 5) {
    erreurs.push('La description fonctionnelle de l’application N3 est obligatoire (minimum 5 caractères).');
  }
  if (jambe !== 'jambe2' && jambe !== 'jambe1') {
    erreurs.push(`Jambe cible invalide (${jambe}) : valeurs admises "jambe2" ou "jambe1".`);
  }
  if (Array.isArray(spec?.transversesDirectsN3) && spec.transversesDirectsN3.length > 0) {
    erreurs.push('Loi N3↔N2 violée : une application N3 ne peut jamais appeler un module N2 transverse directement. Passer par une de ses Lignes de Service N2.');
  }

  const lignesBrutes = Array.isArray(spec?.lignesService) ? spec.lignesService : [];
  if (lignesBrutes.length === 0) {
    erreurs.push('Une application N3 doit déclarer au moins une Ligne de Service (chacune portée par 1 module N2 métier unique).');
  }

  const codesLignes = new Set();
  const modulesN2 = new Set();
  const lignesNormalisees = [];

  for (let i = 0; i < lignesBrutes.length; i += 1) {
    const l = lignesBrutes[i] ?? {};
    const codeLigne = String(l.code ?? '').trim().toLowerCase();
    const nomLigne = String(l.nom ?? '').trim();
    const descLigne = String(l.description ?? '').trim();
    const moduleN2 = String(l.moduleN2 ?? (code && codeLigne ? `${code}-${codeLigne}` : '')).trim().toLowerCase();
    const transverses = [...new Set((Array.isArray(l.transverses) ? l.transverses : []).map((t) => String(t).trim()).filter(Boolean))];

    if (!CODE_TECH_RE.test(codeLigne)) {
      erreurs.push(`Ligne de service #${i + 1} : le code "${codeLigne}" doit respecter ^[a-z][a-z0-9-]{1,40}$.`);
    } else if (codesLignes.has(codeLigne)) {
      erreurs.push(`Ligne de service dupliquée : "${codeLigne}" est déclarée plusieurs fois.`);
    } else {
      codesLignes.add(codeLigne);
    }

    if (nomLigne.length < 2) {
      erreurs.push(`Ligne de service "${codeLigne || `#${i + 1}`}" : le nom est obligatoire.`);
    }

    if (!CODE_TECH_RE.test(moduleN2)) {
      erreurs.push(`Ligne de service "${codeLigne || `#${i + 1}`}" : identifiant de module N2 invalide ("${moduleN2}").`);
    } else if (modulesN2.has(moduleN2)) {
      erreurs.push(`Loi 1:1 violée : le module N2 "${moduleN2}" est affecté à plusieurs Lignes de Service.`);
    } else if (moduleN2 === code) {
      erreurs.push(`Le module N2 "${moduleN2}" ne peut pas porter le même identifiant que l’application N3 "${code}".`);
    } else {
      modulesN2.add(moduleN2);
    }

    if (transversesAutorises) {
      for (const tr of transverses) {
        if (!transversesAutorises.has(tr)) {
          erreurs.push(`Ligne "${codeLigne}" : le module N2 transverse "${tr}" n'est pas reconnu dans le catalogue des transverses disponibles.`);
        }
      }
    }

    const impactPerf = evaluerImpactPerformanceTransverses(transverses);
    for (const alerte of impactPerf.alertes) {
      avertissements.push(`Ligne "${codeLigne}" (${moduleN2}) : ${alerte}`);
    }

    lignesNormalisees.push({
      code: codeLigne,
      nom: nomLigne,
      description: descLigne,
      moduleN2,
      transverses,
      impactPerf: {
        niveauGlobal: impactPerf.niveauGlobal,
        scoreTotal: impactPerf.scoreTotal,
        nombreTransverses: impactPerf.nombreTransverses,
      },
    });
  }

  return {
    ok: erreurs.length === 0,
    erreurs,
    avertissements,
    specNormalisee: {
      code,
      nom,
      description,
      jambe,
      groupe: String(spec?.groupe ?? (jambe === 'jambe2' ? 'grp_exploitation' : 'grp_metier')).trim(),
      lignesService: lignesNormalisees,
    },
  };
}

/**
 * Valide l'intégrité d'un Manuel Utilisateur / Registre 2IAM JSON :
 *   - 100 % des `uiId` (écrans + éléments) sont uniques et conformes à la grammaire officielle
 *     `<N3|N2><TRIGRAMME><SEQ_CODE><END|AND[ATTRIBUT]>` (ou au format legacy `<ns>.*` si non migré) ;
 *   - lorsque `id2iam` se termine par `AND<ATTRIBUT>`, le champ `attribut` doit correspondre exactement ;
 *   - chaque `targetUiId` pointe vers un écran déclaré ;
 *   - Classe A (`ui_navigation`) ne déclare aucun `backendActionId` ;
 *   - Classe B (`back_action`) déclare obligatoirement `targetUiId`, `backendActionId` et `chubDemande`.
 */
export function validerManuel2iam(manuel) {
  const erreurs = [];
  if (!manuel || typeof manuel !== 'object') {
    return { ok: false, erreurs: ['Manuel 2IAM vide ou invalide.'], totalEcrans: 0, totalElements: 0 };
  }
  const ns = String(manuel.namespace ?? manuel.appCode ?? '').trim();
  if (!ns) erreurs.push('Le champ "namespace" du manuel 2IAM est obligatoire.');
  const prefixeLegacy = `${ns}.`;
  const trigrammeAttendu = manuel.trigramme ? String(manuel.trigramme).trim().toUpperCase() : null;

  const verifierIdentifiant = (id, attributDeclare, contexteLabel) => {
    const canon = analyserId2iam(id);
    if (canon.ok) {
      if (trigrammeAttendu && canon.espaceNommage === 'N3' && canon.trigramme !== trigrammeAttendu) {
        erreurs.push(`${contexteLabel} ("${id}") : trigramme "${canon.trigramme}" différent du trigramme attendu "${trigrammeAttendu}".`);
      }
      if (canon.terminaison === 'AND' && attributDeclare && canon.attribut !== attributDeclare) {
        erreurs.push(`${contexteLabel} ("${id}") : suffixe AND "${canon.attribut}" différent de attribut="${attributDeclare}".`);
      }
      return true;
    }
    if (!trigrammeAttendu && id.startsWith(prefixeLegacy)) {
      return true;
    }
    erreurs.push(`${contexteLabel} ("${id}") : ${canon.erreurs.join(' | ')}`);
    return false;
  };

  const vus = new Set();
  const ecransIds = new Set();
  const ecrans = Array.isArray(manuel.ecrans) ? manuel.ecrans : [];
  const elements = Array.isArray(manuel.elements) ? manuel.elements : [];

  for (const ecran of ecrans) {
    const id = String(ecran?.uiId ?? '').trim();
    if (!id) {
      erreurs.push('Écran 2IAM sans uiId.');
      continue;
    }
    verifierIdentifiant(id, ecran.attribut ?? null, 'Écran 2IAM');
    if (vus.has(id)) erreurs.push(`Identifiant 2IAM dupliqué dans l’espace "${ns}" : "${id}".`);
    vus.add(id);
    ecransIds.add(id);
    if (!ecran.route) erreurs.push(`Écran "${id}" sans route Angular déclarée.`);
  }

  for (const el of elements) {
    const id = String(el?.uiId ?? '').trim();
    if (!id) {
      erreurs.push('Élément 2IAM sans uiId.');
      continue;
    }
    verifierIdentifiant(id, el.attribut ?? null, 'Élément 2IAM');
    if (vus.has(id)) erreurs.push(`Identifiant 2IAM dupliqué dans l’espace "${ns}" : "${id}".`);
    vus.add(id);

    const targetUiId = String(el?.targetUiId ?? '').trim();
    if (!targetUiId || !ecransIds.has(targetUiId)) {
      erreurs.push(`Élément "${id}" : targetUiId "${targetUiId}" ne pointe vers aucun écran déclaré.`);
    }

    if (el.kind === 'ui_navigation') {
      if (el.backendActionId) {
        erreurs.push(`Élément navigation pure "${id}" (ui_navigation) ne doit pas déclarer de backendActionId.`);
      }
      if (!el.route) {
        erreurs.push(`Élément navigation pure "${id}" (ui_navigation) doit déclarer une route.`);
      }
    } else if (el.kind === 'back_action') {
      if (!el.backendActionId || !el.chubDemande) {
        erreurs.push(`Élément Back-Office "${id}" (back_action) doit déclarer backendActionId et chubDemande.`);
      }
    } else if (el.kind !== 'ui_field') {
      erreurs.push(`Élément "${id}" : kind inconnu ("${el.kind}"). Valeurs admises : ui_navigation, back_action, ui_field.`);
    }
  }

  for (const p of Array.isArray(manuel.parcours) ? manuel.parcours : []) {
    for (const step of Array.isArray(p?.etapes) ? p.etapes : []) {
      if (!vus.has(step.uiId)) {
        erreurs.push(`Parcours "${p.id}" étape ${step.ordre} référence un uiId inexistant : "${step.uiId}".`);
      }
    }
  }

  return {
    ok: erreurs.length === 0,
    erreurs,
    namespace: ns,
    trigramme: trigrammeAttendu,
    totalEcrans: ecrans.length,
    totalElements: elements.length,
    totalParcours: Array.isArray(manuel.parcours) ? manuel.parcours.length : 0,
  };
}

/** Construit l'enveloppe canonique `_2iamResult` remontée au Front-Office et tagguée avec `triggerUiId` et `triggerSeq`. */
export function construireResultat2iam({
  triggerUiId = null,
  triggerSeq = null,
  targetUiId = null,
  targetSeq = null,
  backendActionId,
  backendSeq = null,
  chubDemande = null,
  runId,
  status = 'ok',
  resultCode = 'OK',
  summary = '',
  startedAt = null,
  finishedAt = null,
  durationMs = null,
}) {
  return {
    protocol: '2IAM-FORECAST-1.0',
    kind: 'back_action',
    triggerUiId: triggerUiId || null,
    ...(triggerSeq !== null && triggerSeq !== undefined ? { triggerSeq } : {}),
    targetUiId: targetUiId || null,
    ...(targetSeq !== null && targetSeq !== undefined ? { targetSeq } : {}),
    backendActionId,
    ...(backendSeq !== null && backendSeq !== undefined ? { backendSeq } : {}),
    chubDemande: chubDemande || (backendActionId ? String(backendActionId).split('::')[0] : null),
    runId,
    status,
    resultCode,
    summary,
    startedAt,
    finishedAt,
    durationMs,
  };
}
