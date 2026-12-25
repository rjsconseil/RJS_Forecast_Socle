// Plancher de couverture de tests de l'API (Axe 5) :
//  - mode standard (local) : exécute `node --test --experimental-test-coverage` sur toute la suite ;
//  - mode sharding CI      : `--shard k/n --lcov <fichier.lcov>` exécute un lot et écrit sa couverture LCOV ;
//  - mode fusion CI        : `--fusion <lot1.lcov> <lot2.lcov> ...` fusionne les lots et vérifie les planchers globaux.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { lancerEssais } from './essais-api.mjs';

export const FLOORS = Object.freeze({ lines: 90, branches: 84, functions: 88 });

/** Fusionne un ou plusieurs rapports LCOV (Node `--test-reporter=lcov`) en couverture globale exacte. */
export function fusionnerLcov(textes) {
  const fichiers = new Map();
  const obtenir = (sf) => {
    let f = fichiers.get(sf);
    if (!f) {
      f = { lignes: new Map(), fonctions: new Map(), branches: new Map() };
      fichiers.set(sf, f);
    }
    return f;
  };
  for (const texte of textes) {
    let courant = null;
    let fnListeParNom = new Map();
    let fnParLigneNom = new Map();
    let fndaVu = new Map();
    let brParLigne = new Map();
    for (const brute of texte.split(/\r?\n/)) {
      const ligne = brute.trim();
      if (!ligne) continue;
      if (ligne.startsWith('SF:')) {
        courant = obtenir(ligne.slice(3));
        fnListeParNom = new Map();
        fnParLigneNom = new Map();
        fndaVu = new Map();
        brParLigne = new Map();
      } else if (ligne === 'end_of_record') {
        courant = null;
      } else if (!courant) {
        continue;
      } else if (ligne.startsWith('DA:')) {
        const [no, hits] = ligne.slice(3).split(',');
        const n = Number(hits) || 0;
        courant.lignes.set(no, (courant.lignes.get(no) ?? 0) + n);
      } else if (ligne.startsWith('FN:')) {
        const sep = ligne.indexOf(',', 3);
        const no = ligne.slice(3, sep);
        const nom = ligne.slice(sep + 1);
        // Position locale sur la ligne (et non globale au fichier) : une fonction non compilée plus haut dans un lot ne décale pas les suivantes.
        const lnKey = `${no}:${nom}`;
        const occLigne = fnParLigneNom.get(lnKey) ?? 0;
        fnParLigneNom.set(lnKey, occLigne + 1);
        const cle = `${no}:${occLigne}:${nom}`;
        const liste = fnListeParNom.get(nom) ?? [];
        liste.push(cle);
        fnListeParNom.set(nom, liste);
        if (!courant.fonctions.has(cle)) courant.fonctions.set(cle, 0);
      } else if (ligne.startsWith('FNDA:')) {
        const sep = ligne.indexOf(',', 5);
        const hits = Number(ligne.slice(5, sep)) || 0;
        const nom = ligne.slice(sep + 1);
        const occ = fndaVu.get(nom) ?? 0;
        fndaVu.set(nom, occ + 1);
        const cle = fnListeParNom.get(nom)?.[occ] ?? `occ${occ}:${nom}`;
        courant.fonctions.set(cle, (courant.fonctions.get(cle) ?? 0) + hits);
      } else if (ligne.startsWith('BRDA:')) {
        // L'indice `bloc` de Node/V8 est séquentiel par processus (décalé si une fonction en amont n'est pas compilée dans un lot).
        // L'identité stable d'une branche est son rang sur sa ligne : `(no, rangSurLigne, branche)`.
        const [no, _bloc, branche, hits] = ligne.slice(5).split(',');
        const lbKey = `${no}:${branche}`;
        const occ = brParLigne.get(lbKey) ?? 0;
        brParLigne.set(lbKey, occ + 1);
        const cle = `${no}:${occ}:${branche}`;
        const n = hits === '-' ? 0 : (Number(hits) || 0);
        courant.branches.set(cle, (courant.branches.get(cle) ?? 0) + n);
      }
    }
  }
  const totaux = { lf: 0, lh: 0, fnf: 0, fnh: 0, brf: 0, brh: 0 };
  for (const f of fichiers.values()) {
    for (const h of f.lignes.values()) { totaux.lf++; if (h > 0) totaux.lh++; }
    for (const h of f.fonctions.values()) { totaux.fnf++; if (h > 0) totaux.fnh++; }
    for (const h of f.branches.values()) { totaux.brf++; if (h > 0) totaux.brh++; }
  }
  const pct = (h, t) => (t === 0 ? 100 : (h / t) * 100);
  return {
    files: fichiers.size,
    lines: pct(totaux.lh, totaux.lf),
    branches: pct(totaux.brh, totaux.brf),
    functions: pct(totaux.fnh, totaux.fnf),
    totaux,
  };
}

function verifierPlanchers(actual) {
  const failed = [];
  for (const [metric, floor] of Object.entries(FLOORS)) {
    const ok = actual[metric] >= floor;
    console.log(`${ok ? '✓' : '✗'} API ${metric} : ${actual[metric].toFixed(2)} % (plancher ${floor} %)`);
    if (!ok) failed.push(`${metric} (${actual[metric].toFixed(2)} % < ${floor} %)`);
  }
  if (failed.length) {
    console.error(`✗ Couverture API sous le plancher : ${failed.join(', ')}`);
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const idxFusion = args.indexOf('--fusion');
  const idxShard = args.indexOf('--shard');
  const idxLcov = args.indexOf('--lcov');

  if (idxFusion >= 0) {
    const chemins = args.slice(idxFusion + 1).filter((a) => !a.startsWith('--'));
    if (!chemins.length) {
      console.error('✗ Usage : node scripts/api-coverage-threshold.mjs --fusion <lot1.lcov> ...');
      process.exit(1);
    }
    const textes = chemins.map((c) => fs.readFileSync(c, 'utf8'));
    const actual = fusionnerLcov(textes);
    console.log(`Couverture API fusionnée (${chemins.length} lots, ${actual.files} fichiers) :`);
    verifierPlanchers(actual);
  } else if (idxShard >= 0) {
    const shard = args[idxShard + 1];
    const lcovPath = idxLcov >= 0 ? args[idxLcov + 1] : null;
    const res = await lancerEssais({ couverture: true, shard, lcovPath });
    process.exit(res.status ?? 1);
  } else {
    const res = await lancerEssais({ couverture: true });
    const output = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
    const summaryMatch = /all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/.exec(output);
    const tail = output.split('\n').slice(-25).join('\n');
    process.stdout.write(`${tail}\n`);
    // Tests en échec : leur nom et leur erreur, sinon la CI ne montre que la fin du rapport de couverture.
    const lignes = output.split('\n');
    const echecs = lignes.flatMap((l, i) => (/^\s*not ok /.test(l) && !/# SKIP|# TODO/.test(l) ? [lignes.slice(i, i + 25).join('\n')] : []));
    if (echecs.length) process.stdout.write(`\n✗ Tests en échec :\n${echecs.join('\n---\n')}\n`);

    if (res.status !== 0) process.exit(res.status ?? 1);
    if (!summaryMatch) {
      console.error('✗ Impossible de lire la ligne de couverture « all files » dans la sortie de node --test.');
      process.exit(1);
    }
    verifierPlanchers({
      lines: Number(summaryMatch[1]),
      branches: Number(summaryMatch[2]),
      functions: Number(summaryMatch[3]),
    });
  }
}
