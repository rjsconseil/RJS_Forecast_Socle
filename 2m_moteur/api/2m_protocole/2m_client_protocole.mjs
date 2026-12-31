// MOTEUR 2IAM (2M9) — Client Protocole Amont O(1) (exécutions unitaires directes par `seqCode`/`id_2iam`,
// garde de case inactive, verrou production `protocole.iso_strict`, navigation prérequis `#2`, et enchaînements
// guidés à la volée avec branches de reprise `#8`). 100 % agnostique de l'hôte, toujours EN AMONT de la passerelle.
import { performance } from 'node:perf_hooks';

function _2m_readDotPath(obj, path) {
  let cur = obj;
  for (const part of String(path).split('.')) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = cur[part];
  }
  return cur;
}

/** Interpole les références `$etapes.<idEtape>.<chemin>` et `$contexte.<chemin>` dans un payload de parcours guidé. */
function _2m_interpolatePayload(value, env) {
  if (typeof value === 'string') {
    const exact = /^\$(etapes|contexte)\.([A-Za-z0-9_.-]+)$/.exec(value);
    if (exact) return _2m_readDotPath(env[exact[1]], exact[2]);
    return value.replace(/\$(etapes|contexte)\.([A-Za-z0-9_.-]+)/g, (_, root, path) => {
      const resolved = _2m_readDotPath(env[root], path);
      return resolved === undefined ? '' : String(resolved);
    });
  }
  if (Array.isArray(value)) return value.map((item) => _2m_interpolatePayload(item, env));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = _2m_interpolatePayload(v, env);
    return out;
  }
  return value;
}

/** Évalue une condition de branchement d'une étape de parcours guidé (`statutSortie`, `champReponse`, `egal`, `different`). */
function _2m_matchesBranch(condition, stepResult) {
  if (!condition || typeof condition !== 'object') return true;
  if (condition.statutSortie !== undefined && Number(stepResult.statutSortie) !== Number(condition.statutSortie)) return false;
  if (condition.ok !== undefined && Boolean(stepResult.ok) !== Boolean(condition.ok)) return false;
  if (condition.champReponse !== undefined) {
    const actual = _2m_readDotPath(stepResult.reponse, condition.champReponse);
    if (Object.hasOwn(condition, 'egal') && actual !== condition.egal) return false;
    if (Object.hasOwn(condition, 'different') && actual === condition.different) return false;
    if (condition.defini === true && (actual === undefined || actual === null)) return false;
  }
  return true;
}

const _2M_SURFACE_TTL_MS = 10000;
const _2m_surfaceInFlight = new Map();

async function _2m_loadProjectSurface(storage, idProjet) {
  const cacheKey = `surface:${idProjet}`;
  const now = Date.now();
  const cached = storage.cache?.get(cacheKey);
  if (cached && now - cached.at < _2M_SURFACE_TTL_MS) return cached;

  // Une lecture lancée avant une écriture ne sert ni les demandes venues après, ni la mémoire.
  const generation = storage.surfaceGeneration?.() ?? 0;
  const flightKey = `${storage.names.schema}:${idProjet}:${generation}`;
  const existing = _2m_surfaceInFlight.get(flightKey);
  if (existing) return existing;

  const load = storage.database.transaction(async (client) => {
    const { rows } = await storage.query(
      client,
      storage.names.sql(`WITH cfg AS (
  SELECT coalesce("2M_FUNC_reglage"('protocole.cible_hote', $1::text) #>> '{}', '') AS cible_hote
)
SELECT s.id_projet, s.seq_code, s.id_2iam, s.couple_lisible, s.est_sentinelle, s.est_actif_seq, s.statut_seq,
  s.code_ecran, s.route_ecran, s.est_point_entree, s.est_accessible_direct, s.prerequis_ecran,
  s.type_controle, s.libelle_controle, s.zone, s.est_visible, s.est_actif_controle, s.incidence_back,
  s.prerequis_controle, s.etat_initial, s.ecran_arrivee, s.id_statut_retour,
  s.id_capture, s.methode, s.cible_amont, s.entetes_json, s.requete_json, s.reponse_json,
  s.statut_sortie, s.classe_interaction, s.iso_verifie, s.a_contrat_amont, s.politique_iso_strict,
  cfg.cible_hote
FROM "2M_EXT_4_surface_execution" s
CROSS JOIN cfg
WHERE s.id_projet = $1::text`),
      [idProjet],
    );
    const bySeq = new Map();
    const byId = new Map();
    for (const r of rows) {
      const s = Number(r.seq_code);
      let listS = bySeq.get(s);
      if (!listS) { listS = []; bySeq.set(s, listS); }
      listS.push(r);
      if (r.id_2iam) {
        let listI = byId.get(r.id_2iam);
        if (!listI) { listI = []; byId.set(r.id_2iam, listI); }
        listI.push(r);
      }
    }
    const cibleHote = String(rows[0]?.cible_hote ?? '').trim() || null;
    const entry = { at: Date.now(), bySeq, byId, cibleHote };
    if ((storage.surfaceGeneration?.() ?? 0) === generation) storage.cache?.set(cacheKey, entry);
    return entry;
  });
  _2m_surfaceInFlight.set(flightKey, load);
  try {
    return await load;
  } finally {
    _2m_surfaceInFlight.delete(flightKey);
  }
}

