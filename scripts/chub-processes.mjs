// Plan unifié des processus et superviseur Multi-CHUB (`scripts/start.mjs` + tests de supervision).
// Règles d'exploitation (Dossier Multi-CHUB V2.0) :
//   - Chaque processus de pile métier J1 (y compris `principal`!) et chaque processus compagnon F_ (y compris `moteur-financement`!)
//     est supervisé de manière INDÉPENDANTE (`independant: true`) : un arrêt isolé est relancé après 5 secondes sans couper
//     la Jambe 2 ni les piles voisines.
//   - Les services partagés critiques (façade `site` / `bi-chub`, Jambe 2 `chub-j2`, Pivot `moteur-2iam`) conservent
//     le mécanisme d'arrêt coordonné (`independant: false`).
//   - Jambe 2 et 2IAM reçoivent exactement la même URL de retour vers la façade (`SOCLE_BI_CHUB_URL`).
//   - L'isolation cryptographique par CHUB (`resolveChubSessionSecrets` / `SOCLE_CHUB_SECRET_RESOLVED`) reste intégrale :
//     aucun processus secondaire ne reçoit `SOCLE_AUTH_SECRET` maître ni le secret d'un autre CHUB.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { resolveChubSessionSecrets } from '../shared/exploitation/chubs.mjs';
import { deriveChubStacks } from '../shared/exploitation/chub-stacks.mjs';

export const RESTART_DELAY_MS = 5000;

/** URL de retour vers la façade commune transmise à la Jambe 2 et au Pivot 2IAM (`SOCLE_BI_CHUB_URL`). */
export function gatewayReturnUrlOf(topologie, { production = false } = {}) {
  const host = topologie.facade?.host || '127.0.0.1';
  const port = production ? topologie.facade.portSite : topologie.facade.portDevDispatcheur;
  return `http://${host}:${port}`;
}

/**
 * Construit le plan complet et déclaratif des processus de la plateforme à partir de `deriveChubStacks(topologie)`.
 */
