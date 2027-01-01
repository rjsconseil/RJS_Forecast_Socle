#!/usr/bin/env node
// Usine à applications N3 — Générateur CLI d'application souveraine RJS Forecast (`npm run app:creer`).
//
// Produit en une commande un squelette 100 % conforme à l'architecture Forecast :
//   - Fiche d'inscription unique : `shared/applications/<id>.json` (vérifiée par `normaliserFiche` + `verifierEnsemble`) ;
//   - Module serveur N3 signé : `api/src/modules/<id>/{index,demandes,champs}.mjs` + scénario contrat `api/scripts/champs-chub-<id>.mjs` ;
//   - Optionnel (actif par défaut) : états/transitions `shared/produit/etats-<id>.mjs` + SQL `base-de-donnees/objets/<n>-<id>.sql` ;
//   - Textes RJSF TM : `api/src/produit/textes/contenus/<id>/textes-du-site.json` (zéro texte en dur côté Angular) ;
//   - Interface Angular Frontière #1 : `web/src/app/<id>/{<id>.application.ts,tampon/<id>-acces.ts,tampon/<id>.relais.ts,pages/<id>.page.{ts,scss,spec.ts}}`.
//
// Usage :
//   npm run app:creer -- --id patrimoine-immo --libelle "Patrimoine immo" --prefix PI
//   npm run app:creer -- --id voyages --libelle "Voyages" --prefix VY --services financement --dry-run
//   npm run app:creer -- --id demo --libelle "Démo" --prefix DM --cible /tmp/essai
//   npm run app:creer -- --id secours --libelle "Secours" --suite mco     une application de la suite d'exploitation :
//     son interface est une fiche, un cadre et un premier outil sur le contrat commun (docs/socle/POUPEES-RUSSES.md)
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { FICHES, normaliserFiche, verifierEnsemble } from '../m_moteur/shared/m_registrations.mjs';
import { FAMILLES_OPS_EVENT } from '../shared/produit/protocole-ops-event.mjs';
import { interfaceDeSuite } from './creer-application-suite.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const PREFIXES_RESERVES = new Set(['CL', 'MP', 'MQ', 'MB', 'PT', 'FN', 'REG', 'SY', 'AA', 'OM', 'DB', 'PG']);
const ID_RE = /^[a-z][a-z0-9-]*$/;
const PREFIX_RE = /^[A-Z]{2,5}$/;
const SERVICES_N2_CONNUS = new Set(['budget', 'patrimoine', 'financement', 'cycle', 'calendar', 'navigation']);

const enPascal = (id) => id.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join('');
const enCamel = (id) => { const p = enPascal(id); return p[0].toLowerCase() + p.slice(1); };
const enConst = (id) => id.toUpperCase().replaceAll('-', '_');

/** Parse les arguments CLI (`--cle valeur` ou `--drapeau`). */
export function parserArgsApplication(argv) {
  const opts = {
    id: null,
    libelle: null,
    prefix: null,
    basePath: null,
    description: null,
    ordre: null,
    interfaceId: null,
    services: [],
    suite: null,
    sansSql: false,
    dryRun: false,
    cible: ROOT,
    aide: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.aide = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--sans-sql') opts.sansSql = true;
    else if (arg === '--id') opts.id = argv[++i] ?? null;
    else if (arg === '--libelle') opts.libelle = argv[++i] ?? null;
    else if (arg === '--prefix') opts.prefix = argv[++i] ?? null;
    else if (arg === '--base-path') opts.basePath = argv[++i] ?? null;
    else if (arg === '--description') opts.description = argv[++i] ?? null;
    else if (arg === '--ordre') opts.ordre = Number(argv[++i]);
    else if (arg === '--interface-id') opts.interfaceId = Number(argv[++i]);
    else if (arg === '--services') opts.services = (argv[++i] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg === '--suite') opts.suite = argv[++i] ?? '';
    else if (arg === '--cible') opts.cible = resolve(argv[++i] ?? ROOT);
    else throw new Error(`Option inconnue : ${arg}`);
  }
  return opts;
}

