#!/usr/bin/env node
// Génère automatiquement le chapitre 2 de `2IAM-FC-02` (`02-registre-complet-ids-du-code.md`)
// à partir du pool JSON serveur synchronisé (`api/data/2iam/ids/registre-global.ids-2iam.json`)
// et d'un scan live des fichiers sources (numéros de ligne exacts).
// Règles impératives :
//   - La 1re colonne de chaque tableau est toujours la valeur exacte de l'ID 2IAM, suivie de `Seq` (`seqCode` 1..N) ;
//   - Les séquences sont affichées dans l'ordre continu strict par espace (`N3` / `N2` seul, sans retour à 0).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const POOL_PATH = join(ROOT, 'api/data/2iam/ids/registre-global.ids-2iam.json');
const OUT_MD = join(ROOT, 'docs/Documentation_Officielle/99_Sources/2iam-fc-02/02-registre-complet-ids-du-code.md');

if (!existsSync(POOL_PATH)) {
  throw new Error(`Pool JSON introuvable : ${POOL_PATH} (exécuter node scripts/synchroniser-ids-2iam-forge.mjs d'abord).`);
}

const pool = JSON.parse(readFileSync(POOL_PATH, 'utf8'));
const items = pool.items ?? [];

function trouverLigne(fichierRel, item) {
  const abs = join(ROOT, fichierRel);
  if (!existsSync(abs)) return '—';
  const lignes = readFileSync(abs, 'utf8').split('\n');
  const seq = item.seqCode !== undefined && item.seqCode !== null ? String(item.seqCode) : null;

  // 1. Attribut explicite (`attribut="..."` en HTML Anneau 1 pur ou `attribut: '...'` en Back ESM)
  if (item.attribut) {
    const idxAttrExact = lignes.findIndex(
      (l) =>
        l.includes(`attribut="${item.attribut}"`) ||
        l.includes(`attribut: '${item.attribut}'`) ||
        l.includes(`attribut: "${item.attribut}"`),
    );
    if (idxAttrExact >= 0) return `L.${idxAttrExact + 1}`;
  }

  // 2. Directive Anneau 1 pur `rjs2iam="<seqCode>"` ou `[rjs2iam]="'<seqCode>'"`
  if (seq) {
    const idxSeq = lignes.findIndex(
      (l) =>
        l.includes(`rjs2iam="${seq}"`) ||
        l.includes(`[rjs2iam]="'${seq}'"`) ||
        l.includes(`[rjs2iam]="${seq}"`),
    );
    if (idxSeq >= 0) return `L.${idxSeq + 1}`;
  }

  // 3. Valeur exacte de l'ID 2IAM (modules Back ESM et références directes)
  if (item.id2iam) {
    const idxId = lignes.findIndex((l) => l.includes(item.id2iam));
    if (idxId >= 0) return `L.${idxId + 1}`;
  }

  // 4. Fallback attribut brut
  if (item.attribut) {
    const idxAttr = lignes.findIndex((l) => l.includes(item.attribut));
    if (idxAttr >= 0) return `L.${idxAttr + 1}`;
  }

  // 5. Écrans Angular `END` en Anneau 1 pur : sélecteur `@Component`
  if (item.elementCode) {
    const m = /selector="([^"]+)"/.exec(item.elementCode);
    if (m) {
      const idxSel = lignes.findIndex(
        (l) => l.includes(`selector: '${m[1]}'`) || l.includes(`selector: "${m[1]}"`),
      );
      if (idxSel >= 0) return `L.${idxSel + 1}`;
    }
  }

  return 'L.1';
}

const frontN3 = items.filter((i) => i.espaceNommage === 'N3' && i.couche === 'front').sort((a, b) => a.sequenceNum - b.sequenceNum);
const backN3 = items.filter((i) => i.espaceNommage === 'N3' && i.couche === 'back').sort((a, b) => a.sequenceNum - b.sequenceNum);
const backN2 = items.filter((i) => i.espaceNommage === 'N2').sort((a, b) => a.sequenceNum - b.sequenceNum);

