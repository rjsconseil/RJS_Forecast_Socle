// Reprise des données de Budget Famille 1.2 : le budget du foyer et son épargne quittent les tables FB_ pour celles des
// middlewares Budget et Patrimoine. Chaque ligne garde son numéro, sa version et ses montants ; ce qui la cite la suit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installer } from '../../base-de-donnees/moteur/m_installer.mjs';
import { ouvrirBaseEssai } from '../../base-de-donnees/moteur/m_base_essai.mjs';
import { rechargerDepuis } from '../../base-de-donnees/moteur/m_recharger.mjs';
import { createSocle } from '../src/moteur/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { camille, sqlEssai } from './helpers.mjs';

const COMMUNES = `id text PRIMARY KEY, user_id text, revision bigint DEFAULT 1, ord bigserial, "createdAt" timestamptz DEFAULT now(), "updatedAt" timestamptz DEFAULT '2026-10-20T08:00:00Z'`;
/** Les tables de la version 1.2, réduites à ce que la reprise lit. */
const TABLES_1_2 = `
  DROP TABLE "FB_membres" CASCADE;
  CREATE TABLE "FB_foyers" (${COMMUNES}, nom text, devise text, ancrage integer, demarrage date, cle text, "argentDePoche" boolean);
  CREATE TABLE "FB_membres" (${COMMUNES}, "foyerId" text, nom text, role text, statut text, "compteId" text, "codeInvitation" text, contribue boolean,
    "revenuMensuelCents" bigint, "contributionFixeCents" bigint, "vueBudget" text, "argentDePocheCents" bigint, "poidsVote" integer);
  CREATE TABLE "FB_postes" (${COMMUNES}, nom text, sens text, groupe text, standard boolean, "plafondCents" bigint, regle text, archive boolean, ordre integer);
  CREATE TABLE "FB_parts" (${COMMUNES}, "posteId" text, "membreId" text, part numeric);
  CREATE TABLE "FB_series" (${COMMUNES}, libelle text, sens text, "montantCents" bigint, cadence text, debut date, fin date, "posteId" text, "payeurId" text, "membreId" text, arretee boolean);
  CREATE TABLE "FB_mouvements" (${COMMUNES}, nature text, libelle text, "montantCents" bigint, "montantRegleCents" bigint, statut text, "datePrevue" date, "datePaiement" date,
    "dateImputation" date, "posteId" text, "payeurId" text, "beneficiaireId" text, "membreId" text, regle text, prive boolean, "serieId" text, occurrence date, "projetId" text,
    "lotId" text, "jalonId" text, source text, note text, motif text, "auteurId" text);
  CREATE TABLE "FB_pieces" (${COMMUNES}, "mouvementId" text, type text, libelle text, contenu text, "auteurId" text);
  CREATE TABLE "FB_objectifs" (${COMMUNES}, nom text, "cibleCents" bigint, echeance date, "projetId" text, statut text);
  CREATE TABLE "FB_ecritures_patrimoine" (${COMMUNES}, origine text, libelle text, "montantCents" bigint, jour date, "objectifId" text, "photoId" text, "auteurId" text);`;
const LIGNES_1_2 = (u) => `
  INSERT INTO "FB_foyers" (id, user_id, revision, nom, devise, ancrage, demarrage, cle, "argentDePoche") VALUES ('fof_1', '${u}', 4, 'Les Martin', 'EUR', 1, '2026-09-01', 'pourcentages', true);
  INSERT INTO "FB_membres" (id, user_id, revision, "foyerId", nom, role, statut, "compteId", "codeInvitation", contribue, "vueBudget", "poidsVote") VALUES
    ('fme_1', '${u}', 3, 'fof_1', 'Alice', 'parent_pilote', 'actif', '${u}', NULL, true, 'complete', 2), ('fme_2', '${u}', 1, 'fof_1', 'Bruno', 'co_pilote', 'invite', NULL, 'CODE', true, 'synthese', 1);
  INSERT INTO "FB_postes" (id, user_id, nom, sens, groupe, standard, "plafondCents", archive, ordre) VALUES ('fpo_1', '${u}', 'Courses', 'depense', 'maison', true, 40000, false, 1);
  INSERT INTO "FB_parts" (id, user_id, "membreId", part) VALUES ('fpa_1', '${u}', 'fme_1', 70), ('fpa_2', '${u}', 'fme_2', 30);
  INSERT INTO "FB_series" (id, user_id, libelle, sens, "montantCents", cadence, debut, "posteId", "payeurId", arretee) VALUES ('fse_1', '${u}', 'Panier', 'depense', 3000, 'monthly', '2026-09-05', 'fpo_1', 'fme_1', true);
  INSERT INTO "FB_mouvements" (id, user_id, revision, nature, libelle, "montantCents", "montantRegleCents", statut, "datePrevue", "datePaiement", "dateImputation", "posteId", "payeurId", "serieId", occurrence, source, note, motif, "auteurId") VALUES
    ('fmo_1', '${u}', 2, 'depense', 'Panier', 3000, 3150, 'regle', '2026-09-05', '2026-09-06', '2026-09-06', 'fpo_1', 'fme_1', 'fse_1', '2026-09-05', 'cycle', '', NULL, 'fme_1'),
    ('fmo_2', '${u}', 1, 'depense', 'Fête', 9000, NULL, 'ecarte', '2026-10-09', NULL, NULL, 'fpo_1', NULL, NULL, NULL, 'cycle', '', 'Reporté', 'fme_1');
  INSERT INTO "FB_pieces" (id, user_id, "mouvementId", type, libelle, contenu, "auteurId") VALUES ('fpi_1', '${u}', 'fmo_1', 'note', 'Ticket', 'au frigo', 'fme_1');
  INSERT INTO "FB_photos" (id, user_id, revision, type, titre, jour, "cycleCle", "cycleDebut", "cycleFin", "resultatCents", "verseCents", note) VALUES ('fph_1', '${u}', 1, 'cloture', '2026-09', '2026-09-30', '2026-09', '2026-09-01', '2026-09-30', -3150, -3150, 'Relu');
  INSERT INTO "FB_photo_lignes" (id, user_id, revision, "photoId", bloc, cle, ordre, "prevuCents", "engageCents", "regleCents", "soldeCents") VALUES
    ('fpl_1', '${u}', 1, 'fph_1', 'membre', 'fme_1', 0, 2205, 2205, 3150, 945), ('fpl_2', '${u}', 1, 'fph_1', 'membre', 'fme_2', 1, 945, 945, 0, -945), ('fpl_3', '${u}', 1, 'fph_1', 'equilibre', 'fme_2>fme_1', 2, NULL, NULL, NULL, 945);
  INSERT INTO "FB_objectifs" (id, user_id, nom, "cibleCents", echeance, statut) VALUES ('fob_1', '${u}', 'Permis', 180000, '2027-05-03', 'actif');
  INSERT INTO "FB_ecritures_patrimoine" (id, user_id, origine, libelle, "montantCents", jour, "objectifId", "photoId", "auteurId") VALUES
    ('fep_1', '${u}', 'cloture', '2026-09', -3150, '2026-09-30', NULL, 'fph_1', 'fme_1'), ('fep_2', '${u}', 'apport', 'Permis', 60000, '2026-10-02', 'fob_1', NULL, 'fme_1');`;