function _2m_pickSurfaceRow(candidates, codeEcranDemande) {
  if (!candidates?.length) return null;
  const filtered = codeEcranDemande
    ? candidates.filter((r) => r.code_ecran === null || r.code_ecran === codeEcranDemande)
    : candidates;
  if (!filtered.length) return null;
  let best = filtered[0];
  const score = (r) => [
    codeEcranDemande && r.code_ecran === codeEcranDemande ? 0 : 1,
    r.code_ecran !== null ? 0 : 1,
    r.est_actif_controle === true ? 0 : (r.est_actif_controle === false ? 1 : 2),
  ];
  let bestScore = score(best);
  for (let i = 1; i < filtered.length; i += 1) {
    const s = score(filtered[i]);
    if (s[0] < bestScore[0] || (s[0] === bestScore[0] && (s[1] < bestScore[1] || (s[1] === bestScore[1] && s[2] < bestScore[2])))) {
      best = filtered[i];
      bestScore = s;
    }
  }
  return best;
}

/**
 * Exécute une interaction protocole unitaire (`2M_EXT_L_executerInteraction`) en O(1) via `"2M_EXT_4_surface_execution"`.
 * Résolution O(1) en mémoire (cache projet invalidé sur toute mutation 2M_* + TTL 10 s), zéro scan SQL répétitif.
 */
