// Test de bout en bout des projets de la vie : le site construit et l'API réelle, pilotés par un vrai navigateur.
// Le scénario de api/scripts/project-scenarios.mjs est rejoué de mai au 30 novembre 2026 : six mois clos et tout
// novembre. Les gestes des projets passent par les pages (création dans le noyau, financement, montant attribué,
// parts des tâches, demandes de dépassement et décisions du budget de vie, validation des règlements, retours,
// glisser-déposer des tâches, facturation de fin de cycle) ; la vie courante du budget (salaires, loyer, courses,
// clôtures) passe par l'API. L'horloge de recette de l'API et celle du navigateur avancent ensemble. Les chiffres
// affichés à la fin sont comparés aux attendus recalculés à part.
//
// Prérequis : `npm run build` (site construit) ; Chromium du poste ou de `npx playwright-core install chromium`
// (CHROME_PATH pour un autre). Usage : `npm run e2e:projets [-- --jusqu-au 2026-11-30]`. Les écrans BPM sont ceux d'Astra.
// Tout tourne sur des ports temporaires et une base d'essai PostgreSQL jetable (SOCLE_PG_URL_ESSAIS) : les données
// du poste ne sont jamais touchées.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { httpDriver, runScenario } from '../api/scripts/project-scenarios.mjs';
import { ouvrirBaseEssai } from '../m_moteur/base-de-donnees/m_test_database.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API_PORT = Number(process.env.E2E_API_PORT ?? 3491);
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 4391);
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const UNTIL = arg('jusqu-au', '2026-11-30');
const SHOTS = arg('captures', null);
if (SHOTS) await mkdir(SHOTS, { recursive: true });

// Playwright du dépôt (playwright-core) et le navigateur du poste, de l'image cloud ou de la CI.
const playwright = await import('playwright-core');
const CHROME = process.env.CHROME_PATH ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(existsSync)
  ?? playwright.chromium.executablePath();
if (!existsSync(join(ROOT, 'web/dist/web/browser/index.html'))) {
  console.error('\n✖ Site non construit : lancez d’abord npm run build\n');
  process.exit(1);
}

// ---------- API de recette et site construit (servi comme en production), sur des ports temporaires ----------
const dir = await mkdtemp(join(tmpdir(), 'rjs-e2e-'));
const essai = await ouvrirBaseEssai();
const env = { ...process.env, J1_API_PORT: String(API_PORT) };
delete env.SOCLE_TODAY;
const api = spawn(process.execPath, [join(ROOT, 'api/src/server.mjs')], {
  env: { ...env, J1_ENABLE_RECETTE_RESET: '1', SOCLE_PG_URL: essai.url, SOCLE_AUTH: 'local', SOCLE_HOST: '127.0.0.1' },
  stdio: ['ignore', 'ignore', 'pipe'],
});
api.stderr.on('data', (c) => { if (!/ExperimentalWarning|trace-warnings/.test(String(c))) process.stderr.write(`[api] ${c}`); });
const web = spawn(process.execPath, [join(ROOT, 'scripts/site-server.mjs')], {
  env: { ...env, SOCLE_SITE_PORT: String(WEB_PORT), SOCLE_SITE_HOST: '127.0.0.1' }, stdio: 'ignore',
});
const BASE = `http://127.0.0.1:${WEB_PORT}`;
const API = `http://127.0.0.1:${API_PORT}`;
for (let i = 0; i < 100; i++) {
  if (await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 100));
}
/** Les écrans de Mon projet de vie (BPM-Astra est une archive : elle n'est plus testée). */
const astra = (slug = '') => '/mon-projet-de-vie' + (slug ? '/' + slug : '');

// ---------- navigateur ----------
const browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(10000);
const consoleErrors = [];
page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && consoleErrors.push(`${page.url()} : ${m.text().slice(0, 200)}`));
page.on('pageerror', (e) => consoleErrors.push(`${page.url()} : ${e.message.slice(0, 200)}`));
page.on('request', (r) => {
  const p = new URL(r.url()).pathname;
  if (p.startsWith('/api/') && !p.startsWith('/api/chub/')) consoleErrors.push(`Hors CHUB : ${r.method()} ${p}`);
});
const gestures = { ui: 0, dragged: 0, dragFallback: 0 };

