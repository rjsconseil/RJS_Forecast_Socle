#!/usr/bin/env node
// Les deux classeurs de la documentation officielle V3, et son mot d'accueil :
//   00_REPERTOIRE-DOCUMENTATION-OFFICIELLE_V3.xlsx  la liste des documents, par où commencer, les chapitres, les remplacements
//   8_Repertoires/RJSF-RP-01_Repertoire-des-objets.xlsx  tables, champs, fonctions, réglages, formules, demandes, commandes, variables
//   LISEZ-MOI.md
//
// Usage :
//   npm run docs:officielle:repertoire                      le premier classeur et LISEZ-MOI.md (aucune base nécessaire)
//   npm run docs:officielle:repertoire -- --base <adresse>  les deux ; l'adresse est celle d'une base D'ESSAI où les cinq schémas
//                                                           sont installés (base:installer, base:installer:jambe2, base:installer:2iam)
// La base n'est que lue. Aucune donnée personnelle n'entre dans les classeurs : seulement la structure et les valeurs d'usine.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import pg from 'pg';
import { CORPUS, DATE_CORPUS, PLATEFORME, VERSION_CORPUS } from '../docs/Documentation_Officielle/99_Sources/outils/corpus.mjs';
import { classeurXlsx } from './classeur-xlsx.mjs';

const RACINE = resolve(import.meta.dirname, '..');
const DOCS = join(RACINE, 'docs/Documentation_Officielle');
const SOURCES = join(DOCS, '99_Sources');
const REPERAGE = '00_REPERTOIRE-DOCUMENTATION-OFFICIELLE_V3.xlsx';
const OBJETS = '8_Repertoires/RJSF-RP-01_Repertoire-des-objets.xlsx';
const lireJson = (chemin) => JSON.parse(readFileSync(chemin, 'utf8'));
const brut = (t) => String(t ?? '').replaceAll('**', '').replaceAll('`', '').trim();
const suivis = () => execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: RACINE, encoding: 'utf8', maxBuffer: 64e6 }).split('\n').filter(Boolean);

// ---------------------------------------------------------------------------------------------- Le classeur de repérage

/** Les chapitres d'un document, dans l'ordre : numéro ou lettre, titre, résumé. */
function chapitresDe(cle) {
  return readdirSync(join(SOURCES, cle)).filter((f) => /^[0-9A-Z]+-.*\.md$/.test(f)).sort().map((f) => {
    const tete = readFileSync(join(SOURCES, cle, f), 'utf8').split('---')[1] ?? '';
    const champ = (nom) => brut(tete.match(new RegExp(`^${nom}: (.*)$`, 'm'))?.[1]);
    const rang = f.split('-')[0];
    return { rang: /^\d+$/.test(rang) ? (Number(rang) || 'Avant') : `Annexe ${rang}`, titre: champ('titre'), chapeau: champ('chapeau') };
  }).filter((c) => c.titre && !['Les figures', 'Figures', 'Index'].includes(c.titre));
}

/** Les tableaux Markdown d'un chapitre : [sous-titre, cellules…]. */
function tableauxDe(fichier) {
  const lignes = []; let titre = '';
  for (const l of readFileSync(join(SOURCES, fichier), 'utf8').split('\n')) {
    if (l.startsWith('## ')) titre = l.slice(3);
    else if (/^\|/.test(l) && !/^\|[-| ]+\|$/.test(l)) lignes.push([titre, ...l.split('|').slice(1, -1).map(brut)]);
  }
  return lignes.filter((l) => !['Limite', 'Question', 'Décision', 'Les documents disaient', 'Écart', 'Annoncé'].includes(l[1]));
}

const BESOINS = [
  ['Comprendre la plateforme en une lecture', 'RJSF-DA-01', 'Chapitres 1 à 6'],
  ['Comprendre ou préparer plusieurs CHUB', 'RJSF-DA-02', 'Chapitres 1 à 6'],
  ['Savoir comment un chiffre est calculé', 'RJSF-MR-01', 'Chapitre 7, puis RJSF-RP-01, feuille Formules'],
  ['Savoir comment marche une enveloppe', 'RJSF-MR-02', 'Chapitre 12'],
  ['Brancher une IA sur le site', 'RJSF-MR-03', 'Chapitres 2 à 5'],
  ['Trouver une demande CHUB', 'RJSF-RP-01', 'Feuille Demandes CHUB ; les règles sont dans RJSF-MR-04'],
  ['Créer une application', 'RJSF-MD-01', 'Chapitres 3 à 5'],
  ['Changer un réglage', 'RJSF-MD-01', 'Chapitre 6 ; la liste est dans RJSF-RP-01, feuille Réglages'],
  ['Installer la plateforme', 'RJSF-ME-01', 'Chapitres 1 à 6'],
  ['Mettre à jour, ou revenir en arrière', 'RJSF-ME-01', 'Chapitres 7 et 8'],
  ['Régler une panne', 'RJSF-ME-02', 'Chapitres 5 et 6'],
  ['Comprendre pourquoi c’est lent', 'RJSF-ME-02', 'Chapitres 7 et 9'],
  ['Savoir ce que fait une application', 'RJSF-MA-01', 'Un chapitre par application'],
  ['Savoir ce qui manque et ce qui vient après', 'RJSF-ST-01', 'Chapitres 3 à 6'],
];

