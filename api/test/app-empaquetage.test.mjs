// Banc de test du protocole commun inter-outils et du cycle complet d'empaquetage / installation / désinstallation N3.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  construireCarteOutilDepuisFiche,
  DEMANDES_PROTOCOLE_EXPLOITATION,
  normaliserArticleKb,
  normaliserEvenementMco,
  normaliserEvenementTicket,
  PROTOCOLE_CHUB_COMPAT,
  PROTOCOLE_KB_SCHEMA,
  PROTOCOLE_OUTILS_VERSION,
  validerCarteOutil,
  validerExportKb,
} from '../../shared/produit/protocole-outils.mjs';
import { chargerFicheApplication, empaqueterApplication } from '../../scripts/empaqueter-application.mjs';
import {
  desinstallerApplication,
  installerApplication,
  verifierPaquetApplication,
} from '../../scripts/installer-application.mjs';

function dossierTemporaire(prefixe) {
  return mkdtempSync(join(tmpdir(), prefixe));
}

test('protocole-outils : valide les cartes outils, événements tickets/MCO, articles et export KB', () => {
  assert.equal(PROTOCOLE_OUTILS_VERSION, 'rjs-forecast-tool/1.0');
  assert.equal(PROTOCOLE_KB_SCHEMA, 'rjs-forecast-kb/1.0');
  assert.equal(DEMANDES_PROTOCOLE_EXPLOITATION.declarerOutil, 'CHUB.PRG.OUTILS.ENREGISTRER');

  const carteOk = validerCarteOutil({
    code: 'exp-p1-deploy',
    title: 'Déploiement & Recette',
    categorie: 'exploitation',
    moteur: 'exploitation',
    schemaName: 'Operations',
    routePath: '/exploitation/deploiement',
    version: '1.0.0',
    protocolVersion: PROTOCOLE_CHUB_COMPAT,
    status: 'planifie',
    capabilities: ['deploiement', 'certification', 'deploiement'],
  });
  assert.equal(carteOk.ok, true);
  assert.equal(carteOk.valeur.code, 'EXP-P1-DEPLOY');
  assert.deepEqual(carteOk.valeur.capabilities, ['deploiement', 'certification']);

  const carteKo = validerCarteOutil({
    code: '!',
    title: '',
    categorie: 'inconnue',
    routePath: 'sans-slash',
    version: 'pas-semver',
  });
  assert.equal(carteKo.ok, false);
  assert.ok(carteKo.erreurs.length >= 4);

  const { fiche } = chargerFicheApplication('programme');
  const carteAuto = construireCarteOutilDepuisFiche(fiche, { version: '1.3.0' });
  assert.equal(carteAuto.code, 'EXP-PROGRAMME');
  assert.equal(carteAuto.routePath, '/programme');
  assert.equal(carteAuto.moteur, 'exploitation');
  assert.equal(carteAuto.schemaName, 'Program');

  const ticket = normaliserEvenementTicket({
    title: 'Sauvegarde externe absente',
    component: 'sauvegarde',
    severity: 'P1',
    description: 'Variable externe manquante sur le serveur Mac.',
  });
  assert.equal(ticket.ok, true);
  assert.equal(ticket.valeur.ticketType, 'incident');
  assert.equal(normaliserEvenementTicket({ title: '', severity: 'P9' }).ok, false);

  const mco = normaliserEvenementMco({
    taskId: 'mco_1',
    outcome: 'fail',
    triggerMode: 'nuit',
    durationMs: 420,
    summary: 'Anomalie détectée',
  });
  assert.equal(mco.ok, true);
  assert.equal(mco.valeur.durationMs, 420);
  assert.equal(normaliserEvenementMco({ taskId: 'mco_1', outcome: 'boom', durationMs: -5 }).ok, false);

  const kb = normaliserArticleKb({
    title: 'Relancer le service Mac',
    category: 'runbook',
    summary: 'Procédure launchctl',
    content: 'bootout puis bootstrap',
    tags: ['mac', 'launchctl', 'mac'],
  });
  assert.equal(kb.ok, true);
  assert.deepEqual(kb.valeur.tags, ['mac', 'launchctl']);
  assert.equal(normaliserArticleKb({ title: 'Incomplet', category: 'invalide' }).ok, false);

  assert.equal(validerExportKb({
    schema: PROTOCOLE_KB_SCHEMA,
    exportedAt: '2026-12-27T09:00:00.000Z',
    total: 1,
    articles: [{ code: 'KB-001', title: 'Runbook', category: 'runbook' }],
  }).ok, true);

  assert.equal(validerExportKb({
    schema: 'autre/0.1',
    exportedAt: '',
    total: 2,
    articles: [{ code: '', title: '', category: 'invalide' }],
  }).ok, false);
});

