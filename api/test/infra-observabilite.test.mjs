import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  chargerManifeste,
  chargerSchemaInstance,
  genererFichiersInstance,
  planifierInstance,
  validerManifeste,
} from '../../scripts/exploitation/setup-instance.mjs';
import {
  ALERTES_PROMETHEUS_ATTENDUES,
  DASHBOARDS_GRAFANA_ATTENDUS,
  executerMatriceInstallation,
  ROLES_ANSIBLE_ATTENDUS,
} from '../../scripts/exploitation/install-matrix.mjs';
import {
  collecterMetriquesMco,
  formaterMetriquesMcoPrometheus,
  SERIES_MCO_PROMETHEUS,
} from '../../scripts/exploitation/mco-metrics.mjs';
import { creerServeurMcoExporter } from '../../scripts/exploitation/rjs-mco-exporter.mjs';
import {
  executerSondesSynthetiques,
  SONDES_SYNTHETIQUES_IDS,
} from '../../scripts/exploitation/rjs-probe-uptime.mjs';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const execFileAsync = promisify(execFile);

function ecouter(server) {
  return new Promise((res, rej) => {
    server.once('error', rej);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      res({ port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function fermer(server) {
  server.closeAllConnections?.();
  return new Promise((res) => server.close(() => res()));
}

describe('Lot E — Infrastructure (INST-01..05) & Observabilité (OBS-01..05)', () => {
  describe('INST-01 : Schéma JSON 2020-12, 3 exemples YAML et CLI setup-instance', () => {
    it('valide les 3 exemples Mac, Docker et Linux contre forecast-instance.schema.json', () => {
      const schema = chargerSchemaInstance(join(RACINE, 'deploy/forecast-instance.schema.json'));
      assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');

      const exemples = [
        ['deploy/examples/forecast-instance.mac.yaml', 'M2'],
        ['deploy/examples/forecast-instance.docker.yaml', 'M4'],
        ['deploy/examples/forecast-instance.linux.yaml', 'M3'],
      ];
      for (const [rel, modeAttendu] of exemples) {
        const manifest = chargerManifeste(join(RACINE, rel));
        const res = validerManifeste(manifest, schema);
        assert.equal(res.ok, true, `${rel} devrait être valide : ${res.erreurs.join('; ')}`);
        assert.equal(manifest.installMode, modeAttendu);
        const plan = planifierInstance(manifest);
        assert.ok(plan.fichiers.length >= 4);
        assert.ok(plan.services.length >= 2);
      }
    });

    it('rejette un manifeste invalide (mode inconnu, auth local en prod ou secret en clair)', () => {
      const schema = chargerSchemaInstance();
      const base = chargerManifeste(join(RACINE, 'deploy/examples/forecast-instance.linux.yaml'));

      const mauvaisMode = structuredClone(base);
      mauvaisMode.installMode = 'M99';
      mauvaisMode.security.authMode = 'local';
      const r1 = validerManifeste(mauvaisMode, schema);
      assert.equal(r1.ok, false);
      assert.ok(r1.erreurs.some((e) => e.includes('installMode')));
      assert.ok(r1.erreurs.some((e) => e.includes('authMode')));

      const avecSecret = structuredClone(base);
      avecSecret.security.password = 'secret-en-clair-interdit';
      const r2 = validerManifeste(avecSecret, schema);
      assert.equal(r2.ok, false);
      assert.ok(r2.erreurs.some((e) => e.includes('secret en clair') || e.includes('non autorisée')));
    });

    it('génère les artefacts avec --generer dans /tmp sans secret en clair et de façon idempotente', () => {
      const dossier = mkdtempSync(join(tmpdir(), 'rjs-setup-test-'));
      try {
        const linuxYaml = join(RACINE, 'deploy/examples/forecast-instance.linux.yaml');
        const outLinux = join(dossier, 'linux');
        const cliOut = execFileSync(
          process.execPath,
          [join(RACINE, 'scripts/exploitation/setup-instance.mjs'), '--generer', linuxYaml, '--sortie', outLinux, '--json'],
          { encoding: 'utf8' },
        );
        const parsed = JSON.parse(cliOut);
        assert.equal(parsed.ok, true);
        assert.ok(existsSync(join(outLinux, 'site.env.template')));
        assert.ok(existsSync(join(outLinux, 'Caddyfile')));
        assert.ok(existsSync(join(outLinux, 'systemd/rjs-forecast-api@.service')));
        assert.ok(existsSync(join(outLinux, 'systemd/rjs-forecast-site.service')));
        assert.ok(existsSync(join(outLinux, 'systemd/rjs-forecast-preparer-nuit.timer')));
        assert.ok(existsSync(join(outLinux, 'systemd/rjs-mco-exporter.service')));

        const envContent = readFileSync(join(outLinux, 'site.env.template'), 'utf8');
        assert.match(envContent, /^SOCLE_AUTH_SECRET=\$\{SOCLE_AUTH_SECRET\}$/m);
        assert.match(envContent, /^SOCLE_METRICS_TOKEN=\$\{SOCLE_METRICS_TOKEN\}$/m);
        assert.match(envContent, /postgres:\/\/rjs_app:\$\{POSTGRES_PASSWORD\}@/);
        assert.doesNotMatch(envContent, /REMPLACER_PAR/);

        const caddy = readFileSync(join(outLinux, 'Caddyfile'), 'utf8');
        assert.match(caddy, /flush_interval -1/);
        assert.match(caddy, /respond @metrics 403/);

        // Génération Docker & Mac également vérifiées
        const dockerManifest = chargerManifeste(join(RACINE, 'deploy/examples/forecast-instance.docker.yaml'));
        genererFichiersInstance(dockerManifest, join(dossier, 'docker'));
        assert.ok(existsSync(join(dossier, 'docker/docker-compose.override.yml')));

        const macManifest = chargerManifeste(join(RACINE, 'deploy/examples/forecast-instance.mac.yaml'));
        genererFichiersInstance(macManifest, join(dossier, 'mac'));
        assert.ok(existsSync(join(dossier, 'mac/launchd/com.rjsconseil.rjs-forecast.plan.json')));
      } finally {
        rmSync(dossier, { recursive: true, force: true });
      }
    });
  });

  describe('INST-02..04 & OBS-01/OBS-05 : Validation structurelle Ansible, OpenTofu, Helm, Alertes, Loki/Alloy et 4 Dashboards', () => {
    it('vérifie la structure complète Ansible (6 rôles), OpenTofu et Chart Helm', () => {
      assert.ok(existsSync(join(RACINE, 'deploy/ansible/ansible.cfg')));
      assert.ok(existsSync(join(RACINE, 'deploy/ansible/inventory.example.ini')));
      const playbook = readFileSync(join(RACINE, 'deploy/ansible/playbook.yml'), 'utf8');
      for (const role of ROLES_ANSIBLE_ATTENDUS) {
        assert.ok(existsSync(join(RACINE, 'deploy/ansible/roles', role, 'tasks/main.yml')), `Rôle manquant : ${role}`);
        assert.ok(playbook.includes(`role: ${role}`), `Rôle ${role} absent du playbook`);
      }

      for (const f of ['main.tf', 'variables.tf', 'outputs.tf', 'cloud-init.yaml.tftpl', 'README.md']) {
        assert.ok(existsSync(join(RACINE, 'deploy/iac', f)), `Fichier OpenTofu manquant : ${f}`);
      }
      const tfMain = readFileSync(join(RACINE, 'deploy/iac/main.tf'), 'utf8');
      assert.match(tfMain, /aws_security_group/);
      assert.match(tfMain, /encrypted\s*=\s*true/);
      assert.match(tfMain, /object_lock_enabled\s*=\s*true/);

      const helmFiles = [
        'Chart.yaml',
        'values.yaml',
        'templates/_helpers.tpl',
        'templates/deployment-api.yaml',
        'templates/deployment-site.yaml',
        'templates/service.yaml',
        'templates/ingress.yaml',
        'templates/hpa.yaml',
        'templates/cronjob-nuit.yaml',
        'templates/cnpg-cluster.yaml',
      ];
      for (const rel of helmFiles) {
        assert.ok(existsSync(join(RACINE, 'deploy/helm/rjs-forecast', rel)), `Template Helm manquant : ${rel}`);
      }
      const depApi = readFileSync(join(RACINE, 'deploy/helm/rjs-forecast/templates/deployment-api.yaml'), 'utf8');
      assert.match(depApi, /\/api\/health/);
      assert.match(depApi, /preStop/);
      assert.match(depApi, /SOCLE_DRAIN_MS/);
      const depSite = readFileSync(join(RACINE, 'deploy/helm/rjs-forecast/templates/deployment-site.yaml'), 'utf8');
      assert.match(depSite, /\/healthz/);
    });

    it('vérifie les 12 règles Prometheus, Alertmanager, Loki/Alloy et les 4 dashboards Grafana JSON', () => {
      const alertsYml = readFileSync(join(RACINE, 'deploy/monitoring/alerts-forecast.yml'), 'utf8');
      assert.equal(ALERTES_PROMETHEUS_ATTENDUES.length, 12);
      for (const alerte of ALERTES_PROMETHEUS_ATTENDUES) {
        assert.ok(alertsYml.includes(`alert: ${alerte}`), `Alerte absente : ${alerte}`);
      }

      const promYml = readFileSync(join(RACINE, 'deploy/monitoring/prometheus.yml'), 'utf8');
      assert.match(promYml, /bearer_token_file:/);
      assert.match(promYml, /scrape_interval:\s*15s/);
      assert.match(promYml, /scrape_interval:\s*60s/);

      const amYml = readFileSync(join(RACINE, 'deploy/monitoring/alertmanager.yml'), 'utf8');
      assert.match(amYml, /p1-critical/);
      assert.match(amYml, /p2-warning/);
      assert.match(amYml, /p3-info/);

      const alloy = readFileSync(join(RACINE, 'deploy/monitoring/loki/alloy-config.river'), 'utf8');
      assert.match(alloy, /reqId/);
      assert.match(alloy, /traceId/);
      assert.match(alloy, /app=rjs:/);
      assert.ok(existsSync(join(RACINE, 'deploy/monitoring/loki/loki-config.yml')));

      assert.equal(DASHBOARDS_GRAFANA_ATTENDUS.length, 4);
      const uids = new Set();
      for (const dash of DASHBOARDS_GRAFANA_ATTENDUS) {
        const parsed = JSON.parse(readFileSync(join(RACINE, 'deploy/monitoring/dashboards', dash), 'utf8'));
        assert.ok(parsed.uid && !uids.has(parsed.uid), `UID Grafana dupliqué ou absent dans ${dash}`);
        uids.add(parsed.uid);
        assert.ok(Array.isArray(parsed.panels) && parsed.panels.length >= 6);
      }
      const dashMco = readFileSync(join(RACINE, 'deploy/monitoring/dashboards/03-mco-nuits-sauvegardes.json'), 'utf8');
      for (const serie of SERIES_MCO_PROMETHEUS) {
        assert.ok(dashMco.includes(serie), `Dashboard MCO doit afficher la série ${serie}`);
      }
    });
  });

  describe('OBS-02 : Test HTTP live de creerServeurMcoExporter', () => {
    it('expose /healthz et les 10 métriques rjs_mco_* sans jeton puis avec protection Bearer token', async () => {
      const tempDir = mkdtempSync(join(tmpdir(), 'rjs-mco-exp-'));
      const nuitPath = join(tempDir, 'nuit.json');
      const maintenant = Date.parse('2026-12-27T10:00:00.000Z');
      writeFileSync(nuitPath, JSON.stringify({
        version: 1,
        nuits: [
          {
            le: '2026-12-27T03:30:00.000Z',
            dureeMs: 12400,
            etat: 'ok',
            sauvegarde: { fichier: 'rjs_forecast-nuit-20261227_033000.dump', octets: 4194304 },
            restauration: { reussie: true, tables: 42 },
            integrite: { controles: 120, resultatsRecalcules: 10, anomalies: [] },
            erreurs: [],
          },
        ],
      }));

      const baseOk = {
        installee: true,
        aJour: true,
        garantiesNonValidees: 0,
        liensCasses: 0,
        financement: { anomalies: 0 },
        exploitation: { anomalies: 0 },
      };

      // 1. Vérification directe de collecterMetriquesMco + formaterMetriquesMcoPrometheus
      const donneesSaines = collecterMetriquesMco({ nuitPath, baseVerifierResult: baseOk, maintenant });
      assert.equal(donneesSaines.metriques.rjs_mco_nuit_age_heures, 6.5);
      assert.equal(donneesSaines.metriques.rjs_mco_nuit_ok, 1);
      assert.equal(donneesSaines.metriques.rjs_mco_sauvegarde_octets, 4194304);
      assert.equal(donneesSaines.metriques.rjs_mco_restauration_ok, 1);
      assert.equal(donneesSaines.metriques.rjs_mco_base_a_jour, 1);

      const texteProm = formaterMetriquesMcoPrometheus(donneesSaines, { instanceId: 'test-mco' });
      for (const serie of SERIES_MCO_PROMETHEUS) {
        assert.ok(texteProm.includes(`${serie}{instance="test-mco"}`), `Série absente : ${serie}`);
      }

      // 2. Serveur live SANS token
      const srvOuvert = creerServeurMcoExporter({
        instanceId: 'mco-live-open',
        nuitPath,
        metricsToken: '',
        baseVerifierResult: baseOk,
        maintenant: () => maintenant,
      });
      const { baseUrl: urlOuvert } = await ecouter(srvOuvert);
      try {
        const hz = await fetch(`${urlOuvert}/healthz`);
        assert.equal(hz.status, 200);
        const hzJson = await hz.json();
        assert.equal(hzJson.status, 'ok');
        assert.equal(hzJson.nuitOk, true);
        assert.equal(hzJson.baseAJour, true);

        const met = await fetch(`${urlOuvert}/metrics`);
        assert.equal(met.status, 200);
        assert.match(met.headers.get('content-type') ?? '', /text\/plain/);
        const body = await met.text();
        for (const serie of SERIES_MCO_PROMETHEUS) {
          assert.ok(body.includes(`${serie}{instance="mco-live-open"}`), `Série absente sur /metrics : ${serie}`);
        }
        assert.match(body, /rjs_mco_sauvegarde_octets\{instance="mco-live-open"\} 4194304/);
      } finally {
        await fermer(srvOuvert);
      }

      // 3. Serveur live AVEC Bearer token + scénario dégradé (anomalies + retard > 36h)
      const jeton = 'jeton-observabilite-test-32-caracteres-ok';
      const srvProtege = creerServeurMcoExporter({
        instanceId: 'mco-live-auth',
        nuitPath,
        metricsToken: jeton,
        baseVerifierResult: {
          installee: true,
          aJour: false,
          garantiesNonValidees: 2,
          liensCasses: 1,
          financement: { anomalies: 3 },
          exploitation: { anomalies: 4 },
        },
        maintenant: () => Date.parse('2026-12-29T10:00:00.000Z'), // > 54 h après la nuit
      });
      const { baseUrl: urlProtege } = await ecouter(srvProtege);
      try {
        const sansAuth = await fetch(`${urlProtege}/metrics`);
        assert.equal(sansAuth.status, 401);

        const mauvaisAuth = await fetch(`${urlProtege}/metrics`, {
          headers: { authorization: 'Bearer mauvais-jeton' },
        });
        assert.equal(mauvaisAuth.status, 401);

        const bonAuth = await fetch(`${urlProtege}/metrics`, {
          headers: { authorization: `Bearer ${jeton}` },
        });
        assert.equal(bonAuth.status, 200);
        const body = await bonAuth.text();
        assert.match(body, /rjs_mco_nuit_ok\{instance="mco-live-auth"\} 0/);
        assert.match(body, /rjs_mco_base_a_jour\{instance="mco-live-auth"\} 0/);
        assert.match(body, /rjs_mco_garanties_non_validees\{instance="mco-live-auth"\} 2/);
        assert.match(body, /rjs_mco_liens_casses\{instance="mco-live-auth"\} 1/);
        assert.match(body, /rjs_mco_financement_anomalies\{instance="mco-live-auth"\} 3/);
        assert.match(body, /rjs_mco_exploitation_anomalies\{instance="mco-live-auth"\} 4/);
      } finally {
        await fermer(srvProtege);
        rmSync(tempDir, { recursive: true, force: true });
      }
    });
  });

  describe('OBS-04 : Test HTTP live de executerSondesSynthetiques (5 sondes)', () => {
    it('valide les 5 sondes sur un serveur conforme et détecte une régression CSP ou hors-CHUB', async () => {
      let modeDegrade = false;
      const serveurSimule = createServer(async (req, res) => {
        const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
        if (req.method === 'GET' && pathname === '/healthz') {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ status: 'ok', upstreams: 2, healthy: 2 }));
          return;
        }
        if (req.method === 'GET' && pathname === '/api/health') {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ status: 'ok', engine: 'pg', auth: 'required' }));
          return;
        }
        if (req.method === 'POST' && pathname === '/api/chub/demande') {
          let raw = '';
          for await (const chunk of req) raw += chunk;
          const payload = JSON.parse(raw || '{}');
          if (payload.demande === 'CHUB.SESSION.ETAT.LIRE') {
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(JSON.stringify({
              protocole: '1.0.0',
              demande: 'CHUB.SESSION.ETAT.LIRE',
              donnees: { authentifie: false },
            }));
            return;
          }
        }
        if (req.method === 'GET' && pathname === '/api/mon-projet-de-vie/summary') {
          if (modeDegrade) {
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(JSON.stringify({ fuite: true }));
            return;
          }
          res.writeHead(404, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: { code: 'NOT_FOUND', horsChub: true } }));
          return;
        }
        if (req.method === 'GET' && pathname === '/') {
          const nonce = modeDegrade ? 'NONCE_STATIQUE_INVALIDE' : randomBytes(16).toString('base64');
          res.writeHead(200, {
            'content-type': 'text/html; charset=utf-8',
            'x-frame-options': 'DENY',
            'x-content-type-options': 'nosniff',
            'content-security-policy': `default-src 'self'; script-src 'self'; style-src-elem 'self' 'nonce-${nonce}'; frame-ancestors 'none'`,
          });
          res.end(`<!doctype html><app-root ngCspNonce="${nonce}"></app-root>`);
          return;
        }
        res.writeHead(404);
        res.end();
      });

      const { baseUrl } = await ecouter(serveurSimule);
      try {
        const rapportOk = await executerSondesSynthetiques(baseUrl);
        assert.equal(rapportOk.ok, true);
        assert.equal(rapportOk.reussies, 5);
        assert.equal(rapportOk.total, 5);
        assert.deepEqual(rapportOk.sondes.map((s) => s.id), [...SONDES_SYNTHETIQUES_IDS]);
        for (const s of rapportOk.sondes) assert.equal(s.ok, true, `Sonde ${s.id} devrait réussir : ${s.message}`);

        // Vérifier également l'exécution CLI --once --json (asynchrone pour ne pas bloquer le serveur mock)
        const { stdout: cli } = await execFileAsync(
          process.execPath,
          [join(RACINE, 'scripts/exploitation/rjs-probe-uptime.mjs'), '--url', baseUrl, '--once', '--json'],
          { encoding: 'utf8' },
        );
        assert.equal(JSON.parse(cli).ok, true);

        // Mode dégradé : nonce statique + route directe ouverte en 200 -> 2 sondes doivent échouer
        modeDegrade = true;
        const rapportKo = await executerSondesSynthetiques(baseUrl);
        assert.equal(rapportKo.ok, false);
        assert.equal(rapportKo.reussies, 3);
        const koIds = rapportKo.sondes.filter((s) => !s.ok).map((s) => s.id);
        assert.deepEqual(koIds, ['etancheite_hors_chub_404', 'csp_nonce_headers']);
      } finally {
        await fermer(serveurSimule);
      }
    });
  });

  describe('INST-05 : Exécution de install-matrix.mjs --verifier', () => {
    it('passe 100 % vert en appel programmatique (avec clean-room) et en CLI', () => {
      const rapport = executerMatriceInstallation({ rootDir: RACINE, cleanRoom: true });
      assert.equal(rapport.ok, true, `Anomalies matrice : ${rapport.anomalies.join('\n')}`);
      assert.equal(rapport.anomalies.length, 0);
      assert.ok(rapport.etapes.length >= 6);

      const cli = execFileSync(
        process.execPath,
        [join(RACINE, 'scripts/exploitation/install-matrix.mjs'), '--verifier', '--json'],
        { encoding: 'utf8' },
      );
      const parsed = JSON.parse(cli);
      assert.equal(parsed.ok, true);
    });
  });
});
