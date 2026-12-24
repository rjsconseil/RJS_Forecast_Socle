// Contrôle du pilotage par Réglages : chaque paramètre que le grand noyau déclare se règle dans une page de la section
// Réglages (Calculs de base, Formats et listes, Paramètres du site, Vocabulaire, RJSF Texte Management), avec un nom et une description.
// À défaut, il se règle sur la page de son module (`/admin/<Module>`), qui montre tous ses paramètres.
// Un paramètre sans page ne se règle nulle part dans le site : le contrôle échoue.
// Le rangement est lu dans le site lui-même (pageDuReglage de Réglages › Historique, familles de Paramètres du site),
// pour que ce contrôle et la page disent toujours la même chose.
//   npm run controle:pilotage                 relevé par page
//   npm run controle:pilotage -- --verifier   échoue si un paramètre n'a pas de page, de nom ou de description
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const quoted = (s) => [...s.matchAll(/'([^']+)'/g)].map((m) => m[1]);

/** Clés des familles de Paramètres du site : texte entre quotes ou constante du fichier (`NAVIGATION_PARAMETER`). */
function clesDesFamilles(src) {
  const bloc = src.match(/export const PARAMETRES_DU_SITE[^=]*=\s*\[([\s\S]*?)\n\];/)?.[1] ?? '';
  const constante = (name) => src.match(new RegExp(`const ${name} = '([^']+)'`))?.[1];
  return [...bloc.matchAll(/keys: \[([^\]]*)\]/g)].flatMap(([, list]) =>
    list.split(',').map((x) => x.trim()).filter(Boolean).map((x) => (x.startsWith("'") ? x.slice(1, -1) : constante(x))).filter(Boolean));
}

/** Les règles de rangement du site, lues dans son code : préfixes, ensembles de clés, page d'arrivée. */
export function reglesDuSite() {
  const historique = read('web/src/app/reglages/pages/historique.page.ts');
  const parametres = read('web/src/app/reglages/editeurs/parametres-du-site.ts');
  const liste = (name, src) => quoted(src.match(new RegExp(`const ${name} = new Set\\(\\[([^\\]]*)\\]`))?.[1] ?? '');
  const sets = {
    LISTES: new Set(liste('LISTES', historique)),
    TEXTES: new Set(liste('TEXTES', historique)),
    PARAMETRES: new Set(clesDesFamilles(parametres)),
  };
  const body = historique.match(/export function pageDuReglage\(key: string\): PageDuReglage \{([\s\S]*?)\n\}/)?.[1] ?? '';
  const rules = [...body.matchAll(/if \((.*)\) return '([a-z]+)';/g)].map(([, cond, page]) => ({
    page,
    prefixes: [...cond.matchAll(/key\.startsWith\('([^']+)'\)/g)].map((m) => m[1]),
    sets: [...cond.matchAll(/([A-Z]+)\.has\(key\)/g)].map((m) => sets[m[1]]).filter(Boolean),
  }));
  if (!rules.length || !sets.PARAMETRES.size) throw new Error('Règles de rangement introuvables dans le site (historique.page.ts, parametres-du-site.ts).');
  return (key) => rules.find((r) => r.prefixes.some((p) => key.startsWith(p)) || r.sets.some((s) => s.has(key)))?.page ?? 'autres';
}

/** Relevé : chaque paramètre déclaré, sa page dans Réglages, et ce qui lui manque. */
export async function relevePilotage() {
  const { createSocle } = await import('../api/src/moteur/m_index.mjs');
  const { SOCLE_MODULES } = await import('../api/src/modules/index.mjs');
  const { seRegleSurSonModule } = await import('../api/src/modules/administration/page-module.mjs');
  const socle = await createSocle({ modules: SOCLE_MODULES, sansBase: true });
  try {
    const pageOf = reglesDuSite();
    const params = [...socle.parameters.defs.values()].map((d) => ({ key: d.key, page: pageOf(d.key) === 'autres' && seRegleSurSonModule(d) ? 'modules' : pageOf(d.key), label: d.label ?? '', description: d.description ?? '' }));
    const parPage = {};
    for (const p of params) parPage[p.page] = (parPage[p.page] ?? 0) + 1;
    return {
      total: params.length,
      parPage,
      sansPage: params.filter((p) => p.page === 'autres').map((p) => p.key),
      sansNom: params.filter((p) => !p.label.trim()).map((p) => p.key),
      sansDescription: params.filter((p) => !p.description.trim() && !p.key.startsWith('metric-label.')).map((p) => p.key),
    };
  } finally {
    await socle.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const r = await relevePilotage();
  const pages = Object.entries(r.parPage).map(([k, n]) => `${k} ${n}`).join(', ');
  const manques = r.sansPage.length + r.sansNom.length + r.sansDescription.length;
  console.log(`Pilotage par Réglages : ${r.total} paramètres, ${r.total - r.sansPage.length} rangés dans une page (${pages}).`);
  for (const [titre, keys] of [['Sans page dans Réglages', r.sansPage], ['Sans nom', r.sansNom], ['Sans description', r.sansDescription]]) {
    if (keys.length) console.log(`  ${titre} : ${keys.join(', ')}`);
  }
  if (process.argv.includes('--verifier') && manques) {
    console.error(`✗ ${manques} manque(s) : chaque paramètre du grand noyau doit se régler dans une page de Réglages, avec un nom et une description.`);
    process.exitCode = 1;
  } else if (!manques) console.log('✓ Chaque paramètre se règle dans une page de Réglages, avec un nom et une description.');
}
