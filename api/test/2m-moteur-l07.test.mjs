// Essais réels PG 17 — Lot L07 : Outil Ponctuel de Capture par Simulation de Clic (`IHM → Passerelle`)
// & Vérification 100 % ISO (`#1`, `#6`, `#19` : navigation pure Classe A, lecture, filtrage, simulation Dry-Run).
// Importe EXCLUSIVEMENT `2m_moteur/2m_shell/2m_shell.mjs` + le script utilitaire `scripts/capturer-iso-2iam.mjs`.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';

import {
  _2m_assemble,
  _2m_compareIsoExchange,
  _2m_createEngine,
  _2m_install,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';
import { executerCampagneCaptureIso } from '../../scripts/capturer-iso-2iam.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS || 'postgresql://localhost:5432/socle_test';

function ouvrirBaseL07(t, tag = 'l07') {
  const schema = `2IAM_${tag}_${randomBytes(4).toString('hex')}`;
  const pool = new pg.Pool({ connectionString: PG_URL, max: 8, options: '-c search_path=' });
  t.after(async () => {
    try {
      await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await pool.end();
    }
  });
  return { schema, pool };
}

/** Simule une vraie passerelle amont (type CHUB) appelée indifféremment par l'IHM et par 2IAM. */
function creerPasserelleAmontSimulee() {
  const journalAppels = [];
  let compteurTrace = 0;

  function traiter(demande) {
    compteurTrace += 1;
    journalAppels.push({ ...demande });
    const traceId = `tr-${compteurTrace}`;
    const horodate = new Date(1700000000000 + compteurTrace * 1000).toISOString();

    if (demande.cibleAmont === '/passerelle/params/lire') {
      return {
        statutSortie: 200,
        reponse: { items: [{ cle: 'instancesMax', valeur: 4 }, { cle: 'timeoutMs', valeur: 3000 }], traceId, horodate },
      };
    }
    if (demande.cibleAmont === '/passerelle/params/filtrer') {
      const filtre = demande.requete?.filtre ?? '';
      const all = [{ cle: 'instancesMax', valeur: 4 }, { cle: 'timeoutMs', valeur: 3000 }];
      return {
        statutSortie: 200,
        reponse: { filtre, items: all.filter((x) => x.cle.includes(filtre)), traceId, horodate },
      };
    }
    if (demande.cibleAmont === '/passerelle/params/simuler') {
      const nb = Number(demande.requete?.instancesMax ?? 1);
      return {
        statutSortie: 200,
        reponse: { dryRun: true, valide: nb >= 1 && nb <= 16, instancesMax: nb, impact: nb > 1 ? 'multi-instance' : 'mono', traceId, horodate },
      };
    }
    return { statutSortie: 404, reponse: { erreur: 'route inconnue', traceId, horodate } };
  }

  return { traiter, journalAppels };
}

test('L07 · Campagne ISO 4 classes (#19 : navigation Classe A, lecture, filtrage, simulation Dry-Run) & détection d’écart (#6)', async (t) => {
  const { schema, pool } = ouvrirBaseL07(t, 'l07_iso');
  const passerelle = creerPasserelleAmontSimulee();

  // Simulateur de clic IHM qui interroge LA MÊME passerelle amont que 2IAM.
  const simulateurIhm = ({ action, entree, ecran }) => {
    if (action === 'nav') {
      return {
        ecran,
        methode: 'NAV',
        cibleAmont: '/atelier/passerelle',
        requete: { origine: 'accueil' },
        reponse: { ecranArrivee: 'console-passerelle' },
        statutSortie: 200,
        classeInteraction: 'A',
      };
    }
    const req = {
      methode: entree.methode,
      cibleAmont: entree.cibleAmont,
      entetes: { 'x-canal': 'amont' },
      requete: entree.requete ?? {},
    };
    const res = passerelle.traiter(req);
    return {
      ecran,
      ...req,
      reponse: res.reponse,
      statutSortie: res.statutSortie,
      classeInteraction: 'B',
    };
  };

  // Transport 2IAM branché EN AMONT de la même passerelle (`2M_EXT_T_host`).
  const transport2iam = (demande) => {
    if (demande.methode === 'NAV') {
      return { statutSortie: 200, reponse: { ecranArrivee: 'console-passerelle' } };
    }
    return passerelle.traiter(demande);
  };

  const assembly = _2m_assemble({
    providers: [{
      id: 'banc-iso',
      '2M_EXT_R_capturerIhm': simulateurIhm,
      '2M_EXT_T_host': transport2iam,
    }],
  });

  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema, sensors: true });
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-30' });
  const ctx = { scopeId: 'ops-l07' };

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-iso', nomProjet: 'Preuve ISO' });
  const ids = [
    'N3ISO01ANDLIEN_CONSOLE',
    'N3ISO11ANDBTN_LIRE',
    'N3ISO21ANDINP_FILTRER',
    'N3ISO31ANDBTN_SIMULER',
  ];
  for (const id2iam of ids) await moteur.mapping.allouerSeq(ctx, 'proj-iso', { id2iam });

  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-iso', {
    codeEcran: 'console-passerelle', routeEcran: '/atelier/passerelle', libelle: 'Console', estPointEntree: true,
  });
  await moteur.cartographie.enregistrerElementEcran(ctx, 'proj-iso', 'console-passerelle', {
    id2iam: 'N3ISO31ANDBTN_SIMULER', typeControle: 'bouton', libelle: 'Simuler', incidenceBack: true,
  });

  // 1. Campagne complète des 4 classes d'interactions (`#19`) via `POST /parcours/projets/:id/captures/campagne-iso` !
  const campagne = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/protocole/projets/proj-iso/captures/campagne-iso',
    body: {
      cas: [
        { nomCas: 'Classe A · Navigation pure', idCapture: 'ISO-NAV-1', seqCode: 1, ecran: 'console-passerelle', action: 'nav' },
        { nomCas: 'Classe B · Lecture', idCapture: 'ISO-LIRE-1', seqCode: 2, ecran: 'console-passerelle', action: 'click', entree: { methode: 'GET', cibleAmont: '/passerelle/params/lire' } },
        { nomCas: 'Classe B · Filtrage', idCapture: 'ISO-FILTRE-1', seqCode: 3, ecran: 'console-passerelle', action: 'click', entree: { methode: 'POST', cibleAmont: '/passerelle/params/filtrer', requete: { filtre: 'instances' } } },
        { nomCas: 'Classe B · Simulation Dry-Run', idCapture: 'ISO-SIM-1', seqCode: 4, ecran: 'console-passerelle', action: 'click', entree: { methode: 'POST', cibleAmont: '/passerelle/params/simuler', requete: { instancesMax: 6 } } },
      ],
    },
  });

  assert.equal(campagne.nbCas, 4);
  assert.equal(campagne.nbIso, 4);
  assert.equal(campagne.nbEcarts, 0);
  assert.equal(campagne.tauxIso, 100);
  assert.equal(campagne.conforme100Iso, true);
  // Preuve que `traceId` et `horodate` différents entre IHM et 2IAM ont bien été filtrés sans faux négatif !
  assert.equal(passerelle.journalAppels.length, 6); // 3 cas Classe B × (1 IHM + 1 rejeu 2IAM)

  // 2. La lecture 2-RTT `ecransAnnotes` reflète aussitôt `isoVerifie = true` sur le bouton Simuler !
  const ecrans = await moteur.cartographie.listerEcransAnnotes(ctx, 'proj-iso');
  assert.equal(ecrans[0].controles[0].contratAmont.isoVerifie, true);

  // 3. Détection chirurgicale d'un écart (champ superflu + payload différent) et rapport d'épuration conjointe (`#6`) !
  const verifEcart = await moteur.protocole.verifierIso(ctx, 'proj-iso', 'ISO-SIM-1', {
    demande2iam: {
      methode: 'POST',
      cibleAmont: '/passerelle/params/simuler',
      entetes: { 'x-canal': 'amont' },
      requete: { instancesMax: 12, champSuperflu: true },
    },
  });
  assert.equal(verifEcart.estIso, false);
  assert.ok(verifEcart.ecartsRequete.some((e) => e.chemin === '$.instancesMax' && e.type === 'different'));
  assert.deepEqual(verifEcart.rapportEpuration.champsSuperflus2iam, ['$.champSuperflu']);
  assert.ok(verifEcart.ecartsReponse.some((e) => e.chemin === '$.instancesMax'));

  // 4. Test du script utilitaire autonome `scripts/capturer-iso-2iam.mjs` sur un second schéma PG 17 !
  const baseCli = ouvrirBaseL07(t, 'l07_cli');
  const resCli = await executerCampagneCaptureIso({
    pool: baseCli.pool,
    schema: baseCli.schema,
    idProjet: 'proj-cli-iso',
    simulateurIhm,
    transportAmont: transport2iam,
    cas: [
      { idCapture: 'CLI-1', ecran: 'console', action: 'click', entree: { methode: 'GET', cibleAmont: '/passerelle/params/lire' } },
    ],
  });
  assert.equal(resCli.conforme100Iso, true);
  assert.equal(resCli.nbIso, 1);

  // 5. Test pur `_2m_compareIsoExchange` : statut différent détecté.
  const koStatus = _2m_compareIsoExchange({
    captureIhm: { methode: 'POST', cibleAmont: '/x', requete: {}, reponse: {}, statutSortie: 200 },
    rejeu2iam: { methode: 'POST', cibleAmont: '/x', requete: {}, reponse: {}, statutSortie: 422 },
  });
  assert.equal(koStatus.estIso, false);
  assert.equal(koStatus.statutIdentique, false);
});