const http = httpDriver(API);
const notice = async () => ((await page.locator('.page-toolbar-result, .bpm-feedback, .board-move-feedback').first().textContent({ timeout: 8000 }).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
const open = async (path) => {
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
};
/** Attend la fin d'une écriture : un message, ou l'encart de dépassement à décider. */
async function settled() {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(150);
}
/** Encart « Budget du projet dépassé » : demande au budget de vie puis décision ; renvoie le dépassement demandé. */
async function overrunFlow(prj, decision) {
  const flow = page.locator('section.bpm-overrun', { hasText: 'Budget du projet dépassé' });
  if (!(await flow.isVisible().catch(() => false))) return 0;
  await flow.getByRole('button', { name: 'Demander sans décider maintenant' }).click();
  await page.locator('bpm-overrun-request').first().waitFor();
  const d = await http.projectDetail(prj);
  const pending = d.overruns.find((o) => o.status === 'pending');
  await page.locator('bpm-overrun-request').first().locator(decision === 'approve' ? 'button.btn-primary' : 'button.btn-secondary').click();
  await settled();
  gestures.ui += 2;
  return pending?.amountCents ?? 0;
}
/** Fenêtre d'une tâche, ouverte depuis sa carte sur l'onglet « Tâches du projet ». */
async function taskPanel(prj, title) {
  await open(astra(`projets/${prj.projectId}/taches`));
  await page.locator('article.project-task-card', { hasText: title }).first().getByRole('button', { name: /^Dépenses · / }).click();
  const panel = page.locator('.task-panel').first();
  await panel.waitFor();
  return panel;
}

/** Pilote navigateur : les gestes des projets par les pages, le reste par l'API. */
const ui = {
  ...http,
  name: 'navigateur',
  async go(date) {
    await http.go(date);
    await page.clock.setFixedTime(new Date(`${date}T10:00:00`));
  },
  async createUser(input) {
    const u = await http.createUser(input);
    await context.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), u.userId);
    return u;
  },
  async createProject(title, tasks) {
    await open('/projects/new');
    await page.locator('[formcontrolname=title]').fill(title);
    await page.locator('[formcontrolname=description]').fill(`Cas d'essai de bout en bout : ${title}.`);
    await page.locator('form button[type=submit]').first().click();
    await page.waitForURL(/\/projects\/prj_[^/]+$/);
    const projectId = page.url().split('/').pop();
    const ids = {};
    for (const t of tasks) {
      await open(`/tasks/new?projectId=${projectId}`);
      await page.locator('[formcontrolname=title]').fill(t);
      await page.locator('form button[type=submit]').first().click();
      await page.waitForURL(new RegExp(`/projects/${projectId}$`));
      const all = await http.call('GET', '/api/tasks');
      ids[t] = all.find((x) => x.task.title === t && x.task.projectId === projectId)?.task.id;
      if (!ids[t]) throw new Error(`Tâche « ${t} » non rattachée au projet par le formulaire du noyau.`);
    }
    gestures.ui += 1 + tasks.length;
    return { projectId, tasks: ids };
  },
  async adopt(prj) {
    await open(astra('projets'));
    await page.locator('.life-budget-project select').selectOption(prj.projectId);
    await page.locator('.life-budget-project button[type=submit]').click();
    await settled();
    if (!(await notice()).includes('rattaché au budget du projet de vie')) throw new Error(`Financement de « ${prj.title} » : ${await notice()}`);
    gestures.ui += 1;
    return (await http.projectDetail(prj)).budget.budgetId;
  },
  async allocate(prj, amount) {
    await open(astra(`projets/${prj.projectId}/budget`));
    await page.locator('button[aria-controls=project-envelope-form]').first().click();
    const form = page.locator('#project-envelope-form');
    if (await form.locator('#project-envelope-mode').count()) await form.locator('#project-envelope-mode').selectOption('total');
    await form.locator('#project-envelope').fill(String(amount).replace('.', ','));
    await form.locator('button[type=submit]').click();
    await settled();
    if (!/Enveloppe budgétaire enregistrée|L’enveloppe atteint/.test(await notice())) throw new Error(`Enveloppe « ${prj.title} » : ${await notice()}`);
    gestures.ui += 1;
  },
  async share(prj, task, amount, decision = 'approve') {
    const panel = await taskPanel(prj, task);
    await panel.locator('details.task-panel-adjust summary').click();
    await panel.locator('input[name=share]').fill(String(amount).replace('.', ','));
    await panel.getByRole('button', { name: 'Enregistrer la part' }).click();
    await settled();
    gestures.ui += 1;
    // Autorisée, la part est rejouée après la décision : « réseau au repos » peut arriver entre les deux écritures.
    // On attend que l'API voie la part (5 s au plus) avant de juger, sinon une part bien écrite serait comptée absente.
    const enregistree = (d) => d.budget.shares[prj.tasks[task]] === Math.round(amount * 100);
    // Comme pour un règlement, on attend l'une des deux issues (encart de dépassement affiché, ou part enregistrée) :
    // overrunFlow lit l'encart par isVisible(), qui n'attend pas, et une part en dépassement passait alors pour
    // écrite sans dépassement (ni demande ni refus).
    const encart = page.locator('section.bpm-overrun', { hasText: 'Budget du projet dépassé' });
    for (let i = 0; i < 50 && !(await encart.isVisible().catch(() => false)) && !enregistree(await http.projectDetail(prj)); i += 1) {
      await page.waitForTimeout(100);
    }
    const overrunCents = await overrunFlow(prj, decision);
    let d = await http.projectDetail(prj);
    for (let i = 0; i < 50 && overrunCents && decision === 'approve' && !enregistree(d); i += 1) {
      await page.waitForTimeout(100);
      d = await http.projectDetail(prj);
    }
    return { saved: enregistree(d), overrunCents };
  },
  async setReturn(prj, task, { label, amount, cadence }) {
    const panel = await taskPanel(prj, task);
    await panel.getByRole('button', { name: 'Prévoir un retour' }).click();
    const form = panel.locator('form', { has: page.locator('select[name=cadence]') });
    await form.locator('input[name=label]').fill(label);
    await form.locator('input[name=amount]').fill(String(amount).replace('.', ','));
    await form.locator('select[name=cadence]').selectOption(cadence);
    await form.getByRole('button', { name: 'Enregistrer' }).click();
    await settled();
    if (!(await notice()).includes('Retour')) throw new Error(`Retour « ${task} » : ${await notice()}`);
    gestures.ui += 1;
  },
  async pay(prj, opId, amount, date, decision = 'approve') {
    // Un refus ne laisse rien à l'écran (« Garder la dépense prévue ») : la demande refusée passe par l'API.
    if (decision !== 'approve') return http.pay(prj, opId, amount, date, decision);
    const approved = (d) => d.overruns.filter((o) => o.status === 'approved').reduce((sum, o) => sum + o.amountCents, 0);
    const before = approved(await http.projectDetail(prj));
    const { line } = await http.call('GET', `/api/mon-projet-de-vie/lines/${opId}`);
    // Une dépense de tâche se règle depuis la fenêtre de sa tâche ; les autres, depuis « Dépenses sans tâche ».
    const task = Object.entries(prj.tasks).find(([, id]) => id === line.taskId)?.[0];
    const scope = task ? await taskPanel(prj, task) : (await open(astra(`projets/${prj.projectId}/budget`)), page.locator('#charges-title'));
    await scope.locator('article.task-charge', { hasText: line.label }).first().getByRole('button', { name: 'Valider le règlement' }).click();
    const detail = page.locator('bpm-line-detail');
    await detail.locator('input[name=realDate]').fill(date);
    await detail.locator('input[name=realAmount]').fill(String(amount).replace('.', ','));
    if (await detail.locator('input[name=accountingDate]').count()) await detail.locator('input[name=accountingDate]').fill(date);
    await detail.getByRole('button', { name: /^(Payé|Reçu|Confirmer le règlement)/ }).click();
    await settled();
    // Dépassement : la fenêtre propose d'autoriser et de régler dans la même écriture. On attend l'une des deux
    // issues (encart de dépassement affiché, ou ligne réglée) : un simple isVisible() n'attend pas l'encart.
    const overrun = detail.locator('.bld-overrun .btn-primary').first();
    const isSettled = async () => (await http.call('GET', `/api/mon-projet-de-vie/lines/${opId}`)).line.settled;
    for (let i = 0; i < 50 && !(await overrun.isVisible().catch(() => false)) && !(await isSettled()); i += 1) await page.waitForTimeout(100);
    if (await overrun.isVisible().catch(() => false)) {
      await overrun.click();
      await settled();
      gestures.ui += 1;
    }
    gestures.ui += 1;
    // L'écriture part après le clic : « réseau au repos » peut arriver avant elle. On attend que l'API voie la ligne
    // réglée (5 s au plus) avant de juger, sinon un règlement bien écrit serait compté comme non enregistré.
    for (let i = 0; i < 50 && !(await isSettled()); i += 1) await page.waitForTimeout(100);
    const after = await http.projectDetail(prj);
    const settledLine = (await http.call('GET', `/api/mon-projet-de-vie/lines/${opId}`)).line;
    return { saved: settledLine.settled, overrunCents: approved(after) - before };
  },
  async status(prj, task, status) {
    await open(astra(`taches?project=${prj.projectId}`));
    const card = page.locator('article.task-card', { hasText: task }).first();
    const before = await notice();
    const grip = await card.locator('.grip').boundingBox();
    const target = await page.locator(`.board-column[data-column=${status}] .board-column-content`).boundingBox();
    if (grip && target) {
      await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
      await page.mouse.down();
      await page.mouse.move(grip.x + 30, grip.y + 10, { steps: 4 });
      await page.mouse.move(target.x + target.width / 2, target.y + 30, { steps: 12 });
      await page.mouse.up();
    }
    // Le dépôt s'anime avant l'appel au noyau : on attend son écriture (3 s au plus) avant de juger.
    let t = await http.call('GET', `/api/tasks/${prj.tasks[task]}`);
    for (let i = 0; i < 30 && t.task.status !== status; i++) {
      await page.waitForTimeout(100);
      t = await http.call('GET', `/api/tasks/${prj.tasks[task]}`);
    }
    await settled();
    if (t.task.status === status) gestures.dragged += 1;
    else {
      // Repli : le sélecteur « Déplacer vers » de la même carte (même commande du noyau).
      await card.locator('label.status-change select').selectOption(status);
      await settled();
      gestures.dragFallback += 1;
      t = await http.call('GET', `/api/tasks/${prj.tasks[task]}`);
      if (t.task.status !== status) throw new Error(`État de « ${task} » : ${await notice()}`);
    }
    gestures.ui += 1;
    const n = await notice();
    return n !== before && n.includes('Retour au budget de vie') ? [n.slice(n.indexOf('Retour au budget de vie'))] : [];
  },
  async bill() {
    const before = await http.call('GET', '/api/mon-projet-de-vie/projects');
    // La fiche du projet de vie propose de facturer les dépassements autorisés, quand il y en a.
    const any = before.lifeProject?.project?.id;
    if (any) {
      await open(astra(`projets/${any}`));
      const button = page.getByRole('button', { name: /^Facturer les dépassements autorisés/ });
      if (await button.isVisible().catch(() => false)) {
        await button.click();
        await settled();
        gestures.ui += 1;
      }
    }
    const after = await http.call('GET', '/api/mon-projet-de-vie/projects');
    return after.projects
      .map((p) => ({ p, b: before.projects.find((x) => x.project.id === p.project.id) }))
      .filter(({ p, b }) => p.budget.billedOverrunCents > (b?.budget.billedOverrunCents ?? 0))
      .map(({ p, b }) => ({ name: p.budget.name, billedOverrunCents: p.budget.billedOverrunCents - (b?.budget.billedOverrunCents ?? 0), allocationCents: p.budget.allocationCents }));
  },
};

