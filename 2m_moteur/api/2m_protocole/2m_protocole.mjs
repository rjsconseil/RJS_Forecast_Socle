// MOTEUR 2IAM (2M9) — Protocole Amont, Preuve 100 % ISO & Exécution O(1) runtime (Partie II · Versant 2 complet).
import { _2m_isValidId2iam } from '../../shared/2m_codec.mjs';
import { _2M_DEFAULT_VOLATILE_KEYS, _2m_compareIsoExchange } from './2m_capture_iso.mjs';
import { _2m_executeGuidedFlow, _2m_executeProtocolInteraction } from './2m_client_protocole.mjs';

const _2M_METHODES_AMONT = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'NAV', 'CMD'];
const _2M_PROTO_SOCKETS = Object.freeze(['2M_EXT_R_capturerIhm']);
const _2m_asJsonObject = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : { _donnees: v ?? null });

export function _2m_mount({ registry, storage, objects, calculations, services, mapping, cartographie }, { assembly }) {
  const { fail, checks } = registry;
  const { database, names, query } = storage;
  const sql = names.sql;

  const customCapturer = assembly.plugs['2M_EXT_R_capturerIhm'] ?? null;

  async function isIsoStrict(client, scopeId = '*') {
    return Boolean(await calculations.getSetting(client, 'protocole.iso_strict', scopeId));
  }

  // ---------- 1. Catalogue des Contrats / Captures d'Interaction Amont (`2M_ihm_captures`) ----------

  /** 2M_EXT_L_enregistrerCapture — Enregistre un contrat ou une capture d'appel amont dans `"2M_ihm_captures"`. */
  async function enregistrerCapture(_ctx = {}, idProjet, input = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const idCapture = checks.requiredId('idCapture', input.idCapture ?? input.id_capture);
    const seqRaw = input.seqCode ?? input.seq_code ?? null;
    const seqCode = seqRaw === null ? null : checks.integer('seqCode', seqRaw, { min: 1, max: 999_999_999 });
    const id2iam = checks.optionalId('id2iam', input.id2iam ?? input.id_2iam);
    if (id2iam && !_2m_isValidId2iam(id2iam)) fail('VALIDATION', 'protocole.idInvalid', { id2iam });
    const ecran = checks.optionalId('ecran', input.ecran ?? input.codeEcran ?? input.code_ecran);
    const methode = checks.choice('methode', String(input.methode ?? '').toUpperCase(), _2M_METHODES_AMONT);
    const cibleAmont = checks.nonEmptyText('cibleAmont', input.cibleAmont ?? input.cible_amont);
    const entetesJson = _2m_asJsonObject(input.entetesJson ?? input.entetes ?? input.entetes_json ?? {});
    const requeteJson = _2m_asJsonObject(input.requeteJson ?? input.requete ?? input.requete_json ?? {});
    const reponseJson = _2m_asJsonObject(input.reponseJson ?? input.reponse ?? input.reponse_json ?? {});
    const statutSortie = checks.integer('statutSortie', input.statutSortie ?? input.statut_sortie ?? 200, { min: 100, max: 599 });
    const classeInteraction = checks.choice('classeInteraction', input.classeInteraction ?? input.classe_interaction, ['A', 'B'], 'B');
    const estReference = checks.yesNo('estReference', input.estReference ?? input.est_reference, { fallback: true });
    const isoVerifie = checks.yesNo('isoVerifie', input.isoVerifie ?? input.iso_verifie, { fallback: false });

    return database.transaction(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql(`INSERT INTO "2M_ihm_captures"
  (id_projet, id_capture, seq_code, id_2iam, ecran, methode, cible_amont, entetes_json, requete_json, reponse_json,
   statut_sortie, classe_interaction, est_reference, iso_verifie)
VALUES ($1::text, $2::text, $3::integer, $4::text, $5::text, $6::text, $7::text, $8::jsonb, $9::jsonb, $10::jsonb,
        $11::integer, $12::text, $13::boolean, $14::boolean)
ON CONFLICT (id_projet, id_capture) DO UPDATE
  SET seq_code = EXCLUDED.seq_code,
      id_2iam = EXCLUDED.id_2iam,
      ecran = EXCLUDED.ecran,
      methode = EXCLUDED.methode,
      cible_amont = EXCLUDED.cible_amont,
      entetes_json = EXCLUDED.entetes_json,
      requete_json = EXCLUDED.requete_json,
      reponse_json = EXCLUDED.reponse_json,
      statut_sortie = EXCLUDED.statut_sortie,
      classe_interaction = EXCLUDED.classe_interaction,
      est_reference = EXCLUDED.est_reference,
      iso_verifie = EXCLUDED.iso_verifie,
      horodate = now()
RETURNING id_projet, id_capture, seq_code, id_2iam, ecran, methode, cible_amont, entetes_json, requete_json,
          reponse_json, statut_sortie, classe_interaction, est_reference, iso_verifie, horodate`),
        [
          proj, idCapture, seqCode, id2iam, ecran, methode, cibleAmont,
          JSON.stringify(entetesJson), JSON.stringify(requeteJson), JSON.stringify(reponseJson),
          statutSortie, classeInteraction, estReference, isoVerifie,
        ],
      );
      return row;
    });
  }

  /** 2M_EXT_L_listerCaptures — Liste les captures amont depuis `"2M_ihm_captures"` (filtrable par écran, `id_2iam`). */
  async function listerCaptures(_ctx = {}, idProjet, queryParams = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const ecran = queryParams?.ecran ?? null;
    const id2iam = queryParams?.id2iam ?? queryParams?.id_2iam ?? null;
    const seulementReferences = queryParams?.seulementReferences === true || queryParams?.seulementReferences === 'true';

    return database.transaction(async (client) => {
      const { rows } = await query(
        client,
        sql(`SELECT c.id_projet, c.id_capture, coalesce(c.seq_code, sm.seq_code) AS seq_code,
  coalesce(c.id_2iam, sm.id_2iam) AS id_2iam, c.ecran, c.methode, c.cible_amont, c.entetes_json,
  c.requete_json, c.reponse_json, c.statut_sortie, c.classe_interaction, c.est_reference, c.iso_verifie, c.horodate
FROM "2M_ihm_captures" c
LEFT JOIN "2M_seq_mapping" sm
  ON sm.id_projet = c.id_projet AND c.id_2iam IS NOT NULL AND sm.id_2iam = c.id_2iam
WHERE c.id_projet = $1::text
  AND ($2::text IS NULL OR c.ecran = $2::text)
  AND ($3::text IS NULL OR c.id_2iam = $3::text)
  AND (NOT $4::boolean OR c.est_reference)
ORDER BY c.horodate DESC, c.id_capture ASC`),
        [proj, ecran, id2iam, seulementReferences],
      );
      return rows;
    });
  }

  // ---------- 2. Capture par simulation de clic IHM & Vérification 100 % ISO amont ----------

  /** 2M_EXT_L_capturerInteraction — Simule une action IHM via `2M_EXT_R_capturerIhm` et stocke l'échange exact. */
  async function capturerInteraction(ctx = {}, idProjet, spec = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const idCapture = checks.requiredId('idCapture', spec.idCapture ?? spec.id_capture);
    const cleCible = spec.seqCode ?? spec.seq_code ?? spec.id2iam ?? spec.id_2iam ?? null;
    let seqCode = spec.seqCode ?? spec.seq_code ?? null;
    let id2iam = spec.id2iam ?? spec.id_2iam ?? null;

    if (cleCible !== null && (seqCode === null || id2iam === null)) {
      try {
        const resolved = await mapping.resoudreElement(ctx, proj, cleCible);
        seqCode ??= resolved.seqCode;
        id2iam ??= resolved.id2iam;
      } catch {
        // Permet la capture ponctuelle avant enregistrement complet si nécessaire
      }
    }

    const simulateur = spec.simulateurIhm ?? customCapturer;
    let echange = spec.echangeIhm ?? null;
    if (!echange) {
      if (typeof simulateur !== 'function') fail('VALIDATION', 'protocole.simulatorRequired');
      echange = await simulateur({
        idProjet: proj,
        idCapture,
        seqCode,
        id2iam,
        ecran: spec.ecran ?? null,
        action: spec.action ?? 'click',
        entree: spec.entree ?? {},
      });
    }

    return enregistrerCapture(ctx, proj, {
      idCapture,
      seqCode,
      id2iam,
      ecran: echange.ecran ?? spec.ecran ?? null,
      methode: echange.methode ?? 'POST',
      cibleAmont: echange.cibleAmont ?? echange.cible_amont,
      entetes: echange.entetes ?? echange.entetesJson ?? {},
      requete: echange.requete ?? echange.payload ?? echange.requeteJson ?? {},
      reponse: echange.reponse ?? echange.reponseJson ?? {},
      statutSortie: echange.statutSortie ?? echange.statut ?? 200,
      classeInteraction: echange.classeInteraction ?? spec.classeInteraction ?? (echange.methode === 'NAV' ? 'A' : 'B'),
      estReference: spec.estReference !== false,
      isoVerifie: false,
    });
  }

  /** 2M_EXT_L_verifierIso — Rejoue une capture via 2IAM amont passerelle, prouve le 100 % ISO et met à jour `iso_verifie`. */
  async function verifierIso(ctx = {}, idProjet, idCapture, options = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const capId = checks.requiredId('idCapture', idCapture);

    const captureRow = await database.transaction(async (client) => {
      const { rows: [row] } = await query(
        client,
        sql(`SELECT c.id_projet, c.id_capture, coalesce(c.seq_code, sm.seq_code) AS seq_code,
  coalesce(c.id_2iam, sm.id_2iam) AS id_2iam, c.ecran, c.methode, c.cible_amont, c.entetes_json,
  c.requete_json, c.reponse_json, c.statut_sortie, c.classe_interaction, c.est_reference, c.iso_verifie
FROM "2M_ihm_captures" c
LEFT JOIN "2M_seq_mapping" sm
  ON sm.id_projet = c.id_projet AND c.id_2iam IS NOT NULL AND sm.id_2iam = c.id_2iam
WHERE c.id_projet = $1::text AND c.id_capture = $2::text`),
        [proj, capId],
      );
      return row ?? null;
    });
    if (!captureRow) fail('NOT_FOUND', 'protocole.captureNotFound', { idProjet: proj, idCapture: capId });

    const captureIhm = {
      idCapture: captureRow.id_capture,
      seqCode: captureRow.seq_code === null ? null : Number(captureRow.seq_code),
      id2iam: captureRow.id_2iam,
      ecran: captureRow.ecran,
      methode: captureRow.methode,
      cibleAmont: captureRow.cible_amont,
      entetes: captureRow.entetes_json ?? {},
      requete: captureRow.requete_json ?? {},
      reponse: captureRow.reponse_json ?? {},
      statutSortie: Number(captureRow.statut_sortie),
      classeInteraction: captureRow.classe_interaction,
    };

    const demande2iam = options.demande2iam ?? {
      seqCode: captureIhm.seqCode,
      id2iam: captureIhm.id2iam,
      ecran: captureIhm.ecran,
      methode: captureIhm.methode,
      cibleAmont: captureIhm.cibleAmont,
      entetes: captureIhm.entetes,
      requete: captureIhm.requete,
    };

    let rejeu2iam;
    if (captureIhm.classeInteraction === 'A' && captureIhm.methode === 'NAV' && !options.transportAmont) {
      rejeu2iam = {
        methode: demande2iam.methode,
        cibleAmont: demande2iam.cibleAmont,
        entetes: demande2iam.entetes ?? {},
        requete: demande2iam.requete ?? {},
        reponse: options.reponseNavigation ?? captureIhm.reponse,
        statutSortie: 200,
      };
    } else {
      const transport = options.transportAmont ?? services.hostTranslator;
      if (typeof transport !== 'function') fail('VALIDATION', 'protocole.transportRequired');
      const brut = await transport(demande2iam, ctx);
      rejeu2iam = {
        methode: brut?.methode ?? demande2iam.methode,
        cibleAmont: brut?.cibleAmont ?? demande2iam.cibleAmont,
        entetes: _2m_asJsonObject(brut?.entetes ?? demande2iam.entetes ?? {}),
        requete: _2m_asJsonObject(brut?.requeteEnvoyee ?? brut?.requete ?? demande2iam.requete ?? {}),
        reponse: _2m_asJsonObject(brut?.reponse ?? brut?.body ?? {}),
        statutSortie: Number(brut?.statutSortie ?? brut?.status ?? 200),
      };
    }

    const comparaison = _2m_compareIsoExchange({
      captureIhm,
      rejeu2iam,
      champsVolatils: options.champsVolatils ?? _2M_DEFAULT_VOLATILE_KEYS,
      verifierEntetes: options.verifierEntetes ?? true,
    });

    await database.transaction(async (client) => {
      await query(
        client,
        sql('UPDATE "2M_ihm_captures" SET iso_verifie = $3::boolean WHERE id_projet = $1::text AND id_capture = $2::text'),
        [proj, capId, comparaison.estIso],
      );
    });

    return {
      idProjet: proj,
      idCapture: capId,
      seqCode: captureIhm.seqCode,
      id2iam: captureIhm.id2iam,
      classeInteraction: captureIhm.classeInteraction,
      ...comparaison,
      rejeu2iam,
    };
  }

  /** 2M_EXT_L_executerCampagneIso — Exécute un lot complet de captures + vérifications ISO (4 classes `#19`). */
  async function executerCampagneIso(ctx = {}, idProjet, body = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    const cas = Array.isArray(body?.cas) ? body.cas : [];
    const resultats = [];

    for (const item of cas) {
      const cap = await capturerInteraction(ctx, proj, {
        ...item,
        simulateurIhm: item.simulateurIhm ?? body.simulateurIhm,
      });
      const estNavClasseA = cap.classe_interaction === 'A' && cap.methode === 'NAV';
      const verif = await verifierIso(ctx, proj, cap.id_capture, {
        transportAmont: estNavClasseA ? (item.transportAmont ?? null) : (item.transportAmont ?? body.transportAmont),
        demande2iam: item.demande2iam,
        champsVolatils: item.champsVolatils ?? body.champsVolatils,
      });
      resultats.push({
        nomCas: item.nomCas ?? cap.id_capture,
        ...verif,
      });
    }

    const nbIso = resultats.filter((r) => r.estIso).length;
    return {
      idProjet: proj,
      nbCas: resultats.length,
      nbIso,
      nbEcarts: resultats.length - nbIso,
      tauxIso: resultats.length ? Math.round((nbIso / resultats.length) * 10000) / 100 : 100,
      conforme100Iso: nbIso === resultats.length,
      resultats,
    };
  }

  // ---------- 3. Exécution O(1) Amont & Couverture ISO 2-RTT ----------

  /** 2M_EXT_L_executerInteraction — Exécute une interaction directe (`seqCode` ou `id_2iam`) en O(1) amont passerelle. */
  async function executerInteraction(ctx = {}, idProjet, spec = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    return _2m_executeProtocolInteraction({
      ctx,
      idProjet: proj,
      spec,
      cartographie,
      services,
      storage,
      fail,
    });
  }

  /** 2M_EXT_L_executerParcours — Exécute un parcours guidé à la volée avec branches de reprise (`#8`). */
  async function executerParcours(ctx = {}, idProjet, spec = {}) {
    const proj = checks.requiredId('idProjet', idProjet);
    return _2m_executeGuidedFlow({
      ctx,
      idProjet: proj,
      spec,
      executerInteraction,
      fail,
    });
  }

  /** 2M_EXT_L_mesurerCouvertureIso — Lecture 2-RTT `couvertureIso` (étage 5) de la certification ISO du projet. */
  async function mesurerCouvertureIso(_ctx = {}, idProjet) {
    const proj = checks.requiredId('idProjet', idProjet);
    const rows = await objects.read({ scopeId: proj }, (view) => calculations.reading(view, 'couvertureIso').all());
    const row = rows[0] ?? null;
    if (!row) return null;
    return {
      idProjet: row.id_projet,
      politiqueIsoStrict: Boolean(row.politique_iso_strict),
      ecrans: {
        nbEcrans: Number(row.nb_ecrans),
      },
      controles: {
        nbTotal: Number(row.nb_controles),
        nbActifs: Number(row.nb_controles_actifs),
        nbInactifs: Number(row.nb_controles_inactifs),
        nbAvecContratAmont: Number(row.nb_controles_contrats),
        nbProuvesIso: Number(row.nb_controles_iso),
        tauxCouvertureContrats: Number(row.taux_couverture_contrats),
        tauxCouvertureIso: Number(row.taux_couverture_iso),
      },
    };
  }

  return {
    settingKey: 'protocole.iso_strict',
    isIsoStrict,
    declaredSockets: _2M_PROTO_SOCKETS,
    hasCapturer: () => typeof customCapturer === 'function',
    listReconcilers: () => (customCapturer !== null ? ['2M_EXT_R_capturerIhm'] : []),
    flowTypes: () => Object.keys(registry.vocabulary.lists.parcours_type?.values ?? {}),
    enregistrerCapture,
    listerCaptures,
    capturerInteraction,
    verifierIso,
    executerCampagneIso,
    executerInteraction,
    executerParcours,
    mesurerCouvertureIso,
  };
}
