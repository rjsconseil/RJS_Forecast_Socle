#!/usr/bin/env node
// Garde-fou bloquant de GEL de la Plateforme Forecast (Jambe 1 + 3 apps de démonstration + socle partagé + enregistrement commun).
// Protège intégralement la Jambe 1 par empreintes SHA-256 pendant toute la phase de construction de la Jambe 2
// (Plateforme Forecast d'exploitation), tout en laissant explicitement OUVERTS :
//   - le Moteur de Financement unique (`f_moteur/`, `base-de-donnees/installation/financement.mjs`) ;
//   - toute la Jambe 2 (`api/src/modules/exploitation/`, `programme/`, `exp/`, futurs `ops-*`,
//     `shared/applications/*.json` marqués `"moteur": "exploitation"`, `web/src/app/{suite-cadre,programme,exp}/`, etc.).
//
// Usage :
//   node scripts/controle-gel-jambe1.mjs --verifier   vérifie le scellement SHA-256 + règles Point 3 (code 1 si dérive)
//   node scripts/controle-gel-jambe1.mjs --sceller    (re)scelle explicitement `scripts/gel-jambe1.manifest.json`
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE_DEFAUT = resolve(import.meta.dirname, '..');
const MANIFESTE_REL = 'scripts/gel-jambe1.manifest.json';

/** Dossiers figés de la Plateforme Forecast (Jambe 1 + socle partagé + 3 apps de démonstration + docs officielles). */
export const DOSSIERS_SCELLES_JAMBE1 = Object.freeze([
  // Point 1a — Moteur du site M_ et enveloppe m_shell (socle partagé figé)
  'm_moteur/base-de-donnees',
  'm_moteur/api',
  'm_moteur/shared',
  // Point 1b — Socle N0–N2 historique de la Plateforme Forecast (déjà copié sur la Jambe 2)
  'api/src/modules/users',
  'api/src/modules/administration',
  'api/src/modules/core',
  'api/src/modules/cycle',
  'api/src/modules/calendar',
  'api/src/modules/navigation',
  'api/src/modules/financement',
  'api/src/modules/budget',
  'api/src/modules/patrimoine',
  'api/src/modules/applications',
  'base-de-donnees/objets',
  'base-de-donnees/schema',
  // Point 1c — Les 3 applications de démonstration de la Jambe 1 (back-office + front-office)
  'api/src/modules/mon-projet-de-vie',
  'api/src/modules/famille',
  'api/src/modules/financer',
  'web/src/app/mon-projet-de-vie',
  'web/src/app/famille',
  'web/src/app/financement',
  // Point 1d — Socle d'interface partagé de la Jambe 1 (hors suite-cadre/programme/exp et *.gen.ts)
  'web/src/app/admin',
  'web/src/app/calendar',
  'web/src/app/core',
  'web/src/app/home',
  'web/src/app/middleware',
  'web/src/app/navigation',
  'web/src/app/object-management',
  'web/src/app/plan',
  'web/src/app/presentation',
  'web/src/app/projects',
  'web/src/app/reglages',
  'web/src/app/sections',
  'web/src/app/shared',
  'web/src/app/tasks',
  'web/src/app/users',
  // Point 1e — Sources RJSF TM de la Jambe 1 (programme/ et exploitation/ restent ouverts pour la Jambe 2)
  'api/src/produit/textes/contenus/standard',
  'api/src/produit/textes/contenus/mon-projet-de-vie',
  'api/src/produit/textes/contenus/famille',
  'api/src/produit/textes/contenus/financement',
  // Point 1f — Corpus officiel V3 : les documents d'architecture, des moteurs, du CHUB et de développement, avec leurs sources
  'docs/Documentation_Officielle/1_Architecture',
  'docs/Documentation_Officielle/2_Moteurs',
  'docs/Documentation_Officielle/3_CHUB',
  'docs/Documentation_Officielle/4_Developpement',
  'docs/Documentation_Officielle/99_Sources/da-01-architecture-plateforme',
  'docs/Documentation_Officielle/99_Sources/da-02-architecture-multi-chub',
  'docs/Documentation_Officielle/99_Sources/mr-01-moteur-du-site',
  'docs/Documentation_Officielle/99_Sources/mr-02-moteur-de-financement',
  'docs/Documentation_Officielle/99_Sources/mr-03-moteur-2iam',
  'docs/Documentation_Officielle/99_Sources/mr-04-chub',
  'docs/Documentation_Officielle/99_Sources/md-01-developpement-parametrage',
  'docs/Documentation_Officielle/99_Sources/outils',
  'docs/Documentation_Officielle/99_Sources/schemas',
]);