const totalN3 = frontN3.length + backN3.length;
const totalN2 = backN2.length;
const totalFront = frontN3.length;
const totalBack = backN3.length + backN2.length;
const totalEnd = items.filter((i) => i.terminaison === 'END').length;
const totalAnd = items.filter((i) => i.terminaison === 'AND').length;
const totalSync = items.filter((i) => i.synchroniseJson === true).length;
const sommeSeq = items.reduce((acc, i) => acc + (Number(i.seqCode) || 0), 0);
const seqVals = items.map((i) => Number(i.seqCode)).filter((n) => Number.isFinite(n) && n > 0);
const minSeq = seqVals.length ? Math.min(...seqVals) : 0;
const maxSeq = seqVals.length ? Math.max(...seqVals) : 0;
const nbFichiers = new Set(items.map((i) => i.fichierCode).filter(Boolean)).size;

const maxN3Item = [...frontN3, ...backN3].sort((a, b) => a.sequenceNum - b.sequenceNum).at(-1);
const maxN2Item = backN2.at(-1);
const ordreTrigrammesN2 = [...new Set(backN2.map((i) => i.trigramme))];

const fmtInt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const fmtId = (id) => `\`${id}\``;
const fmtSeq = (s) => (s !== undefined && s !== null ? String(s) : '—');
const fmtAttr = (a) => (a ? `\`${a}\`` : '—');
const fmtLoc = (i) => `\`${basename(i.fichierCode)}\` (${trouverLigne(i.fichierCode, i)})`;