test('migration 1.2 → 1.3 : le budget du foyer rejoint les tables communes, puis se recharge à l’identique', async (t) => {
  // Une base à part : ce test remplace des tables, et les bases ordinaires servent ensuite à d'autres tests.
  const ancienne = await ouvrirBaseEssai({ frais: true });
  t.after(() => ancienne.supprimer());
  const pgUrl = ancienne.url;
  const socle = await createSocle({ pgUrl, modules: SOCLE_MODULES });
  const { ctx } = await camille(socle);
  await socle.close();
  await sqlEssai(pgUrl, TABLES_1_2 + LIGNES_1_2(ctx.userId));

  const recharger = async (depuis) => {
    const base = await ouvrirBaseEssai({ installer: false });
    t.after(() => base.supprimer());
    return { url: base.url, releve: (await installer(base.url, { recharger: (client, plan) => rechargerDepuis(depuis, client, plan) })).recharge };
  };
  const neuve = await recharger(pgUrl);
  assert.deepEqual(new Set(neuve.releve.tablesMigrees.map((x) => x.table)).size, 8);
  const lire = (texte) => sqlEssai(neuve.url, texte);

  assert.deepEqual(await lire('SELECT id, revision::integer, name, "sharingRule" FROM "MB_budgets" WHERE shared'), [{ id: 'bud_1', revision: 4, name: 'Les Martin', sharingRule: 'pourcentages' }]);
  assert.deepEqual(await lire('SELECT id, "participantId", role, "poidsVote" FROM "FB_membres" ORDER BY id'), [
    { id: 'fme_1', participantId: 'bpa_1', role: 'parent_pilote', poidsVote: 2 }, { id: 'fme_2', participantId: 'bpa_2', role: 'co_pilote', poidsVote: 1 },
  ]);
  assert.deepEqual(await lire('SELECT id, direction, status, skipped, "realizedAmountCents"::integer AS regle, "recurrenceId", "payerId", "cancelReason" FROM "MQ_operations" WHERE shared ORDER BY id'), [
    { id: 'op_1', direction: 'charge', status: 'realized', skipped: false, regle: 3150, recurrenceId: 'rec_1', payerId: 'bpa_1', cancelReason: null },
    { id: 'op_2', direction: 'charge', status: 'cancelled', skipped: true, regle: null, recurrenceId: null, payerId: null, cancelReason: 'Reporté' },
  ]);
  assert.deepEqual(await lire('SELECT cle FROM "FB_photo_lignes" ORDER BY ordre'), [{ cle: 'bpa_1' }, { cle: 'bpa_2' }, { cle: 'bpa_2>bpa_1' }]);
  assert.deepEqual(await lire('SELECT id, "goalId", "sourceId" FROM "PT_capitalizations" WHERE shared ORDER BY id'), [{ id: 'cap_1', goalId: null, sourceId: 'bcl_1' }, { id: 'cap_2', goalId: 'obj_1', sourceId: null }]);

  // L'application relit le foyer : cycle clos, part due des membres actifs, épargne.
  const repris = await createSocle({ pgUrl: neuve.url, modules: SOCLE_MODULES });
  t.after(() => repris.close());
  const vue = await repris.store.within(ctx.userId, () => {
    const lignes = (nom) => [...repris.lecture(repris.stateOf(ctx), nom).toutes().values()];
    return { clos: lignes('partageCycles').filter((c) => c.clos && c.perimetre === 'tout').map((c) => c.cle), epargne: lignes('famillePatrimoine').find((p) => p.courant).stockCents, dues: lignes('partageMembres').filter((m) => m.cycle === '2026-09').map((m) => m.attenduCents) };
  });
  assert.deepEqual(vue, { clos: ['2026-09'], epargne: 56850, dues: [2205] });

  // Une base déjà en 1.3 se recharge sans rien réécrire.
  const encore = await recharger(neuve.url);
  assert.equal(encore.releve.budgetPartage, undefined);
  assert.deepEqual(await sqlEssai(encore.url, 'SELECT count(*)::integer AS n FROM "MQ_operations" WHERE shared'), [{ n: 2 }]);
});