export function planifierProcessusPlateforme(topologie, {
  production = false,
  env = process.env,
  root,
  nodeExec = process.execPath,
  ngBin = null,
  authRequired = env.SOCLE_AUTH === 'required',
} = {}) {
  const stacks = deriveChubStacks(topologie);
  const webPort = topologie.facade.portSite;
  const devDispPort = topologie.facade.portDevDispatcheur;
  const gatewayUrl = gatewayReturnUrlOf(topologie, { production });
  const portsRequis = [webPort];
  const secretsParChub = new Map();
  const varsSecretsChubs = new Set(stacks.map((s) => s.sessionSecretEnv).filter(Boolean));

  for (const stack of stacks.filter((s) => s.active)) {
    for (const rep of stack.replicas) portsRequis.push(rep.port);
    if (stack.financing.active && stack.financing.servicePort) portsRequis.push(stack.financing.servicePort);
    if (!stack.principal && !env[stack.pgUrlEnv]) {
      throw new Error(`Le CHUB « ${stack.id} » attend l’adresse de sa base dans ${stack.pgUrlEnv} (api/data/site.env).`);
    }
    secretsParChub.set(stack.id, resolveChubSessionSecrets(stack.chub, { env, shared: authRequired }));
  }

  function envPourPile(stack, extra = {}) {
    const childEnv = { ...env, ...extra };
    for (const envName of varsSecretsChubs) {
      delete childEnv[envName];
      delete childEnv[`${envName}_PREVIOUS`];
    }
    delete childEnv.SOCLE_AUTH_SECRET;
    delete childEnv.SOCLE_AUTH_SECRET_PREVIOUS;
    const resolved = secretsParChub.get(stack.id) ?? resolveChubSessionSecrets(stack.chub, { env, shared: authRequired });
    if (resolved?.sessionSecret) {
      childEnv.SOCLE_AUTH_SECRET = resolved.sessionSecret;
      childEnv.SOCLE_CHUB_SECRET_RESOLVED = stack.id;
    } else {
      delete childEnv.SOCLE_CHUB_SECRET_RESOLVED;
    }
    if (resolved?.previousSessionSecret) {
      childEnv.SOCLE_AUTH_SECRET_PREVIOUS = resolved.previousSessionSecret;
    } else if (env.SOCLE_AUTH_SECRET_PREVIOUS) {
      childEnv.SOCLE_AUTH_SECRET_PREVIOUS = '';
    }
    return childEnv;
  }

  if (topologie.jambe2.actif) portsRequis.push(topologie.jambe2.port);
  if (topologie.moteursAutonomes?.['2iam']?.actif) portsRequis.push(topologie.moteursAutonomes['2iam'].port);
  if (!production) portsRequis.push(devDispPort);

  const processes = [];

  // 1. Piles métier J1 (principal + secondaires) et leurs compagnons F_ : tous redémarrables isolément après 5 s.
  for (const stack of stacks.filter((s) => s.active)) {
    for (const rep of stack.replicas) {
      if (stack.principal && rep.replica === 1) {
        processes.push({
          name: 'chub-j1',
          kind: 'chub',
          stackId: stack.id,
          chubId: rep.chubId,
          poolId: rep.poolId ?? 'standard',
          tier: rep.tier ?? 'standard',
          replica: 1,
          port: rep.port,
          independant: true,
          restartDelayMs: RESTART_DELAY_MS,
          command: nodeExec,
          args: [join(root, 'scripts', 'serveur-jambe1.mjs')],
          cwd: root,
          env: envPourPile(stack, {
            J1_API_PORT: String(rep.port),
            SOCLE_JAMBE1_LIVRAISON: stack.delivery,
            SOCLE_CHUB_POOL: rep.poolId ?? 'standard',
            SOCLE_CHUB_TIER: rep.tier ?? 'standard',
          }),
        });
      } else {
        const procName = stack.replicas.length > 1 ? `chub-${stack.id}#${rep.replica}` : `chub-${stack.id}`;
        processes.push({
          name: procName,
          kind: 'chub',
          stackId: stack.id,
          chubId: rep.chubId,
          poolId: rep.poolId ?? 'standard',
          tier: rep.tier ?? 'standard',
          replica: rep.replica,
          port: rep.port,
          independant: true,
          restartDelayMs: RESTART_DELAY_MS,
          command: nodeExec,
          args: [join(root, 'scripts', 'serveur-chub.mjs'), `--chub=${stack.id}`, `--replica=${rep.replica}`],
          cwd: root,
          env: envPourPile(stack, {
            SOCLE_CHUB_POOL: rep.poolId ?? 'standard',
            SOCLE_CHUB_TIER: rep.tier ?? 'standard',
          }),
        });
      }
    }

    if (stack.financing.active && stack.financing.servicePort) {
      const finName = stack.principal ? 'moteur-financement' : `financement-${stack.id}`;
      processes.push({
        name: finName,
        kind: 'financement',
        stackId: stack.id,
        moteurId: stack.financing.moteurId,
        port: stack.financing.servicePort,
        independant: true,
        restartDelayMs: RESTART_DELAY_MS,
        command: nodeExec,
        args: [join(root, 'scripts', 'serveur-financement.mjs')],
        cwd: root,
        env: envPourPile(stack, {
          SOCLE_CHUB_SERVI: stack.id,
          MFIN_API_PORT: String(stack.financing.servicePort),
          SOCLE_SCHEMA_FINANCEMENT: stack.financing.schema,
          ...(stack.principal ? {} : { SOCLE_PG_URL_FINANCEMENT: env[stack.pgUrlEnv] }),
        }),
      });
    }
  }

  // 2. Services partagés critiques (arrêt coordonné si chute) : Jambe 2, Pivot 2IAM, Façade & Site.
  const watchJ2 = production ? [] : [
    `--watch-path=${join(root, 'api', 'src', 'modules', 'exploitation')}`,
    `--watch-path=${join(root, 'api', 'src', 'modules', 'programme')}`,
    `--watch-path=${join(root, 'api', 'src', 'modules', 'exp')}`,
    '--watch-preserve-output',
  ];

  if (topologie.jambe2.actif) {
    processes.push({
      name: 'chub-j2',
      kind: 'jambe2',
      chubId: topologie.jambe2.chubId,
      port: topologie.jambe2.port,
      independant: false,
      command: nodeExec,
      args: [...watchJ2, join(root, 'scripts', 'serveur-jambe2.mjs')],
      cwd: root,
      env: {
        ...env,
        J2_API_PORT: String(topologie.jambe2.port),
        SOCLE_BI_CHUB_URL: gatewayUrl,
      },
    });
  }

  if (topologie.moteursAutonomes?.['2iam']?.actif) {
    const m2 = topologie.moteursAutonomes['2iam'];
    processes.push({
      name: 'moteur-2iam',
      kind: 'moteur-2iam',
      moteurId: m2.moteurId,
      port: m2.port,
      independant: false,
      command: nodeExec,
      args: [join(root, 'scripts', 'serveur-2iam.mjs')],
      cwd: root,
      env: {
        ...env,
        M2IAM_API_PORT: String(m2.port),
        SOCLE_BI_CHUB_URL: gatewayUrl,
      },
    });
  }

  if (production) {
    processes.push({
      name: 'site',
      kind: 'facade',
      port: webPort,
      independant: false,
      command: nodeExec,
      args: [join(root, 'scripts', 'site-server.mjs')],
      cwd: root,
      env: { ...env, SOCLE_SITE_PORT: String(webPort) },
    });
  } else {
    processes.push({
      name: 'bi-chub',
      kind: 'facade',
      port: devDispPort,
      independant: false,
      command: nodeExec,
      args: [join(root, 'scripts', 'dispatcheur-bi-chub.mjs')],
      cwd: root,
      env: { ...env, SOCLE_DEV_DISPATCHEUR_PORT: String(devDispPort) },
    });
    if (ngBin) {
      processes.push({
        name: 'site',
        kind: 'site',
        port: webPort,
        independant: false,
        command: nodeExec,
        args: [ngBin, 'serve', '--port', String(webPort), '--proxy-config', 'proxy.bi-chub.conf.json'],
        cwd: join(root, 'web'),
        env: { ...env, NG_CLI_ANALYTICS: 'false' },
      });
    }
  }

  return {
    stacks,
    gatewayUrl,
    portsRequis: [...new Set(portsRequis)],
    secretsParChub,
    processes,
  };
}

