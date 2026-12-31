// Lecteur disque sécurisé et borné du Référentiel des Outils (`docs/Documentation_Officielle/99_Sources/manifeste-outils.json`).
// Chaque outil y pointe vers le chapitre et le PDF V3 qui le décrivent ; les empreintes SHA-256 des deux sont vérifiées à la volée,
// sans jamais jeter d'erreur si le répertoire local est absent (ex. conteneur de production léger ou CI isolée).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RACINE = resolve(import.meta.dirname, '../../../..');
const DOC_OUTILS_DIR = join(RACINE, 'docs/Documentation_Officielle');
const MANIFESTE_REL = '99_Sources/manifeste-outils.json';

export const FAMILLES_OUTILS_DEFAUT = Object.freeze([
  Object.freeze({
    id: 'maintenance',
    ordre: 1,
    dossier: '1_Maintenance',
    libelle: 'Maintenance & Déploiement',
    description: 'Installation multi-environnements, configuration déclarative YAML, distribution N3 (.rjs-app.tgz) et administration PG 17 / moteurs.',
  }),
  Object.freeze({
    id: 'mco',
    ordre: 2,
    dossier: '2_MCO',
    libelle: 'Maintien en Condition Opérationnelle (MCO)',
    description: 'Nuits vérifiées, sauvegardes 3-2-1, rituels, rotations de secrets, 12 runbooks I-01..I-12, ordonnanceur MCO, tickets et KB.',
  }),
  Object.freeze({
    id: 'supervision',
    ordre: 3,
    dossier: '3_Supervision',
    libelle: 'Supervision, Disponibilité & Performances',
    description: '29 métriques Prometheus & MCO, 12 alertes SQL, 5 sondes synthétiques & SLO/Error Budget, santé PG 17 et capacité T1–T4.',
  }),
  Object.freeze({
    id: 'metier',
    ordre: 4,
    dossier: 'Applications_Metier',
    libelle: 'Applications Métier & Gouvernance Forecast',
    description: 'Mon projet de vie, Budget Famille, Financement et poste de commandement Pilotage Programme.',
  }),
]);

function sha256Borne(baseDir, relPath) {
  if (!relPath || typeof relPath !== 'string') return '';
  const full = resolve(baseDir, relPath);
  if (!full.startsWith(baseDir + '/') || !existsSync(full)) return '';
  try {
    return createHash('sha256').update(readFileSync(full)).digest('hex');
  } catch {
    return '';
  }
}

/**
 * Lit `docs/Documentation_Officielle/99_Sources/manifeste-outils.json` en lecture seule et contrôle en direct
 * la synchronisation SHA-256 entre chaque chapitre et son PDF.
 */
export function lireManifesteOutilsDisque({ dossierRacine } = {}) {
  const dir = dossierRacine || process.env.SOCLE_MANIFESTE_OUTILS_DIR || DOC_OUTILS_DIR;
  const manifestePath = join(dir, dossierRacine || process.env.SOCLE_MANIFESTE_OUTILS_DIR ? 'manifeste-outils.json' : MANIFESTE_REL);
  if (!existsSync(manifestePath)) {
    return {
      disponible: false,
      manifestePath: `docs/Documentation_Officielle/${MANIFESTE_REL}`,
      versionPlateforme: '',
      commitReference: '',
      familles: FAMILLES_OUTILS_DEFAUT,
      documents: [],
      outils: [],
      synchronises: 0,
      derives: 0,
      totalManifeste: 0,
    };
  }
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(manifestePath, 'utf8'));
  } catch {
    return {
      disponible: false,
      manifestePath: `docs/Documentation_Officielle/${MANIFESTE_REL}`,
      versionPlateforme: '',
      commitReference: '',
      familles: FAMILLES_OUTILS_DEFAUT,
      documents: [],
      outils: [],
      synchronises: 0,
      derives: 0,
      totalManifeste: 0,
    };
  }

  const familles = Array.isArray(parsed.familles) && parsed.familles.length
    ? [...parsed.familles, FAMILLES_OUTILS_DEFAUT[3]]
    : FAMILLES_OUTILS_DEFAUT;

  let synchronises = 0;
  let derives = 0;
  const documents = (parsed.documents ?? []).map((doc) => {
    const shaSourceActuel = sha256Borne(dir, doc.source);
    const shaPdfActuel = sha256Borne(dir, doc.pdf);
    let shaStatus = 'absent_local';
    if (shaSourceActuel && shaPdfActuel) {
      const okSource = !doc.empreinteSource || doc.empreinteSource === shaSourceActuel;
      const okPdf = !doc.empreintePdf || doc.empreintePdf === shaPdfActuel;
      shaStatus = okSource && okPdf ? 'synchronise' : 'derive';
    } else if (shaSourceActuel && !shaPdfActuel) {
      shaStatus = 'pdf_manquant';
    }
    if (shaStatus === 'synchronise') synchronises += 1;
    else derives += 1;

    return {
      cle: doc.cle,
      reference: doc.reference,
      famille: doc.famille,
      dossierOutil: doc.dossierOutil ?? '',
      titre: doc.titre,
      routeApp: doc.routeApp ?? '',
      moteur: doc.moteur ?? 'exploitation',
      schemaPg: doc.schemaPg ?? 'Operations',
      chubPrefix: doc.chubPrefix ?? '',
      statut: doc.statut ?? 'operationnel',
      source: doc.source ? `docs/Documentation_Officielle/${doc.source}` : '',
      pdf: doc.pdf ? `docs/Documentation_Officielle/${doc.pdf}` : '',
      version: doc.version ?? '1.0',
      pages: doc.pages ?? 0,
      shaStatus,
      shaSourceCourt: shaSourceActuel.slice(0, 16),
      shaPdfCourt: shaPdfActuel.slice(0, 16),
    };
  });

  const outils = documents.filter((d) => ['maintenance', 'mco', 'supervision'].includes(d.famille));
  return {
    disponible: true,
    manifestePath: `docs/Documentation_Officielle/${MANIFESTE_REL}`,
    versionPlateforme: parsed.versionPlateforme ?? '',
    commitReference: parsed.commitReference ?? '',
    familles,
    documents,
    outils,
    synchronises,
    derives,
    totalManifeste: documents.length,
  };
}
