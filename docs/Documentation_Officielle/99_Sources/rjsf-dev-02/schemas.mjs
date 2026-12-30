// Schémas vectoriels de RJSF-DEV-02 (Interface V1 Forge Forecast : Couverture, Gabarit MPV, Graphe 6 Écrans & Visualiseur IDs).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverForgeUi() {
  const iso = new Iso(540, 355, { ox: 205, oy: 262, echelle: 0.84 });
  const tBack = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const tChub = ['#38bdf8', '#0284c7', '#0369a1', '#e0f2fe'];
  const tZt = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];
  const tCadre = ['#818cf8', '#4f46e5', '#3730a3', '#c7d2fe'];
  const tUi = ['#e2e8f0', '#94a3b8', '#64748b', '#ffffff'];

  iso.volume(-145, -65, 0, 290, 130, 18, tBack);
  iso.texte('gauche', 0, 65, 9, '5 Lignes N2 (FAP · FLG · FID · FMI · FCH) + VCI', { taille: 8.4 });

  iso.volume(-140, -58, 26, 280, 116, 20, tChub);
  iso.texte('gauche', 0, 58, 36, 'CHUB #2 · CHUB.DEV.* (24) + CHUB.2IAM.* (7)', { taille: 8.6 });

  iso.volume(-136, -54, 54, 272, 108, 22, tZt);
  iso.texte('gauche', 0, 54, 65, 'Zone Tampon (ForgeStore + ForgeAcces · Frontière #1)', { taille: 8.4 });

  iso.volume(-132, -48, 84, 264, 96, 22, tCadre);
  iso.texte('gauche', 0, 48, 95, 'Cadre 1 MPV (suite-shell + Rail 5 Modules + Inspecteur)', { taille: 8.2 });

  iso.volume(-126, -42, 114, 252, 84, 22, tUi);
  iso.texte('gauche', 0, 42, 125, '6 Écrans V1 Forge · Humain + IA (2IAM)', { taille: 8.8, couleur: '#0f172a' });

  iso.legende([126, -42, 125], 362, 112, '6 Écrans V1 Forge', 'Apps · Atelier · Transv. · IDs · CHUB · Logs', { couleur: '#f1f5f9', taille: 9.2 });
  iso.legende([132, -48, 95], 362, 168, 'Cadre 1 Style MPV', 'Bandeau · + Nouveau · Rail 5 modules', { couleur: '#c7d2fe', taille: 9.2 });
  iso.legende([136, -54, 65], 362, 224, 'Zone Tampon + 2IAM', 'attribut="..." · Visualiseur découpé', { couleur: '#99f6e4', taille: 9.2 });
  iso.legende([140, -58, 36], 362, 280, 'CHUB #2 & 5 Lignes N2', '0 logique UI · 0 impact Jambe 1', { couleur: '#bae6fd', taille: 9.2 });

  return iso.html();
}

