// Jeu d'essai des projets de la vie : ajoute au stockage un foyer d'essai dont les dix projets sont rejoués sur les six
// mois qui précèdent le mois en cours (clos) et sur le mois en cours jusqu'à aujourd'hui (voir project-scenarios.mjs) :
// budgets attribués et ventilés, dépassements autorisés ou refusés, facturation de fin de cycle, retours, clôtures.
// La suite du mois en cours reste prévue (dépenses, échéances, loisirs) : aucun règlement n'est daté dans le futur.
// Usage, sur une base d'essai (jamais celle du site) :
//   SOCLE_PG_URL_ESSAIS=postgres://… npm run seed:projets -- [--nom "TEST PROJETS · Famille Laurent"]
// Le jeu s'écrit dans un schéma d'essai neuf, gardé à la fin (son adresse est affichée), sauf --jetable ;
// --base <adresse> écrit dans un schéma d'essai déjà ouvert (celui d'une API de recette arrêtée).
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { ouvrirBaseEssai, reprendreBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { runProjectScenarios } from './project-scenarios.mjs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const LABEL = arg('nom', 'TEST PROJETS · Famille Laurent');

function refuse(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const startDate = new Date(now.getFullYear(), now.getMonth() - 6, 1);
const until = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const start = `${startDate.getFullYear()}-${pad(startDate.getMonth() + 1)}`;

const essai = arg('base') ? reprendreBaseEssai(arg('base')) : await ouvrirBaseEssai();
const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
try {
  console.log(`Base d'essai : schéma ${essai.schema}`);
  if ((await socle.modules.users.listUsers()).some((u) => u.label === LABEL)) refuse(`Un user « ${LABEL} » existe déjà. Choisissez un autre nom : npm run seed:projets -- --nom "TEST PROJETS · autre foyer"`);
  const r = await runProjectScenarios(socle, { start, until, label: LABEL });
  console.log(`\nFoyer d'essai « ${r.label} » — périodes ${r.months.join(', ')} (la dernière en cours, jouée jusqu'au ${r.until} : ${r.played}/${r.total} événements)\n`);
  for (const s of r.steps) console.log(`  ${s.date}  ${s.text}`);
  console.log('\nContrôles :');
  for (const c of r.checks) console.log(`  ${c.ok ? '✓' : '✖'} ${c.name}${c.ok ? '' : ` — attendu ${JSON.stringify(c.expected)}, observé ${JSON.stringify(c.observed)}`}`);
  console.log(`\n${r.checks.filter((c) => c.ok).length}/${r.checks.length} contrôles réussis. Ouvrez Budget/Patrimoine › Projets de la vie avec ce user.\n`);
  if (!r.ok) process.exitCode = 1;
} finally {
  await socle.close();
  if (process.argv.includes('--jetable')) await essai.supprimer();
}