test('empaquetage N3 : produit un paquet programme intègre, rejette toute altération SHA-256 et installe/désinstalle sans résidu', () => {
  const dirPaquets = dossierTemporaire('rjs-app-empaqueter-');
  const dirCible = dossierTemporaire('rjs-app-cible-');
  try {
    // 1. Empaquetage de `programme` (avec archive .tgz) et détection du Cadre 1 `suite-cadre`
    const res = empaqueterApplication({ id: 'programme', sortie: dirPaquets, tarball: true });
    assert.ok(res.manifeste.fichiers.length >= 20, 'programme doit empaqueter ses fichiers back, SQL, textes, E2E et front');
    assert.ok(res.manifeste.cadresPartages.includes('web/src/app/suite-cadre'), 'doit détecter la dépendance au Cadre 1 suite-cadre');
    assert.ok(existsSync(res.archive), 'archive .tgz attendue');

    const verifOk = verifierPaquetApplication(res.dossierPaquet);
    assert.equal(verifOk.ok, true, verifOk.erreurs.join('\n'));

    // 2. Simulation + installation dans une cible vierge
    const simu = installerApplication({ paquet: res.dossierPaquet, cible: dirCible, dryRun: true });
    assert.equal(simu.dryRun, true);
    assert.equal(simu.copies.length, 0);
    assert.equal(existsSync(join(dirCible, 'shared/applications/programme.json')), false);

    const inst = installerApplication({ paquet: res.dossierPaquet, cible: dirCible });
    assert.equal(inst.id, 'programme');
    assert.equal(inst.copies.length, res.manifeste.fichiers.length);
    assert.ok(existsSync(join(dirCible, 'shared/applications/programme.json')));
    assert.ok(existsSync(join(dirCible, 'web/src/app/programme/cadre/programme-cadre.page.ts')));
    assert.ok(existsSync(join(dirCible, 'api/src/modules/programme/index.mjs')));
    assert.ok(existsSync(join(dirCible, 'api/src/produit/textes/contenus/programme/textes-du-site.json')));

    // 3. Rejet en cas de collision (sans --remplacer) puis mise à jour autorisée avec --remplacer
    assert.throws(
      () => installerApplication({ paquet: res.dossierPaquet, cible: dirCible }),
      /double|déjà présent/i,
    );
    const maj = installerApplication({ paquet: res.dossierPaquet, cible: dirCible, remplacer: true });
    assert.equal(maj.remplacer, true);
    assert.equal(maj.copies.length, res.manifeste.fichiers.length);

    // 4. Désinstallation en 2 temps : dry-run conserve tout, --confirmer retire 100 % sans résidu
    const desim = desinstallerApplication({ id: 'programme', cible: dirCible, confirmer: false });
    assert.equal(desim.applique, false);
    assert.equal(desim.fichiers.length, res.manifeste.fichiers.length);
    assert.ok(existsSync(join(dirCible, 'shared/applications/programme.json')));

    const desinst = desinstallerApplication({ id: 'programme', cible: dirCible, confirmer: true });
    assert.equal(desinst.applique, true);
    assert.equal(desinst.fichiersSupprimes.length, res.manifeste.fichiers.length);
    assert.equal(existsSync(join(dirCible, 'shared/applications/programme.json')), false);
    assert.equal(existsSync(join(dirCible, 'web/src/app/programme')), false);
    assert.equal(existsSync(join(dirCible, 'api/src/modules/programme')), false);

    // 5. Altération SHA-256 d'un fichier du paquet → refus immédiat
    const fichierCible = join(res.dossierPaquet, 'fichiers/shared/applications/programme.json');
    const original = readFileSync(fichierCible, 'utf8');
    writeFileSync(fichierCible, original + '\n', 'utf8');
    const verifAlteree = verifierPaquetApplication(res.dossierPaquet);
    assert.equal(verifAlteree.ok, false);
    assert.ok(verifAlteree.erreurs.some((e) => /SHA-256|Taille modifiée/i.test(e)));
    assert.throws(() => installerApplication({ paquet: res.dossierPaquet, cible: dirCible }), /Paquet N3 invalide/);
    writeFileSync(fichierCible, original, 'utf8');

    // 6. Fichier clandestin non déclaré dans le paquet → refus immédiat
    writeFileSync(join(res.dossierPaquet, 'fichiers/clandestin.txt'), 'intrusion', 'utf8');
    const verifClandestin = verifierPaquetApplication(res.dossierPaquet);
    assert.equal(verifClandestin.ok, false);
    assert.ok(verifClandestin.erreurs.some((e) => /non déclaré/i.test(e)));
  } finally {
    rmSync(dirPaquets, { recursive: true, force: true });
    rmSync(dirCible, { recursive: true, force: true });
  }
});

test('empaquetage & sécurité : fonctionne aussi sur financer et interdit de désinstaller l’interface standard', () => {
  const dirPaquets = dossierTemporaire('rjs-app-financer-');
  const dirCible = dossierTemporaire('rjs-app-std-');
  try {
    const fin = empaqueterApplication({ id: 'financer', sortie: dirPaquets });
    assert.equal(verifierPaquetApplication(fin.dossierPaquet).ok, true);
    assert.equal(fin.manifeste.cadresPartages.length, 0);

    // L'interface standard (`mon-projet-de-vie`) peut être empaquetée mais jamais désinstallée
    const mpv = empaqueterApplication({ id: 'mon-projet-de-vie', sortie: dirPaquets });
    assert.equal(verifierPaquetApplication(mpv.dossierPaquet).ok, true);
    mkdirSync(join(dirCible, 'shared/applications'), { recursive: true });
    installerApplication({ paquet: mpv.dossierPaquet, cible: dirCible });
    assert.throws(
      () => desinstallerApplication({ id: 'mon-projet-de-vie', cible: dirCible, confirmer: true }),
      /interface standard/i,
    );
  } finally {
    rmSync(dirPaquets, { recursive: true, force: true });
    rmSync(dirCible, { recursive: true, force: true });
  }
});