/** Les textes de travail du dépôt : utiles aux développeurs, hors documentation officielle. */
const REFERENCES_DEPOT = [
  ['README.md', 'Porte d’entrée du dépôt', 'À jour', 'RJSF-DA-01'],
  ['CLAUDE.md', 'Règles de développement', 'À jour', 'RJSF-MD-01'],
  ['CHANGELOG.md', 'Journal des livraisons', 'À jour', ''],
  ['docs/ARCHITECTURE.md', 'Vue technique du dépôt', 'À jour', 'RJSF-DA-01'],
  ['docs/VERSION-3.0.md', 'Ce que contient la version 3.0', 'À jour', 'RJSF-ST-01'],
  ['docs/REGISTRE-DECISIONS-ARCHITECTURE.md', 'Décisions d’architecture', 'À jour', 'RJSF-ST-01'],
  ['docs/socle/MULTI-CHUB.md', 'Mode d’emploi de plusieurs CHUB', 'À jour', 'RJSF-DA-02'],
  ['docs/socle/README.md', 'Bible du socle, tomes 0 à 11', 'Détail technique', 'RJSF-MR-01, RJSF-MR-04'],
  ['docs/socle/CHIFFRES-DE-LA-BIBLE.md', 'Chiffres comparés au code', 'Généré', 'RJSF-RP-01'],
  ['docs/socle/CHAMPS-DES-DEMANDES.md', 'Champs envoyés et reçus par demande', 'Généré', 'RJSF-MR-04'],
  ['docs/socle/MOTEUR-M-EXT.md', 'Transmission du moteur du site', 'Détail technique', 'RJSF-MR-01'],
  ['docs/socle/MANUEL-TECHNIQUE-MOTEUR.md', 'Mécanisme des calculs', 'Détail technique', 'RJSF-MR-01'],
  ['docs/socle/MOTEUR-NOMS-ANGLAIS.md', 'Anciens et nouveaux noms du moteur', 'Correspondance', 'RJSF-MR-01'],
  ['docs/socle/APPLICATIONS-ET-SERVICES.md', 'Appels signés entre applications et services', 'À jour', 'RJSF-MD-01'],
  ['docs/socle/rjsf-texte-management.md', 'Textes du site', 'À jour', 'RJSF-MD-01'],
  ['docs/socle/integrite-des-commandes.md', 'Intégrité des commandes', 'Détail technique', 'RJSF-MR-01'],
  ['docs/APPLICATIONS.md', 'Ajouter une application', 'À jour', 'RJSF-MD-01'],
  ['docs/PROCEDURES.md', 'Procédures de calcul en base', 'À jour', 'RJSF-MR-01'],
  ['docs/FORECAST-SQL.md', 'Contrôler les données à la source', 'À jour', 'RJSF-ME-02'],
  ['docs/DEPLOIEMENT.md', 'Mise en ligne, toutes les variables', 'Détail technique', 'RJSF-ME-01'],
  ['docs/SAUVEGARDE-ET-RETOUR-ARRIERE.md', 'Sauvegarder et restaurer', 'Détail technique', 'RJSF-ME-01'],
  ['docs/developpement/DEV-01-GUIDE-DEVELOPPEUR-SOCLE-ET-APPLICATIONS.md', 'Guide du développeur', 'Détail technique', 'RJSF-MD-01'],
  ['docs/parametrage/PAR-01-GUIDE-PARAMETRAGE-PLATEFORME.md', 'Guide de paramétrage', 'Détail technique', 'RJSF-MD-01'],
  ['docs/exploitation/EXP-01-GUIDE-EXPLOITATION-ET-MAINTENANCE.md', 'Guide d’exploitation', 'Détail technique', 'RJSF-ME-02'],
  ['base-de-donnees/README.md', 'Installation de la base', 'À jour', 'RJSF-ME-01'],
  ['docs/MON-PROJET-DE-VIE.md', 'Navigation et budget récurrent', 'Détail technique', 'RJSF-MA-01'],
  ['docs/COMPTABILITE-PROJET-DE-VIE.md', 'Comptabilité du projet de vie', 'Détail technique', 'RJSF-MA-01'],
  ['docs/FINANCEMENT-PROJETS.md', 'Financement des projets', 'Détail technique', 'RJSF-MA-01'],
  ['docs/applications/budget-famille.md', 'Dossier de Budget Famille', 'Détail technique', 'RJSF-MA-01'],
  ['docs/sections/README.md', 'Plan des espaces par section', 'À jour', 'RJSF-MA-01'],
  ['docs/archives/', 'Tout l’historique : études, dossiers de départ, relevés, notes des versions 1.x', 'Historique', ''],
  ['docs/archives/releves/', 'Mesures jointes aux livraisons', 'Historique', ''],
  ['docs/archives/versions/', 'Notes des versions 1.0 à 1.3', 'Historique', ''],
  ['docs/archives/reference/', 'Dossiers de départ de novembre 2026', 'Historique', ''],
];