export async function _2m_executeProtocolInteraction({
  ctx,
  idProjet,
  spec,
  cartographie,
  services,
  storage,
  fail,
}) {
  const t0 = performance.now();
  const cible = spec.cible ?? spec.seqCode ?? spec.seq_code ?? spec.id2iam ?? spec.id_2iam;
  if (cible === undefined || cible === null || String(cible).trim() === '') {
    fail('VALIDATION', 'field.required', { field: 'cible' });
  }

  const rawCible = String(cible).trim();
  const isNumeric = /^\d+$/.test(rawCible);
  const seqParam = isNumeric ? Number(rawCible) : null;
  const idParam = isNumeric ? null : rawCible;
  const codeEcranDemande = spec.codeEcran ?? null;

  // 1. Résolution O(1) en mémoire depuis le cache surface projet (invalidé sur toute écriture 2M_*).
  const idxSurface = await _2m_loadProjectSurface(storage, idProjet);
  const surface = _2m_pickSurfaceRow(
    isNumeric ? idxSurface.bySeq.get(seqParam) : idxSurface.byId.get(idParam),
    codeEcranDemande,
  );

  if (!surface) {
    fail('NOT_FOUND', 'mapping.elementNotFound', { idProjet, cle: rawCible });
  }
  if (surface.est_sentinelle) {
    fail('FORBIDDEN_BY_RULE', 'protocole.sentinelNotActionable', { idProjet });
  }
  if (surface.statut_seq === 'archive') {
    fail('FORBIDDEN_BY_RULE', 'protocole.archivedNotActionable', {
      idProjet,
      seqCode: Number(surface.seq_code),
      id2iam: surface.id_2iam,
    });
  }

  const seqCode = Number(surface.seq_code);
  const hasControl = Boolean(surface.code_ecran) && (!codeEcranDemande || surface.code_ecran === codeEcranDemande);

  // 2. Règle fondatrice 2IAM : une case inactive reste visible et son état lisible, mais est refusée en action/écriture !
  if (hasControl && surface.est_actif_controle === false) {
    fail('FORBIDDEN_BY_RULE', 'protocole.controlInactive', {
      idProjet,
      codeEcran: surface.code_ecran,
      id2iam: surface.id_2iam,
      seqCode,
      libelle: surface.libelle_controle,
      estVisible: surface.est_visible,
      estActif: false,
      etatInitial: surface.etat_initial,
    });
  }

  // 3. Contrôle des prérequis séquentiels (`#2`), avec navigation paresseuse via `2M8` UNIQUEMENT si manquant.
  const ecransVisites = new Set(Array.isArray(spec.ecransVisites) ? spec.ecransVisites : []);
  if (spec.ecranActuel) ecransVisites.add(spec.ecranActuel);
  const prerequis = new Set([
    ...(hasControl ? (surface.prerequis_ecran ?? []) : []),
    ...(hasControl ? (surface.prerequis_controle ?? []) : []),
  ]);
  const manquants = [...prerequis].filter((p) => !ecransVisites.has(p)).sort();
  const navigationPrealable = [];

  if (manquants.length > 0) {
    let departNav = spec.ecranActuel ?? null;
    if (!departNav) {
      const plan = await cartographie.listerPlanDuSite(ctx, idProjet);
      departNav = plan.find((e) => e.est_point_entree)?.code_ecran ?? null;
    }
    const chemin = departNav && hasControl
      ? await cartographie.trouverChemin(ctx, idProjet, {
        depart: departNav,
        arrivee: surface.code_ecran,
        dejaVisites: [...ecransVisites],
      })
      : null;

    if (!spec.autoNaviguer || !chemin?.trouve) {
      fail('FORBIDDEN_BY_RULE', 'protocole.prerequisitesMissing', {
        idProjet,
        codeEcran: hasControl ? surface.code_ecran : null,
        id2iam: surface.id_2iam,
        prerequisManquants: manquants,
        cheminSuggere: chemin?.trouve ? chemin : null,
      });
    }
    for (const step of chemin.etapes) {
      ecransVisites.add(step.de);
      ecransVisites.add(step.vers);
      navigationPrealable.push({
        idLien: step.idLien,
        de: step.de,
        vers: step.vers,
        seqCodeDeclencheur: step.seqCodeDeclencheur,
        id2iamDeclencheur: step.id2iamDeclencheur,
      });
    }
  }
  if (hasControl) ecransVisites.add(surface.code_ecran);

  // 4. Exécution Classe A (navigation pure sans effet serveur) ou Classe B (appel amont passerelle + verrou `protocole.iso_strict`).
  const hasContract = Boolean(surface.a_contrat_amont);
  const estClasseA = (hasContract && surface.classe_interaction === 'A' && surface.methode === 'NAV')
    || (!hasContract && hasControl && !surface.incidence_back);

  let resultat;
  if (estClasseA) {
    const ecranArrivee = surface.ecran_arrivee ?? surface.reponse_json?.ecranArrivee ?? (hasControl ? surface.code_ecran : null);
    if (ecranArrivee) ecransVisites.add(ecranArrivee);
    resultat = {
      ok: true,
      classe: 'A',
      idProjet,
      id2iam: surface.id_2iam,
      seqCode,
      coupleLisible: surface.couple_lisible,
      codeEcran: hasControl ? surface.code_ecran : null,
      ecranArrivee,
      statutSortie: 200,
      reponse: { ecranArrivee, navigationPure: true },
      navigationPrealable,
      ecransVisites: [...ecransVisites],
      dureeMs: Math.round((performance.now() - t0) * 1000) / 1000,
    };
  } else {
    // Verrou production `protocole.iso_strict = true` : bloque toute exécution Classe B non encore prouvée 100 % ISO !
    if (surface.politique_iso_strict && !surface.iso_verifie) {
      fail('FORBIDDEN_BY_RULE', 'protocole.isoRequired', {
        idProjet,
        id2iam: surface.id_2iam,
        seqCode,
        idCapture: surface.id_capture ?? null,
      });
    }

    const transport = spec.transportAmont ?? services.hostTranslator;
    if (typeof transport !== 'function') fail('VALIDATION', 'protocole.transportRequired');

    const methode = spec.methode ?? surface.methode ?? 'POST';
    const cibleAmont = spec.cibleAmont ?? surface.cible_amont;
    if (!cibleAmont) fail('VALIDATION', 'protocole.upstreamTargetMissing', { id2iam: surface.id_2iam, seqCode });

    const entetes = { ...(surface.entetes_json ?? {}), ...(spec.entetes ?? {}) };
    const requete = { ...(surface.requete_json ?? {}), ...(spec.payload ?? spec.requete ?? {}) };
    const cibleHote = String(spec.cibleHote ?? idxSurface.cibleHote ?? '').trim() || null;

    const demande = {
      idProjet,
      id2iam: surface.id_2iam,
      seqCode,
      coupleLisible: surface.couple_lisible,
      codeEcran: hasControl ? surface.code_ecran : null,
      methode,
      cibleAmont,
      cibleHote,
      entetes,
      requete,
    };

    const brut = await transport(demande, ctx);
    const statutSortie = Number(brut?.statutSortie ?? brut?.status ?? 200);
    const reponse = brut?.reponse ?? brut?.body ?? brut ?? {};
    const ecranArrivee = surface.ecran_arrivee ?? (hasControl ? surface.code_ecran : null);
    if (ecranArrivee) ecransVisites.add(ecranArrivee);

    if (spec.journaliser !== false && storage?.database) {
      await storage.database.transaction(async (client) => {
        await storage.writeJournal(client, {
          scopeId: ctx?.scopeId ?? idProjet,
          action: `2iam.executer:${methode}:${cibleAmont}`,
          requestKey: spec.requestKey ?? null,
          updated: [surface.id_2iam],
        });
      });
    }

    resultat = {
      ok: statutSortie >= 200 && statutSortie < 400,
      classe: 'B',
      idProjet,
      id2iam: surface.id_2iam,
      seqCode,
      coupleLisible: surface.couple_lisible,
      codeEcran: hasControl ? surface.code_ecran : null,
      ecranArrivee,
      idStatutRetour: surface.id_statut_retour ?? null,
      methode,
      cibleAmont,
      requeteEnvoyee: requete,
      statutSortie,
      reponse,
      navigationPrealable,
      ecransVisites: [...ecransVisites],
      dureeMs: Math.round((performance.now() - t0) * 1000) / 1000,
    };
  }

  await services.emitTrace({
    at: new Date().toISOString(),
    type: '2iam_interaction',
    idProjet,
    classe: resultat.classe,
    seqCode: resultat.seqCode,
    id2iam: resultat.id2iam,
    statutSortie: resultat.statutSortie,
    dureeMs: resultat.dureeMs,
  });

  return resultat;
}

