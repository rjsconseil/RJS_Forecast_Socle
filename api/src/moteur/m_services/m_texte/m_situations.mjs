// RJSF Texte Management › situations : le contenu écrit SELON LA SITUATION.
//
// Source unique (Lot S3d) : l'inventaire `SITUATIONS` et ses tons `TONS` sont dérivés directement de
// `shared/diagnostics.mjs` (le même catalogue qui peuple la table PostgreSQL `PARAM_diagnostics` et pilote le
// cadre unique `evaluerDiagnostic`). Zéro phrase écrite en dur dans le code (`enDur === 0`) : chaque cas non
// silencieux pointe sur sa clé du catalogue RJSF TM, réglable dans Réglages.
import { situationsDuCatalogue, TONS } from '../../../../../shared/moteur/m_diagnostics.mjs';

export { TONS };
export const SITUATIONS = situationsDuCatalogue();

/** Inventaire lisible des situations : chaque cas avec sa phrase en clair (catalogue en vigueur, lu depuis PARAM_diagnostics). */
export function situationsDeclarees(texteEnVigueur) {
  return situationsDuCatalogue().map((s) => {
    const lignes = (s.inventaire ?? []).map((c) => ({
      quand: c.quand,
      ton: c.ton,
      tonLibelle: TONS[c.ton],
      cle: c.texte ?? null,
      texte: c.texte ? texteEnVigueur(c.texte) : c.enDur ?? null,
      reglable: Boolean(c.texte),
    }));
    return {
      cle: s.cle,
      famille: s.famille,
      titre: s.titre,
      ou: s.ou,
      source: s.source,
      cas: lignes,
      reglables: lignes.filter((c) => c.reglable).length,
      enDur: lignes.filter((c) => c.texte && !c.reglable).length,
    };
  });
}
