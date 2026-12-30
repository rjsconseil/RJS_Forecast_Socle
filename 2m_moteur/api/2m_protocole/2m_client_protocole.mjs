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

/**
 * Exécute une interaction protocole unitaire (`2M_EXT_L_executerInteraction`) en O(1) via `"2M_EXT_4_surface_execution"`.
 * 1 seule requête SQL indexée résout séquence, contrôle, prérequis, contrat amont, statut ISO et politique `protocole.iso_strict`.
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

  // 1. Résolution O(1) unique depuis le piston étage 4 `"2M_EXT_4_surface_execution"` (0 chargement complet des écrans).
  const surface = await storage.database.transaction(async (client) => {
    const { rows: [row] } = await storage.query(
      client,
      storage.names.sql(`SELECT id_projet, seq_code, id_2iam, couple_lisible, est_sentinelle, est_actif_seq, statut_seq,
  code_ecran, route_ecran, est_point_entree, est_accessible_direct, prerequis_ecran,
  type_controle, libelle_controle, zone, est_visible, est_actif_controle, incidence_back,
  prerequis_controle, etat_initial, ecran_arrivee, id_statut_retour,
  id_capture, methode, cible_amont, entetes_json, requete_json, reponse_json,
  statut_sortie, classe_interaction, iso_verifie, a_contrat_amont, politique_iso_strict
FROM "2M_EXT_4_surface_execution"
WHERE id_projet = $1::text
  AND (($2::integer IS NOT NULL AND seq_code = $2::integer) OR ($3::text IS NOT NULL AND id_2iam = $3::text))
  AND ($4::text IS NULL OR code_ecran IS NULL OR code_ecran = $4::text)
ORDER BY (CASE WHEN $4::text IS NOT NULL AND code_ecran = $4::text THEN 0 ELSE 1 END),
         (code_ecran IS NOT NULL) DESC,
         est_actif_controle DESC NULLS LAST
LIMIT 1`),
      [idProjet, seqParam, idParam, codeEcranDemande],
    );
    return row ?? null;
  });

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

    const demande = {
      idProjet,
      id2iam: surface.id_2iam,
      seqCode,
      coupleLisible: surface.couple_lisible,
      codeEcran: hasControl ? surface.code_ecran : null,
      methode,
      cibleAmont,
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
export function _2m_createProtocolClient(engine, { idProjet, transportAmont = null, ctx = null, depart = null } = {}) {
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
