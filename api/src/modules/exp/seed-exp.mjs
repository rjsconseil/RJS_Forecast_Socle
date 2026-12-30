// Jeu de données initial idempotent de la Suite Exploitation (`exp`, Lot B / EXP-P1) :
//   - Instance locale Mac (`MAC-LOCAL`, mode `M2`) ;
//   - Manifeste déclaratif initial `forecast-instance.yaml` (`RJSF-PE-01 §2.3`) ;
//   - 6 rituels MCO standard (`RJSF-ME-02 §2`) ;
//   - Catalogue complet des 12 fiches runbook `I-01` à `I-12` (`RJSF-ME-02 §7`).

export const MANIFESTE_LOCAL_INITIAL = `apiVersion: forecast.rjs/v1
kind: Instance
metadata:
  name: mac-local
  environment: local
target:
  mode: mac-launchd
  host: 127.0.0.1
  tls: none-local
release:
  source: local-bundle
  version: v1.3.0
  verifySha256: true
runtime:
  apiInstances: 1
  pgPoolPerInstance: 8
  partitionCache: 32
  drainMs: 3000
  chubRateLimitPerMin: 600
database:
  engine: postgresql-17
  name: rjs_forecast
  role: rjsdesign
  backup:
    schedule: "03:30"
    retentionDays: 30
    offsiteTarget: "/Volumes/SauvegardeChiffree/Forecast"
    verifyRestore: true
monitoring:
  enabled: true
  prometheusScrape: true
  alertChannels: ["local-notification"]
`;

