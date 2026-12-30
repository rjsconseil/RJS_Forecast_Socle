// Schémas vectoriels de RJSF-BPM-01 v1.1 (Couverture 3D Iso, Parcours 6 étapes / 18 écrans, Comptabilité Cycle vs Patrimoine, Chaîne 3D BPM ↔ Pivot 2IAM :3430).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverManuelBpm() {
  const iso = new Iso(560, 290, { ox: 185, oy: 210, echelle: 0.84 });
  const tSocle = ['#1e293b', '#0f172a', '#020617', '#64748b'];
  const tChub = ['#0ea5e9', '#0284c7', '#0369a1', '#e0f2fe'];
  const tAnneau = ['#2dd4bf', '#0d9488', '#0f766e', '#ccfbf1'];
  const tUi = ['#e2e8f0', '#94a3b8', '#64748b', '#ffffff'];

  iso.volume(-145, -62, 0, 290, 124, 22, tSocle);
  iso.texte('gauche', 0, 62, 11, 'PG 17 Jambe 1 + Financement (:3440) + SSOT "2IAM" (:3430)', { taille: 7.8 });

  iso.volume(-140, -56, 32, 280, 112, 24, tChub);
  iso.texte('gauche', 0, 56, 44, 'Bi-CHUB :3400 · 91 CHUB BPM + 8 Pivot 2IAM (:3430)', { taille: 8.0 });

  iso.volume(-136, -50, 66, 272, 100, 22, tAnneau);
  iso.texte('gauche', 0, 50, 77, 'Anneau 1 pur · 27 fichiers · 105 attributs (1..94)', { taille: 8.1 });

  iso.volume(-130, -44, 98, 260, 88, 22, tUi);
  iso.texte('gauche', 0, 44, 109, 'Mon projet de vie (BPM) · 6 Étapes · 18 Écrans', { taille: 8.3, couleur: '#0f172a' });

  iso.legende([130, -44, 110], 368, 54, '6 Étapes · 18 Écrans', 'Quotidien → Patrimoine (#1..9, #52..60)', { couleur: '#f1f5f9', taille: 9.0 });
  iso.legende([136, -30, 78], 368, 114, 'Anneau 1 Pur (0 ID long)', '27 vues Angular · Shadow 27/27 bit-à-bit', { couleur: '#99f6e4', taille: 9.0 });
  iso.legende([140, 0, 44], 368, 174, '43 Contrats / 91 CHUB BPM', 'requeteModele & schemaEntree en direct', { couleur: '#bae6fd', taille: 9.0 });
  iso.legende([145, 42, 11], 368, 234, 'Boucle 3D · Σ(seq) = 6 670', '1 394 PF-J1A-* ↔ 115 séq. ↔ 69 pivots', { couleur: '#cbd5e1', taille: 9.0 });

  return iso.html();
}

