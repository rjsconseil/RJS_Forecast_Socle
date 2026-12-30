// Schémas vectoriels de RJSF-J2-EP-02 (Outil EP-EXP : Socle, Parc d'Instances & Manifestes YAML).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverEp02() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tDb = ['#14b8a6', '#0d9488', '#115e59', '#ccfbf1'];
  const tSql = ['#06b6d4', '#0891b2', '#164e63', '#cffafe'];
  const tApi = ['#3b82f6', '#2563eb', '#1e3a8a', '#dbeafe'];
  const tUi = ['#10b981', '#059669', '#064e3b', '#d1fae5'];

  iso.volume(-120, -60, 0, 240, 120, 24, tDb);
  iso.texte('gauche', 0, 60, 12, 'EP_EXP_instances · manifests', { taille: 8.0 });

  iso.volume(-100, -52, 38, 200, 104, 24, tSql);
  iso.texte('gauche', 0, 52, 50, 'FUNC_EP_EXP_synthese (SQL)', { taille: 8.2 });

  iso.volume(-80, -44, 76, 160, 88, 24, tApi);
  iso.texte('gauche', 0, 44, 88, 'ep_exp_* · CHUB.EXP.CORE', { taille: 8.2 });

  iso.volume(-62, -34, 114, 124, 68, 22, tUi);
  iso.texte('gauche', 0, 34, 125, 'MPV · Cmd+K', { taille: 8.4 });

  iso.legende([62, -34, 125], 368, 74, 'Interface & Cmd+K', 'Parc instances & diff YAML', { couleur: '#a7f3d0', taille: 9.5 });
  iso.legende([80, -44, 88], 368, 134, 'Services ep_exp_*', '7 CHUB.EXP.CORE.* + init', { couleur: '#93c5fd', taille: 9.5 });
  iso.legende([100, -52, 50], 368, 194, 'Lecture epExpSynthese', 'Score santé 0–100 en PG 17', { couleur: '#a5f3fc', taille: 9.5 });
  iso.legende([120, -60, 12], 368, 254, 'Tables "Operations"', 'M1..M6 & M_transitions', { couleur: '#99f6e4', taille: 9.5 });

  return iso.html();
}