export const EP_EXP_INITIAL = Object.freeze({
  instanceLocale: Object.freeze({
    code: 'MAC-LOCAL',
    label: 'Poste Mac principal (local)',
    environment: 'local',
    installMode: 'M2',
    baseUrl: 'http://127.0.0.1:4300',
    pgVersion: '17',
    appVersion: '1.3.0',
    status: 'actif',
    isLocal: true,
    notes: 'Instance locale exploitée avec automatismes launchd (site + travail de nuit 03h30).',
  }),

  manifesteInitial: Object.freeze({
    versionLabel: 'v1.3.0-local',
    yamlContent: MANIFESTE_LOCAL_INITIAL,
  }),

  rituels: Object.freeze([
    {
      code: 'RIT-01',
      cadence: 'quotidien',
      title: 'Travail de nuit complet (dump, restauration témoin, intégrité, préchauffage)',
      commandHint: 'npm run nuit',
      owner: 'Exploitant principal',
    },
    {
      code: 'RIT-02',
      cadence: 'hebdomadaire',
      title: 'Copie hors-site chiffrée (règle 3-2-1) et contrôle espace disque / bloat',
      commandHint: 'npm run base:copier && df -h',
      owner: 'Exploitant principal',
    },
    {
      code: 'RIT-03',
      cadence: 'mensuel',
      title: 'Exercice de restauration vérifiée et contrôle d’intégrité multi-schémas',
      commandHint: 'npm run base:eprouver && npm run base:verifier',
      owner: 'Exploitant principal',
    },
    {
      code: 'RIT-04',
      cadence: 'mensuel',
      title: 'Audit dépendances production et vérification SBOM CycloneDX 1.5',
      commandHint: 'npm audit --omit=dev && npm run sbom:generer -- --verifier',
      owner: 'Exploitant principal',
    },
    {
      code: 'RIT-05',
      cadence: 'mensuel',
      title: 'Ménage contrôlé des anciennes bases _avant_ / _ecartee_ après éprouvage',
      commandHint: 'psql -c "\\l"',
      owner: 'Exploitant principal',
    },
    {
      code: 'RIT-06',
      cadence: 'trimestriel',
      title: 'Rotation de SOCLE_AUTH_SECRET sans déconnexion et banc volumétrie',
      commandHint: 'SOCLE_AUTH_SECRET_PREVIOUS (14 j) + npm run bench:volumetrie',
      owner: 'Administrateur sécurité',
    },
  ]),

  runbooks: Object.freeze([
    {
      code: 'I-01',
      severity: 'P1',
      category: 'Base & Démarrage',
      symptom: 'L’API refuse de démarrer : code BASE_NON_INSTALLEE.',
      probableCause: 'Schéma PostgreSQL absent ou empreinte de version SQL différente du code déployé.',
      diagnosticCmd: 'npm run base:verifier',
      remediationSteps: [
        { stepIndex: 1, label: 'Arrêter proprement toutes les instances API actives.', commandHint: 'systemctl stop rjs-forecast-api@* || launchctl unload ...' },
        { stepIndex: 2, label: 'Comparer version en base et versionDesScripts avec base:verifier.', commandHint: 'npm run base:verifier' },
        { stepIndex: 3, label: 'Exécuter base:installer (base vierge) ou base:mettre-a-jour (migration atomique sans perte).', commandHint: 'npm run base:mettre-a-jour' },
        { stepIndex: 4, label: 'Confirmer 0 anomalie multi-schémas puis relancer les services API.', commandHint: 'npm run base:verifier && curl -sf http://127.0.0.1:3410/api/health' },
      ],
    },
    {
      code: 'I-02',
      severity: 'P1',
      category: 'PostgreSQL',
      symptom: 'GET /api/health renvoie 503 {"status":"unavailable"}.',
      probableCause: 'Service PostgreSQL arrêté, disque saturé ou SOCLE_PG_URL invalide.',
      diagnosticCmd: 'pg_isready && df -h',
      remediationSteps: [
        { stepIndex: 1, label: 'Vérifier l’état du service PostgreSQL et l’espace disque libre.', commandHint: 'pg_isready && df -h' },
        { stepIndex: 2, label: 'Inspecter les logs PostgreSQL et valider SOCLE_PG_URL dans site.env sans exposer le mot de passe.', commandHint: 'test -f api/data/site.env && pg_isready -h localhost -p 5432' },
        { stepIndex: 3, label: 'Rétablir PostgreSQL ou libérer l’espace disque (ne jamais redémarrer l’API en boucle tant que PG est indisponible).', commandHint: 'brew services start postgresql@17 || sudo systemctl start postgresql' },
        { stepIndex: 4, label: 'Confirmer le retour 200 OK sur /api/health et 0 anomalie sur base:verifier.', commandHint: 'curl -sf http://127.0.0.1:3410/api/health && npm run base:verifier' },
      ],
    },
    {
      code: 'I-03',
      severity: 'P2',
      category: 'Cycle de vie API',
      symptom: 'GET /api/health reste bloqué en 503 draining (en-tête x-socle-draining: 1).',
      probableCause: 'Arrêt SIGTERM inachevé suite à une requête longue ou une connexion SSE mal fermée.',
      diagnosticCmd: 'ps aux | grep server.mjs',
      remediationSteps: [
        { stepIndex: 1, label: 'Identifier les processus server.mjs en cours et consulter les logs JSON event: "shutdown".', commandHint: 'ps aux | grep server.mjs' },
        { stepIndex: 2, label: 'Vérifier la cohérence entre SOCLE_DRAIN_MS et TimeoutStopSec (systemd/launchd).', commandHint: 'systemctl show rjs-forecast-api@3410 -p TimeoutStopUSec' },
        { stepIndex: 3, label: 'Achever l’arrêt propre puis redémarrer l’unité API.', commandHint: 'sudo systemctl restart rjs-forecast-api@3410' },
        { stepIndex: 4, label: 'Contrôler que /healthz et /api/health retournent 200 OK.', commandHint: 'curl -sf http://127.0.0.1:4300/healthz' },
      ],
    },
    {
      code: 'I-04',
      severity: 'P2',
      category: 'Goulet CHUB',
      symptom: 'Réponses HTTP 404 {"horsChub": true} en masse dans les logs.',
      probableCause: 'Build navigateur obsolète, proxy en cache ou script externe appelant une ancienne route /api/*.',
      diagnosticCmd: 'curl -sf http://127.0.0.1:3410/metrics | grep rjs_chub_hors_chub_rejected_total',
      remediationSteps: [
        { stepIndex: 1, label: 'Relever le compteur rjs_chub_hors_chub_rejected_total et filtrer les logs JSON sur path et userAgent.', commandHint: 'curl -sf http://127.0.0.1:3410/metrics | grep hors_chub' },
        { stepIndex: 2, label: 'Identifier le client ou script fautif et vérifier la présence de son build front à jour.', commandHint: 'npm run build:budgets' },
        { stepIndex: 3, label: 'Purger le cache proxy sur index.html et basculer les scripts vers POST /api/chub/demande.', commandHint: 'npm run controle:chub -- --verifier' },
        { stepIndex: 4, label: 'Confirmer que le compteur hors_chub cesse d’augmenter.', commandHint: 'curl -sf http://127.0.0.1:3410/metrics | grep hors_chub' },
      ],
    },
    {
      code: 'I-05',
      severity: 'P2',
      category: 'Trafic & Limites',
      symptom: 'Erreurs HTTP 429 RATE_LIMITED avec en-tête Retry-After.',
      probableCause: 'Boucle front anormale, import massif automatisé ou trafic abusif sur le goulet CHUB.',
      diagnosticCmd: 'curl -sf http://127.0.0.1:3410/metrics | grep rjs_chub_rate_limited_total',
      remediationSteps: [
        { stepIndex: 1, label: 'Lire rjs_chub_rate_limited_total et filtrer les logs JSON sur status: 429.', commandHint: 'curl -sf http://127.0.0.1:3410/metrics | grep rate_limited' },
        { stepIndex: 2, label: 'Identifier l’adresse IP, l’utilisateur et la demande CHUB à l’origine du pic.', commandHint: 'grep \'"status":429\' /var/log/rjs-forecast/*.log | tail -n 30' },
        { stepIndex: 3, label: 'Si trafic légitime intense, calibrer SOCLE_CHUB_RATE_LIMIT ; si abusif, bloquer au proxy frontal.', commandHint: 'SOCLE_CHUB_RATE_LIMIT=600' },
        { stepIndex: 4, label: 'Vérifier le retour à un taux d’erreurs 429 nul après stabilisation.', commandHint: 'curl -sf http://127.0.0.1:3410/metrics | grep rate_limited' },
      ],
    },
    {
      code: 'I-06',
      severity: 'P2',
      category: 'Concurrence & Temps réel',
      symptom: 'Conflits 409 STALE_VERSION répétés ou onglets non synchronisés en temps réel.',
      probableCause: 'Perte de la connexion PostgreSQL LISTEN/NOTIFY ou proxy qui bufferise /api/chub/flux (SSE).',
      diagnosticCmd: 'curl -sf http://127.0.0.1:3410/metrics | grep rjs_pg_listen_connected',
      remediationSteps: [
        { stepIndex: 1, label: 'Vérifier la métrique rjs_pg_listen_connected (0 = déconnecté) et tester le flux SSE.', commandHint: 'curl -N -sS --max-time 5 http://127.0.0.1:4300/api/chub/flux' },
        { stepIndex: 2, label: 'Contrôler la désactivation du buffering proxy (Caddy flush_interval -1 ou nginx proxy_buffering off).', commandHint: 'grep -n "flush_interval\\|proxy_buffering" deploy/*' },
        { stepIndex: 3, label: 'Vérifier la connexion LISTEN dédiée dans PostgreSQL et redémarrer proprement l’instance si listenConnected=0 persiste.', commandHint: 'psql -c "SELECT pid, application_name, state FROM pg_stat_activity;"' },
        { stepIndex: 4, label: 'Confirmer rjs_pg_listen_connected = 1 et la propagation temps réel entre deux onglets.', commandHint: 'curl -sf http://127.0.0.1:3410/metrics | grep rjs_pg_listen_connected' },
      ],
    },
    {
      code: 'I-07',
      severity: 'P1',
      category: 'Frontal & Sécurité CSP',
      symptom: 'Écran blanc Angular ou erreurs console liées à la Content-Security-Policy (nonce).',
      probableCause: 'Proxy frontal mettant index.html en cache ou réécrivant l’en-tête Content-Security-Policy.',
      diagnosticCmd: 'npm run deploy:check -- https://forecast.exemple.fr',
      remediationSteps: [
        { stepIndex: 1, label: 'Lancer deploy:check et inspecter les en-têtes Cache-Control et Content-Security-Policy sur /.', commandHint: 'curl -sI http://127.0.0.1:4300/ | grep -iE "cache-control|content-security-policy"' },
        { stepIndex: 2, label: 'Désactiver tout cache proxy sur / et index.html afin que chaque réponse porte un nonce unique.', commandHint: 'Cache-Control: no-store' },
        { stepIndex: 3, label: 'Supprimer toute réécriture d’en-tête CSP au proxy pour laisser passer intacte celle de site-server.mjs.', commandHint: 'npm run deploy:check' },
        { stepIndex: 4, label: 'Valider deux requêtes successives sur / (nonces différents) et chargement complet sans erreur console.', commandHint: 'npm run deploy:check' },
      ],
    },
    {
      code: 'I-08',
      severity: 'P2',
      category: 'Origine & Proxy',
      symptom: 'Erreurs HTTP 403 sur des écritures légitimes.',
      probableCause: 'SOCLE_ALLOWED_HOSTS / SOCLE_ALLOWED_ORIGINS désalignés ou X-Forwarded-Proto mal transmis.',
      diagnosticCmd: 'npm run deploy:check',
      remediationSteps: [
        { stepIndex: 1, label: 'Contrôler la configuration proxy et exécuter deploy:check sur l’URL publique.', commandHint: 'npm run deploy:check' },
        { stepIndex: 2, label: 'Aligner SOCLE_ALLOWED_HOSTS, SOCLE_ALLOWED_ORIGINS, SOCLE_TRUST_PROXY=1 et SOCLE_TRUSTED_HOPS.', commandHint: 'grep -E "ALLOWED_|TRUST_PROXY" deploy/*' },
        { stepIndex: 3, label: 'Effectuer un rolling restart des instances API après mise à jour de l’environnement.', commandHint: 'sudo systemctl restart rjs-forecast-api@3410' },
        { stepIndex: 4, label: 'Confirmer le passage d’une écriture CHUB authentifiée en 200/201.', commandHint: 'npm run deploy:check' },
      ],
    },
    {
      code: 'I-09',
      severity: 'P2',
      category: 'Performances PostgreSQL',
      symptom: 'rjs_pg_pool_waiting > 0 ou timeouts HTTP 504.',
      probableCause: 'Requêtes SQL longues, verrou bloquant ou SOCLE_PG_POOL sous-dimensionné.',
      diagnosticCmd: 'psql -c "SELECT pid, application_name, state, now()-query_start AS duree, left(query,80) FROM pg_stat_activity WHERE state <> \'idle\';"',
      remediationSteps: [
        { stepIndex: 1, label: 'Lister les requêtes actives et les verrous dans pg_stat_activity et pg_locks.', commandHint: 'psql -c "SELECT pid, state, wait_event_type, left(query,80) FROM pg_stat_activity WHERE state <> \'idle\';"' },
        { stepIndex: 2, label: 'Vérifier les compteurs rjs_pg_pool_waiting et rjs_pg_pool_total sur /metrics.', commandHint: 'curl -sf http://127.0.0.1:3410/metrics | grep rjs_pg_pool' },
        { stepIndex: 3, label: 'Lever le verrou éventuel ou ajuster SOCLE_PG_POOL selon le guide RJSF-ME-03 §6.', commandHint: 'SOCLE_PG_POOL=12' },
        { stepIndex: 4, label: 'Confirmer le retour à rjs_pg_pool_waiting = 0 et latence p95 nominale.', commandHint: 'curl -sf http://127.0.0.1:3410/metrics | grep rjs_pg_pool_waiting' },
      ],
    },
    {
      code: 'I-10',
      severity: 'P2',
      category: 'Mémoire Processus',
      symptom: 'RSS mémoire élevé accompagné de pics rjs_store_evictions_total.',
      probableCause: 'SOCLE_PARTITION_CACHE surdimensionné pour la RAM disponible ou trop faible face aux profils actifs.',
      diagnosticCmd: 'curl -sf http://127.0.0.1:3410/metrics | grep -E "resident_memory|partitions_loaded|evictions"',
      remediationSteps: [
        { stepIndex: 1, label: 'Relever rjs_process_resident_memory_bytes, rjs_store_partitions_loaded et rjs_store_evictions_total.', commandHint: 'curl -sf http://127.0.0.1:3410/metrics | grep -E "resident_memory|evictions"' },
        { stepIndex: 2, label: 'Dimensionner SOCLE_PARTITION_CACHE (~3 Mo par partition active) selon la RAM disponible.', commandHint: 'SOCLE_PARTITION_CACHE=64' },
        { stepIndex: 3, label: 'Si le nombre de profils simultanés dépasse la capacité d’une instance, activer une 2e instance API.', commandHint: 'sudo systemctl enable --now rjs-forecast-api@3411' },
        { stepIndex: 4, label: 'Vérifier la stabilisation du RSS et la baisse des évictions.', commandHint: 'curl -sf http://127.0.0.1:3410/metrics | grep -E "resident_memory|evictions"' },
      ],
    },
    {
      code: 'I-11',
      severity: 'P2',
      category: 'Travail de nuit',
      symptom: 'Travail de nuit en échec ou en retard (> 36 h dans api/data/nuit.json).',
      probableCause: 'Disque plein, pg_dump absent du PATH launchd/systemd, ou machine éteinte > 36 h.',
      diagnosticCmd: 'npm run nuit',
      remediationSteps: [
        { stepIndex: 1, label: 'Exécuter npm run nuit manuellement pour observer le détail et lire erreurs[] dans nuit.json.', commandHint: 'npm run nuit' },
        { stepIndex: 2, label: 'Vérifier l’espace disque libre et les logs ~/Library/Logs/rjs-forecast/nuit.log ou journalctl.', commandHint: 'df -h && tail -n 40 ~/Library/Logs/rjs-forecast/nuit.log' },
        { stepIndex: 3, label: 'Corriger la cause (disque ou PATH pg_dump) et vérifier les automatismes planifiés.', commandHint: 'npm run mac:automatismes -- --verifier' },
        { stepIndex: 4, label: 'Synchroniser les nuits dans la Suite Exploitation et confirmer etat: "ok" avec 0 anomalie.', commandHint: 'npm run nuit' },
      ],
    },
    {
      code: 'I-12',
      severity: 'P1',
      category: 'Intégrité & PRA',
      symptom: 'Anomalie d’intégrité détectée (garantiesNonValidees > 0, liensCasses > 0 ou perte de données).',
      probableCause: 'Corruption logique, suppression accidentelle ou régression post-migration.',
      diagnosticCmd: 'npm run base:verifier',
      remediationSteps: [
        { stepIndex: 1, label: 'NE RIEN ÉCRASER : conserver intacte la base actuelle et les sauvegardes vérifiées.', commandHint: 'npm run base:verifier' },
        { stepIndex: 2, label: 'Capturer le rapport complet d’intégrité (base:verifier + CHUB.OM.CONTROLES.LIRE + nuit.json).', commandHint: 'npm run base:verifier' },
        { stepIndex: 3, label: 'Restaurer la dernière sauvegarde saine à côté dans une base dédiée et comparer les tables clés.', commandHint: 'deploy/restore-pg.sh <fichier.dump> <base_temoin>' },
        { stepIndex: 4, label: 'Procéder à l’échange atomique des bases (renommage PostgreSQL) puis revalider 0 anomalie avant réouverture.', commandHint: 'npm run base:verifier && npm run base:eprouver' },
      ],
    },
  ]),
});