export default () => ({
  parcoursSixEtapes() {
    const s = new Scene(620, 336);
    s.zone(8, 8, 604, 320, 'Architecture fonctionnelle de Mon projet de vie (BPM) : 6 Étapes & 18 Écrans (numSeq 1..9 & 52..60)', { ton: 'n' });

    s.boite('e0', 20, 40, 184, 122, 'Étape 0 · Quotidien', '• #1 mpv-quotidien (PF-J1A-0546) · • #2 mpv-previsions (PF-J1A-0542) · Synthèse cycle, météo 3 sections, trésorerie 3/6/12 cycles & directives', { ton: 'f', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('e1', 218, 40, 184, 122, 'Étape 1 · Préparer', '• #3 mpv-budget (PF-J1A-0530) · Revenus & charges récurrents, budget type, aperçu simulé et règlement d’échéances', { ton: 'p', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('e2', 416, 40, 184, 122, 'Étape 2 · Vivre le cycle', '• #52 mpv-mouvements · • #53 mpv-plafonds · • #54 mpv-postes · #55 mpv-poste · • #56 mpv-calendrier · #57 mpv-taches', { ton: 'v', plein: true, taille: 'mini', align: 'gauche' });

    s.boite('e3', 20, 194, 184, 122, 'Étape 3 · Projets de la vie', '• #8 mpv-projets (PF-J1A-0545) · • #60 mpv-projet (PF-J1A-0544) · • #59 mpv-reglements (PF-J1A-0548) · Enveloppes, tâches, parts & financement', { ton: 'm', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('e4', 218, 194, 184, 122, 'Étape 4 · Clôturer', '• #7 mpv-cloture (PF-J1A-0533) · • #58 mpv-cycle-reglages (PF-J1A-0534) · • #9 mpv-bilans (PF-J1A-0529) · 4 sections + capitalisation irréversible', { ton: 'g', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('e5', 416, 194, 184, 122, 'Étape 5 · Patrimoine', '• #4 mpv-patrimoine (PF-J1A-0502) · • #6 mpv-objectif (PF-J1A-0536) · • #5 mpv-objectifs-dates (PF-J1A-0537) · Stock, actifs, projection & échéances', { ton: 'f', plein: true, taille: 'mini', align: 'gauche' });

    s.fleche('e0', 'e1', { par: 'd g', ton: 'p' });
    s.fleche('e1', 'e2', { par: 'd g', ton: 'v' });
    s.fleche('e2', 'e3', { par: 'b0.5 h0.5', ton: 'm' });
    s.fleche('e3', 'e4', { par: 'd g', ton: 'g' });
    s.fleche('e4', 'e5', { par: 'd g', ton: 'f' });
    return s;
  },

  comptabiliteCyclePatrimoine() {
    const s = new Scene(620, 312);
    s.zone(8, 8, 604, 296, 'Double destination comptable BPM : Cycle mensuel vs Patrimoine (sans double comptage)', { ton: 'n' });

    s.boite('saisie', 20, 42, 160, 108, 'Flux & Décisions', '• Revenus / Dépenses · • Échéances récurrentes · • Relevé CSV / OFX · • Flux de tâches projet · • Achats d’actifs', { ton: 'm', plein: true, taille: 'mini', align: 'gauche' });

    s.boite('cycle', 220, 38, 178, 96, 'Destination : CYCLE', '• Affecte le résultat du cycle · • Consomme les plafonds · • Bloqué si cycle passé ouvert (CYCLE_AWAITING_CLOSURE)', { ton: 'p', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('pat', 220, 182, 178, 110, 'Destination : PATRIMOINE', '• Ajuste directement bpm.patrimoineDisponible · • Aucun impact sur plafonds ni résultat du cycle · • Valorisation actifs & cessions', { ton: 'v', plein: true, taille: 'mini', align: 'gauche' });

    s.boite('cloture', 432, 38, 168, 96, 'Clôture séquentielle', '• 4 sections de validation · • Résultat net capitalisé · • Cycle figé (Bilans) · • Ouverture cycle suivant', { ton: 'g', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('env', 20, 182, 160, 110, 'Enveloppes & Parts (0 flux)', '• Réserver une enveloppe ne débite PAS la trésorerie · • Budget restant au prorata du temps restant', { ton: 'f', taille: 'mini', align: 'gauche' });
    s.boite('proj', 432, 182, 168, 110, 'Projection & Objectifs', '• Stock + flux futurs · • Rendement / inflation · • Couverture des objectifs datés (achat, retraite…)', { ton: 'f', plein: true, taille: 'mini', align: 'gauche' });

    s.fleche('saisie', 'cycle', { par: 'd0.35 g', ton: 'p' });
    s.fleche('saisie', 'pat', { par: 'd0.82 g0.25', ton: 'v' });
    s.fleche('cycle', 'cloture', { par: 'd g', ton: 'g' });
    s.fleche('cloture', 'pat', { par: 'b0.12 h0.88', ton: 'v', texte: 'Capitalisation' });
    s.fleche('pat', 'proj', { par: 'd g', ton: 'f' });
    return s;
  },

  chaine3dBpm2iam() {
    const s = new Scene(620, 326);
    s.zone(8, 8, 604, 310, 'Boucle 3D BPM ↔ Pivot Autonome 2IAM (:3430) : Découverte autonome & Exécution 100 % ISO', { ton: 'n' });

    s.boite('axex', 20, 40, 184, 86, 'Axe X · Doc 3D & Manuel', '• RJSF-BPM-01 (PDF v1.1) · • MANUEL-BPM-IA-FIRST-3D.md · • 2M_DOC_sections_ia · • CHUB.2IAM.MANUEL.LIRE', { ton: 'f', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('axey', 218, 40, 184, 86, 'Axe Y · Pivots PF-J1A-*', '• 02a_Application_N3_BPM.md · • 00_PILOTAGE-REVUE.xlsx · • 1 394 objets · 69 pivots mappés · • 03_CARTOGRAPHIE-BPM.xlsx', { ton: 'p', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('axez', 416, 40, 184, 86, 'Axe Z · SSOT "2IAM" & Code', '• 115 séquences (1..115) · Σ=6 670 · • 27 vues Angular Anneau 1 pur · • 43 contrats / 91 CHUB BPM · • Shadow 27/27 bit-à-bit', { ton: 'v', plein: true, taille: 'mini', align: 'gauche' });

    s.boite('ia', 20, 152, 168, 72, '1. Agent IA (Anneau 4)', 'Lit SITEMAP + ECRANS (contratAmont) + MANUEL → construit payload exact', { ton: 'm', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('gw', 220, 152, 178, 72, '2. Bi-CHUB (:3400) · SSO', 'Reçoit CHUB.2IAM.PROTOCOLE.EXECUTER (cible: 37, payload) · Route vers :3430', { ton: 'p', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('j2', 430, 152, 170, 72, '3. Pivot 2IAM (:3430)', 'Hors-jambe · Résout 37 → N3BPM362AND… · Vérifie iso_strict=true · Garde 422', { ton: 'v', plein: true, taille: 'mini', align: 'gauche' });

    s.boite('j1', 220, 246, 380, 56, '4. Exécution réelle Jambe 1 BPM (:3410) · CHUB.OBJECTIFS.CREER', 'Reçoit le MÊME cookie HMAC + payload JSON exact que l’IHM Angular · Écriture ACID PG 17 · Retour JSON identique 100 % ISO', { ton: 'g', plein: true, taille: 'mini' });

    s.fleche('axex', 'axey', { par: 'd g', ton: 'p' });
    s.fleche('axey', 'axez', { par: 'd g', ton: 'v' });
    s.fleche('axez', 'ia', { par: 'b0.15 h0.5', ton: 'm' });
    s.fleche('ia', 'gw', { par: 'd g', ton: 'p' });
    s.fleche('gw', 'j2', { par: 'd g', ton: 'v' });
    s.fleche('j2', 'j1', { par: 'b h0.75', ton: 'g' });
    return s;
  },
});