/**
 * Exécute un parcours guidé à la volée (linéaire ou à branches de reprise documentées `#8`) via le protocole amont.
 */
export async function _2m_executeGuidedFlow({
  ctx,
  idProjet,
  spec,
  executerInteraction,
  fail,
}) {
  const parcours = spec.parcours ?? spec;
  const etapes = Array.isArray(parcours?.etapes) ? parcours.etapes : [];
  if (!etapes.length) fail('VALIDATION', 'protocole.emptyFlow');

  const maxEtapes = Math.max(1, Math.min(200, Number(spec.maxEtapes ?? 50)));
  const indexParId = new Map(etapes.map((e, i) => [e.idEtape ?? `etape_${i + 1}`, i]));
  const env = {
    contexte: { ...(spec.contexteInitial ?? {}) },
    etapes: {},
  };

  let ecransVisites = [...(spec.ecransVisites ?? [])];
  let ecranActuel = spec.depart ?? null;
  if (ecranActuel && !ecransVisites.includes(ecranActuel)) ecransVisites.push(ecranActuel);

  const historique = [];
  let cursor = 0;
  let compteur = 0;
  let statutFinal = 'termine';

  while (cursor >= 0 && cursor < etapes.length) {
    compteur += 1;
    if (compteur > maxEtapes) {
      statutFinal = 'limite_etapes_atteinte';
      break;
    }

    const stepDef = etapes[cursor];
    const idEtape = stepDef.idEtape ?? `etape_${cursor + 1}`;
    const payload = stepDef.payload ? _2m_interpolatePayload(stepDef.payload, env) : undefined;

    const res = await executerInteraction(ctx, idProjet, {
      cible: stepDef.cible,
      codeEcran: stepDef.codeEcran,
      methode: stepDef.methode,
      cibleAmont: stepDef.cibleAmont,
      cibleHote: stepDef.cibleHote ?? spec.cibleHote,
      entetes: stepDef.entetes,
      payload,
      ecranActuel,
      ecransVisites,
      autoNaviguer: stepDef.autoNaviguer ?? Boolean(spec.autoNaviguer),
      transportAmont: stepDef.transportAmont ?? spec.transportAmont,
      journaliser: spec.journaliser,
    });

    env.etapes[idEtape] = res.reponse;
    ecransVisites = res.ecransVisites;
    if (res.ecranArrivee) ecranActuel = res.ecranArrivee;

    let branchePrise = 'suivant';
    let nextIdx = cursor + 1;

    if (Array.isArray(stepDef.branches) && stepDef.branches.length > 0) {
      const matched = stepDef.branches.find((b) => _2m_matchesBranch(b.quand, res));
      if (matched) {
        branchePrise = matched.allerA;
        if (matched.allerA === 'FIN') {
          statutFinal = 'termine';
          nextIdx = etapes.length;
        } else if (matched.allerA === 'ECHEC') {
          statutFinal = 'echec_branche';
          nextIdx = etapes.length;
        } else if (indexParId.has(matched.allerA)) {
          nextIdx = indexParId.get(matched.allerA);
        } else {
          fail('VALIDATION', 'protocole.unknownBranch', { idEtape, cible: matched.allerA });
        }
      }
    } else if (!res.ok && stepDef.arreterSurErreur !== false) {
      statutFinal = 'erreur_etape';
      nextIdx = etapes.length;
    }

    historique.push({
      ordre: compteur,
      idEtape,
      branchePrise,
      ...res,
    });
    cursor = nextIdx;
  }

  return {
    idProjet,
    idParcours: parcours.idParcours ?? 'parcours_guide',
    typeParcours: 'guide',
    statutFinal,
    ok: statutFinal === 'termine',
    nbEtapesExecutees: historique.length,
    ecranFinal: ecranActuel,
    ecransVisites,
    historique,
  };
}