function classeurDeReperage(manifeste) {
  const pdf = new Map(manifeste.manuels.map((m) => [m.reference, m]));
  const lienDoc = (ref) => ({ t: ref, lien: ref === 'RJSF-RP-01' ? OBJETS : pdf.get(ref).pdf });
  const { regles } = lireJson(join(SOURCES, 'correspondance-v3.json'));
  const { fichiers } = lireJson(join(SOURCES, 'anciens-documents.json'));
  const remplacant = (f) => (f.endsWith('.xlsx') ? (/CARTOGRAPHIE-DOCUMENTATION|AUDIT|PILOTAGE|PROGRAMME|OUTILS/.test(f) ? null : 'RJSF-RP-01') : regles.find((r) => f.includes(r.contient))?.document);
  const nombre = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  const manquants = REFERENCES_DEPOT.filter(([f]) => !existsSync(join(RACINE, f))).map(([f]) => f);
  if (manquants.length) throw new Error(`Références du dépôt introuvables : ${manquants.join(', ')}.`);
  return [
    {
      nom: 'Documents', titre: 'Documentation officielle V3 — RJS Forecast',
      note: `Plateforme ${PLATEFORME} · ${nombre(CORPUS.length, 'document')} et 2 classeurs · version finale du ${DATE_CORPUS} · cliquer sur un titre pour ouvrir le document`,
      colonnes: [['Référence', 14], ['Titre', 38], ['Regroupement', 18], ['Genre', 22], ['Ce qu’on y trouve', 62], ['Pour qui', 30], ['Version', 9], ['Date', 18], ['Pages', 8], ['État', 12], ['Remplace', 40]],
      lignes: [
        ...CORPUS.map((d) => [d.reference, { t: d.titre, lien: `${d.dossier}/${d.fichier}.pdf` }, d.theme, d.genre, brut(d.resume), d.lecteurs, VERSION_CORPUS, DATE_CORPUS, pdf.get(d.reference).pages, 'Final',
          d.remplace.length ? d.remplace.join(', ') : ({ 'RJSF-DA-02': 'Nouveau sujet ; l’ancien RJSF-DA-02 (jambe 2) est repris dans RJSF-DA-01', 'RJSF-MR-04': 'Nouveau' })[d.reference] ?? 'L’édition précédente du même manuel']),
        ['RJSF-RP-01', { t: 'Répertoire des objets', lien: OBJETS }, '8. Répertoires', 'Classeur', 'Toutes les listes : tables, champs, fonctions, réglages, formules, états, demandes, erreurs, commandes, variables, numéros 2IAM.', 'Tout le monde, pour chercher', VERSION_CORPUS, DATE_CORPUS, null, 'Final', 'Six classeurs de cartographie'],
        ['Repérage', 'Ce classeur', '8. Répertoires', 'Classeur', 'La liste des documents, par où commencer, les chapitres et ce que chaque document remplace.', 'Tout le monde', VERSION_CORPUS, DATE_CORPUS, null, 'Final', 'La cartographie de la documentation'],
      ],
    },
    {
      nom: 'Par où commencer', titre: 'Par où commencer', note: 'Partir du besoin, ouvrir le bon document au bon chapitre',
      colonnes: [['Je veux…', 48], ['Document', 16], ['Titre', 36], ['Où regarder', 60]],
      lignes: BESOINS.map(([besoin, ref, ou]) => [besoin, lienDoc(ref), CORPUS.find((d) => d.reference === ref)?.titre ?? 'Répertoire des objets', ou]),
    },
    {
      nom: 'Chapitres', titre: 'Tous les chapitres', note: 'Filtrer par document, ou chercher un mot',
      colonnes: [['Document', 14], ['Titre du document', 34], ['Chapitre', 11], ['Titre du chapitre', 46], ['En bref', 90]],
      lignes: CORPUS.flatMap((d) => chapitresDe(d.cle).map((c) => [d.reference, d.titre, String(c.rang), c.titre, c.chapeau])),
    },
    {
      nom: 'Ancien vers nouveau', titre: 'Où est passé chaque ancien document', note: `${fichiers.length} fichiers retirés le ${DATE_CORPUS}. Leur contenu reste dans l’historique Git (commit ceb03b9)`,
      colonnes: [['Ancien fichier', 74], ['Remplacé par', 16], ['Titre', 36], ['Ancien dossier', 74]],
      lignes: fichiers.map((f) => {
        const ref = remplacant(f);
        return [basename(f), ref ? lienDoc(ref) : 'Repérage', ref ? (CORPUS.find((d) => d.reference === ref)?.titre ?? 'Répertoire des objets') : 'Ce classeur', f.slice(5, f.length - basename(f).length - 1)];
      }),
    },
    {
      nom: 'Textes du dépôt', titre: 'Les textes de travail du dépôt', note: 'Ils restent dans le code, pour les développeurs. En cas d’écart, le document officiel indiqué fait foi',
      colonnes: [['Fichier', 68], ['À quoi il sert', 46], ['État', 18], ['Document officiel', 26]],
      lignes: REFERENCES_DEPOT.map(([f, role, etat, ref]) => [f, role, etat, ref]),
    },
    {
      nom: 'Écarts traités', titre: 'Ce que la V3 a remis d’accord', note: 'Repris de RJSF-ST-01, chapitre 7',
      colonnes: [['Qui a suivi l’autre', 34], ['Avant', 62], ['Maintenant', 62]],
      lignes: tableauxDe('st-01-methode-et-trajectoire/07-ce-que-la-v3-a-aligne.md'),
    },
    {
      nom: 'Limites et décisions', titre: 'Ce qui reste imparfait, et ce qui reste à décider', note: 'Repris de RJSF-ST-01, chapitres 3, 4 et 6',
      colonnes: [['Sujet', 32], ['Point', 70], ['Conséquence, état ou recommandation', 70]],
      lignes: [
        ...tableauxDe('st-01-methode-et-trajectoire/03-ce-que-la-v3-ne-contient-pas.md').filter((l) => !l[0]).map((l) => ['Annoncé, pas construit', ...l.slice(1)]),
        ...tableauxDe('st-01-methode-et-trajectoire/04-les-limites-connues.md').map((l) => [`Limite · ${l[0]}`, ...l.slice(1)]),
        ...tableauxDe('st-01-methode-et-trajectoire/06-les-decisions-a-prendre.md').filter((l) => !l[0]).map((l) => ['Décision à prendre', ...l.slice(1)]),
      ],
    },
  ];
}