/**
 * Supervise un ensemble de processus planifiés :
 *   - processus `independant: true` (J1 et F_) : redémarré isolément après `restartDelayMs` (5 s par défaut) ;
 *   - processus `independant: false` (J2, 2IAM, façade) : déclenche l'arrêt coordonné.
 */
export function creerSuperviseurProcessus(processes, {
  restartDelayMs = RESTART_DELAY_MS,
  spawnFn = spawn,
  stdout = process.stdout,
  stderr = process.stderr,
  onRestartScheduled = null,
  onRestarted = null,
  onCoordinatedStop = null,
} = {}) {
  const active = new Map();
  const timers = new Set();
  const restarts = new Map();
  let stopping = false;

  const pipePrefixed = (name, stream, out) => {
    if (!stream || !out) return;
    let rest = '';
    stream.on('data', (chunk) => {
      const lines = (rest + chunk).split('\n');
      rest = lines.pop();
      for (const line of lines) out.write(`[${name}] ${line}\n`);
    });
    stream.on('end', () => { if (rest) out.write(`[${name}] ${rest}\n`); });
  };

  function startOne(spec, isRestart = false) {
    if (stopping) return null;
    const child = spawnFn(spec.command, spec.args, {
      cwd: spec.cwd,
      env: spec.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    active.set(spec.name, child);
    pipePrefixed(spec.name, child.stdout, stdout);
    pipePrefixed(spec.name, child.stderr, stderr);
    if (isRestart) {
      restarts.set(spec.name, (restarts.get(spec.name) ?? 0) + 1);
      onRestarted?.(spec, child, restarts.get(spec.name));
    }
    child.on('exit', (code, signal) => {
      if (active.get(spec.name) === child) active.delete(spec.name);
      if (stopping) return;
      if (spec.independant) {
        const delay = Number.isFinite(spec.restartDelayMs) ? spec.restartDelayMs : restartDelayMs;
        stderr?.write?.(`\n[${spec.name}] s’est arrêté (${signal ?? `code ${code}`}) : relancé dans ${Math.round(delay / 1000)} secondes, le reste continue.\n`);
        onRestartScheduled?.(spec, { code, signal, delayMs: delay });
        const timer = setTimeout(() => {
          timers.delete(timer);
          if (!stopping) startOne(spec, true);
        }, delay);
        timers.add(timer);
        return;
      }
      stderr?.write?.(`\n[${spec.name}] s’est arrêté (${signal ?? `code ${code}`}) : arrêt coordonné de la plateforme.\n`);
      stopAll(code ?? 1, { reason: spec.name, code, signal });
    });
    return child;
  }

  function stopAll(exitCode = 0, meta = null) {
    if (stopping) return;
    stopping = true;
    for (const t of timers) clearTimeout(t);
    timers.clear();
    for (const child of active.values()) {
      if (child.exitCode === null) child.kill('SIGTERM');
    }
    onCoordinatedStop?.(exitCode, meta);
  }

  for (const spec of processes) startOne(spec, false);

  return {
    active,
    restarts,
    isStopping: () => stopping,
    getChild: (name) => active.get(name) ?? null,
    stopAll,
  };
}
