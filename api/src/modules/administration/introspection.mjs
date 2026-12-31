// Introspection des réglages (Axe 4) : carte des réglages, sources du contenu RJSF TM, champs saisis et contrôle des écrans.
// Extrait d'administration/index.mjs pour alléger setup().
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { scan as scanEcrans } from '../../../../m_moteur/api/m_services/m_introspection/m_screen_control.mjs';
import { carteDesReglages as buildCarte, clesConnues } from '../../../../m_moteur/api/m_services/m_introspection/m_settings_map.mjs';
import { TEXTES_DE_TOUT_LE_SITE } from '../../../../m_moteur/api/m_services/m_text/m_catalog.mjs';
import { trousDe } from '../../../../m_moteur/shared/m_text.mjs';
import { CHAMP_LABEL_PREFIX, CHAMPS } from '../../../../m_moteur/api/m_settings/m_fields.mjs';
import { registreDesSaisies } from '../../../../m_moteur/api/m_settings/m_input_fields.mjs';
import { sourcesDesTextes } from '../../../../m_moteur/api/m_services/m_text/m_sources.mjs';
import { SEUIL_PARAMETERS } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { texteDuSite } from '../../../../m_moteur/api/m_services/m_text/m_index.mjs';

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