function lisezMoi(manifeste) {
  const pages = new Map(manifeste.manuels.map((m) => [m.reference, m.pages]));
  return `# Documentation officielle V3

${CORPUS.length} documents et 2 classeurs décrivent la plateforme RJS Forecast ${PLATEFORME}, telle qu'elle est dans le code au ${DATE_CORPUS}.

**Pour s'y repérer : [\`${REPERAGE}\`](${REPERAGE}).** Il donne la liste, les chapitres, par où commencer selon le besoin et ce que chaque document remplace.

| Référence | Document | Pages | Ce qu'on y trouve |
|---|---|---:|---|
${CORPUS.map((d) => `| ${d.reference} | [${d.titre}](${d.dossier}/${d.fichier}.pdf) | ${pages.get(d.reference)} | ${d.resume} |`).join('\n')}
| RJSF-RP-01 | [Répertoire des objets](${OBJETS}) | | Toutes les listes : tables, champs, fonctions, réglages, formules, demandes, commandes, variables. |

## Tenir la documentation à jour

1. Corriger le chapitre dans \`99_Sources/<document>/\`.
2. \`npm run docs:officielle:construire\` refait les PDF et refuse tout défaut de mise en page.
3. \`npm run docs:officielle:repertoire\` refait le fichier de repérage et ce texte. Avec \`-- --base <base d'essai>\`, il refait aussi le répertoire des objets.
4. \`npm run docs:officielle:verifier\` contrôle le tout ; GitHub le lance à chaque livraison.

La liste des documents n'est écrite qu'une fois, dans \`99_Sources/outils/corpus.mjs\`. Aucun autre PDF n'est admis dans ce dossier.

_Fichier généré par \`npm run docs:officielle:repertoire\`._
`;
}

// ---------------------------------------------------------------------------------------------- Le répertoire des objets

const SCHEMAS = { public: 'Moteur du site et services', Financement: 'Moteur de Financement', Program: 'Jambe 2, programme', Operations: 'Jambe 2, exploitation', '2IAM': 'Moteur 2IAM' };
const enTexte = (v) => (v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v));