/** Déduit un préfixe 2 lettres sûr à partir de l'identifiant si `--prefix` n'est pas fourni. */
function prefixeParDefaut(id, pris) {
  const parts = id.split('-').filter(Boolean);
  const candidats = [];
  if (parts.length >= 2) candidats.push((parts[0][0] + parts[1][0]).toUpperCase());
  const lettres = id.replace(/[^a-z]/g, '').toUpperCase();
  if (lettres.length >= 2) candidats.push(lettres.slice(0, 2));
  if (lettres.length >= 3) candidats.push(lettres.slice(0, 3));
  for (const c of candidats) {
    if (PREFIX_RE.test(c) && !pris.has(c) && !c.startsWith('M') && !c.startsWith('F')) return c;
  }
  for (let a = 65; a <= 90; a += 1) {
    const c1 = String.fromCharCode(a);
    if (c1 === 'M' || c1 === 'F') continue;
    for (let b = 65; b <= 90; b += 1) {
      const cand = c1 + String.fromCharCode(b);
      if (!pris.has(cand)) return cand;
    }
  }
  throw new Error('Impossible de trouver un préfixe libre.');
}

/** Résout et valide l'ensemble des métadonnées d'une nouvelle application N3 contre les fiches existantes. */
export function resoudreOptionsApplication(brut, { fichesExistantes = FICHES } = {}) {
  const id = String(brut.id ?? '').trim().toLowerCase();
  if (!ID_RE.test(id)) {
    throw new Error(`Identifiant invalide « ${id} » : attendu /^[a-z][a-z0-9-]*$/ (ex. « voyages », « patrimoine-immo »).`);
  }
  if (/^(?:m|f)-/.test(id) || id === 'chub' || id === 'admin' || id === 'modules') {
    throw new Error(`Identifiant réservé : « ${id} ».`);
  }
  const suite = brut.suite ?? null;
  if (suite !== null && !FAMILLES_OPS_EVENT.includes(suite)) {
    throw new Error(`Famille d'exploitation inconnue « ${suite} » (disponibles : ${FAMILLES_OPS_EVENT.join(', ')}).`);
  }
  const libelle = String(brut.libelle ?? '').trim() || enPascal(id);
  const basePath = String(brut.basePath ?? `/${id}`).trim();
  if (!/^\/[a-z][a-z0-9-]*$/.test(basePath)) {
    throw new Error(`Adresse d'interface invalide « ${basePath} » : attendu /^\\/[a-z][a-z0-9-]*$/.`);
  }

  const prefixesPris = new Set([
    ...PREFIXES_RESERVES,
    ...fichesExistantes.flatMap((f) => (f.section ? [f.section.prefix] : [])),
  ]);
  const prefix = brut.sansSql
    ? null
    : (brut.prefix ? String(brut.prefix).trim().toUpperCase() : prefixeParDefaut(id, prefixesPris));

  if (!brut.sansSql) {
    if (!PREFIX_RE.test(prefix)) {
      throw new Error(`Préfixe SQL invalide « ${prefix} » : 2 à 5 lettres majuscules attendues (ex. « VY »).`);
    }
    if (prefixesPris.has(prefix)) {
      throw new Error(`Préfixe SQL déjà pris ou réservé : « ${prefix} ».`);
    }
  }

  const maxOrdre = Math.max(0, ...fichesExistantes.map((f) => f.ordre));
  const maxInterfaceId = Math.max(0, ...fichesExistantes.flatMap((f) => f.interfaces.map((i) => i.id)));
  const maxSectionOrder = Math.max(50, ...fichesExistantes.flatMap((f) => (f.section ? [f.section.order] : [])));

  const ordre = Number.isInteger(brut.ordre) && brut.ordre > 0 ? brut.ordre : maxOrdre + 1;
  const interfaceId = Number.isInteger(brut.interfaceId) && brut.interfaceId > 0 ? brut.interfaceId : maxInterfaceId + 1;
  const sectionOrder = maxSectionOrder + 5;
  const description = String(brut.description ?? '').trim() || `Application ${libelle} sur le socle RJS Forecast.`;
  const services = [...new Set((brut.services ?? []).map((s) => String(s).trim()).filter(Boolean))];
  for (const srv of services) {
    if (!SERVICES_N2_CONNUS.has(srv)) {
      throw new Error(`Service N2 inconnu « ${srv} » (disponibles : ${[...SERVICES_N2_CONNUS].join(', ')}).`);
    }
  }

  const pascal = enPascal(id);
  const camel = enCamel(id);
  const constante = enConst(id);
  const sqlNum = String(20 + ordre).padStart(2, '0');
  const sqlPath = brut.sansSql ? null : `base-de-donnees/objets/${sqlNum}-${id}.sql`;
  const etatsPath = brut.sansSql ? null : `shared/produit/etats-${id}.mjs`;
  const collection = `${camel}Elements`;
  const lectureNom = `${camel}Elements`;

  const ficheBrute = {
    id,
    ordre,
    libelle,
    module: `api/src/modules/${id}/index.mjs`,
    ...(brut.sansSql ? {} : {
      section: {
        prefix,
        order: sectionOrder,
        verb: id,
        promise: description,
        decides: `Les éléments de ${libelle} et leur cycle de vie.`,
        collections: [collection],
      },
    }),
    interfaces: [{
      id: interfaceId,
      code: id,
      libelle,
      role: 'specifique',
      basePath,
      description,
      site: `web/src/app/${id}/${id}.application.ts#${constante}_APPLICATION`,
    }],
    demandes: `api/src/modules/${id}/demandes.mjs`,
    ...(etatsPath ? { etats: etatsPath } : {}),
    champs: `api/src/modules/${id}/champs.mjs`,
    ...(sqlPath ? { sql: [sqlPath] } : {}),
    installation: [`api/src/modules/${id}/index.mjs`],
    essais: {
      champs: `api/scripts/champs-chub-${id}.mjs#scenario${pascal}`,
    },
  };

  // Validation stricte par les mêmes règles que le socle réel (`m_registrations.mjs`).
  const fiche = normaliserFiche(ficheBrute, id, `shared/applications/${id}.json`);
  verifierEnsemble([...fichesExistantes, fiche]);

  return {
    id,
    libelle,
    prefix,
    basePath,
    description,
    ordre,
    interfaceId,
    sectionOrder,
    services,
    suite,
    sansSql: Boolean(brut.sansSql),
    pascal,
    camel,
    constante,
    sqlPath,
    etatsPath,
    collection,
    lectureNom,
    ficheBrute,
    fiche,
  };
}