export default () => ({
  architectureEpExp() {
    const s = new Scene(620, 290);
    s.zone(8, 8, 604, 274, 'Positionnement de l’outil EP-EXP comme racine topologique de la Suite Exploitation (Jambe 2)', { ton: 'n' });

    s.boite('ui', 24, 38, 175, 58, 'Habitacle MPV (/exploitation)', 'exp-inventaire.page.ts · onglet YAML · diff LCS', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('cmdk', 224, 38, 172, 58, 'Recherche Globale Cmd+K', 'opsRechercheFournisseurs · CHUB.OPS.RECHERCHE', { ton: 'v', taille: 'petit' });
    s.boite('chub', 420, 38, 176, 58, 'Goulet CHUB #2', 'CHUB.EXP.INITIALISER + 7 CHUB.EXP.CORE.*', { ton: 'm', plein: true, taille: 'petit' });

    s.boite('svc', 24, 124, 270, 58, 'Service JS ep_exp_creerServiceCore', 'Validation YAML pure · zéro secret · zéro calcul métier JS', { ton: 'm', taille: 'petit' });
    s.boite('sql', 326, 124, 270, 58, 'Moteur 2 · PROC_EP_EXP_synthese', 'Lecture epExpSynthese · cache O(1) EP_res_EXP_synthese', { ton: 'f', taille: 'petit' });

    s.boite('inst', 24, 210, 180, 58, 'EP_EXP_instances (eci)', 'Racine FK instanceId · M1..M6 · M_transitions', { ton: 'p', forme: 'base', taille: 'petit' });
    s.boite('man', 222, 210, 176, 58, 'EP_EXP_manifests (ecm)', 'Historique YAML · validationOk · validationErrors', { ton: 'p', forme: 'base', taille: 'petit' });
    s.boite('enfants', 416, 210, 180, 58, 'Tables Enfants EP_*', 'EP_INS · EP_MCO · EP_INC · EP_SUP · EP_PRF · EP_DST', { ton: 'g', forme: 'base', taille: 'petit' });

    s.fleche('ui', 'svc', { par: 'b0.5 h0.33', ton: 'f' });
    s.fleche('chub', 'svc', { par: 'b0.25 h0.85', ton: 'm', via: 110 });
    s.fleche('cmdk', 'inst', { par: 'b0.5 h0.72', ton: 'v', via: 193 });
    s.fleche('svc', 'inst', { par: 'b0.35 h0.45', ton: 'm' });
    s.fleche('svc', 'man', { par: 'b0.85 h0.35', ton: 'm' });
    s.fleche('inst', 'sql', { par: 'h0.90 b0.18', ton: 'p', via: 201 });
    s.fleche('man', 'sql', { par: 'h0.75 b0.45', ton: 'p' });
    s.fleche('enfants', 'sql', { par: 'h0.5 b0.82', ton: 'g' });
    return s;
  },

  calculScoreSante() {
    const s = new Scene(620, 295);
    s.zone(8, 8, 604, 279, 'Calcul déterministe 100 % PostgreSQL 17 du Score de Santé par instance (FUNC_EP_EXP_synthese)', { ton: 'n' });

    s.boite('s1', 22, 38, 178, 48, 'Incidents EP_INC_tickets', 'P1/P2 ouverts : -min(40, n × 25)', { ton: 'r', taille: 'petit' });
    s.boite('s2', 22, 96, 178, 48, 'Nuits EP_MCO_nights', 'echec -20 · anomalies -10 · âge > 36 h -15', { ton: 'o', taille: 'petit' });
    s.boite('s3', 22, 154, 178, 48, 'Sauvegardes & Rituels MCO', '3-2-1 non conforme -10 · retard -min(20, r × 5)', { ton: 'p', taille: 'petit' });
    s.boite('s4', 22, 212, 178, 56, 'Installations EP_INS_*', 'Déploiement echec -15 · contrôle fail -15 / warn -5', { ton: 'm', taille: 'petit' });

    s.boite('calc', 238, 92, 162, 118, 'FUNC_EP_EXP_synthese', 'Base 100 − pénalités · borné [0, 100] · agrège aussi EP_EXP_manifests valides', { ton: 'f', plein: true, taille: 'petit' });

    s.boite('ok', 436, 38, 162, 54, 'niveauSante : en_ordre', 'score >= 80 · 3-2-1 OK · 0 retard · 0 P1/P2', { ton: 'g', taille: 'petit' });
    s.boite('att', 436, 106, 162, 54, 'niveauSante : attention', 'score < 80 ou retard rituel ou 3-2-1 KO ou anomalies', { ton: 'p', taille: 'petit' });
    s.boite('crit', 436, 174, 162, 50, 'niveauSante : critique', 'P1/P2 > 0 ou score < 50 ou nuit echec ou ctrl fail', { ton: 'r', taille: 'petit' });
    s.boite('piv', 436, 234, 162, 42, 'Pivot EP_OUT_tool_states', 'Remontée mnt-sync (Famille 1)', { ton: 'v', taille: 'petit' });

    s.fleche('s1', 'calc', { par: 'd g0.18', ton: 'r', via: 218 });
    s.fleche('s2', 'calc', { par: 'd g0.40', ton: 'o', via: 222 });
    s.fleche('s3', 'calc', { par: 'd g0.64', ton: 'p', via: 222 });
    s.fleche('s4', 'calc', { par: 'd g0.86', ton: 'm', via: 218 });

    s.fleche('calc', 'ok', { par: 'd0.20 g', ton: 'g', via: 416 });
    s.fleche('calc', 'att', { par: 'd0.48 g', ton: 'p', via: 420 });
    s.fleche('calc', 'crit', { par: 'd0.74 g', ton: 'r', via: 416 });
    s.fleche('calc', 'piv', { par: 'd0.92 g', ton: 'v', via: 412 });
    return s;
  },
});