export default () => ({
  gabaritMpvForge() {
    const s = new Scene(620, 340);
    s.zone(10, 10, 600, 320, 'Anatomie du Cadre 1 MPV (<rjs-suite-shell>) spécialisé pour Forge Forecast (/forge)', { ton: 'n' });

    s.boite('band', 24, 34, 572, 34, '1. Bandeau de parcours teinté (.astra-part-band + .astra-part-steps)', 'Identité Forge Forecast + 6 étapes cliquables avec état actif', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('title', 24, 76, 572, 42, '2. Barre de titre collante (.astra-titlebar + .astra-tabs)', 'Titre + aide · Bouton [+ Nouveau] (+) · 6 onglets horizontaux avec badges live (6 N3, 77 IDs, 2 inst.)', { ton: 'v', taille: 'petit' });
    s.boite('alert', 24, 126, 572, 26, '3. Bannière transverse (.astra-closing-banner) : alerte IDs sync=0, orphelin VCI ou violation R1/R2/R3', '', { ton: 'o', taille: 'petit' });

    s.boite('main', 24, 162, 372, 108, '4 A. Écran métier principal (.astra-screen)', 'Présentation pure Angular · 0 calcul JS · RJSF TM · [rjs2iam] + attribut="..." · <rjs-id2iam-pill> · Table 4 col. CHUB', { ton: 'b', taille: 'petit' });
    s.boite('rail', 408, 162, 188, 108, '4 B. Boîte à outils (.astra-rail)', '1. Focus · 2. Actions · 3. Filtres · 4. Créer · 5. Ponts chiffrés & Santé', { ton: 'p', taille: 'petit' });

    s.boite('insp', 24, 280, 572, 38, '5. Bandeau Inspecteur 2IAM (N3FRG202ANDZONE_INSPECTEUR_2IAM) + Barre mobile (< 768 px)', 'Statut taggué triggerUiId → targetUiId → backendActionId · ID découpé · Lien direct Voir le log Back (runId)', { ton: 'f', taille: 'petit' });
    return s;
  },
  grapheSixEcransV1() {
    const s = new Scene(620, 290);
    s.zone(10, 10, 600, 270, 'Graphe des 6 Écrans V1 de Forge Forecast & Lignes de Service N2 associées', { ton: 'm' });

    s.boite('e1', 24, 38, 178, 66, '1. Catalogue N3', 'N3FRG01END · /forge (FAP + FLG)', { ton: 'v', taille: 'petit' });
    s.boite('e2', 220, 38, 180, 66, '2. Atelier N3 / N2', 'N3FRG11END · /creer (FAP + FLG)', { ton: 'b', taille: 'petit' });
    s.boite('e3', 418, 38, 178, 66, '3. Transverses & Perf', 'N3FRG402END · /transverses (FLG)', { ton: 'o', taille: 'petit' });

    s.boite('e4', 24, 152, 178, 66, '4. Usine IDs & 2IAM', 'N3FRG21END · /manuel (FID+FMI+VCI)', { ton: 'f', taille: 'petit' });
    s.boite('e5', 220, 152, 180, 66, '5. Console CHUB', 'N3FRG392END · /chub (FCH · L5)', { ton: 'p', taille: 'petit' });
    s.boite('e6', 418, 152, 178, 66, '6. Journal & P95', 'N3FRG31END · /journal-2iam (FAP)', { ton: 'n', taille: 'petit' });

    s.boite('zt', 24, 234, 572, 34, 'Zone Tampon unique ForgeStore + ForgeAcces (Frontière #1) → CHUB #2 (24 CHUB.DEV.* + 7 CHUB.2IAM.*)', '', { ton: 'm', plein: true, taille: 'petit' });

    s.fleche('e1', 'e2', { par: 'd g', ton: 'v', double: true });
    s.fleche('e2', 'e3', { par: 'd g', ton: 'b' });
    s.fleche('e1', 'e4', { par: 'b h', ton: 'f' });
    s.fleche('e2', 'e5', { par: 'b h', ton: 'p', tirets: true });
    s.fleche('e4', 'e6', { par: 'b0.5 b0.5', ton: 'n', tirets: true });
    return s;
  },
  visualiseurIdDecoupe() {
    const s = new Scene(620, 168);
    s.zone(10, 10, 600, 148, 'Composant <rjs-id2iam-pill> — Décomposition visuelle instantanée d’un identifiant 2IAM', { ton: 'f' });

    s.boite('s1', 24, 42, 82, 54, 'Espace', 'N2 (table N2)', { ton: 'm', taille: 'petit' });
    s.boite('s2', 114, 42, 92, 54, 'Trigramme', 'VCI (module)', { ton: 'v', taille: 'petit' });
    s.boite('s3', 214, 42, 114, 54, 'Séquence', '#35 (code 352)', { ton: 'b', taille: 'petit' });
    s.boite('s4', 336, 42, 74, 54, 'Fin', 'AND', { ton: 'o', taille: 'petit' });
    s.boite('s5', 418, 42, 178, 54, 'Attribut code', 'BACK_VERIFIER_COHERENCE', { ton: 'f', taille: 'petit' });

    s.boite('raw', 24, 110, 572, 34, 'Chaîne brute machine : N2VCI352ANDBACK_VERIFIER_COHERENCE_IDS · [Copier] · [Voir fichier:L.21] · [Sync = 1]', '', { ton: 'n', taille: 'petit' });
    return s;
  },
});
