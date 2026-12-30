// Schémas vectoriels de RJSF-J2-EP-04 (Outil EP-DST : Catalogue & Distribution d'Applications N3).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverEp04() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tPkg = ['#6366f1', '#4f46e5', '#312e81', '#e0e7ff'];
  const tSql = ['#3b82f6', '#2563eb', '#1e3a8a', '#dbeafe'];
  const tMat = ['#06b6d4', '#0891b2', '#164e63', '#cffafe'];
  const tSafe = ['#10b981', '#059669', '#064e3b', '#d1fae5'];

  iso.volume(-120, -60, 0, 240, 120, 24, tPkg);
  iso.texte('gauche', 0, 60, 12, 'EP_DST_* · .rjs-app.tgz', { taille: 8.0 });

  iso.volume(-100, -52, 38, 200, 104, 24, tSql);
  iso.texte('gauche', 0, 52, 50, 'FUNC_EP_DST_compatibilite', { taille: 8.2 });

  iso.volume(-80, -44, 76, 160, 88, 24, tMat);
  iso.texte('gauche', 0, 44, 88, 'Matrice Flotte SQL', { taille: 8.4 });

  iso.volume(-62, -34, 114, 124, 68, 22, tSafe);
  iso.texte('gauche', 0, 34, 125, '2 Temps · 2BP01', { taille: 8.4 });

  iso.legende([62, -34, 125], 368, 74, 'Retrait Anti-CASCADE', 'Temps 1 code · Temps 2 RESTRICT', { couleur: '#a7f3d0', taille: 9.5 });
  iso.legende([80, -44, 88], 368, 134, 'Matrice Flotte SQL', 'Instances × N3 · maj_dispo auto', { couleur: '#a5f3fc', taille: 9.5 });
  iso.legende([100, -52, 50], 368, 194, 'Zéro Collision SQL', 'sqlPrefix · chubPrefix · basePath', { couleur: '#bfdbfe', taille: 9.5 });
  iso.legende([120, -60, 12], 368, 254, '4 Tables EP_DST_*', 'edp · edr · edi · edc (SHA-256)', { couleur: '#c7d2fe', taille: 9.5 });

  return iso.html();
}

export default () => ({
  controleCompatibiliteSql() {
    const s = new Scene(620, 285);
    s.zone(8, 8, 604, 269, 'Moteur 100 % SQL de compatibilité d’une release N3 (FUNC_EP_DST_compatibilite · exp-p3-moteur2.sql)', { ton: 'n' });

    s.boite('cible', 22, 40, 172, 68, 'Couple Cible (Instance, Release)', 'EP_EXP_instances.appVersion + EP_DST_releases.manifest', { ton: 'p', forme: 'base', taille: 'petit' });
    s.boite('act', 22, 132, 172, 64, 'Apps Actives sur l’Instance', 'DISTINCT ON (packageId) WHERE status = installe', { ton: 'p', forme: 'base', taille: 'petit' });
    s.boite('n2', 22, 212, 172, 50, 'Liste Fermée 20 Services N2', '6 socle + 6 Pool N2 #1 + 8 Bassin Forge', { ton: 'v', taille: 'petit' });

    s.boite('col', 228, 40, 174, 96, 'Contrôle Collisions (conflicts)', '1. upper(sqlPrefix) identique · 2. upper(chubPrefix) identique · 3. basePath normalisé identique', { ton: 'r', taille: 'petit' });
    s.boite('pre', 228, 152, 174, 110, 'Contrôle Prérequis (missingDeps)', 'requires.socle · moteurSite 3.0.0 · moteurFinancement 1.0.0 · chubProtocol 1.x · servicesN2 · dependsOnApps', { ton: 'm', taille: 'petit' });

    s.boite('verdict', 436, 56, 162, 102, 'Verdict epDstCompatibilite', 'compatible = (0 conflit ET 0 prérequis manquant) · cache O(1) EP_res_DST_compatibilite', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('hist', 436, 184, 162, 68, 'Archive EP_DST_compat_checks', 'Préfixe edc · conflicts & missingDeps jsonb horodatés', { ton: 'g', forme: 'base', taille: 'petit' });

    s.fleche('cible', 'col', { par: 'd0.40 g0.35', ton: 'p' });
    s.fleche('cible', 'pre', { par: 'd0.82 g0.20', ton: 'p', via: 210 });
    s.fleche('act', 'col', { par: 'd0.25 g0.78', ton: 'p', via: 214 });
    s.fleche('act', 'pre', { par: 'd0.75 g0.50', ton: 'p', via: 214 });
    s.fleche('n2', 'pre', { par: 'd g0.82', ton: 'v' });

    s.fleche('col', 'verdict', { par: 'd g0.35', ton: 'r', via: 418 });
    s.fleche('pre', 'verdict', { par: 'd g0.75', ton: 'm', via: 418 });
    s.fleche('verdict', 'hist', { par: 'b h', ton: 'f' });
    return s;
  },

  cycleDistribution2Temps() {
    const s = new Scene(620, 270);
    s.zone(8, 8, 604, 254, 'Cycle de distribution .rjs-app.tgz et désinstallation symétrique en 2 temps anti-CASCADE (SQLSTATE 2BP01)', { ton: 'n' });

    s.boite('pack', 22, 40, 174, 62, '1. Empaquetage & SHA-256', 'npm run app:empaqueter --tarball · rjs-forecast-app-package/1.0', { ton: 'm', taille: 'petit' });
    s.boite('plan', 224, 40, 174, 62, '2. Planification Dry-Run', 'CHUB.EXP.DISTRIB.INSTALLATION .PLANIFIER + app:installer --dry-run', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('mat', 426, 40, 170, 62, '3. Matrice Flotte Live', 'PROC_EP_DST_matrice_flotte · installe / maj_dispo', { ton: 'v', taille: 'petit' });

    s.boite('guard', 22, 140, 174, 102, 'Garde-Fou Absolu Socle', 'Refus FORBIDDEN_BY_RULE sur mon-projet-de-vie (interface standard non désinstallable)', { ton: 'r', plein: true, taille: 'petit' });
    s.boite('t1', 224, 140, 174, 102, 'Temps 1 · Retrait Code Seul', 'app:desinstaller --id <app> --confirmer · fichiers retirés · données PostgreSQL 100 % préservées', { ton: 'p', taille: 'petit' });
    s.boite('t2', 426, 140, 170, 102, 'Temps 2 · Purge RESTRICT', '--purger-donnees --schema --tables --confirmer · DROP TABLE RESTRICT · garde 2BP01 (0 CASCADE)', { ton: 'o', taille: 'petit' });

    s.fleche('pack', 'plan', { par: 'd g', ton: 'm' });
    s.fleche('plan', 'mat', { par: 'd g', ton: 'f' });
    s.fleche('mat', 't1', { par: 'b0.30 h0.82', ton: 'v', via: 120 });
    s.fleche('guard', 't1', { par: 'd g', ton: 'r', tirets: true });
    s.fleche('t1', 't2', { par: 'd g', ton: 'o' });
    return s;
  },
});
