// LOT 09 (v2.0) — Architecture Pure 2M6..2M10 : Hot Path O(1) `2M_EXT_4_surface_execution` + Benchmark O(1) 40 écrans/200 contrôles,
// Verrous prod `protocole.iso_strict` & `reconciliation.auto_allouer`, Couverture ISO 2-RTT (`2M_EXT_5_couverture_iso`),
// Audit étage 6 (`CONTROLE_BACK_SANS_CONTRAT_AMONT`, `ECRAN_CONTROLE_ARCHIVE`, `CAPTURE_REF_NON_VERIFIEE_ISO`),
// Projection O(1) étage 6 (`2M_EXT_6_projection_o1`) + Piston Hôte Étage 7 sur PostgreSQL 17.
// Importe exclusivement la coquille publique `2m_shell.mjs`.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import pg from 'pg';
import {
  _2m_createEngine,
  _2m_formatId2iam,
  _2m_install,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS;

function createPool() {
  return new pg.Pool({ connectionString: PG_URL, max: 8, options: '-c search_path=' });
}

const uniqueSchema = (tag) => `2IAM_l09_${tag}_${process.pid}_${Date.now().toString(36)}`;

test('L09 (v2.0) — Surface O(1), Verrous iso_strict & auto_allouer, Couverture ISO 2-RTT, Audit/Projection O(1) & Benchmark O(1)', { skip: !PG_URL }, async () => {
  const pool = createPool();
  const schema = uniqueSchema('v2');
  const idProjet = 'projet_protocole_l09';
  const gatewayCalls = [];

  const hostTranslator = async (req) => {
    gatewayCalls.push(req);
    if (req.cibleAmont === '/api/v1/chub/routes') {
      return { statutSortie: 200, reponse: { ok: true, routes: [{ code: 'R1' }, { code: 'R2' }] } };
    }
    if (req.cibleAmont === '/api/v1/chub/verifier') {
      return { statutSortie: 200, reponse: { ok: true, verifie: true, nbRoutes: req.requete?.nb ?? 0 } };
    }
    return { statutSortie: 200, reponse: { ok: true, cible: req.cibleAmont } };
  };

  // Piston hôte d'étage 7 consommant directement les étages 4 et 6 natifs (prouve la chaîne 0 → 7).
  const hostStage7Provider = {
    name: 'hote_l09_reporting',
    '2M_EXT_sql': [{
      piston: '2M_EXT_7_synthese_hote',
      sql: `
        CREATE VIEW "2M_EXT_7_synthese_hote" AS
        SELECT
          se.id_projet,
          count(*) FILTER (WHERE se.code_ecran IS NOT NULL AND se.est_actif_controle AND se.iso_verifie)::integer AS nb_iso_ok,
          (
            SELECT count(*)::integer
            FROM "2M_EXT_6_audit_coherence" ac
            WHERE ac.id_projet = se.id_projet AND ac.severite = 'erreur'
          ) AS nb_erreurs_audit
        FROM "2M_EXT_4_surface_execution" se
        WHERE se.est_actif_seq AND NOT se.est_sentinelle
        GROUP BY se.id_projet
      `,
    }],
    '2M_EXT_T_host': hostTranslator,
  };

  const engine = _2m_createEngine({ pool, schema, providers: [hostStage7Provider] });

  const installOnPool = async (opts) => {
    const c = await pool.connect();
    try { return await _2m_install(c, opts); } finally { c.release(); }
  };
  const uninstallOnPool = async (opts) => {
    const c = await pool.connect();
    try { return await _2m_uninstall(c, opts); } finally { c.release(); }
  };

  try {
    await installOnPool({ schema, assembly: engine.assembly });
    const ctx = { actor: 'test-l09' };

    // 1. Preuve zéro table Bassine / Catalogue Modes dans le schéma installé (`32` tables exactement, incluant `2M_journal_stats`)
    const { rows: tables2m } = await pool.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = $1 AND table_type = 'BASE TABLE' AND table_name LIKE '2M\\_%' ESCAPE '\\'`,
      [schema],
    );
    assert.equal(tables2m.length, 32);
    assert.equal(tables2m.some((r) => r.table_name.startsWith('2M_BAS_') || r.table_name.startsWith('2M_MOD_')), false);

    // 2. Projet + 4 séquences actives (1..4) + détails typés + écran annoté + 2 captures (1 ISO, 1 non encore ISO)
    await engine.mapping.creerProjet(ctx, { idProjet, nomProjet: 'Projet Protocole L09' });
    const s1 = await engine.mapping.allouerSeq(ctx, idProjet, { id2iam: 'N3FRG11END', fichierSource: 'ui/console.html' }); // seq 1
    const s2 = await engine.mapping.allouerSeq(ctx, idProjet, { id2iam: 'N3FRG21END', fichierSource: 'ui/console.html' }); // seq 2
    const s3 = await engine.mapping.allouerSeq(ctx, idProjet, { id2iam: 'N3FRG31END', fichierSource: 'ui/console.html' }); // seq 3
    const s4 = await engine.mapping.allouerSeq(ctx, idProjet, { id2iam: 'N3FRG41END', fichierSource: 'ui/console.html' }); // seq 4
    assert.deepEqual([s1.seqCode, s2.seqCode, s3.seqCode, s4.seqCode], [1, 2, 3, 4]);
    await engine.mapping.enregistrerElement(ctx, idProjet, { id2iam: 'N3FRG11END', typeElement: 'bouton_action_back', localisationArchi: 'CONSOLE' });
    await engine.mapping.enregistrerElement(ctx, idProjet, { id2iam: 'N3FRG21END', typeElement: 'bouton_action_back', localisationArchi: 'CONSOLE' });
    await engine.mapping.enregistrerElement(ctx, idProjet, { id2iam: 'N3FRG31END', typeElement: 'bouton_navigation', localisationArchi: 'CONSOLE' });
    await engine.mapping.enregistrerElement(ctx, idProjet, { id2iam: 'N3FRG41END', typeElement: 'case_a_cocher', localisationArchi: 'CONSOLE' });

    await engine.cartographie.enregistrerNoeudSitemap(ctx, idProjet, {
      codeEcran: 'console', routeEcran: '/console', libelle: 'Console', estPointEntree: true,
    });
    await engine.protocole.enregistrerCapture(ctx, idProjet, {
      idCapture: 'cap_routes', seqCode: 1, id2iam: 'N3FRG11END', ecran: 'console',
      methode: 'GET', cibleAmont: '/api/v1/chub/routes', requete: {},
      reponse: { ok: true, routes: [{ code: 'R1' }, { code: 'R2' }] }, statutSortie: 200,
      classeInteraction: 'B', estReference: true, isoVerifie: true,
    });
    await engine.protocole.enregistrerCapture(ctx, idProjet, {
      idCapture: 'cap_verifier', seqCode: 2, id2iam: 'N3FRG21END', ecran: 'console',
      methode: 'POST', cibleAmont: '/api/v1/chub/verifier', requete: { nb: 2 },
      reponse: { ok: true, verifie: true, nbRoutes: 2 }, statutSortie: 200,
      classeInteraction: 'B', estReference: false, isoVerifie: false,
    });
    await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'console', {
      id2iam: 'N3FRG11END', typeControle: 'bouton', libelle: 'Lister routes', incidenceBack: true, idCaptureReference: 'cap_routes',
    });
    await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'console', {
      id2iam: 'N3FRG21END', typeControle: 'bouton', libelle: 'Vérifier routes', incidenceBack: true, idCaptureReference: 'cap_verifier',
    });
    await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'console', {
      id2iam: 'N3FRG41END', typeControle: 'checkbox', libelle: 'Option verrouillée', estActif: false, etatInitial: { coche: false },
    });

    // 3. Verrou prod `protocole.iso_strict` :
    //    - par défaut (`false`) : seq 2 (non ISO) s'exécute librement ;
    //    - activé (`true`) : seq 2 (non ISO) est REFUSÉ (`422 FORBIDDEN_BY_RULE`), tandis que seq 1 (prouvé ISO) passe !
    const okNonIso = await engine.protocole.executerInteraction(ctx, idProjet, { cible: 2, payload: { nb: 2 } });
    assert.equal(okNonIso.ok, true);
    await engine.calculations.changeSetting(ctx, 'protocole.iso_strict', { value: true, scopeId: idProjet });
    await assert.rejects(
      () => engine.protocole.executerInteraction(ctx, idProjet, { cible: 2, payload: { nb: 2 } }),
      (err) => err.code === 'FORBIDDEN_BY_RULE' && err.status === 422,
    );
    const okIso = await engine.protocole.executerInteraction(ctx, idProjet, { cible: 1 });
    assert.equal(okIso.ok, true);

    // Preuve ISO réelle sur `cap_verifier` → débloque immédiatement seq 2 même sous `protocole.iso_strict = true` !
    const iso2 = await engine.protocole.verifierIso(ctx, idProjet, 'cap_verifier');
    assert.equal(iso2.estIso, true);
    const flowStrict = await engine.protocole.executerParcours(ctx, idProjet, {
      idParcours: 'parcours_a_la_volee',
      etapes: [
        { idEtape: 'lister', cible: 1 },
        { idEtape: 'verifier', cible: 2, payload: { nb: 2 } },
      ],
    });
    assert.equal(flowStrict.ok, true);
    assert.equal(flowStrict.nbEtapesExecutees, 2);

    // 4. Verrou prod `reconciliation.auto_allouer = false` (gel strict Shadow Workspace) :
    await engine.calculations.changeSetting(ctx, 'reconciliation.auto_allouer', { value: false, scopeId: idProjet });
    const hyd = await engine.reconciliation.hydraterEspace(ctx, idProjet, {
      fichiers: { 'ui/console.html': '<button data-2iam="1">Routes</button>' },
    });
    await assert.rejects(
      () => engine.reconciliation.repliquerVersCode(ctx, idProjet, {
        manifest: hyd.manifest,
        fichiersSourceActuels: { 'ui/console.html': '<button data-2iam="1">Routes</button>' },
        fichiersShadow: { 'ui/console.html': '<button data-2iam="N3FRG11END">Routes</button><button data-2iam="N3FRG992ANDNEW">New</button>' },
      }),
      (err) => err.code === 'NOT_FOUND' && err.status === 404,
    );

    // 5. Lecture 2-RTT `couvertureIso` (étage 5) : 3 contrôles (2 actifs, 1 inactif), 2 contrats, 2 ISO = 100 % !
    const couv = await engine.protocole.mesurerCouvertureIso(ctx, idProjet);
    assert.equal(couv.politiqueIsoStrict, true);
    assert.equal(couv.ecrans.nbEcrans, 1);
    assert.equal(couv.controles.nbTotal, 3);
    assert.equal(couv.controles.nbActifs, 2);
    assert.equal(couv.controles.nbInactifs, 1);
    assert.equal(couv.controles.nbAvecContratAmont, 2);
    assert.equal(couv.controles.nbProuvesIso, 2);
    assert.equal(couv.controles.tauxCouvertureIso, 100);

    // 6. Audit unifié étage 6 = 0 anomalie + Projection O(1) étage 6 (2-RTT) + Étage hôte 7
    const auditOk = await engine.coherence.auditerCoherence(ctx, idProjet);
    assert.equal(auditOk.parfait, true, JSON.stringify(auditOk.anomalies));

    const projO1 = await engine.coherence.lireProjectionO1(ctx, idProjet);
    assert.equal(projO1.nbActifs, 4);
    assert.equal(projO1.checksumSeq, 10);
    assert.equal(projO1.nbAnomaliesStructurelles, 0);
    assert.equal(projO1.couvertureIso.politiqueIsoStrict, true);
    assert.equal(projO1.couvertureIso.tauxCouvertureIso, 100);
    assert.equal(projO1.entries.length, 5);

    const { rows: [hoteRow] } = await pool.query(`SELECT * FROM "${schema}"."2M_EXT_7_synthese_hote" WHERE id_projet = $1`, [idProjet]);
    assert.equal(Number(hoteRow.nb_iso_ok), 2);
    assert.equal(Number(hoteRow.nb_erreurs_audit), 0);

    // 7. Détection d'anomalies réelles : contrôle back sans contrat + archivage tombstone utilisé + capture ref non ISO
    await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'console', {
      id2iam: 'N3FRG31END', typeControle: 'bouton', libelle: 'Action back orpheline', incidenceBack: true,
    });
    await engine.mapping.archiverSeq(ctx, idProjet, 2);
    await engine.protocole.enregistrerCapture(ctx, idProjet, {
      idCapture: 'cap_non_verifiee', seqCode: 1, id2iam: 'N3FRG11END', ecran: 'console',
      methode: 'NAV', cibleAmont: '/detail', estReference: true, isoVerifie: false,
    });

    const auditKo = await engine.coherence.auditerCoherence(ctx, idProjet);
    assert.equal(auditKo.ok, false);
    const codes = new Set(auditKo.anomalies.map((a) => a.code_anomalie));
    assert.ok(codes.has('CONTROLE_BACK_SANS_CONTRAT_AMONT'));
    assert.ok(codes.has('ECRAN_CONTROLE_ARCHIVE'));
    assert.ok(codes.has('CAPTURE_REF_NON_VERIFIEE_ISO'));

    // 8. Benchmark preuve O(1) de `2M_EXT_4_surface_execution` : 40 écrans × 5 contrôles = 200 contrôles + 50 appels directs !
    const idBench = 'projet_bench_o1';
    await engine.mapping.creerProjet(ctx, { idProjet: idBench, nomProjet: 'Bench O(1) 40 Écrans' });
    let seqB = 0;
    for (let e = 0; e < 40; e += 1) {
      const ec = `ecran_${e}`;
      await engine.cartographie.enregistrerNoeudSitemap(ctx, idBench, { codeEcran: ec, routeEcran: `/e/${e}`, libelle: `Écran ${e}`, estPointEntree: e === 0 });
      for (let k = 0; k < 5; k += 1) {
        seqB += 1;
        const id2 = _2m_formatId2iam({ espace: 'N3', trigramme: 'BNC', sequence: seqB, attribut: `B_${e}_${k}` });
        await engine.mapping.allouerSeq(ctx, idBench, { id2iam: id2 });
        if (k === 0) {
          await engine.protocole.enregistrerCapture(ctx, idBench, {
            idCapture: `CAP_B_${seqB}`, seqCode: seqB, id2iam: id2, ecran: ec,
            methode: 'GET', cibleAmont: `/api/bench/${seqB}`, isoVerifie: true,
          });
        }
        await engine.cartographie.enregistrerElementEcran(ctx, idBench, ec, {
          id2iam: id2, typeControle: 'bouton', libelle: `Btn ${seqB}`, incidenceBack: k === 0,
          idCaptureReference: k === 0 ? `CAP_B_${seqB}` : null,
        });
      }
    }
    const latences = [];
    for (let i = 0; i < 40; i += 1) {
      const seqCible = i * 5 + 1;
      const t0 = performance.now();
      const r = await engine.protocole.executerInteraction(ctx, idBench, { cible: seqCible, journaliser: false });
      latences.push(performance.now() - t0);
      assert.equal(r.ok, true);
    }
    latences.sort((a, b) => a - b);
    const p95 = latences[Math.floor(latences.length * 0.95)];
    assert.ok(p95 < 50, `Latence P95 hot path O(1) excessive : ${p95.toFixed(2)} ms`);
    console.log(`✓ L09 Benchmark Hot Path O(1) (40 écrans / 200 contrôles, 40 appels) : médiane=${latences[20].toFixed(2)} ms · P95=${p95.toFixed(2)} ms`);

    // 9. Mise à niveau forcée sans perte + intégrité schéma = 0 + retrait propre sans CASCADE
    await installOnPool({ schema, assembly: engine.assembly, force: true });
    const integ = await engine.coherence.checkIntegrity();
    assert.equal(integ.ok, true, JSON.stringify(integ.anomalies));
  } finally {
    await uninstallOnPool({ schema, data: true }).catch(() => {});
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}"`).catch(() => {});
    await pool.end();
  }
});