/** Le fichier SQL qui crée chaque objet, et la ligne de commentaire qui le précède. */
function originesSql(fichiers) {
  const ou = new Map();
  for (const f of fichiers.filter((x) => /\.(sql|mjs)$/.test(x) && /base-de-donnees|_moteur|shared\//.test(x) && !/test/.test(x))) {
    const lignes = readFileSync(join(RACINE, f), 'utf8').split('\n');
    lignes.forEach((l, i) => {
      const m = l.match(/CREATE (?:OR REPLACE )?(?:FUNCTION|PROCEDURE|TABLE(?: IF NOT EXISTS)?|VIEW)\s+(?:(?:"[^"]+"|\$\{[^}]+\}|:\w+)\.)?"?([A-Za-z0-9_]+)"?/i);
      if (!m || ou.has(m[1])) return;
      const notes = [];
      for (let k = i - 1; k >= 0 && /^\s*--/.test(lignes[k]); k -= 1) notes.unshift(lignes[k].replace(/^\s*--+\s?/, ''));
      ou.set(m[1], { fichier: f, note: notes.join(' ').replace(/[─═=-]{4,}/g, '').trim().slice(0, 400) });
    });
  }
  return ou;
}

const organeDe = (fichier = '') => (/^m_moteur/.test(fichier) ? 'Moteur du site' : /^f_moteur/.test(fichier) ? 'Moteur de Financement' : /^2m_moteur/.test(fichier) ? 'Moteur 2IAM' : /installation\/(programme|exp|ops|forge)/.test(fichier) ? 'Jambe 2' : fichier ? 'Services et sections' : '');

/** Les commandes npm, avec la première phrase du commentaire en tête de leur script. */
function commandes() {
  const base = {
    installer: 'Installe une base vide : schéma, garanties, objets', 'installer-chub': 'Installe les CHUB supplémentaires et leur Financement', 'installer-jambe2': 'Installe les schémas de la jambe 2',
    'installer-2iam': 'Installe le schéma du moteur 2IAM', 'installer-financement': 'Installe le schéma du moteur de Financement', 'verifier-jambe2': 'Vérifie les schémas de la jambe 2',
    'detacher-financement-jambe2': 'Retire l’ancien Financement de la jambe 2', 'mettre-a-jour': 'Site arrêté : base neuve, rechargement vérifié, échange', 'renommer-moteur': 'Passe sur place les anciens noms français du moteur à l’anglais',
    sauvegarder: 'Sauvegarde la base', copier: 'Copie la base sous un autre nom', eprouver: 'Restaure la dernière sauvegarde dans une base jetable', verifier: 'Vérifie version, tables, garanties et liens',
    preparer: 'Prépare les calculs à l’avance', nettoyer: 'Efface les anciens relevés et reçus', entretenir: 'Entretient les tables qui grossissent',
  };
  return Object.entries(lireJson(join(RACINE, 'package.json')).scripts).map(([nom, commande]) => {
    const mot = commande.match(/base\.mjs ([a-z0-9-]+)/)?.[1];
    const fichier = commande.match(/node ([\w./-]+\.mjs)/)?.[1];
    let role = base[mot] ?? '';
    if (!role && fichier && existsSync(join(RACINE, fichier))) {
      const tete = readFileSync(join(RACINE, fichier), 'utf8').split('\n').filter((l) => !l.startsWith('#!'));
      const notes = []; for (const l of tete) { if (!/^\s*(\/\/|\/?\*)/.test(l)) break; notes.push(l.replace(/^\s*(\/\/|\/?\*+\/?)\s?/, '')); }
      role = notes.join(' ').trim().split(/(?<=[^A-Z\d]\.)\s|\s:\s*$/)[0].slice(0, 260);
    }
    return [`npm run ${nom}`, role || 'Enchaîne d’autres commandes', commande];
  });
}

/** Les variables d'environnement lues par le code, hors essais, et le rôle donné par RJSF-ME-01 quand il existe. */
function variables(fichiers) {
  const lues = new Map();
  for (const f of fichiers.filter((x) => /\.(mjs|sh|yml|yaml)$|Dockerfile/.test(x) && !/^(api\/test|e2e|docs|web\/)/.test(x))) {
    for (const [, nom] of readFileSync(join(RACINE, f), 'utf8').matchAll(/\b(?:process\.env\.|env\.|\$\{?|process\.env\[')((?:SOCLE|J1|J2|M2IAM|MFIN|RJS|OPS|PG)_[A-Z0-9_]+)\b/g)) {
      if (!lues.has(nom)) lues.set(nom, new Set());
      lues.get(nom).add(f);
    }
  }
  const connus = new Map();
  for (const [chemin, colNom] of [['docs/DEPLOIEMENT.md', 1], ['README.md', 1]]) {
    for (const l of readFileSync(join(RACINE, chemin), 'utf8').split('\n').filter((x) => /^\| `[A-Z]/.test(x))) {
      const cellules = l.split(/(?<!\\)\|/).slice(1, -1).map(brut);
      for (const nom of cellules[colNom - 1].match(/[A-Z][A-Z0-9_]{4,}/g) ?? []) if (!connus.has(nom)) connus.set(nom, ['', cellules.slice(1).join(' · ')]);
    }
  }
  for (const f of ['A-variables.md', '03-regler.md']) {
    for (const [, ...c] of tableauxDe(`me-01-installation-deploiement/${f}`)) {
      const i = c.findIndex((x) => /^[A-Z][A-Z0-9_]{4,}/.test(x));
      if (i >= 0) {
        const noms = c[i].match(/[A-Z][A-Z0-9_]{4,}/g);
        const defauts = c.length > i + 2 ? c[i + 1].split(', ') : [];
        noms.forEach((nom, k) => connus.set(nom, c.length > i + 2 ? [defauts.length === noms.length ? defauts[k] : c[i + 1], c.slice(i + 2).join(' · ')] : ['', c.slice(i + 1).join(' · ')]));
      }
    }
  }
  // Les variables d'expert, absentes des manuels, sont expliquées dans un seul fichier.
  for (const [nom, explication] of Object.entries(lireJson(join(SOURCES, 'variables-expert.json')))) if (!connus.get(nom)?.[1]) connus.set(nom, explication);
  return [...lues].sort(([a], [b]) => (a < b ? -1 : 1)).map(([nom, ou]) => [nom, connus.get(nom)?.[0] ?? '', connus.get(nom)?.[1] ?? '', [...ou].slice(0, 4).join('\n') + (ou.size > 4 ? `\n… et ${ou.size - 4} autres` : '')]);
}

async function repertoireDesObjets(adresse) {
  const importer = (chemin) => import(join(RACINE, chemin));
  const fichiers = suivis().filter((f) => existsSync(join(RACINE, f)));
  const { createSocle } = await importer('m_moteur/api/m_index.mjs');
  const { SOCLE_MODULES } = await importer('api/src/modules/index.mjs');
  const { CHUB_CATALOGUE } = await importer('api/src/produit/chub-catalogue.mjs');
  const { CHAMPS_PRODUIT } = await importer('api/src/produit/champs.mjs');
  const { ERROR_HTTP } = await importer('m_moteur/api/m_errors.mjs');
  const { M_ENGINE_ORGANS } = await importer('m_moteur/api/m_engine_manifest.mjs');
  const { DEMANDES_AUTONOMES_FINANCEMENT } = await importer('shared/moteurs-autonomes/adaptateur-financement.mjs');
  const financement = await importer('f_moteur/shared/f_manifest.mjs');
  const deuxIam = await importer('2m_moteur/shared/2m_manifest.mjs');
  const socle = await createSocle({ modules: SOCLE_MODULES, sansBase: true });
  const definitions = new Map(socle.parameters.defs);
  const dictionnaire = new Map();
  for (const chemin of ['api/src/modules/programme/champs.mjs', 'api/src/modules/exp/champs.mjs', 'api/src/modules/exp/champs-p3.mjs']) {
    for (const table of Object.values(await importer(chemin))) for (const [cle, c] of Object.entries(table ?? {})) if (c?.nom) dictionnaire.set(cle, c.nom);
  }
  for (const [cle, c] of Object.entries(CHAMPS_PRODUIT)) if (c?.nom) dictionnaire.set(cle, c.nom);
  await socle.close();

  const client = new pg.Client({ connectionString: adresse });
  await client.connect();
  const lire = async (texte) => (await client.query(texte)).rows;
  const schemas = Object.keys(SCHEMAS);
  const liste = schemas.map((s) => `'${s}'`).join(',');
  try {
    // Les tables et les vues des cinq schémas, avec leur clé primaire et leur nombre de colonnes.
    const tables = await lire(`SELECT n.nspname AS schema, c.relname AS nom, CASE c.relkind WHEN 'r' THEN 'Table' ELSE 'Vue' END AS sorte,
      (SELECT count(*)::int FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped) AS colonnes,
      (SELECT string_agg(a.attname, ', ' ORDER BY array_position(i.indkey::int2[], a.attnum)) FROM pg_index i JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY (i.indkey) WHERE i.indrelid = c.oid AND i.indisprimary) AS cle,
      (SELECT count(*)::int FROM pg_constraint k WHERE k.conrelid = c.oid AND k.contype = 'f') AS liens
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname IN (${liste}) AND c.relkind IN ('r', 'v') ORDER BY 1, 3, 2`);
    // Les colonnes, dans l'ordre de leur table.
    const colonnes = await lire(`SELECT n.nspname AS schema, c.relname AS nom, a.attnum::int AS rang, a.attname AS champ, format_type(a.atttypid, a.atttypmod) AS type,
      CASE WHEN a.attnotnull THEN 'oui' ELSE '' END AS obligatoire
      FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname IN (${liste}) AND c.relkind IN ('r', 'v') AND a.attnum > 0 AND NOT a.attisdropped ORDER BY 1, 2, 3`);
    // Les fonctions et procédures, avec leurs arguments.
    const fonctions = await lire(`SELECT n.nspname AS schema, p.proname AS nom, CASE p.prokind WHEN 'p' THEN 'Procédure' ELSE 'Fonction' END AS sorte,
      pg_get_function_identity_arguments(p.oid) AS arguments, pg_get_function_result(p.oid) AS retour
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname IN (${liste}) ORDER BY 1, 2`);
    const collections = new Map([...await lire('SELECT table_name, collection, section FROM "M_tables"'), ...await lire('SELECT table_name, collection, section FROM "Program"."M_tables"')].map((t) => [t.table_name, t]));
    const reglagesSite = await lire('SELECT cle, type, portee, origine FROM "M_settings" ORDER BY cle');
    const reglagesJ2 = await lire('SELECT p.cle, p.type, p.portee, p.origine FROM "Program"."M_settings" p WHERE NOT EXISTS (SELECT 1 FROM "M_settings" m WHERE m.cle = p.cle) ORDER BY p.cle');
    const reglagesF = await lire('SELECT key, type, default_value, label, purpose FROM "Financement"."F_settings" ORDER BY key');
    const reglages2m = await lire('SELECT key, type, default_value, label, purpose FROM "2IAM"."2M_reglages" ORDER BY key');
    const formules = await lire('SELECT cle, formule, sorte, decimales FROM "M_formulas" ORDER BY cle');
    const formulesF = await lire('SELECT key, expression, unit, label, purpose, decimals FROM "Financement"."F_formulas" ORDER BY key');
    const formules2m = await lire('SELECT key, expression, label, purpose FROM "2IAM"."2M_formules" ORDER BY key');
    const etats = [...await lire('SELECT entite, "table", champ, code, libelle, initial, terminal FROM "M_states" ORDER BY 1, 2, 3, ordre'),
      ...await lire('SELECT p.entite, p."table", p.champ, p.code, p.libelle, p.initial, p.terminal FROM "Program"."M_states" p WHERE NOT EXISTS (SELECT 1 FROM "M_states" m WHERE m."table" = p."table" AND m.champ = p.champ AND m.code = p.code) ORDER BY 1, 2, 3, p.ordre')];
    const etatsF = await lire('SELECT list, code, label, initial, terminal FROM "Financement"."F_states" ORDER BY list, position');
    const passages = [...await lire('SELECT "table", champ, depuis, vers, condition FROM "M_transitions" ORDER BY 1, 2, 3, 4'),
      ...await lire('SELECT p."table", p.champ, p.depuis, p.vers, p.condition FROM "Program"."M_transitions" p WHERE NOT EXISTS (SELECT 1 FROM "M_transitions" m WHERE m."table" = p."table" AND m.champ = p.champ AND m.depuis = p.depuis AND m.vers = p.vers) ORDER BY 1, 2, 3, 4')];
    const passagesF = await lire('SELECT list, from_code, to_code FROM "Financement"."F_transitions" ORDER BY 1, 2, 3');
    const lectures = [...(await lire('SELECT nom, procedure, parametres FROM "M_readings" ORDER BY nom')).map((l) => ['Site', l.nom, l.procedure, l.parametres]),
      ...(await lire('SELECT p.nom, p.procedure, p.parametres FROM "Program"."M_readings" p WHERE NOT EXISTS (SELECT 1 FROM "M_readings" m WHERE m.nom = p.nom) ORDER BY p.nom')).map((l) => ['Jambe 2', l.nom, l.procedure, l.parametres])];

    const origines = originesSql(fichiers);
    const catalogueF = financement.f_assembleCatalog();
    const catalogue2m = deuxIam._2m_assembleCatalog();
    const usine = (cle, enBase) => { const d = definitions.get(cle); return enTexte(d ? d.default : enBase); };
    const nomChamp = (champ) => dictionnaire.get(champ.replace(/_([a-z])/g, (_, l) => l.toUpperCase())) ?? '';

    const extensions = new Map();
    for (const f of fichiers.filter((x) => /\.(mjs|sql)$/.test(x) && !/test|^docs|^scripts/.test(x))) {
      for (const [nom] of readFileSync(join(RACINE, f), 'utf8').matchAll(/\bM_EXT_(?:[012]_[a-z_0-9]+|[CGHTL]_[A-Za-z0-9]+|sql)\b/g)) if (!extensions.has(nom)) extensions.set(nom, f);
    }
    const pieces = [
      ...M_ENGINE_ORGANS.map((o) => ['Moteur du site', 'Organe', o.code, o.nom, o.dossier]),
      ...[...extensions].sort().map(([nom, f]) => ['Moteur du site', /^M_EXT_[012]_/.test(nom) ? 'Piston SQL' : nom === 'M_EXT_sql' ? 'Passage SQL' : 'Extension JavaScript', nom, '', f]),
      ...[['Moteur de Financement', financement.F_ENGINE_ORGANS, catalogueF], ['Moteur 2IAM', deuxIam._2M_ENGINE_ORGANS, catalogue2m]].flatMap(([moteur, organes, cat]) => [
        ...organes.map((o) => [moteur, 'Organe', o.code, `${o.label?.fr ?? o.label} : ${o.purpose?.fr ?? o.purpose ?? ''}`, '']),
        ...cat.pistons.map((p) => [moteur, 'Piston SQL', p.name, `Étage ${p.stage}`, p.organ]),
        ...Object.entries(cat.sockets).map(([nom, p]) => [moteur, 'Prise', nom, p.mode ?? '', p.organ]),
        ...Object.entries(cat.guards).map(([nom, p]) => [moteur, 'Garde', nom, p.label?.fr ?? '', p.organ]),
        ...Object.entries(cat.hooks).map(([nom, p]) => [moteur, 'Suite', nom, p.label?.fr ?? '', p.organ]),
        ...Object.entries(cat.levers).map(([nom, p]) => [moteur, 'Levier', nom, `${p.label?.fr ?? ''} (${p.method} ${p.path})`, p.organ]),
        ...Object.entries(cat.readings).map(([nom, p]) => [moteur, 'Lecture', nom, `Servie par ${p.piston}`, p.organ]),
      ]),
    ];
    const numeros = [['forecast-bpm', 'Mon projet de vie', '2iam-mapping-bpm.lock.json', 'mon-projet-de-vie.manuel-2iam.json'], ['forecast-forge', 'Forge', '2iam-mapping.lock.json', 'forge.manuel-2iam.json']].flatMap(([, nom, verrou, manuel]) => {
      const { elements: gestes, ecrans } = lireJson(join(RACINE, 'api/data/2iam', manuel));
      const elements = new Map([...ecrans.map((e) => ({ ...e, titre: `Écran « ${e.titre} »` })), ...gestes].map((e) => [e.seqCode, e]));
      const deviner = (id) => { const m = id.match(/AND([A-Z]+)_(.+)$/); return m ? `${{ BACK: 'Côté serveur', NAV: 'Navigation', ZONE: 'Zone' }[m[1]] ?? 'Élément'} : ${m[2].replaceAll('_', ' ').toLowerCase()}` : ''; };
      return lireJson(join(RACINE, 'api/data/2iam', verrou)).entries.filter((e) => e.seqCode > 0).map((e) => {
        const x = elements.get(e.seqCode) ?? {};
        return [e.id2iam, nom, e.seqCode, x.titre ?? x.libelle ?? deviner(e.id2iam), x.chubDemande ?? '', e.fichierSource ?? ''];
      });
    });
    const protections = (d) => [d.publique && 'publique', d.idempotence && 'ne compte qu’une fois', d.revision && 'révision', d.exigeUtilisateur && 'profil exigé'].filter(Boolean).join(', ');
    const demandes = [
      ...CHUB_CATALOGUE.map((d) => [d.demande, d.acteur, d.methode, d.route, d.effet, d.transport, protections(d)]),
      ...Object.entries(DEMANDES_AUTONOMES_FINANCEMENT).filter(([n]) => !CHUB_CATALOGUE.some((d) => d.demande === n)).map(([n, d]) => [n, 'moteur de Financement autonome', '', '', d.effet, 'json', d.publique ? 'publique' : '']),
    ];
    const oui = (v) => (v ? 'oui' : '');

    const feuilles = [
      {
        nom: 'Tables', titre: 'Tables et vues', note: 'Les cinq schémas d’une base neuve', colonnes: [['Nom', 40], ['Sorte', 9], ['Schéma', 14], ['Domaine', 28], ['Collection', 28], ['Section', 10], ['Colonnes', 10], ['Clé primaire', 34], ['Liens', 8], ['Rôle', 60]],
        lignes: tables.map((t) => [t.nom, t.sorte, t.schema, /^(M|F|2M)_/.test(t.nom) ? { M: 'Moteur du site', F: 'Moteur de Financement', '2M': 'Moteur 2IAM' }[t.nom.split('_')[0]] : SCHEMAS[t.schema], collections.get(t.nom)?.collection, collections.get(t.nom)?.section, t.colonnes, t.cle, t.liens, origines.get(t.nom)?.note]),
      },
      {
        nom: 'Champs', titre: 'Champs des tables et des vues', note: 'Le nom affiché vient du dictionnaire du site ; vide pour un champ technique', colonnes: [['Table', 40], ['Schéma', 14], ['Rang', 7], ['Champ', 34], ['Type', 26], ['Obligatoire', 12], ['Nom affiché', 60]],
        lignes: colonnes.map((c) => [c.nom, c.schema, c.rang, c.champ, c.type, c.obligatoire, nomChamp(c.champ)]),
      },
      {
        nom: 'Fonctions', titre: 'Fonctions et procédures', note: 'Le fichier manque quand la pièce est fabriquée par l’installation à partir d’une déclaration', colonnes: [['Nom', 46], ['Sorte', 11], ['Schéma', 14], ['Appartient à', 24], ['Arguments', 50], ['Rend', 40], ['Fichier', 60], ['Rôle', 70]],
        lignes: fonctions.map((f) => { const o = origines.get(f.nom); return [f.nom, f.sorte, f.schema, organeDe(o?.fichier) || ({ M: 'Moteur du site', F: 'Moteur de Financement', '2M': 'Moteur 2IAM' }[f.nom.split('_')[0]] ?? 'Services et sections'), f.arguments, f.retour, o?.fichier ?? 'fabriquée à l’installation', o?.note]; }),
      },
      { nom: 'Pièces des moteurs', titre: 'Organes, pistons, prises et leviers des trois moteurs', colonnes: [['Moteur', 24], ['Sorte', 20], ['Nom', 40], ['Rôle', 80], ['Organe ou fichier', 54]], lignes: pieces },
      {
        nom: 'Réglages', titre: 'Réglages et valeurs d’usine', note: 'Portée : pour tout le site, ou propre à un profil', colonnes: [['Clé', 48], ['Moteur', 16], ['Nom', 48], ['Type', 12], ['Portée', 10], ['Valeur d’usine', 44], ['Module', 20], ['À quoi il sert', 80]],
        lignes: [
          ...reglagesSite.map((r) => { const d = definitions.get(r.cle); return [r.cle, 'Site', d?.label, r.type, r.portee, usine(r.cle, r.origine), d?.module, d?.description]; }),
          ...reglagesJ2.map((r) => [r.cle, 'Jambe 2', definitions.get(r.cle)?.label, r.type, r.portee, enTexte(r.origine), r.cle.split('.')[0], '']),
          ...reglagesF.map((r) => [r.key, 'Financement', enTexte(r.label), r.type, 'global', enTexte(r.default_value), 'f_moteur', enTexte(r.purpose)]),
          ...reglages2m.map((r) => [r.key, '2IAM', enTexte(r.label), r.type, 'global', enTexte(r.default_value), '2m_moteur', enTexte(r.purpose)]),
        ],
      },
      {
        nom: 'Formules', titre: 'Formules', note: 'La règle d’origine, modifiable dans Réglages', colonnes: [['Clé', 48], ['Moteur', 14], ['Nom', 54], ['Formule', 80], ['Sorte', 14], ['Décimales', 10], ['Explication', 80]],
        lignes: [
          ...formules.map((f) => { const d = definitions.get(`calcul.${f.cle}`) ?? definitions.get(f.cle); return [f.cle, 'Site', d?.label, f.formule, f.sorte, f.decimales, d?.description]; }),
          ...formulesF.map((f) => [f.key, 'Financement', enTexte(f.label), f.expression, f.unit, f.decimals, enTexte(f.purpose)]),
          ...formules2m.map((f) => [f.key, '2IAM', enTexte(f.label), f.expression, '', null, enTexte(f.purpose)]),
        ],
      },
      {
        nom: 'États', titre: 'États possibles', colonnes: [['Table ou liste', 36], ['Champ', 24], ['Code', 26], ['Nom affiché', 40], ['Au départ', 10], ['À la fin', 10], ['Moteur', 14]],
        lignes: [...etats.map((e) => [e.table, e.champ, e.code, e.libelle, oui(e.initial), oui(e.terminal), 'Site']), ...etatsF.map((e) => [e.list, '', e.code, enTexte(e.label), oui(e.initial), oui(e.terminal), 'Financement'])],
      },
      {
        nom: 'Passages', titre: 'Passages permis d’un état à l’autre', colonnes: [['Table ou liste', 36], ['Champ', 24], ['Depuis', 26], ['Vers', 26], ['Condition', 70], ['Moteur', 14]],
        lignes: [...passages.map((p) => [p.table, p.champ, p.depuis, p.vers, p.condition, 'Site']), ...passagesF.map((p) => [p.list, '', p.from_code, p.to_code, '', 'Financement'])],
      },
      { nom: 'Lectures', titre: 'Lectures nommées', note: 'Celles des moteurs de Financement et 2IAM sont dans la feuille Pièces des moteurs', colonnes: [['Où', 12], ['Lecture', 40], ['Procédure', 44], ['Ce qu’il faut lui donner', 70]], lignes: lectures },
      { nom: 'Demandes CHUB', titre: 'Demandes CHUB', note: `${CHUB_CATALOGUE.length} au catalogue, plus celles du moteur de Financement autonome`, colonnes: [['Demande', 58], ['Module', 26], ['Méthode', 10], ['Adresse', 70], ['Effet', 14], ['Transport', 14], ['Protections', 40]], lignes: demandes },
      { nom: 'Erreurs', titre: 'Codes d’erreur', colonnes: [['Code', 36], ['Réponse HTTP', 14]], lignes: Object.entries(ERROR_HTTP).map(([code, http]) => [code, http]) },
      { nom: 'Commandes', titre: 'Commandes', note: 'Jamais d’essai (test, e2e, seeds) dans le dossier du vrai site', colonnes: [['Commande', 44], ['À quoi elle sert', 90], ['Ce qu’elle lance', 70]], lignes: commandes() },
      { nom: 'Variables', titre: 'Variables d’environnement', note: 'Tirées du code. Sans explication : variable interne, posée par un lanceur ou propre à un outil', colonnes: [['Variable', 40], ['Par défaut', 26], ['À quoi elle sert', 80], ['Lue dans', 60]], lignes: variables(fichiers) },
      { nom: 'Numéros 2IAM', titre: 'Éléments d’écran numérotés', colonnes: [['Identifiant', 42], ['Application', 20], ['Numéro', 9], ['Élément', 60], ['Demande CHUB', 44], ['Fichier', 70]], lignes: numeros },
    ];
    const sommaire = {
      nom: 'Sommaire', titre: 'RJSF-RP-01 — Répertoire des objets', note: `Plateforme ${PLATEFORME} · version ${VERSION_CORPUS} du ${DATE_CORPUS} · tiré du code et d’une base neuve`,
      colonnes: [['Feuille', 26], ['Lignes', 10], ['Contenu', 70]], lignes: feuilles.map((f) => [{ t: f.nom, lien: `#'${f.nom}'!A1` }, f.lignes.length, f.titre]),
    };
    return [sommaire, ...feuilles];
  } finally {
    await client.end();
  }
}

// ---------------------------------------------------------------------------------------------- Lancement

const position = process.argv.indexOf('--base');
const adresse = position > 0 ? process.argv[position + 1] : '';
const manifeste = lireJson(join(SOURCES, 'manifeste-corpus.json'));
const reperage = classeurDeReperage(manifeste);
writeFileSync(join(DOCS, REPERAGE), classeurXlsx(reperage));
writeFileSync(join(DOCS, 'LISEZ-MOI.md'), lisezMoi(manifeste));
console.log(`✓ ${REPERAGE} (${reperage.map((f) => `${f.nom} ${f.lignes.length}`).join(', ')}) et LISEZ-MOI.md`);
if (adresse) {
  const objets = await repertoireDesObjets(adresse);
  mkdirSync(join(DOCS, '8_Repertoires'), { recursive: true });
  writeFileSync(join(DOCS, OBJETS), classeurXlsx(objets));
  console.log(`✓ ${OBJETS} (${objets.slice(1).map((f) => `${f.nom} ${f.lignes.length}`).join(', ')})`);
} else {
  console.log('  Répertoire des objets laissé tel quel : ajouter -- --base <base d’essai> pour le refaire.');
}