/** Construit la map `{ cheminRelatif: contenu }` de tous les fichiers d'une nouvelle application N3. */
export function construireFichiersApplication(meta) {
  const {
    id, libelle, prefix, basePath, description, services, sansSql,
    pascal, camel, constante, sqlPath, etatsPath, collection, lectureNom, ficheBrute,
  } = meta;

  const dependsOn = ['users', ...services];
  const cleListeStatut = `${camel}StatutElement`;
  const prefixDemande = `CHUB.${constante}`;
  const sigle = (prefix ?? id.slice(0, 2).toUpperCase()).slice(0, 3);
  const fichiers = {};

  // 1. Fiche d'inscription unique
  fichiers[`shared/applications/${id}.json`] = JSON.stringify(ficheBrute, null, 2) + '\n';

  // 2. Module serveur N3
  const etatsImport = sansSql ? '' : `import { LISTES_ETATS } from '../../../../shared/produit/etats.mjs';\n`;
  const schemaBloc = sansSql
    ? ''
    : `  kinds: {
    ${camel}Element: { collection: '${collection}', prefix: '${id.replaceAll('-', '').slice(0, 3)}', label: 'Élément ${libelle}', references: {}, colonnes: {} },
  },
  M_EXT_C_schema: {
    ${collection}: {
      champs: {
        titre: 'text!',
        note: 'text',
        statut: \`enum:\${LISTES_ETATS.${cleListeStatut}.join('|')}!\`,
      },
    },
  },
  lectures: [{ nom: '${lectureNom}', cle: 'id', pages: ['/api/${id}'], reserve: 'seules' }],\n`;

  const setupCorps = sansSql
    ? `    return {
      lister() {
        return { elements: [] };
      },
      creer(_ctx, input = {}) {
        return { element: { titre: String(input.titre ?? '').trim(), note: input.note ?? null } };
      },
    };`
    : `    const { om } = socle;
    return {
      lister(ctx) {
        const lecture = socle.lecture(socle.stateOf(ctx), '${lectureNom}');
        return { elements: [...lecture.toutes().values()] };
      },
      async creer(ctx, input = {}) {
        const titre = String(input.titre ?? '').trim();
        const note = input.note ? String(input.note).trim() : null;
        const r = await om.command('creer${pascal}Element', ctx, { ...input, titre, note }, (tx) => {
          const item = om.create(tx, '${camel}Element', { titre, note, statut: 'actif' });
          return { elementId: item.id };
        }, { creation: true });
        const element = om.owned(socle.stateOf(ctx), '${camel}Element', r.elementId, ctx.userId);
        return { replayed: r.replayed, element };
      },
    };`;

  fichiers[`api/src/modules/${id}/index.mjs`] = `// ${libelle} (application de niveau 3) — générée par \`npm run app:creer\`.
// Module souverain : appelle les services N2 déclarés sous signature \`sig:app:${id}\`, expose uniquement via CHUB.
${etatsImport}
export default {
  id: '${id}',
  label: '${libelle}',
  level: 3,
  dependsOn: ${JSON.stringify(dependsOn)},
  signature: 'sig:app:${id}',
  servicesAppeles: ${JSON.stringify(services)},
  profilServices: {},
  reads: ['user'],
${schemaBloc}  parameters: [{
    key: '${id}.affichageCompact',
    group: '${libelle}',
    type: 'boolean',
    scope: 'global',
    default: false,
    label: 'Affichage compact (${libelle})',
    description: 'Active la présentation dense de la liste dans ${libelle}.',
  }],
  setup(socle) {
${setupCorps}
  },
  routes: (socle) => [
    ['GET', '/api/${id}/elements', ({ ctx }) => socle.modules['${id}'].lister(ctx)],
    ['POST', '/api/${id}/elements', ({ ctx, body }) => socle.modules['${id}'].creer(ctx, body)],
  ],
};
`;

  // 3. Demandes CHUB (avec schéma déclaratif JSON Schema actif dès le départ)
  fichiers[`api/src/modules/${id}/demandes.mjs`] = `// Demandes CHUB de l'application ${libelle} : \`[code, méthode, route, options]\`.
export default [
  ['ELEMENTS.LISTER', 'GET', '/elements', { exigeUtilisateur: true }],
  ['ELEMENTS.CREER', 'POST', '/elements', {
    idempotence: true,
    schema: {
      entree: {
        type: 'object',
        required: ['titre'],
        additionalProperties: false,
        properties: {
          titre: { type: 'string', minLength: 1, maxLength: 160 },
          note: { type: ['string', 'null'], maxLength: 500 },
        },
      },
    },
  }],
];
`;

  // 4. Dictionnaire des champs et saisies
  fichiers[`api/src/modules/${id}/champs.mjs`] = `// Dictionnaire des champs affichés et saisis pour ${libelle}.
export const champs = {
  titre: { nom: 'Titre', nature: null },
};

export const saisies = {
  titre: { nom: 'Titre', description: 'Intitulé principal de l’élément dans ${libelle}.' },
  note: { nom: 'Note', description: 'Précision facultative.' },
};
`;

  // 5. Scénario de relevé de contrat CHUB
  fichiers[`api/scripts/champs-chub-${id}.mjs`] = `// Scénario de relevé des champs CHUB pour ${libelle} (\`npm run contrat\`).
export async function scenario${pascal}({ parler, cookie, requestKey }) {
  const dire = parler(cookie);
  await dire('POST', '/api/${id}/elements', { requestKey: requestKey(), titre: 'Premier élément', note: 'Note initiale' });
  await dire('GET', '/api/${id}/elements');
}
`;

  // 6. États & SQL (optionnels, actifs par défaut)
  if (!sansSql && etatsPath && sqlPath) {
    const tableSql = `${prefix}_${collection}`;
    fichiers[etatsPath] = `// États et transitions de l'application ${libelle}.
import { m_state as etat } from '../../m_moteur/shared/m_states.mjs';

export const etats = Object.freeze([
  Object.freeze({
    cleListe: '${cleListeStatut}',
    entite: '${camel}Element',
    listeSysteme: null,
    tables: Object.freeze([{ table: '${tableSql}', champ: 'statut' }]),
    valeurs: Object.freeze([
      etat('actif', 'Actif', { groupes: ['ouvert'], initial: true }),
      etat('archive', 'Archivé', { groupes: ['clos'] }),
    ]),
  }),
]);

const passage = (depuis, vers, condition) => Object.freeze({ table: '${tableSql}', champ: 'statut', depuis, vers, condition });

export const transitions = Object.freeze([
  passage('actif', 'archive', 'archivage'),
  passage('archive', 'actif', 'réouverture'),
]);
`;

    fichiers[sqlPath] = `-- ${libelle} (section ${prefix}_) — générée par \`npm run app:creer\`.
CALL "M_PROC_sync_state_filter"('FUNC_${prefix}_element_ouvert', 'statut', '${tableSql}', 'statut', 'ouvert');

CALL "M_PROC_declare_treatment"(
  'FUNC_${prefix}_elements',
  'profil text, jour date',
  $r$TABLE (id text, titre text, note text, statut text, ouvert boolean)$r$,
  $q$
  SELECT e.id, e.titre, e.note, e.statut, "FUNC_${prefix}_element_ouvert"(e.statut)
  FROM "${tableSql}" e
  WHERE e.user_id = profil
  ORDER BY e.id
  $q$,
  '${sqlPath.split('/').pop()}'
);

CALL "M_PROC_declare_procedure"('${prefix}', 'elements', 10, '${sqlPath.split('/').pop()}', p_lecture => '${lectureNom}', p_enregistrer => false);
`;
  }

  // 7. Catalogue RJSF TM des textes (zéro texte en dur dans les composants Angular)
  fichiers[`api/src/produit/textes/contenus/${id}/textes-du-site.json`] = JSON.stringify({
    famille: `Textes des écrans : ${libelle}`,
    textes: [
      { cle: `libelle.${id}.titre`, famille: `Textes des écrans : ${libelle}`, texte: libelle },
      { cle: `libelle.${id}.sigle`, famille: `Textes des écrans : ${libelle}`, texte: sigle },
      { cle: `libelle.${id}.surtitre`, famille: `Textes des écrans : ${libelle}`, texte: `Application · ${libelle}` },
      { cle: `libelle.${id}.intro`, famille: `Textes des écrans : ${libelle}`, texte: description },
      { cle: `libelle.${id}.section`, famille: `Textes des écrans : ${libelle}`, texte: 'Vue principale' },
      { cle: `libelle.${id}.elements.titre`, famille: `Textes des écrans : ${libelle}`, texte: 'Éléments' },
      { cle: `libelle.${id}.elements.vide`, famille: `Textes des écrans : ${libelle}`, texte: 'Aucun élément enregistré pour le moment.' },
      { cle: `libelle.${id}.creer.titre`, famille: `Textes des écrans : ${libelle}`, texte: 'Ajouter un élément' },
      { cle: `libelle.${id}.champ.titre`, famille: `Textes des écrans : ${libelle}`, texte: 'Titre' },
      { cle: `libelle.${id}.champ.note`, famille: `Textes des écrans : ${libelle}`, texte: 'Note' },
      { cle: `libelle.${id}.action.ajouter`, famille: `Textes des écrans : ${libelle}`, texte: 'Enregistrer' },
    ],
  }, null, 2) + '\n';

  // 8. Front Angular — ApplicationDeclaration
  fichiers[`web/src/app/${id}/${id}.application.ts`] = `import type { Route } from '@angular/router';
import { texteDuSite, textesALaLecture } from '../core/textes';
import type { PlanSection } from '../plan/site-plan';
import type { ApplicationDeclaration } from '../platform/application';

export const ${constante}_ID = '${id}';
const ACCUEIL = '${basePath}';
const t = texteDuSite;

const sections = textesALaLecture([{
  id: '${id}-principal',
  acronym: '1',
  label: 'libelle.${id}.section',
  intention: 'libelle.${id}.intro',
  description: 'libelle.${id}.intro',
  tone: 'nav-teal',
  space: 'bpm-parcours',
  home: 'direct',
  pages: [{
    id: '${id}-accueil',
    label: 'libelle.${id}.titre',
    link: ACCUEIL,
    symbol: '◈',
    tone: 'nav-teal',
    description: 'libelle.${id}.intro',
    result: 'libelle.${id}.titre',
    exact: true,
  }],
}] satisfies PlanSection[]);

const routes: Route[] = [{
  path: ACCUEIL.slice(1),
  pathMatch: 'full',
  title: t('libelle.${id}.titre'),
  loadComponent: () => import('./pages/${id}.page').then((m) => m.${pascal}Page),
}];

/** ${libelle} : application N3 enregistrée via shared/applications/${id}.json. */
export const ${constante}_APPLICATION: ApplicationDeclaration = {
  id: ${constante}_ID,
  role: 'specifique',
  presentation: 'forecast',
  menuReglages: 'lien',
  marque: { cle: 'libelle.${id}.titre', aide: 'libelle.${id}.intro' },
  zone: textesALaLecture({
    id: ${constante}_ID,
    kind: 'zone',
    numbered: true,
    label: 'libelle.${id}.titre',
    acronym: 'libelle.${id}.sigle',
    eyebrow: 'libelle.${id}.surtitre',
    mission: 'libelle.${id}.intro',
    home: ACCUEIL,
    band: 'flagship',
    size: 'feature',
    tone: 'nav-teal',
    module: '${id}',
    sections,
  }),
  routes,
};
`;

  // 9. Front Angular — Accès CHUB (Zone Tampon basse)
  fichiers[`web/src/app/${id}/tampon/${id}-acces.ts`] = `import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../../chub/chub-client.service';
import type { ChubDemande } from '../../chub/chub-contrats.gen';
import { newRequestKey } from '../../core/api-error';

export interface ${pascal}Element {
  id?: string;
  titre: string;
  note: string | null;
  statut?: string;
}

/** Passage unique vers le bus CHUB pour l'application ${libelle}. */
@Injectable({ providedIn: 'root' })
export class ${pascal}Acces {
  private readonly chub = inject(ChubClient);

  lister(): Promise<{ elements: ${pascal}Element[] }> {
    return this.chub.lireDonnees<{ elements: ${pascal}Element[] }>('${prefixDemande}.ELEMENTS.LISTER' as ChubDemande);
  }

  creer(entree: { titre: string; note: string | null }): Promise<{ element: ${pascal}Element }> {
    return this.chub.executerDonnees<{ element: ${pascal}Element }>(
      '${prefixDemande}.ELEMENTS.CREER' as ChubDemande,
      entree,
      { requestKey: newRequestKey() },
    );
  }
}
`;

  // 10. Front Angular — Relais (Zone Tampon haute)
  fichiers[`web/src/app/${id}/tampon/${id}.relais.ts`] = `import { Injectable, inject, signal } from '@angular/core';
import { traduireErreurTampon } from '../../platform/tampon';
import { ${pascal}Acces, type ${pascal}Element } from './${id}-acces';

/** Zone Tampon de ${libelle} : sépare la Présentation pure (\`${pascal}Page\`) de l'accès CHUB (\`${pascal}Acces\`). */
@Injectable()
export class ${pascal}Relais {
  private readonly acces = inject(${pascal}Acces);
  private readonly _elements = signal<${pascal}Element[] | null>(null);
  private readonly _erreur = signal<string | null>(null);
  private readonly _enregistrement = signal(false);

  readonly elements = this._elements.asReadonly();
  readonly erreur = this._erreur.asReadonly();
  readonly enregistrement = this._enregistrement.asReadonly();

  async charger(): Promise<void> {
    this._erreur.set(null);
    try {
      const { elements } = await this.acces.lister();
      this._elements.set(elements);
    } catch (err) {
      this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
    }
  }

  async creer(titre: string, note: string): Promise<boolean> {
    const propre = titre.trim();
    if (!propre) return false;
    this._enregistrement.set(true);
    this._erreur.set(null);
    try {
      await this.acces.creer({ titre: propre, note: note.trim() || null });
      await this.charger();
      return true;
    } catch (err) {
      this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
      return false;
    } finally {
      this._enregistrement.set(false);
    }
  }
}
`;

  // 11. Front Angular — Page de Présentation pure (Frontière #1 stricte, 0 texte en dur)
  const cssPrefix = id.replaceAll('-', '').slice(0, 4);
  fichiers[`web/src/app/${id}/pages/${id}.page.ts`] = `import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TextePipe } from '../../core/textes';
import { AppHeroComponent } from '../../shared/app-hero.component';
import { ${pascal}Relais } from '../tampon/${id}.relais';

/** Page principale de l'application ${libelle} (Présentation pure — Frontière #1 stricte). */
@Component({
  selector: '${id}-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [${pascal}Relais],
  imports: [FormsModule, TextePipe, AppHeroComponent],
  styleUrls: ['./${id}.page.scss'],
  template: \`
    <section class="page ${cssPrefix}-page" data-ui-pattern="page" aria-labelledby="${cssPrefix}-titre">
      <rjs-app-hero
        tone="teal"
        headingId="${cssPrefix}-titre"
        [title]="'libelle.${id}.titre' | texte"
        [kicker]="'libelle.${id}.surtitre' | texte"
        [lead]="'libelle.${id}.intro' | texte"
      >
        <button heroActions type="button" class="app-hero-action" (click)="charger()">
          {{ 'libelle.commun.relire' | texte }}
        </button>
      </rjs-app-hero>

      @if (erreur()) {
        <p class="${cssPrefix}-erreur" role="alert">{{ erreur() }}</p>
      }

      <section class="${cssPrefix}-panneau" aria-labelledby="${cssPrefix}-creer">
        <h2 id="${cssPrefix}-creer">{{ 'libelle.${id}.creer.titre' | texte }}</h2>
        <form class="${cssPrefix}-formulaire" (ngSubmit)="soumettre()">
          <label class="${cssPrefix}-champ">
            <span>{{ 'libelle.${id}.champ.titre' | texte }}</span>
            <input name="titre" [ngModel]="titre()" (ngModelChange)="titre.set($event)" required />
          </label>
          <label class="${cssPrefix}-champ">
            <span>{{ 'libelle.${id}.champ.note' | texte }}</span>
            <input name="note" [ngModel]="note()" (ngModelChange)="note.set($event)" />
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="enregistrement()">
            {{ 'libelle.${id}.action.ajouter' | texte }}
          </button>
        </form>
      </section>

      <section class="${cssPrefix}-panneau" aria-labelledby="${cssPrefix}-liste">
        <h2 id="${cssPrefix}-liste">{{ 'libelle.${id}.elements.titre' | texte }}</h2>
        @if (elements(); as liste) {
          @if (liste.length) {
            <ul class="${cssPrefix}-liste">
              @for (item of liste; track item.id ?? item.titre) {
                <li class="${cssPrefix}-item">
                  <strong>{{ item.titre }}</strong>
                  @if (item.note) { <span>{{ item.note }}</span> }
                </li>
              }
            </ul>
          } @else {
            <p>{{ 'libelle.${id}.elements.vide' | texte }}</p>
          }
        } @else if (!erreur()) {
          <p role="status">{{ 'libelle.commun.chargement' | texte }}</p>
        }
      </section>
    </section>
  \`,
})
export class ${pascal}Page implements OnInit {
  private readonly relais = inject(${pascal}Relais);
  protected readonly elements = this.relais.elements;
  protected readonly erreur = this.relais.erreur;
  protected readonly enregistrement = this.relais.enregistrement;
  protected readonly titre = signal('');
  protected readonly note = signal('');

  ngOnInit(): void {
    void this.charger();
  }

  protected charger(): Promise<void> {
    return this.relais.charger();
  }

  protected async soumettre(): Promise<void> {
    if (await this.relais.creer(this.titre(), this.note())) {
      this.titre.set('');
      this.note.set('');
    }
  }
}
`;

  // 12. Styles tokens uniquement (0 couleur brute, 0 classe morte)
  fichiers[`web/src/app/${id}/pages/${id}.page.scss`] = `.${cssPrefix}-page { display: grid; gap: var(--ecart-16); }
.${cssPrefix}-panneau { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-md); padding: var(--ecart-16); display: grid; gap: var(--ecart-12); }
.${cssPrefix}-formulaire { display: flex; flex-wrap: wrap; align-items: end; gap: var(--ecart-12); }
.${cssPrefix}-champ { display: grid; gap: var(--ecart-4); flex: 1 1 200px; }
.${cssPrefix}-liste { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ecart-8); }
.${cssPrefix}-item { display: flex; justify-content: space-between; gap: var(--ecart-12); padding: var(--ecart-10); border: 1px solid var(--line); border-radius: var(--radius-sm); }
.${cssPrefix}-erreur { color: var(--status-danger); background: var(--status-danger-surface); border-radius: var(--radius-sm); padding: var(--ecart-10); }
`;

  // 13. Test unitaire Vitest
  fichiers[`web/src/app/${id}/pages/${id}.page.spec.ts`] = `import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ${pascal}Acces } from '../tampon/${id}-acces';
import { ${pascal}Page } from './${id}.page';

describe('${pascal}Page', () => {
  it('charge et affiche les éléments depuis le relais CHUB', async () => {
    const acces = {
      lister: vi.fn(async () => ({ elements: [{ id: 'el-1', titre: 'Élément test', note: 'OK' }] })),
      creer: vi.fn(async () => ({ element: { id: 'el-2', titre: 'Nouveau', note: null } })),
    };
    TestBed.configureTestingModule({
      imports: [${pascal}Page],
      providers: [{ provide: ${pascal}Acces, useValue: acces }],
    });
    const fixture = TestBed.createComponent(${pascal}Page);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(acces.lister).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('Élément test');
  });
});
`;

  // 14. Une application de la suite d'exploitation garde son serveur et son tampon ; son interface suit le contrat commun.
  if (meta.suite) {
    for (const rel of Object.keys(fichiers)) if (rel.startsWith(`web/src/app/${id}/pages/`)) delete fichiers[rel];
    Object.assign(fichiers, interfaceDeSuite({ id, libelle, basePath, pascal, constante, famille: meta.suite }));
  }
  return fichiers;
}

