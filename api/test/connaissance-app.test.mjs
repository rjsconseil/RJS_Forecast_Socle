// Preuve PG 17 bout-en-bout de l'application N3 « Connaissance Forecast » (Jambe 2 autonome · CHUB.CON.*) :
//   1. Autonome sur le Moteur #2 sans Jambe 1 et sans initialisation de Programme ;
//   2. Gestion des espaces wiki (petits sites) : création, unicité du slug, article d'accueil, détail du site ;
//   3. Articles lus à la demande (`onDemand: true` de #379) : création dans un espace, modification avec archivage de révision,
//      historique des révisions, diff LCS ligne-à-ligne, restauration d'une version antérieure ;
//   4. Recherche plein texte SQL PostgreSQL 17 (`FUNC_KB_rechercher` filtrée par espace) + export JSON.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { SOCLE_MODULES_JAMBE2_AUTONOME } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import {
  installerMoteurExploitation,
  schemasExploitationDe,
} from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaFinancementDe } from '../../base-de-donnees/installation/financement.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

const q = (nom) => `"${String(nom).replaceAll('"', '""')}"`;

test('Connaissance Forecast (N3 autonome) : espaces wiki (petits sites), articles onDemand, révisions, diff, restauration et recherche SQL', async () => {
  const pgUrl = adresseDesEssais();
  const suffixe = `con_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const { program: schemaProgram, ...schemasApplications } = schemasExploitationDe(suffixe);
  const schemaFinancement = schemaFinancementDe(schemaProgram);
  const schema2iam = schemaMoteur2iamDe(suffixe);

  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  if (!prevSecret) process.env.SOCLE_AUTH_SECRET = 'test-connaissance-app-secret-hmac-32-chars-min';
  const adminClient = new pg.Client({ connectionString: pgUrl });
  await adminClient.connect();
  let socle = null;
  let server = null;
  let handler = null;

  try {
    await installerMoteurExploitation(pgUrl, { hostSchema: suffixe });

    socle = await createSocle({
      pgUrl,
      schema: schemaProgram,
      modules: filtrerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME),
    });
    handler = createHttpHandler(socle, { authMode: 'required', moteurUnique: 'exploitation' });
    server = createServer(handler);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

    const chub = createChubClient({ base: `http://127.0.0.1:${server.address().port}`, catalogue: CHUB_CATALOGUE });
    let cookie = '';
    const appeler = async (demande, entree = undefined, contexte = undefined) => {
      const res = await chub.demande(demande, { entree, contexte, cookie: cookie || null });
      if (res.setCookie) {
        const pair = res.setCookie.split(';')[0];
        cookie = pair.endsWith('=') ? '' : pair;
      }
      return res;
    };

    const insc = await appeler('CHUB.SESSION.INSCRIRE', {
      email: 'wiki-connaissance@rjs.local',
      password: 'mot de passe tres solide 2026',
      label: 'Auteur Connaissance',
      userType: 'individuel',
      openingStock: 0,
      anchorDay: 1,
    }, { requestKey: `reg-${suffixe}` });
    assert.equal(insc.status, 201, `Inscription attendue 201, reçu ${insc.status}: ${JSON.stringify(insc.body)}`);

    // 1. Création de deux espaces wiki (petits sites) + contrôle d'unicité du slug.
    const esp1 = await appeler('CHUB.CON.ESPACES.CREER', {
      title: 'Exploitation & Runbooks',
      slug: 'exploitation-runbooks',
      description: 'Guide des procédures opérationnelles et de reprise.',
      tone: 'quotidien',
      tags: ['exploitation', 'runbooks'],
    }, { requestKey: 'con-app-e1' });
    assert.equal(esp1.status, 201, `Création espace 1 attendue 201, reçu ${esp1.status}: ${JSON.stringify(esp1.body)}`);
    const spaceId1 = esp1.body.spaceId;

    const doublon = await appeler('CHUB.CON.ESPACES.CREER', {
      title: 'Autre titre',
      slug: 'exploitation-runbooks',
      description: 'Doit être refusé car même slug',
      tone: 'projets',
    }, { requestKey: 'con-app-e1-dup' });
    assert.equal(doublon.status, 409, 'Un second espace avec le même slug doit être refusé en 409');

    const esp2 = await appeler('CHUB.CON.ESPACES.CREER', {
      title: 'Architecture & ADR',
      description: 'Décisions d’architecture de la plateforme.',
      tone: 'projets',
    }, { requestKey: 'con-app-e2' });
    assert.equal(esp2.status, 201);
    const spaceId2 = esp2.body.spaceId;

    // 2. Création d'articles dans chaque espace (stockés `onDemand: true` dans KB_articles).
    const art1 = await appeler('CHUB.CON.ARTICLES.CREER', {
      spaceId: spaceId1,
      title: 'Bascule PostgreSQL 17 à chaud',
      category: 'runbook',
      status: 'publie',
      summary: 'Vérifications obligatoires avant et après bascule PostgreSQL 17.',
      content: '# Bascule PG17\n\n- Vérifier les verrous\n- Valider le réplica',
      tags: ['pg17', 'bascule'],
    }, { requestKey: 'con-app-a1' });
    assert.equal(art1.status, 201);
    const artId1 = art1.body.kbArticleId;

    const art2 = await appeler('CHUB.CON.ARTICLES.CREER', {
      spaceId: spaceId2,
      title: 'Choix du bus CHUB',
      category: 'architecture',
      status: 'publie',
      summary: 'Pourquoi 100 % des échanges passent par CHUB.',
      content: '# Bus CHUB\n\nUn contrat unique par demande.',
      tags: ['chub'],
    }, { requestKey: 'con-app-a2' });
    assert.equal(art2.status, 201);

    // 3. Définir l'article d'accueil du petit site 1 et lire son détail complet.
    const esp1Maj = await appeler('CHUB.CON.ESPACES.MODIFIER', {
      id: spaceId1,
      homeArticleId: artId1,
    }, { expectedRevision: esp1.body.space.revision });
    assert.equal(esp1Maj.status, 200);
    assert.equal(esp1Maj.body.space.homeArticleId, artId1);

    const site1 = await appeler('CHUB.CON.ESPACES.DETAIL.LIRE', { id: spaceId1 });
    assert.equal(site1.status, 200);
    assert.equal(site1.body.articles.length, 1);
    assert.equal(site1.body.homeArticle.id, artId1);

    // 4. Liste des espaces avec compteurs (sans charger les contenus d'articles).
    const listeEsp = await appeler('CHUB.CON.ESPACES.LISTER');
    assert.equal(listeEsp.status, 200);
    assert.equal(listeEsp.body.items.length, 2);
    assert.equal(listeEsp.body.items.find((s) => s.id === spaceId1).articlesPublies, 1);

    // 5. Modification -> archivage révision #1 -> diff LCS -> restauration -> révision #2.
    const art1Maj = await appeler('CHUB.CON.ARTICLES.MODIFIER', {
      id: artId1,
      content: '# Bascule PG17\n\n- Vérifier les verrous\n- Valider le réplica\n- Contrôler la sonde santé',
      changeNote: 'Ajout de la sonde santé',
    }, { expectedRevision: art1.body.article.revision });
    assert.equal(art1Maj.status, 200);
    assert.equal(art1Maj.body.archivedRevisionNumber, 1);

    const revs = await appeler('CHUB.CON.ARTICLES.REVISIONS.LISTER', { id: artId1 });
    assert.equal(revs.status, 200);
    assert.equal(revs.body.items.length, 1);
    assert.equal(revs.body.items[0].changeNote, 'Ajout de la sonde santé');

    const diff = await appeler('CHUB.CON.ARTICLES.DIFF.LIRE', { id: artId1, from: revs.body.items[0].id, to: 'current' });
    assert.equal(diff.status, 200);
    assert.equal(diff.body.stats.ajoutes, 1);

    const rest = await appeler('CHUB.CON.ARTICLES.RESTAURER', {
      id: artId1,
      revisionId: revs.body.items[0].id,
    }, { expectedRevision: art1Maj.body.article.revision });
    assert.equal(rest.status, 200);
    assert.equal(rest.body.restoredFromNumber, 1);
    assert.ok(!rest.body.article.content.includes('sonde santé'));

    // 6. Recherche plein texte SQL filtrée par espace + export JSON de l'espace.
    const rech1 = await appeler('CHUB.CON.ARTICLES.RECHERCHER', { q: 'bascule', spaceId: spaceId1 });
    assert.equal(rech1.status, 200);
    assert.equal(rech1.body.items.length, 1);
    assert.equal(rech1.body.items[0].id, artId1);

    const rech2 = await appeler('CHUB.CON.ARTICLES.RECHERCHER', { q: 'bascule', spaceId: spaceId2 });
    assert.equal(rech2.status, 200);
    assert.equal(rech2.body.items.length, 0);

    const exp = await appeler('CHUB.CON.ARTICLES.EXPORTER', { spaceId: spaceId1 });
    assert.equal(exp.status, 200);
    assert.equal(exp.body.spaces.length, 1);
    assert.equal(exp.body.articles.length, 1);

    // 7. Vérifier que le profil ne charge jamais `kbArticles` ni `kbRevisions` en mémoire (onDemand intact).
    const state = socle.stateOf({ userId: insc.body.userId });
    assert.equal(Object.keys(state.kbArticles ?? {}).length, 0, 'kbArticles doit rester hors mémoire par défaut (onDemand)');
    assert.equal(Object.keys(state.kbRevisions ?? {}).length, 0, 'kbRevisions doit rester hors mémoire par défaut (onDemand)');
  } finally {
    await handler?.close();
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }
    await socle?.close();
    for (const s of [schemaFinancement, ...Object.values(schemasApplications), schemaProgram, schema2iam]) {
      await adminClient.query(`DROP SCHEMA IF EXISTS ${q(s)} CASCADE`);
    }
    await adminClient.end();
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
  }
});
