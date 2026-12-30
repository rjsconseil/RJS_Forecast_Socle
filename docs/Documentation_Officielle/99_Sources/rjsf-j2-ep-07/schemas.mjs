// Schémas vectoriels de RJSF-J2-EP-07 (Outil EP_SUP : Supervision, Métriques, Alertes SQL, Sondes & SLO).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverEpSup() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tBase = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const tMet = ['#2dd4bf', '#0d9488', '#115e59', '#ccfbf1'];
  const tAlr = ['#fb923c', '#ea580c', '#9a3412', '#ffedd5'];
  const tSlo = ['#38bdf8', '#0284c7', '#075985', '#e0f2fe'];

  iso.volume(-110, -54, 28, 220, 108, 20, tBase);
  iso.texte('gauche', 0, 54, 38, 'Operations · 6 tables EP_SUP_*', { taille: 8.4, couleur: '#e2e8f0' });

  iso.volume(-102, -46, 58, 100, 92, 26, tMet);
  iso.texte('gauche', -52, 46, 71, '29 Métriques', { taille: 8.8 });

  iso.volume(6, -46, 58, 96, 92, 26, tAlr);
  iso.texte('gauche', 54, 46, 71, '12 Alertes SQL', { taille: 8.4 });

  iso.volume(-80, -38, 96, 160, 76, 24, tSlo);
  iso.texte('gauche', 0, 38, 108, '5 Sondes · SLO & Error Budget', { taille: 8.2 });

  iso.legende([80, -38, 108], 358, 62, 'Sondes & SLO Parc', '1j/7j/30j/90j · Budget 43,2 min', { couleur: '#bae6fd', taille: 9.4 });
  iso.legende([102, -16, 71], 358, 122, '12 Règles SQL + OBS-01', 'Éval SAVEPOINT · Escalade INC', { couleur: '#fed7aa', taille: 9.4 });
  iso.legende([-2, -46, 71], 358, 182, '29 Métriques Live/MCO', 'Prometheus · PG 17 · Nuit', { couleur: '#99f6e4', taille: 9.4 });
  iso.legende([110, 0, 38], 358, 242, 'Moteur #2 · PostgreSQL', 'epSupSlo · epSupAlertesEval', { couleur: '#cbd5e1', taille: 9.4 });

  return iso.html();
}

export default () => ({
  pipelineSupervision() {
    const s = new Scene(620, 295);
    s.zone(8, 8, 604, 72, 'Sources de télémétrie collectées par capturerMetriques (sans secret)', { ton: 'f' });
    s.boite('node', 20, 32, 182, 38, 'Processus Node & CHUB', 'HTTP · p50/p95/p99 · SSE · LRU', { ton: 'b', taille: 'petit' });
    s.boite('mco', 218, 32, 182, 38, 'collecterMetriquesMco()', 'Âge nuit · anomalies · base', { ton: 'b', taille: 'petit' });
    s.boite('pg', 416, 32, 182, 38, 'observabilite.pgSante()', 'Cache hit · pool · dead tuples', { ton: 'b', taille: 'petit' });

    s.boite('snap', 20, 96, 368, 36, 'Transaction OM : INSERT EP_SUP_snapshots (ess) + EP_PRF_sql_health', '', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('cat', 406, 96, 192, 36, 'EP_SUP_metric_catalog (esm)', '29 séries · seuils warn/crit', { ton: 'm', taille: 'petit' });

    s.zone(8, 148, 604, 139, 'Évaluation 100 % SQL dans le même SAVEPOINT & sorties opérationnelles', { ton: 'o', place: 'bas' });
    s.boite('eval', 22, 160, 270, 44, 'FUNC_EP_SUP_evaluer_alertes', 'Lecture epSupAlertesEval · 12 règles', { ton: 'o', plein: true, taille: 'petit' });
    s.boite('alrt', 318, 160, 280, 44, 'EP_SUP_alerts (esa) · M_transitions', 'Ouvre · élève sévérité · auto-résout', { ton: 'r', taille: 'petit' });
    s.boite('obs', 22, 220, 270, 38, 'Export config OBS-01', 'prometheus.yml · alerts · Grafana', { ton: 'n', taille: 'petit' });
    s.boite('esc', 318, 220, 280, 38, 'Escalade idempotente → EP_INC', 'POST /alertes/:id/escalader', { ton: 'v', taille: 'petit' });

    s.fleche('node', 'snap', { par: 'b h0.25', ton: 'f' });
    s.fleche('mco', 'snap', { par: 'b h0.75', ton: 'f' });
    s.fleche('pg', 'snap', { par: 'b0.2 h0.92', ton: 'f' });
    s.fleche('snap', 'eval', { par: 'b0.38 h', ton: 'o' });
    s.fleche('cat', 'eval', { par: 'b0.3 h0.88', via: 142, ton: 'm' });
    s.fleche('eval', 'alrt', { par: 'd g', ton: 'o' });
    s.fleche('eval', 'obs', { par: 'b h', ton: 'n', tirets: true });
    s.fleche('alrt', 'esc', { par: 'b h', ton: 'v' });
    return s;
  },

  boucleSloAlertesEscalade() {
    const s = new Scene(620, 275);
    s.zone(8, 8, 604, 114, '5 Sondes synthétiques contractuelles (rjs-probe-uptime.mjs → EP_SUP_probes)', { ton: 'm' });
    s.boite('p1', 20, 36, 108, 44, '1. healthz', 'GET /healthz\n200 OK', { ton: 'b', taille: 'petit' });
    s.boite('p2', 138, 36, 108, 44, '2. api_health', '/api/health\nstatus ok', { ton: 'b', taille: 'petit' });
    s.boite('p3', 256, 36, 112, 44, '3. chub_session', 'CHUB.SESSION\nproto 1.0.0', { ton: 'b', taille: 'petit' });
    s.boite('p4', 378, 36, 110, 44, '4. hors_chub', 'Route directe\n404 strict', { ton: 'b', taille: 'petit' });
    s.boite('p5', 498, 36, 102, 44, '5. csp_nonce', '2× GET /\nnonces !=', { ton: 'b', taille: 'petit' });

    s.texte(20, 94, 580, 'Double mode : exécution réseau réelle (timeout 4 s) ou mode contrôlé/simulé pour tests hors ligne.', { taille: 'petit', ton: 'm' });

    s.zone(8, 138, 604, 129, 'Calcul 100 % SQL SLO & Vue Parc (FUNC_EP_SUP_slo → epSupSlo)', { ton: 'f', place: 'bas' });
    s.boite('tgt', 22, 152, 168, 86, 'EP_SUP_slo_targets', 'Défaut : 99,90 % (9990)\nread p95 ≤ 100 ms\nwrite p95 ≤ 250 ms\nnuit ≤ 26 h', { ton: 'p', taille: 'petit' });
    s.boite('slo', 214, 152, 190, 86, 'FUNC_EP_SUP_slo', 'Dispo 1j / 7j / 30j / 90j\nBudget : 43,20 min/30j\nConformité p95 · etatSlo', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('parc', 428, 152, 170, 86, 'Vue SLO Parc (V2)', 'Multi-instances\nFrise 30 j civils\nnormal | vigilance | gel', { ton: 'm', taille: 'petit' });

    s.fleche('p3', 'slo', { par: 'b h', ton: 'm' });
    s.fleche('tgt', 'slo', { par: 'd g', ton: 'p' });
    s.fleche('slo', 'parc', { par: 'd g', ton: 'f' });
    return s;
  },
});