/** Projections auto-générées par `npm run textes:site` (couvrent Jambe 1 + Jambe 2, exclues du scellement Jambe 1). */
export const FICHIERS_GENERES_EXCLUS = Object.freeze(new Set([
  'web/src/app/core/rjsf-texte/textes-du-site.site.json',
  'web/src/app/core/rjsf-texte/textes-initiaux.site.json',
]));

/** Fichiers unitaires figés (dont les fichiers d'enregistrement communs du Point 3, désormais isolés via exploitation/index.mjs). */
export const FICHIERS_SCELLES_JAMBE1 = Object.freeze([
  'base-de-donnees/installation/recharger.mjs',
  'shared/applications/mon-projet-de-vie.json',
  'shared/applications/famille.json',
  'shared/applications/financer.json',
  // Point 3 — Fichiers d'enregistrement communs verrouillés (la Jambe 2 passe par api/src/modules/exploitation/index.mjs)
  'api/src/modules/index.mjs',
  'api/src/produit/chub-catalogue.mjs',
  'api/src/produit/chub-interfaces.mjs',
  'api/src/produit/chub-champs.mjs',
  'api/src/server.mjs',
  'web/src/app/app.routes.ts',
  'web/src/app/app.ts',
  'web/src/app/app.html',
  'web/src/app/app.config.ts',
  'web/src/app/platform/applications.ts',
]);

/** Fiches Jambe 1 figées dans `shared/applications/`. Toute autre fiche du dossier doit cibler `moteur: "exploitation"`. */
export const FICHES_JAMBE1_FIGEES = Object.freeze(new Set([
  'mon-projet-de-vie.json',
  'famille.json',
  'financer.json',
]));

const IGNORES = new Set(['.DS_Store', 'Thumbs.db', 'node_modules']);

function sha256Fichier(cheminAbsolu) {
  return createHash('sha256').update(readFileSync(cheminAbsolu)).digest('hex');
}

function listerFichiersDossier(racine, relDossier, sortie) {
  const abs = join(racine, relDossier);
  if (!existsSync(abs)) return;
  for (const entree of readdirSync(abs, { withFileTypes: true })) {
    if (IGNORES.has(entree.name)) continue;
    const rel = `${relDossier}/${entree.name}`;
    if (entree.isDirectory()) {
      listerFichiersDossier(racine, rel, sortie);
    } else if (entree.isFile() && !FICHIERS_GENERES_EXCLUS.has(rel)) {
      sortie.push(rel);
    }
  }
}

/** Recense tous les fichiers couverts par le gel Jambe 1 et calcule leur empreinte SHA-256 triée. */
export function calculerEmpreintesJambe1(racine = RACINE_DEFAUT) {
  const chemins = [];
  for (const d of DOSSIERS_SCELLES_JAMBE1) listerFichiersDossier(racine, d, chemins);
  for (const f of FICHIERS_SCELLES_JAMBE1) {
    const abs = join(racine, f);
    if (existsSync(abs) && statSync(abs).isFile()) chemins.push(f);
  }
  const uniques = [...new Set(chemins)].sort();
  /** @type {Record<string, string>} */
  const fichiers = {};
  for (const rel of uniques) {
    fichiers[rel] = sha256Fichier(join(racine, rel));
  }
  return fichiers;
}

/** Construit l'objet manifeste complet prêt à être écrit dans `scripts/gel-jambe1.manifest.json`. */
export function construireManifesteGel(racine = RACINE_DEFAUT) {
  const fichiers = calculerEmpreintesJambe1(racine);
  return {
    schema: 'rjs-gel-jambe1-v1',
    objet: 'Scellement SHA-256 de la Plateforme Forecast (Jambe 1 + 3 apps de démonstration + socle partagé + enregistrement commun). Le moteur de Financement (f_moteur/) et la Jambe 2 (Plateforme d’exploitation) restent explicitement ouverts.',
    scelleLe: new Date().toISOString(),
    zonesOuvertes: [
      'f_moteur/** (Moteur de Financement unique partagé)',
      'base-de-donnees/installation/financement.mjs',
      'api/src/modules/exploitation/** (point d’extension N2 dédié Jambe 2)',
      'api/src/modules/{programme,exp,ops-*}/**',
      'shared/applications/*.json avec "moteur": "exploitation"',
      'base-de-donnees/installation/{programme-*,exp-*,ops-*}',
      'web/src/app/{suite-cadre,programme,exp,ops-*}/**',
      'web/src/app/{chub/chub-contrats.gen.ts,platform/interfaces.gen.ts,platform/natures.gen.ts}',
      'api/src/produit/textes/contenus/{programme,exploitation}/** (+ projections textes:site)',
      'docs/Documentation_Officielle/{5_Exploitation,6_Applications,7_Trajectoire,8_Repertoires}/**',
    ],
    totalFichiers: Object.keys(fichiers).length,
    fichiers,
  };
}