/** Exécute la génération complète (ou en simulation `--dry-run`) dans `cible`. */
export function creerApplication(brutOptions, { fichesExistantes = FICHES } = {}) {
  const meta = resoudreOptionsApplication(brutOptions, { fichesExistantes });
  const fichiers = construireFichiersApplication(meta);
  const cible = brutOptions.cible ?? ROOT;
  const ecrits = [];

  if (!brutOptions.dryRun) {
    for (const rel of Object.keys(fichiers)) {
      const dest = join(cible, rel);
      if (existsSync(dest)) {
        throw new Error(`Le fichier existe déjà (aucun écrasement automatique) : ${rel}`);
      }
    }
    for (const [rel, contenu] of Object.entries(fichiers)) {
      const dest = join(cible, rel);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, contenu, 'utf8');
      ecrits.push(rel);
    }
  }

  return {
    meta,
    fichiers: Object.keys(fichiers).sort(),
    ecrits,
    contenus: fichiers,
    prochainesEtapes: [
      'npm run chub:contrats',
      'npm run chub:schemas',
      'npm run textes:site',
      'npm run contrat -- --maj',
      ...(meta.sansSql ? [] : ['npm run base:mettre-a-jour']),
      'npm run check',
    ],
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const opts = parserArgsApplication(process.argv.slice(2));
    if (opts.aide || !opts.id) {
      console.log(`Usage :
  npm run app:creer -- --id <identifiant> --libelle "<Nom>" [options]

Options :
  --id <slug>           Identifiant de l'application (ex. voyages, patrimoine-immo)
  --libelle "<Nom>"     Nom affiché de l'application
  --prefix <XX>         Préfixe SQL 2-5 majuscules (auto-choisi si omis)
  --base-path /<slug>   Adresse d'interface (défaut : /<id>)
  --description "..."   Promesse fonctionnelle courte
  --services a,b        Services N2 appelés (budget, patrimoine, financement, cycle, calendar, navigation)
  --ordre <N>           Rang d'inscription (auto-choisi si omis)
  --interface-id <N>    Numéro d'interface M_interfaces (auto-choisi si omis)
  --suite <famille>     Application de la suite d'exploitation (pilotage, maintenance, mco, supervision, plateforme)
  --sans-sql            Génère une application sans table ni script SQL propre
  --cible <dossier>     Dossier cible (défaut : racine du dépôt)
  --dry-run             Simule la génération sans rien écrire`);
      process.exit(opts.aide ? 0 : 1);
    }
    const res = creerApplication(opts);
    const mode = opts.dryRun ? '[dry-run] ' : '';
    console.log(`✓ ${mode}Application N3 « ${res.meta.libelle} » (${res.meta.id}) : ${res.fichiers.length} fichier(s) préparé(s).`);
    for (const f of res.fichiers) console.log(`  - ${f}`);
    console.log('\nÉtapes suivantes pour activer l’application dans Forecast :');
    for (const cmd of res.prochainesEtapes) console.log(`  ${cmd}`);
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exit(1);
  }
}
