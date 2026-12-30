// Schémas vectoriels de RJSF-J2-EP-08 (Outil EP_PRF : Performances, Baselines PG 17 & Capacité T1–T4).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverEpPrf() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tSocle = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const tBase = ['#fbbf24', '#d97706', '#92400e', '#fef3c7'];
  const tPg = ['#60a5fa', '#2563eb', '#1e3a8a', '#dbeafe'];
  const tCap = ['#34d399', '#059669', '#065f46', '#d1fae5'];

  iso.volume(-110, -54, 28, 220, 108, 20, tSocle);
  iso.texte('gauche', 0, 54, 38, 'Operations · 3 tables EP_PRF_*', { taille: 8.4, couleur: '#e2e8f0' });

  iso.volume(-102, -46, 58, 100, 92, 26, tBase);
  iso.texte('gauche', -52, 46, 71, '5 Baselines', { taille: 8.8 });

  iso.volume(6, -46, 58, 96, 92, 26, tPg);
  iso.texte('gauche', 54, 46, 71, 'Santé PG 17', { taille: 8.8 });

  iso.volume(-80, -38, 96, 160, 76, 24, tCap);
  iso.texte('gauche', 0, 38, 108, 'Simulateur T1–T4 → YAML', { taille: 8.4 });

  iso.legende([80, -38, 108], 358, 62, 'Capacité T1–T4 SQL', 'FUNC_EP_PRF_dimensionner', { couleur: '#a7f3d0', taille: 9.4 });
  iso.legende([102, -16, 71], 358, 122, 'Santé PG 17 & reqId', 'Bloat · Cache · pg_stat_activity', { couleur: '#bfdbfe', taille: 9.4 });
  iso.legende([-2, -46, 71], 358, 182, '5 Baselines Officielles', 'Détection SQL de régression', { couleur: '#fde68a', taille: 9.4 });
  iso.legende([110, 0, 38], 358, 242, 'Moteur #2 · Operations', 'epb · epc · epq · 0 calcul JS', { couleur: '#cbd5e1', taille: 9.4 });

  return iso.html();
}

export default () => ({
  fluxBaselinesRegression() {
    const s = new Scene(620, 280);
    s.zone(8, 8, 604, 86, 'Import de campagne de performance (CHUB.EXP.PERF.BANCS.IMPORTER)', { ton: 'p' });
    s.boite('src', 22, 34, 250, 48, 'Sorties JSON des 5 bancs', 'volumetrie_10k/50k · chub_bench\ncharge_haute · build_budgets', { ton: 'b', taille: 'petit' });
    s.boite('ext', 298, 34, 300, 48, 'extraireValeurBanc(benchKind, input)', 'Normalise measuredVal (0,01 ms ou kB gzip)\nINSERT EP_PRF_benchmarks (status = ok)', { ton: 'p', taille: 'petit' });

    s.zone(8, 112, 604, 160, 'Comparaison SQL transactionnelle (SAVEPOINT) & Verdict automatique', { ton: 'm', place: 'bas' });
    s.boite('bl', 22, 128, 174, 52, 'EP_PRF_baselines (epb)', 'referenceVal & regressionPctLimit\n(25 % ou 12 %)', { ton: 'o', taille: 'petit' });
    s.boite('fn', 220, 128, 186, 52, 'FUNC_EP_PRF_comparer', 'ecartPct = (mes - ref) / ref\nLecture epPrfBaselinesComp', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('ok', 430, 124, 168, 34, 'Verdict : ok', 'ecartPct ≤ regressionPctLimit', { ton: 'g', taille: 'petit' });
    s.boite('reg', 430, 166, 168, 38, 'Verdict : regression', 'UPDATE status = regression', { ton: 'r', taille: 'petit' });
    s.boite('pg', 22, 198, 384, 42, 'EP_PRF_sql_health (epq) & pg_stat_activity', 'cacheHitPctX100 · deadTuplesTotal · topBloat · corrélation rjs:<reqId>', { ton: 'f', taille: 'petit' });

    s.fleche('src', 'ext', { par: 'd g', ton: 'p' });
    s.fleche('ext', 'fn', { par: 'b0.25 h', via: 102, ton: 'm' });
    s.fleche('bl', 'fn', { par: 'd g', ton: 'o' });
    s.fleche('fn', 'ok', { par: 'd0.3 g', ton: 'g' });
    s.fleche('fn', 'reg', { par: 'd0.75 g', ton: 'r' });
    return s;
  },

  chaineCapaciteYaml() {
    const s = new Scene(620, 265);
    s.zone(8, 8, 604, 118, 'Simulateur Capacitaire 100 % SQL (CHUB.EXP.PERF.SIMULER_CAPACITE · effet: apercu)', { ton: 'f' });
    s.boite('in', 22, 38, 152, 72, 'Entrées validées', 'users (1..100 000)\nopsTotal (0..100 M)\nreplicas (1..64 opt.)', { ton: 'b', taille: 'petit' });
    s.boite('sql', 202, 38, 198, 72, 'FUNC_EP_PRF_dimensionner', 'Abaques officiels T1 · T2 · T3 · T4\nCalcul maxConnections &\npgBouncerRequis en PG 17', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('out', 428, 38, 170, 72, 'Recommandation SQL', 'instancesApi · soclePgPool\nsharedBuffersMb · workMem\nramTotaleGo · PgBouncer', { ton: 'g', taille: 'petit' });

    s.zone(8, 142, 604, 115, 'Projection déclarative vers l’installation (EP_INS / EP_EXP_manifests)', { ton: 'p', place: 'bas' });
    s.boite('yaml', 22, 156, 262, 66, 'genererBrouillonYaml(rec)', 'apiVersion: forecast.rjs/v1 · kind: Instance\nStocké dans ExpStore.brouillonYamlCapacite', { ton: 'p', taille: 'petit' });
    s.boite('inst', 318, 156, 280, 66, '/exploitation/installation (EP_INS)', 'Validation structurelle zéro secret\nPersistance EP_EXP_manifests (ecm)', { ton: 'm', taille: 'petit' });

    s.fleche('in', 'sql', { par: 'd g', ton: 'f' });
    s.fleche('sql', 'out', { par: 'd g', ton: 'g' });
    s.fleche('out', 'yaml', { par: 'b h', via: 134, ton: 'p' });
    s.fleche('yaml', 'inst', { par: 'd g', ton: 'm' });
    return s;
  },
});
