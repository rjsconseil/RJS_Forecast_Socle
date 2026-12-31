// Tests d'intégration des options conditionnelles A (actifs patrimoniaux), C (étalement multi-cycles)
// et E (multi-cadences de cycle) dans Budget Famille :
//   1. Par défaut (réglages d'usine), aucune option n'est exposée et les écritures associées sont refusées ;
//   2. Activées pour l'application `famille` (sans modifier BPM), les 3 mécanismes opèrent bout-en-bout via CHUB
//      et les calculs PostgreSQL (`FUNC_PT_partage_detail`, `FUNC_FB_projets`, `FUNC_MB_partage_cycles`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerFoyer, servirSite } from './famille-support.mjs';
import { today } from '../../m_moteur/api/m_clock.mjs';

const activerParametre = async (site, userId, moduleId, key, value) => {
  const mod = await site.client.demande('CHUB.ADMIN.MODULE.LIRE', { userId, entree: { moduleId } });
  assert.equal(mod.status, 200);
  const param = mod.donnees.applications.find((a) => a.appId === 'famille')?.parametres.find((p) => p.key === key);
  assert.ok(param, `Paramètre ${moduleId}/${key} introuvable pour famille`);
  const res = await site.client.demande('CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR', {
    userId,
    entree: { moduleId, appId: 'famille', key, value, note: 'Test A/C/E famille' },
    contexte: { expectedRevision: param.revision },
  });
  assert.equal(res.status, 200, `Activation ${moduleId}/${key} : ${JSON.stringify(res)}`);
};

test('famille · options A, C et E : strictement cachées et refusées par défaut', async (t) => {
  const site = await servirSite(t);
  const { compte } = await creerFoyer(site, { demarrage: '2026-10-01' });
  const Alice = compte.Alice;

  // E · Cadence unique par défaut
  const { foyer } = await site.lire(Alice, 'FOYER.LIRE');
  assert.equal(foyer.cadence, 'monthly');
  assert.deepEqual(foyer.cadencesAutorisees, ['monthly']);
  const refusCadence = await site.refus(Alice, 'FOYER.CONFIGURER', { cadence: 'quarterly' }, { expectedRevision: foyer.revision });
  assert.equal(refusCadence.body?.error?.code, 'FORBIDDEN_BY_RULE');

  // A · Actifs désactivés par défaut
  const pat = await site.lire(Alice, 'PATRIMOINE.LIRE');
  assert.equal(pat.actifsActifs, false);
  assert.equal(pat.detailActifs, null);
  const refusActif = await site.refus(Alice, 'ACTIFS.CREER', {
    label: 'Voiture', assetType: 'vehicule', acquisitionDate: '2026-11-05', acquisitionValue: 10000,
  }, { requestKey: 'fam-actif-refus-1' });
  assert.equal(refusActif.body?.error?.code, 'FORBIDDEN_BY_RULE');

  // C · Étalement désactivé par défaut
  const { projetId } = await site.creer(Alice, 'PROJETS.CREER', { titre: 'Vacances', gabarit: 'voyage', enveloppeCycle: 1200 });
  const fiche = await site.lire(Alice, 'PROJETS.LIRE', { id: projetId });
  assert.equal(fiche.projet.etalementActif, false);
  assert.equal(fiche.projet.etalement, null);
  const refusEtalement = await site.refus(Alice, 'PROJETS.MODIFIER', { id: projetId, etalement: { periodes: 6 } }, { expectedRevision: fiche.projet.revision });
  assert.equal(refusEtalement.body?.error?.code, 'FORBIDDEN_BY_RULE');
});

