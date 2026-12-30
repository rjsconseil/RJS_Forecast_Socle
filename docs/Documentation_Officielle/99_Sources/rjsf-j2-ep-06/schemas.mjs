// Schémas vectoriels de RJSF-J2-EP-06 (Outil EP_INC : Incidents, 12 Runbooks I-01..I-12 & Game Day).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverEpInc() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tSql = ['#475569', '#334155', '#1e293b', '#94a3b8'];
  const tInc = ['#f87171', '#dc2626', '#991b1b', '#fee2e2'];
  const tRb = ['#fb923c', '#ea580c', '#9a3412', '#ffedd5'];
  const tPrg = ['#818cf8', '#4f46e5', '#3730a3', '#e0e7ff'];

  // Socle PostgreSQL 17 Operations (rehaussé à z=28 pour 0 rognage bas)
  iso.volume(-110, -54, 28, 220, 108, 20, tSql);
  iso.texte('gauche', 0, 54, 38, 'Operations · M_transitions + SQL', { taille: 8.4, couleur: '#e2e8f0' });

  // Catalogue 12 Runbooks I-01..I-12
  iso.volume(-102, -46, 58, 100, 92, 26, tRb);
  iso.texte('gauche', -52, 46, 71, '12 Runbooks', { taille: 8.8 });

  // Tickets Incidents & Game Day
  iso.volume(6, -46, 58, 96, 92, 26, tInc);
  iso.texte('gauche', 54, 46, 71, 'EP_INC_tickets', { taille: 8.4 });

  // Passerelle Capitalisation KB & Preuves Programme
  iso.volume(-80, -38, 96, 160, 76, 24, tPrg);
  iso.texte('gauche', 0, 38, 108, 'Post-mortem · KB · Preuves', { taille: 8.4 });

  iso.legende([80, -38, 108], 358, 62, 'Capitalisation 1-clic', 'PRG_kb_articles & PRG_evidences', { couleur: '#e0e7ff', taille: 9.4 });
  iso.legende([102, -16, 71], 358, 122, 'Incidents & Game Day', 'isDrill · 5 états · MTTR SQL', { couleur: '#fecaca', taille: 9.4 });
  iso.legende([-2, -46, 71], 358, 182, 'Catalogue I-01..I-12', 'P1/P2/P3 · 4 étapes guidées', { couleur: '#fed7aa', taille: 9.4 });
  iso.legende([110, 0, 38], 358, 242, 'Moteur #2 · Operations', 'FUNC_EP_INC_statistiques', { couleur: '#cbd5e1', taille: 9.4 });

  return iso.html();
}

export default () => ({
  architectureInc() {
    const s = new Scene(620, 295);
    s.zone(8, 8, 604, 72, 'Habitacle Cadre 1 & Goulet CHUB #2 (Port 3420)', { ton: 'r' });
    s.boite('ui', 22, 32, 268, 38, 'Écran /exploitation/incidents', 'Runbooks · Triage · Game Day · Post-mortem', { ton: 'b', taille: 'petit' });
    s.boite('sup', 312, 32, 286, 38, 'Escalade entrante EP_SUP_alerts', 'CHUB.EXP.SUPERVISION.ALERTES.ESCALADER', { ton: 'o', taille: 'petit' });

    s.boite('svc', 22, 96, 576, 34, 'Services ep_inc_creerServiceIncidents + ep_mco_creerServiceMcoV2 (8 demandes CHUB)', '', { ton: 'r', plein: true, taille: 'petit' });

    s.zone(8, 146, 604, 141, 'Persistance Moteur #2 ("Operations" & Passerelles Pool N2 #1)', { ton: 'n', place: 'bas' });
    s.boite('rb', 22, 158, 172, 44, 'EP_INC_runbooks (eir)', '12 fiches I-01..I-12 · P1..P3', { ton: 'o', taille: 'petit' });
    s.boite('tck', 214, 158, 184, 44, 'EP_INC_tickets (eit)', 'M_transitions · isDrill · Steps', { ton: 'r', taille: 'petit' });
    s.boite('prg', 418, 158, 180, 44, 'Pool N2 #1 (Program)', 'PRG_kb_articles · PRG_evidences', { ton: 'v', taille: 'petit' });

    s.boite('sql', 22, 218, 576, 40, 'Vues & Procédures SQL 100 % PostgreSQL 17', 'FUNC_EP_INC_statistiques (epIncStatistiques) · FUNC_EP_TCK_incidents_unifies (INC ↔ TCK)', { ton: 'm', taille: 'petit' });

    s.fleche('ui', 'svc', { par: 'b h0.26', ton: 'r' });
    s.fleche('sup', 'svc', { par: 'b h0.76', ton: 'o' });
    s.fleche('svc', 'rb', { par: 'b0.16 h', ton: 'o' });
    s.fleche('svc', 'tck', { par: 'b0.5 h', ton: 'r' });
    s.fleche('svc', 'prg', { par: 'b0.85 h', ton: 'v' });
    s.fleche('rb', 'sql', { par: 'b h0.16', ton: 'm' });
    s.fleche('tck', 'sql', { par: 'b h0.5', ton: 'm' });
    return s;
  },

  cycleIncidentsUnifies() {
    const s = new Scene(620, 270);
    s.zone(8, 8, 604, 124, 'Cycle de vie EP_INC_tickets verrouillé en base (M_transitions · SQLSTATE 23514)', { ton: 'r' });
    s.boite('s1', 20, 38, 96, 44, 'ouvert', 'openedAt', { ton: 'o', taille: 'petit' });
    s.boite('s2', 142, 38, 100, 44, 'diagnostic', 'Étape 1+', { ton: 'p', taille: 'petit' });
    s.boite('s3', 268, 38, 106, 44, 'remediation', 'Steps runbook', { ton: 'r', taille: 'petit' });
    s.boite('s4', 400, 38, 96, 44, 'resolu', 'resolvedAt', { ton: 'g', taille: 'petit' });
    s.boite('s5', 520, 38, 80, 44, 'clos', 'Terminal', { ton: 'n', plein: true, taille: 'petit' });

    s.texte(20, 96, 366, 'Interdit SQL : ouvert → clos. Réouverture admise : resolu → remediation.', { taille: 'petit', ton: 'r', gras: true });

    s.zone(8, 148, 604, 114, 'Sorties déclenchées sur incident résolu ou clos (réel ou Game Day isDrill)', { ton: 'm', place: 'bas' });
    s.boite('md', 22, 162, 176, 62, 'Post-mortem Markdown', 'rjs-forecast-postmortem/1.0\nChronologie + cause', { ton: 'b', taille: 'petit' });
    s.boite('kb', 222, 162, 176, 62, 'Article KB (1-clic)', 'PRG_kb_articles (publie)\nvia ops-savoir', { ton: 'v', taille: 'petit' });
    s.boite('ev', 422, 162, 176, 62, 'Preuve Programme', 'PRG_evidences (RJSF-ME-02)\ngame_day | test_terrain', { ton: 'f', taille: 'petit' });

    s.fleche('s1', 's2', { par: 'd g', ton: 'o' });
    s.fleche('s2', 's3', { par: 'd g', ton: 'p' });
    s.fleche('s3', 's4', { par: 'd g', ton: 'g' });
    s.fleche('s4', 's5', { par: 'd g', ton: 'n' });
    s.fleche('s4', 'md', { par: 'b0.25 h', via: 140, ton: 'm' });
    s.fleche('s4', 'kb', { par: 'b0.5 h', via: 140, ton: 'v' });
    s.fleche('s4', 'ev', { par: 'b0.75 h', via: 140, ton: 'f' });
    return s;
  },
});