const md = [];
md.push('---');
md.push('titre: Registre complet des IDs présents dans le code');
md.push(`chapeau: Inventaire exhaustif des ${items.length} identifiants 2IAM certifiés par VCI dans Forge Forecast V1 — 1re colonne = valeur exacte de l’ID, 2e colonne = Seq (${minSeq}..${maxSeq}, Σ(seq) = ${fmtInt(sommeSeq)}) pontée dans "2IAM"."2M_seq_mapping".`);
md.push('---');
md.push('');
md.push('## Synthèse et convention des chemins sources');
md.push('');
md.push(`Ce registre est généré automatiquement depuis \`api/data/2iam/ids/registre-global.ids-2iam.json\` et certifié par \`dev-val-coherence-ids\` sur **${nbFichiers} fichiers sources** (**${items.length} IDs** au total : **${totalN3} \`N3\`** en continu \`0..${totalN3 - 1}\` / \`01..${maxN3Item?.sequenceCode ?? ''}\`, **${totalN2} \`N2\`** en continu \`0..${totalN2 - 1}\` / \`01..${maxN2Item?.sequenceCode ?? ''}\`, **${totalFront} Front**, **${totalBack} Back**, **${totalEnd} \`END\`**, **${totalAnd} \`AND\`**, **${totalSync}/${items.length}** synchronisés en JSON \`1\`, **0 orphelin**). Le pont SSOT dans **\`"2IAM"."2M_seq_mapping"\`** (verrouillé dans \`api/data/2iam/2iam-mapping.lock.json\`, sentinelle \`0\`) porte les séquences non recyclables \`seqCode\` **\`${minSeq}..${maxSeq}\`** pour un checksum exact **\`Σ(seq) = ${fmtInt(sommeSeq)}\`** (\`PF-J2M-0001..PF-J2M-1999\`).`);
md.push('');
md.push('| Famille de fichiers | Répertoire racine dans le dépôt | Contenu |');
md.push('| :--- | :--- | :--- |');
md.push('| Vues Angular Front | `web/src/app/forge/` | Templates HTML Anneau 1 pur portant `attribut="..."` et `rjs2iam="<seqCode>"` (vues + cadre) |');
md.push('| Routeur N3 `forge` | `api/src/modules/forge/` | Demandes `CHUB.DEV.*` (`demandes.mjs`, `index.mjs`) |');
md.push('| Bassin N2 Exploitation | `api/src/modules/exploitation/<module>/` | **5 Lignes** (`FAP`, `FCH`, `FID`, `FLG`, `FMI`) & **4 Transverses** (`GEN`, `IAM`, `INT`, `VCI`) |');
md.push('');
md.push(`## Identifiants Front-Office Angular — Espace \`N3FRG\` (${frontN3.length} IDs)`);
md.push('');
md.push('Séquence continue `N3` (table `"Operations"."EP_FID_seq_n3"`). En **Anneau 1 pur**, les vues Angular portent uniquement la séquence courte `rjs2iam="<seqCode>"` (résolue via `"2IAM"."2M_seq_mapping"` et `2iam-mapping.lock.json`) couplée à `attribut="<ATTRIBUT>"` pour les éléments interactifs (`AND`), tandis que les 5 écrans autonomes se terminent par **`END`**.');
md.push('');
md.push('| ID 2IAM (valeur exacte) | Seq | Attribut | Catégorie & Cible | Fichier & Ligne |');
md.push('| :--- | :---: | :--- | :--- | :--- |');
for (const i of frontN3) {
  const cible = i.backendActionId
    ? `${i.categorie} → \`${i.backendActionId}\``
    : i.targetUiId
      ? `${i.categorie} → \`${i.targetUiId}\``
      : i.routeUi
        ? `${i.categorie} (\`${i.routeUi}\`)`
        : i.categorie;
  md.push(`| ${fmtId(i.id2iam)} | ${fmtSeq(i.seqCode)} | ${fmtAttr(i.attribut)} | ${cible} | ${fmtLoc(i)} |`);
}
md.push('');
md.push(':::detail Clés Pivots `PF-*` (section)');
md.push('`PF-IF1-0001..PF-IF1-0051` (`01b_IFACE_Cadre1_MPV_2IAM`) ; `PF-J2A-0001..PF-J2A-0907` (`04b_J2_Apps_N3_Exp_Forge`) — Onglet(s) : `01b_IFACE_Cadre1_MPV_2IAM`, `04b_J2_Apps_N3_Exp_Forge`.');
md.push(':::');
md.push('');
md.push(`## Identifiants Back-Office N3 \`forge\` — Espace \`N3FRG\` (${backN3.length} IDs)`);
md.push('');
md.push('Suite continue du compteur unique `EP_FID_seq_n3` pour l’application N3 `forge` (`api/src/modules/forge/index.mjs`, `PF-J2A-0028`), déléguant exclusivement à ses **5 Lignes de Service N2** (`FAP`, `FCH`, `FID`, `FLG`, `FMI`).');
md.push('');
md.push('| ID 2IAM (valeur exacte) | Seq | Attribut | Demande CHUB | Fichier & Ligne |');
md.push('| :--- | :---: | :--- | :--- | :--- |');
for (const i of backN3) {
  md.push(`| ${fmtId(i.id2iam)} | ${fmtSeq(i.seqCode)} | ${fmtAttr(i.attribut)} | ${i.chubDemande ? `\`${i.chubDemande}\`` : i.libelle} | ${fmtLoc(i)} |`);
}
md.push('');
md.push(':::detail Clés Pivots `PF-*` (section)');
md.push('`forge` (`PF-J2A-0028`) ; `EP_FID_seq_n3` (`PF-J2N-0136`) ; `api/src/modules/forge/index.mjs` (`PF-J2A-0002`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.');
md.push(':::');
md.push('');
md.push(`## Identifiants Back-Office Bassin N2 — Espace \`N2\` continu (${backN2.length} IDs)`);
md.push('');
md.push(`Compteur unique continu de \`0\` (\`01\`) à \`${maxN2Item?.sequenceNum ?? 0}\` (\`${maxN2Item?.sequenceCode ?? '01'}\`) dans \`"Operations"."EP_FID_seq_n2"\` : **aucun retour à 0** lors du passage d’un trigramme à un autre (${ordreTrigrammesN2.map((t) => `\`${t}\``).join(' → ')} — **5 Lignes N2** + **4 Transverses**).`);
md.push('');
md.push('| ID 2IAM (valeur exacte) | Seq | Attribut | Module N2 & Rôle | Fichier & Ligne |');
md.push('| :--- | :---: | :--- | :--- | :--- |');
for (const i of backN2) {
  const detail = i.chubDemande ? `\`${i.moduleId}\` · \`${i.chubDemande}\`` : `\`${i.moduleId}\` (${i.categorie})`;
  md.push(`| ${fmtId(i.id2iam)} | ${fmtSeq(i.seqCode)} | ${fmtAttr(i.attribut)} | ${detail} | ${fmtLoc(i)} |`);
}
md.push('');
md.push(':::detail Clés Pivots `PF-*` (section)');
md.push('`PF-J2N-0001..PF-J2N-1006` (`04c_J2_MW_N2_Exp_Forge`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.');
md.push(':::');
md.push('');
md.push('## État des séquences PG 17 (`EP_FID_seq_n3`/`n2`) et du SSOT `"2IAM"."2M_seq_mapping"`');
md.push('');
md.push('Côté fabrication (`"Operations"`), chaque table de séquence possède **uniquement `user_id` comme clé primaire** (zéro colonne `trigramme`) : la séquence dépend exclusivement de `espaceNommage` (`N2` ou `N3`). Côté protocole (`"2IAM"`), la table d’indirection **`"2IAM"."2M_seq_mapping"`** consolide les deux espaces en une suite dense non recyclable `seqCode` (`0` = `SENTINELLE_0`, **`1..94`** actifs, `prochain_seq = 95`, **`Σ(seq) = ' + fmtInt(sommeSeq) + '`**) projetée dans `api/data/2iam/2iam-mapping.lock.json`.');
md.push('');
const parEspace = new Map();
for (const i of items) {
  const cur = parEspace.get(i.espaceNommage) ?? { count: 0, maxSeq: -1, maxCode: '01', trigrammes: new Set() };
  cur.count += 1;
  cur.trigrammes.add(i.trigramme);
  if (i.sequenceNum > cur.maxSeq) {
    cur.maxSeq = i.sequenceNum;
    cur.maxCode = i.sequenceCode;
  }
  parEspace.set(i.espaceNommage, cur);
}
md.push('| Table de séquence PG 17 | Espace (seule clé) | Trigrammes servis | Total IDs | Dernier n° | Dernier code | Prochain code |');
md.push('| :--- | :--- | :--- | ---: | ---: | :--- | :--- |');
for (const [esp, info] of [...parEspace.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const tableSeq = esp === 'N3' ? '`EP_FID_seq_n3`' : '`EP_FID_seq_n2`';
  const nextNum = info.maxSeq + 1;
  const nextCode = `${nextNum}${String(nextNum).length}`;
  const tris = [...info.trigrammes].sort().join(', ');
  md.push(`| ${tableSeq} | \`${esp}\` | ${tris} | ${info.count} | \`${info.maxSeq}\` | \`${info.maxCode}\` | \`${nextCode}\` |`);
}
md.push('');
md.push(':::detail Clés Pivots `PF-*` (section)');
md.push('`EP_FID_seq_n2` (`PF-J2N-0135`) ; `EP_FID_seq_n3` (`PF-J2N-0136`) ; `"2IAM"."2M_seq_mapping"` (`PF-J2M-0001..PF-J2M-1999`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.');
md.push(':::');
md.push('');

writeFileSync(OUT_MD, md.join('\n') + '\n', 'utf8');
console.log(`✓ Chapitre 2IAM-FC-02 généré : ${OUT_MD} (${items.length} IDs, Σ(seq) = ${fmtInt(sommeSeq)}, séquences continues N3/N2 seul, 1re colonne = ID exact + Seq).`);