test('famille · option A (actifs patrimoniaux) : 3 modes (patrimoine, budget, mixte), réévaluation et cession', async (t) => {
  const site = await servirSite(t);
  const { compte } = await creerFoyer(site, { demarrage: '2026-10-01' });
  const Alice = compte.Alice;
  const jour = today();

  // Doter l'épargne du foyer de 20 000 € de départ
  await site.creer(Alice, 'PATRIMOINE.MOUVEMENTER', { origine: 'depart', montant: 20000, jour: '2026-10-01', libelle: 'Épargne initiale' });
  await activerParametre(site, Alice, 'patrimoine', 'patrimoine.actifsActifs', true);

  const pat0 = await site.lire(Alice, 'PATRIMOINE.LIRE');
  assert.equal(pat0.actifsActifs, true);
  assert.equal(pat0.detailActifs.liquiditesCents, 2000000);
  assert.equal(pat0.detailActifs.actifsValeurActuelleCents, 0);
  assert.equal(pat0.detailActifs.patrimoineTotalCents, 2000000);

  // 1. Mode patrimoine seul : opération blanche immédiate sur patrimoine total (liquidités −5 000 €, actif +5 000 €)
  const a1 = await site.creer(Alice, 'ACTIFS.CREER', {
    label: 'Livret or', assetType: 'objet_valeur', acquisitionDate: jour, acquisitionValue: 5000,
    patrimoineContribution: 5000, budgetContribution: 0,
  });
  assert.equal(a1.asset.fundingMode, 'patrimoine');
  const pat1 = await site.lire(Alice, 'PATRIMOINE.LIRE');
  assert.equal(pat1.detailActifs.liquiditesCents, 1500000);
  assert.equal(pat1.detailActifs.actifsValeurActuelleCents, 500000);
  assert.equal(pat1.detailActifs.patrimoineTotalCents, 2000000);

  // 2. Mode budget seul : crée une dépense réglée au cycle, liquidités inchangées, actif +1 200 €
  const a2 = await site.creer(Alice, 'ACTIFS.CREER', {
    label: 'Ordinateur familial', assetType: 'materiel_informatique', acquisitionDate: jour, acquisitionValue: 1200,
    patrimoineContribution: 0, budgetContribution: 1200,
  });
  assert.equal(a2.asset.fundingMode, 'budget');
  const mvts = await site.lire(Alice, 'MOUVEMENTS.LISTER');
  assert.ok(mvts.mouvements.some((m) => m.libelle === 'Acquisition actif : Ordinateur familial' && m.montantCents === 120000 && m.etat === 'regle'));

  // 3. Mode mixte : 3 000 € patrimoine + 1 000 € budget = 4 000 €
  const a3 = await site.creer(Alice, 'ACTIFS.CREER', {
    label: 'Vélo cargo', assetType: 'vehicule', acquisitionDate: jour, acquisitionValue: 4000,
    patrimoineContribution: 3000, budgetContribution: 1000,
  });
  assert.equal(a3.asset.fundingMode, 'mixed');
  const pat3 = await site.lire(Alice, 'PATRIMOINE.LIRE');
  assert.equal(pat3.detailActifs.activeAssetCount, 3);
  assert.equal(pat3.detailActifs.liquiditesCents, 1200000);
  assert.equal(pat3.detailActifs.actifsValeurActuelleCents, 1020000);
  assert.equal(pat3.detailActifs.patrimoineTotalCents, 2220000);

  // 4. Modification + Réévaluation manuelle + Cession
  const mod = await site.dire(Alice, 'ACTIFS.MODIFIER', { entree: { id: a1.asset.id, label: 'Pièces or' }, contexte: { expectedRevision: a1.asset.revision } });
  assert.equal(mod.asset.label, 'Pièces or');
  const reev = await site.dire(Alice, 'ACTIFS.REEVALUER', { entree: { id: a1.asset.id, valuationDate: jour, value: 5500, note: 'Cours du jour' }, contexte: { expectedRevision: mod.asset.revision } });
  assert.equal(reev.asset.currentValueCents, 550000);
  const cede = await site.dire(Alice, 'ACTIFS.CEDER', { entree: { id: a1.asset.id, disposalDate: jour, disposalValue: 5600, note: 'Revente' }, contexte: { expectedRevision: reev.asset.revision } });
  assert.equal(cede.asset.status, 'disposed');

  const patFin = await site.lire(Alice, 'PATRIMOINE.LIRE');
  assert.equal(patFin.detailActifs.activeAssetCount, 2);
  assert.equal(patFin.detailActifs.disposedAssetCount, 1);
  assert.equal(patFin.detailActifs.liquiditesCents, 1760000); // 12 000 + 5 600
});

