// Publication d'une version sur GitHub (étiquette vX.Y.Z et page « Releases »).
//
// La version est celle de package.json, ses notes sont dans docs/VERSION-<version>.md (VERSION-1.1.md pour 1.1.0,
// VERSION-1.1.2.md pour 1.1.2). Pour publier : changer la version et écrire ses notes dans une PR. Après la fusion et les
// contrôles verts, le travail « version » de .github/workflows/ci.yml lance ce script avec le jeton de GitHub.
// Une version déjà étiquetée n'est jamais republiée ni modifiée.
//
//   npm run livrer:version -- --verifier   version bien formée, notes présentes (à chaque PR, sans réseau)
//   npm run livrer:version                 publie si l'étiquette manque (GH_TOKEN, GITHUB_REPOSITORY, GITHUB_SHA)
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '../..');

/** Étiquette, titre et fichier de notes d'une version « X.Y.Z ». */
export function decrireVersion(version) {
  const morceaux = /^(\d+)\.(\d+)\.(\d+)$/.exec(version ?? '');
  if (!morceaux) throw new Error(`Version « ${version} » mal formée dans package.json : attendu X.Y.Z.`);
  const courte = morceaux[3] === '0' ? `${morceaux[1]}.${morceaux[2]}` : version;
  return { etiquette: `v${version}`, titre: `RJS Forecast ${courte}`, notes: `docs/VERSION-${courte}.md` };
}

/** Fichier de notes présent dans le dépôt : `docs/` pour la version en cours, `docs/archives/versions/` pour les anciennes ; null s'il manque. */
export function trouverNotes(notes, existe) {
  return [notes, `docs/archives/versions/${posix.basename(notes)}`].find(existe) ?? null;
}

/** Notes prêtes pour GitHub : sans le titre (la page a le sien), liens du dépôt rendus absolus sur l'étiquette. */
export function preparerNotes(texte, { depot, etiquette, fichier }) {
  return texte.replace(/^# .*\n+/, '').replace(/\]\((?!https?:|mailto:|#)([^)\s]+)\)/g, (_, cible) =>
    `](https://github.com/${depot}/blob/${etiquette}/${posix.join(posix.dirname(fichier), cible)})`);
}

/** Publie la version si son étiquette n'existe pas encore. Rend « publiee » ou « existante ». */
export async function publier({ version, texte, fichier, depot, commit, jeton, appeler = fetch }) {
  const { etiquette, titre, notes } = decrireVersion(version);
  const demander = (chemin, options = {}) => appeler(`https://api.github.com/repos/${depot}/${chemin}`, {
    ...options,
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${jeton}`, 'content-type': 'application/json' },
  });
  const trouvee = await demander(`git/ref/tags/${etiquette}`);
  if (trouvee.ok) return 'existante';
  if (trouvee.status !== 404) throw new Error(`Lecture de l'étiquette ${etiquette} refusée par GitHub (${trouvee.status}).`);
  const reponse = await demander('releases', {
    method: 'POST',
    body: JSON.stringify({ tag_name: etiquette, target_commitish: commit, name: titre, body: preparerNotes(texte, { depot, etiquette, fichier: fichier ?? notes }) }),
  });
  if (!reponse.ok) throw new Error(`Publication de ${etiquette} refusée par GitHub (${reponse.status}) : ${await reponse.text()}`);
  return 'publiee';
}

async function principal() {
  const { version } = JSON.parse(readFileSync(join(racine, 'package.json'), 'utf8'));
  const { etiquette, notes } = decrireVersion(version);
  const fichier = trouverNotes(notes, (f) => existsSync(join(racine, f)));
  if (!fichier) throw new Error(`La version ${version} n'a pas de notes : écrire ${notes}.`);
  if (process.argv.includes('--verifier')) return console.log(`✓ Version ${version} : notes dans ${fichier}.`);
  const { GH_TOKEN: jeton, GITHUB_REPOSITORY: depot, GITHUB_SHA: commit } = process.env;
  if (!jeton || !depot || !commit) throw new Error('La publication se fait sur GitHub, après la fusion dans main (GH_TOKEN, GITHUB_REPOSITORY, GITHUB_SHA).');
  const resultat = await publier({ version, texte: readFileSync(join(racine, fichier), 'utf8'), fichier, depot, commit, jeton });
  console.log(resultat === 'publiee' ? `✓ ${etiquette} publiée sur ${commit}.` : `✓ ${etiquette} existe déjà : rien à publier.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  principal().catch((erreur) => {
    console.error(`✖ ${erreur.message}`);
    process.exitCode = 1;
  });
}
