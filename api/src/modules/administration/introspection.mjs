// Introspection des réglages (Axe 4) : carte des réglages, sources du contenu RJSF TM, champs saisis et contrôle des écrans.
// Extrait d'administration/index.mjs pour alléger setup().
import { fail } from '../../moteur/m_erreurs.mjs';
import { scan as scanEcrans } from '../../moteur/m_services/m_introspection/m_controle_ecrans.mjs';
import { carteDesReglages as buildCarte, clesConnues } from '../../moteur/m_services/m_introspection/m_carte_reglages.mjs';
import { TEXTES_DE_TOUT_LE_SITE } from '../../moteur/m_services/m_texte/m_catalogue.mjs';
import { trousDe } from '../../../../shared/moteur/m_texte.mjs';
import { CHAMP_LABEL_PREFIX, CHAMPS } from '../../moteur/m_reglages/m_champs.mjs';
import { registreDesSaisies } from '../../moteur/m_reglages/m_champs_saisis.mjs';
import { sourcesDesTextes } from '../../moteur/m_services/m_texte/m_sources.mjs';
import { SEUIL_PARAMETERS } from '../../moteur/m_reglages/m_seuils.mjs';
import { texteDuSite } from '../../moteur/m_services/m_texte/m_index.mjs';

export function createIntrospection(socle) {
  const { parameters } = socle;

  const carteDesReglages = () => {
    let carte;
    try {
      carte = buildCarte(clesConnues({
        parametres: [...parameters.defs.keys()],
        textes: TEXTES_DE_TOUT_LE_SITE,
        trousDe,
        seuils: SEUIL_PARAMETERS,
        libelle: (cle) => texteDuSite(cle),
      }));
    } catch { carte = null; }
    if (!carte) fail('NOT_FOUND', 'Les sources du site ne sont pas sur ce serveur : la carte des réglages ne peut pas les lire.');
    return carte;
  };

  return {
    carteDesReglages,

    sourcesDuContenu() {
      let r;
      try { r = sourcesDesTextes(); } catch { r = null; }
      if (!r) fail('NOT_FOUND', 'Les sources du site ne sont pas sur ce serveur : les sources du contenu ne peuvent pas être lues.');
      let carte = null;
      try { carte = carteDesReglages(); } catch { carte = null; }
      const pagesDuTexte = carte?.reglages?.textes ?? {};
      return {
        sources: r.sources,
        totaux: r.totaux,
        textes: r.textes.filter((t) => !t.sources.includes('statique')).map((t) => ({ ...t, pages: pagesDuTexte[t.cle] ?? [] })),
      };
    },

    champsSaisis(ctx) {
      const state = socle.stateOf(ctx);
      const reglage = (key) => {
        if (!parameters.defs.has(key)) return null;
        const p = parameters.effective(state, key);
        return { key: p.key, value: p.value, revision: p.revision, origin: p.origin, updatedAt: p.updatedAt };
      };
      let carte = null;
      try { carte = carteDesReglages(); } catch { carte = null; }
      const pagesDe = (fichier) => (carte?.pages ?? []).filter((p) => p.composants?.includes(fichier)).map((p) => ({ url: p.url, label: p.label, section: p.section }));
      const champs = registreDesSaisies().map((e) => {
        const label = reglage(e.labelKey);
        const description = reglage(e.descriptionKey);
        return {
          ...e,
          nom: label?.value ?? e.nomDOrigine,
          description: description?.value ?? e.descriptionDOrigine,
          labelParameter: label,
          descriptionParameter: description,
          ecrans: e.ecrans.map((x) => ({ ...x, pages: pagesDe(x.fichier) })),
        };
      });
      const pages = new Set(champs.flatMap((c) => c.ecrans.flatMap((x) => x.pages.map((p) => p.url))));
      return {
        champs,
        totaux: {
          champs: champs.length,
          reliesAuxCalculs: champs.filter((c) => c.champDuDictionnaire).length,
          sansEcran: champs.filter((c) => !c.ecrans.length).length,
          pages: pages.size,
        },
      };
    },

    controleEcrans(ctx) {
      const report = scanEcrans();
      if (!report) fail('NOT_FOUND', 'Les sources du site ne sont pas sur ce serveur : le contrôle des écrans ne peut pas les lire.');
      const state = socle.stateOf(ctx);
      const champs = (report.champs ?? []).map((c) => {
        if (!Object.hasOwn(CHAMPS, c.champ)) return c;
        const p = parameters.effective(state, CHAMP_LABEL_PREFIX + c.champ);
        return {
          ...c,
          nomDOrigine: c.nom,
          nom: p.value,
          labelParameter: { key: p.key, revision: p.revision, origin: p.origin, updatedAt: p.updatedAt },
        };
      });
      return { ...report, champs };
    },
  };
}