test('famille · option C (étalement multi-cycles) et option E (multi-cadences figée à la clôture)', async (t) => {
  const site = await servirSite(t);
  const { compte } = await creerFoyer(site, { demarrage: '2026-10-01' });
  const Alice = compte.Alice;

  // Activer C et E pour famille uniquement
  await activerParametre(site, Alice, 'financement', 'financement.etalementActif', true);
  await activerParametre(site, Alice, 'cycle', 'cycle.cadencesAutorisees', 'monthly,quarterly');

  // C · Créer un projet étalé sur 6 cycles, puis ajuster l'enveloppe, puis désactiver l'étalement
  const { projetId } = await site.creer(Alice, 'PROJETS.CREER', {
    titre: 'Voyage Japon', gabarit: 'voyage', enveloppeCycle: 3000, etalement: { periodes: 6, debut: '2026-12' },
  });
  const p1 = (await site.lire(Alice, 'PROJETS.LIRE', { id: projetId })).projet;
  assert.equal(p1.etalementActif, true);
  assert.deepEqual(p1.etalement, {
    periodes: 6, parPeriodeCents: 50000, debut: '2026-12', provisionneCents: 0, epargneAffecteeCents: 0, dotationPeriodeCents: 50000,
  });

  // Ajuster l'enveloppe à 3 600 € recalcule la dotation par cycle (600 €)
  const m1 = await site.dire(Alice, 'PROJETS.MODIFIER', { entree: { id: projetId, enveloppeCycle: 3600 }, contexte: { expectedRevision: p1.revision } });
  const p2 = (await site.lire(Alice, 'PROJETS.LIRE', { id: projetId })).projet;
  assert.equal(p2.etalement.parPeriodeCents, 60000);

  // Désactiver l'étalement avec null
  await site.dire(Alice, 'PROJETS.MODIFIER', { entree: { id: projetId, etalement: null }, contexte: { expectedRevision: m1.revision } });
  const p3 = (await site.lire(Alice, 'PROJETS.LIRE', { id: projetId })).projet;
  assert.equal(p3.etalement, null);

  // E · Basculer la cadence vers trimestrielle avant toute clôture
  const f1 = (await site.lire(Alice, 'FOYER.LIRE')).foyer;
  assert.deepEqual(f1.cadencesAutorisees, ['monthly', 'quarterly']);
  assert.equal(f1.cyclesClos, false);
  const cfg = await site.dire(Alice, 'FOYER.CONFIGURER', { entree: { cadence: 'quarterly' }, contexte: { expectedRevision: f1.revision } });
  const f2 = (await site.lire(Alice, 'FOYER.LIRE')).foyer;
  assert.equal(f2.cadence, 'quarterly');

  // Les cycles calculés par SQL basculent bien sur la clé trimestrielle (YYYY-Q*)
  const bud = await site.lire(Alice, 'BUDGET.LIRE');
  assert.match(bud.cycle.cle, /^\d{4}-Q[1-4]$/);

  // Revenir en mensuel, clôturer octobre 2026, puis vérifier que la cadence est figée !
  const cfg2 = await site.dire(Alice, 'FOYER.CONFIGURER', { entree: { cadence: 'monthly' }, contexte: { expectedRevision: cfg.revision } });
  const clot = await site.lire(Alice, 'CLOTURE.LIRE', { cycle: '2026-10' });
  await site.creer(Alice, 'CLOTURE.VALIDER', { cycle: '2026-10', note: 'Clôture oct.' }, { expectedResultCents: clot.resultatCents });

  const f3 = (await site.lire(Alice, 'FOYER.LIRE')).foyer;
  assert.equal(f3.cyclesClos, true);
  const refusFige = await site.refus(Alice, 'FOYER.CONFIGURER', { cadence: 'quarterly' }, { expectedRevision: cfg2.revision });
  assert.equal(refusFige.body?.error?.code, 'FORBIDDEN_BY_RULE');
});