/**
 * Vérifie que :
 *   1. Aucun fichier scellé de la Jambe 1 n'a été modifié, ajouté ni supprimé ;
 *   2. Toute nouvelle fiche posée dans `shared/applications/*.json` (hors les 3 fiches Jambe 1 figées)
 *      cible obligatoirement `"moteur": "exploitation"` (protection Point 3).
 * @param {{ racine?: string, manifeste?: { fichiers: Record<string, string> } }} [options]
 */
export function verifierGelJambe1({ racine = RACINE_DEFAUT, manifeste = null } = {}) {
  const anomalies = [];
  let ref = manifeste;
  if (!ref) {
    const cheminManifeste = join(racine, MANIFESTE_REL);
    if (!existsSync(cheminManifeste)) {
      return {
        ok: false,
        totalScelles: 0,
        anomalies: [`Manifeste de gel introuvable (${MANIFESTE_REL}) : lancer --sceller.`],
      };
    }
    ref = JSON.parse(readFileSync(cheminManifeste, 'utf8'));
  }

  const attendus = ref.fichiers ?? {};
  const actuels = calculerEmpreintesJambe1(racine);

  for (const [rel, hashAttendu] of Object.entries(attendus)) {
    if (!(rel in actuels)) {
      anomalies.push(`SUPPRIMÉ dans la zone gelée Jambe 1 : ${rel}`);
    } else if (actuels[rel] !== hashAttendu) {
      anomalies.push(`MODIFIÉ dans la zone gelée Jambe 1 : ${rel}`);
    }
  }
  for (const rel of Object.keys(actuels)) {
    if (!(rel in attendus)) {
      anomalies.push(`AJOUTÉ dans la zone gelée Jambe 1 : ${rel}`);
    }
  }

  // Protection dynamique Point 3 sur `shared/applications/*.json` :
  // toute fiche non scellée ajoutée pendant la phase Jambe 2 doit déclarer `"moteur": "exploitation"`.
  const dirApps = join(racine, 'shared/applications');
  if (existsSync(dirApps)) {
    for (const nom of readdirSync(dirApps).filter((f) => f.endsWith('.json')).sort()) {
      if (FICHES_JAMBE1_FIGEES.has(nom)) continue;
      const chemin = join(dirApps, nom);
      try {
        const fiche = JSON.parse(readFileSync(chemin, 'utf8'));
        if (fiche.moteur !== 'exploitation') {
          anomalies.push(`Point 3 violé : shared/applications/${nom} déclare moteur="${fiche.moteur ?? 'principal (défaut)'}" au lieu de "exploitation" (Jambe 1 figée).`);
        }
      } catch (err) {
        anomalies.push(`Fiche JSON invalide dans shared/applications/${nom} : ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  return {
    ok: anomalies.length === 0,
    totalScelles: Object.keys(attendus).length,
    anomalies,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const sceller = process.argv.includes('--sceller');
  if (sceller) {
    const manifeste = construireManifesteGel(RACINE_DEFAUT);
    const dest = join(RACINE_DEFAUT, MANIFESTE_REL);
    writeFileSync(dest, JSON.stringify(manifeste, null, 2) + '\n');
    console.log(`✓ Gel Jambe 1 scellé : ${manifeste.totalFichiers} fichiers figés dans ${relative(RACINE_DEFAUT, dest)} (f_moteur/ et Jambe 2 ouverts).`);
  } else {
    const res = verifierGelJambe1({ racine: RACINE_DEFAUT });
    if (!res.ok) {
      console.error(`✖ Gel Plateforme Forecast (Jambe 1) violé — ${res.anomalies.length} anomalie(s) :`);
      for (const a of res.anomalies) console.error(`  - ${a}`);
      console.error('  La Plateforme Forecast (Jambe 1) est scellée pendant le développement de la Jambe 2.');
      console.error('  Pour un changement explicitement validé sur la Jambe 1 : npm run controle:gel-jambe1 -- --sceller');
      process.exit(1);
    }
    console.log(`✓ Gel Plateforme Forecast (Jambe 1) intact : ${res.totalScelles} fichiers vérifiés (SHA-256), 0 anomalie (f_moteur/ et Jambe 2 ouverts).`);
  }
}