// ---------- jeu ----------
let r;
const started = Date.now();
try {
  r = await runScenario(ui, { start: '2026-05', until: UNTIL, label: 'E2E · Famille Laurent', log: (l) => process.stdout.write(`\r${l.slice(0, 110).padEnd(110)}`) });
  process.stdout.write('\n');

  // ---------- ce que les pages affichent ----------
  const fmt = (c) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(c / 100).replace(/\s/g, ' ');
  // Les montants ronds s'affichent aussi sans centimes (« 4 290 € ») dans les tuiles d'Astra.
  const has = (t, c) => t.includes(fmt(c)) || (c % 100 === 0 && t.includes(fmt(c).replace(',00', '')));
  const text = async () => (await page.locator('main, body').first().innerText()).replace(/\s/g, ' ');
  const shows = [];
  const show = (name, ok, detail) => shows.push({ name, ok, detail });
  const cur = UNTIL.slice(0, 7);
  const l = r.ledger[cur];
  // Mon quotidien : le hub du parcours mène à chaque étape (les chiffres du cycle se lisent sur Mouvements, plus bas).
  await open(astra());
  await page.waitForTimeout(500);
  const etapes = ['budget', 'mouvements', 'projets', 'cloture', 'patrimoine'];
  const manquent = [];
  for (const e of etapes) if (!(await page.locator(`a[href^="/mon-projet-de-vie/${e}"]`).count())) manquent.push(e);
  show('Mon quotidien : le parcours mène aux 5 étapes (préparer, vivre, projets, clôturer, patrimoine)', manquent.length === 0, manquent.join(', '));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'e2e-tableau-de-bord.png'), fullPage: true });
  await open(astra('projets'));
  const red = (await page.locator('.task-card[data-budget-state=deficit] h4').allInnerTexts()).map((s) => s.trim()).sort();
  const expectRed = UNTIL >= '2026-11-26' ? ['Noël en famille', 'Week-end à Lyon'] : null;
  if (expectRed) show('Projets de la vie : en rouge, les projets en dépassement à facturer en fin de cycle', JSON.stringify(red) === JSON.stringify(expectRed), red.join(', '));
  // Dépassements autorisés : fenêtre « Autorisations et cycle » de la page Projets de la vie.
  await page.getByRole('button', { name: /Autorisations et cycle|Ouvrir les autorisations et le cycle/ }).first().click();
  const panel = (await page.locator('bpm-modal').first().innerText()).replace(/\s/g, ' ');
  if (expectRed) show(`Autorisations et cycle : dépassements autorisés ${fmt(11000)}`, has(panel, 11000), '');
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'e2e-projets.png'), fullPage: true });
  // Mouvements : depuis Astra, une enveloppe réserve des moyens sans créer de charge ; seuls les règlements validés
  // des projets comptent, avec ceux du quotidien.
  await open(astra(`mouvements?period=${cur}`));
  await page.waitForTimeout(500);
  const moves = await text();
  show(`Mouvements ${cur} : entrées reçues ${fmt(l.income)}, dépenses payées ${fmt(l.lifeCharges + l.projectCharges)}`, has(moves, l.income) && has(moves, l.lifeCharges + l.projectCharges), '');
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'e2e-depenses.png'), fullPage: true });
  const p10 = r.projects.P10;
  if (p10?.projectId) {
    await open(`/app/projets/${p10.projectId}`);
    if (SHOTS) await page.screenshot({ path: join(SHOTS, 'e2e-noel.png'), fullPage: true });
  }
  for (const slug of ['taches', 'calendrier', 'cloture', 'plafonds']) await open(astra(slug));
  show('Aucune erreur dans la console du navigateur', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  // ---------- rapport ----------
  console.log(`\nBout en bout — ${r.months[0]} → ${r.until} : ${r.played}/${r.total} événements, ${gestures.ui} gestes dans les pages (${gestures.dragged} glisser-déposer, ${gestures.dragFallback} replis sur le sélecteur), ${Math.round((Date.now() - started) / 1000)} s\n`);
  for (const s of r.steps) console.log(`  ${s.date}  ${s.text}`);
  console.log('\nAttendus recalculés (API) :');
  for (const c of r.checks) console.log(`  ${c.ok ? '✓' : '✖'} ${c.name}${c.ok ? '' : ` — attendu ${JSON.stringify(c.expected)}, observé ${JSON.stringify(c.observed)}`}`);
  console.log('\nCe que les pages affichent :');
  for (const s of shows) console.log(`  ${s.ok ? '✓' : '✖'} ${s.name}${s.ok || !s.detail ? '' : ` — ${s.detail}`}`);
  const all = [...r.checks, ...shows];
  console.log(`\n${all.filter((c) => c.ok).length}/${all.length} vérifications réussies.\n`);
  process.exitCode = all.every((c) => c.ok) ? 0 : 1;
} catch (err) {
  process.stdout.write('\n');
  console.error(`\n✖ ${err.message}\n  page : ${page.url()}\n  message affiché : ${await notice()}`);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'e2e-echec.png'), fullPage: true }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  web.kill('SIGTERM');
  api.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 300));
  await rm(dir, { recursive: true, force: true });
  await essai.supprimer();
}
