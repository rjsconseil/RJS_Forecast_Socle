// Recette « 30 cas » : joue un ou plusieurs groupes de trois cas sur une base d'essai PostgreSQL (jamais celle du site).
// SOCLE_PG_URL_ESSAIS=postgres://… node api/scripts/recette-30/run.mjs --group N01 [--base <adresse>] [--prefix "RECETTE 30"]
// Sans --base, un schéma d'essai neuf est ouvert et gardé (son nom est affiché) ; --base reprend un schéma d'essai
// déjà ouvert (API arrêtée). Les profils déjà présents sont conservés tels quels.
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { createSocle } from "../../../m_moteur/api/m_index.mjs";
import { SOCLE_MODULES } from "../../src/modules/index.mjs";
import { ouvrirBaseEssai, reprendreBaseEssai } from "../../../m_moteur/base-de-donnees/m_test_database.mjs";
import { runCases, TODAY } from "./engine.mjs";
import { GROUPS as A } from "./n01-n05.mjs";
import { GROUPS as B } from "./n06-n10.mjs";

const GROUPS = { ...A, ...B };
const arg = (k, f) => {
  const i = process.argv.indexOf(`--${k}`);
  return i < 0 ? f : process.argv[i + 1];
};
const prefix = arg("prefix", "RECETTE 30");
const groups = arg("group", Object.keys(GROUPS).join(",")).split(",");
const output = resolve(arg("report", `api/data/recettes/recette-30-${groups.join("-")}.json`));
const unknown = groups.filter((g) => !GROUPS[g]);
if (unknown.length) throw new Error(`Groupes inconnus : ${unknown.join(", ")}`);

let socle;
try {
  const essai = arg("base") ? reprendreBaseEssai(arg("base")) : await ouvrirBaseEssai();
  console.log(`Base d'essai : schéma ${essai.schema}`);
  socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const vue = () => socle.store.within(null, () => socle.stateOf(null));
  const sig = (c) => `${c.rule}|${c.description}|${JSON.stringify(c.ids)}`;
  const before = new Set(socle.inspector.checks(await vue()).filter((c) => c.result !== "passed").map(sig));
  const report = await runCases(socle, groups.flatMap((g) => GROUPS[g]), { prefix });
  const after = socle.inspector.checks(await vue());
  report.integrity = {
    totals: after.reduce((m, c) => ((m[c.result] = (m[c.result] ?? 0) + 1), m), {}),
    new: after.filter((c) => c.result !== "passed" && !before.has(sig(c))),
  };
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  const failed = report.checks.filter((c) => !c.ok);
  const integrity = report.integrity;
  console.log(
    JSON.stringify(
      {
        date: TODAY,
        report: output,
        profiles: report.profiles.map((p) => `${p.case} ${p.id}${p.existing ? " (déjà présent)" : ""}`),
        checks: report.checks.length,
        passed: report.checks.length - failed.length,
        failed,
        integrity: { totals: integrity.totals, new: integrity.new.map((c) => `${c.result} ${c.rule} ${c.description} : ${c.observed}`) },
        notes: report.notes,
      },
      null,
      2,
    ),
  );
  if (failed.length) process.exitCode = 1;
} finally {
  await socle?.close();
}
