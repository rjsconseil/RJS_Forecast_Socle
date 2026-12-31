// Recette BPM sur une base d'essai (jamais celle du site) : SOCLE_PG_URL_ESSAIS=postgres://… npm run seed:bpm-functional
// Le jeu s'écrit dans un schéma d'essai neuf, gardé à la fin (son nom est affiché), sauf --jetable.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { createSocle } from "../../m_moteur/api/m_index.mjs";
import { ouvrirBaseEssai, reprendreBaseEssai } from "../../m_moteur/base-de-donnees/m_test_database.mjs";
import { SOCLE_MODULES } from "../src/modules/index.mjs";
import { runBpmFunctionalScenarios } from "./bpm-functional-scenarios.mjs";

const arg = (key, fallback) => {
  const i = process.argv.indexOf(`--${key}`);
  return i < 0 ? fallback : process.argv[i + 1];
};
const until = arg("until", "2026-11-06");
if (until !== "2026-11-06")
  throw new Error(
    "Cette recette documente les cycles d’août 2026 à février 2027, avec une date de référence au 6 novembre 2026.",
  );
const prefix = arg("prefix", "RECETTE BPM");
const suffix =
  prefix === "RECETTE BPM" ? "" : "-" + Buffer.from(prefix).toString("hex");
const output = resolve(
  arg("report", `api/data/recettes/bpm-functional-${until}${suffix}.json`),
);
const essai = arg("base") ? reprendreBaseEssai(arg("base")) : await ouvrirBaseEssai();
let socle;
try {
  socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const backup = null;
  console.log(`Base d'essai : schéma ${essai.schema}`);
  // La recette saisit des cycles passés sans les clôturer : le verrou du cycle suivant est levé le temps des saisies,
  // puis remis à sa valeur d'avant (la base garde les règles de production).
  const admin = socle.modules.administration;
  const verrou = () => socle.store.within(null, () => admin.parameter(null, "bpm.verrouCycleSuivant"));
  const lockBefore = await verrou();
  if (lockBefore.value !== false)
    await admin.setParameter("bpm.verrouCycleSuivant", {
      value: false,
      expectedRevision: lockBefore.revision ?? 0,
      note: "Recette BPM : saisie des cycles passés",
    });
  let report;
  try {
    report = await runBpmFunctionalScenarios(socle, { until, prefix });
  } finally {
    if (lockBefore.value !== false) {
      const lock = await verrou();
      await admin.setParameter("bpm.verrouCycleSuivant", {
        value: lockBefore.value,
        expectedRevision: lock.revision ?? 0,
        note: "Recette BPM : règle rétablie",
      });
    }
  }
  // Un second lancement garde les profils et les résultats de la première recette.
  if (report.profiles.every((u) => u.existing)) {
    const previous = await readFile(output, "utf8")
      .then(JSON.parse)
      .catch((e) => {
        if (e.code !== "ENOENT") throw e;
        return null;
      });
    const sameProfiles =
      previous?.date === until &&
      previous.profiles?.length === report.profiles.length &&
      report.profiles.every((u) =>
        previous.profiles.some((p) => p.id === u.id),
      );
    if (sameProfiles) {
      console.log(
        JSON.stringify(
          {
            report: output,
            preserved: true,
            profiles: report.profiles.length,
            passed: previous.checks.filter((c) => c.ok).length,
          },
          null,
          2,
        ),
      );
      if (!previous.ok) process.exitCode = 1;
    } else {
      console.log(
        JSON.stringify(
          {
            profiles: report.profiles,
            note: "Profils déjà présents ; aucune donnée modifiée. Utiliser un autre préfixe pour une nouvelle recette.",
          },
          null,
          2,
        ),
      );
      process.exitCode = 1;
    }
  } else {
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, JSON.stringify(report, null, 2) + "\n");
    console.log(
      JSON.stringify(
        {
          backup,
          report: output,
          profiles: report.profiles.map((u) => ({
            id: u.id,
            label: u.label,
            projects: u.projects.length,
            existing: u.existing ?? false,
          })),
          checks: report.checks.length,
          passed: report.checks.filter((c) => c.ok).length,
          errors: report.checks.filter((c) => !c.ok),
        },
        null,
        2,
      ),
    );
    if (!report.ok) process.exitCode = 1;
  }
} finally {
  await socle?.close();
  if (process.argv.includes("--jetable")) await essai.supprimer();
}