/**
 * Fabrique un client protocole léger pour toute IA ou adaptateur externe s'appuyant sur `2m_shell`.
 * Conserve uniquement l'état de navigation courant (`ecranActuel`, `ecransVisites`) et appelle `2M9` / `2M8` / `2M6`.
 */
export function _2m_createProtocolClient(engine, { idProjet, transportAmont = null, ctx = null, depart = null, cibleHote = null } = {}) {
  const effectiveCtx = ctx ?? { scopeId: idProjet, actorId: 'client-protocole' };
  let ecranActuel = depart;
  const ecransVisites = new Set(depart ? [depart] : []);

  return Object.freeze({
    idProjet,
    etatNavigation: () => ({ ecranActuel, ecransVisites: [...ecransVisites] }),
    async allerVers(ecranCible, { eviterIncidenceBack = false } = {}) {
      const plan = await engine.cartographie.trouverChemin(effectiveCtx, idProjet, {
        depart: ecranActuel ?? ecranCible,
        arrivee: ecranCible,
        dejaVisites: [...ecransVisites],
        eviterIncidenceBack,
      });
      if (!plan.trouve) return { ok: false, ...plan };
      for (const ec of plan.ecransTraverses) ecransVisites.add(ec);
      ecranActuel = ecranCible;
      return { ok: true, ...plan, ecranActuel };
    },
    async executer(cible, payload = {}, options = {}) {
      const res = await engine.protocole.executerInteraction(effectiveCtx, idProjet, {
        cible,
        payload,
        ecranActuel,
        ecransVisites: [...ecransVisites],
        transportAmont: options.transportAmont ?? transportAmont,
        ...(options.cibleHote !== undefined || cibleHote ? { cibleHote: options.cibleHote ?? cibleHote } : {}),
        ...options,
      });
      for (const ec of res.ecransVisites) ecransVisites.add(ec);
      if (res.ecranArrivee) ecranActuel = res.ecranArrivee;
      return res;
    },
    async executerParcours(parcours, options = {}) {
      const res = await engine.protocole.executerParcours(effectiveCtx, idProjet, {
        parcours,
        depart: options.depart ?? ecranActuel,
        ecransVisites: [...ecransVisites],
        transportAmont: options.transportAmont ?? transportAmont,
        ...(options.cibleHote !== undefined || cibleHote ? { cibleHote: options.cibleHote ?? cibleHote } : {}),
        ...options,
      });
      for (const ec of res.ecransVisites) ecransVisites.add(ec);
      if (res.ecranFinal) ecranActuel = res.ecranFinal;
      return res;
    },
    lireEcran(codeEcran) {
      return engine.cartographie.exporterEcranAnnote(effectiveCtx, idProjet, codeEcran);
    },
    resoudre(cle) {
      return engine.mapping.resoudreElement(effectiveCtx, idProjet, cle);
    },
    couvertureIso() {
      return engine.protocole.mesurerCouvertureIso(effectiveCtx, idProjet);
    },
  });
}
