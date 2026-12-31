// Budget partagé : ses postes, leurs plafonds, et ses échéances régulières.
import { today } from '../../../../../m_moteur/api/m_clock.mjs';
import { date } from '../../../../../m_moteur/api/m_validation.mjs';
import { verifierVersion } from '../../../produit/traduction.mjs';
import { arreterSerie } from '../gestes.mjs';
import { SERIE } from './vocabulaire.mjs';

export function createStructure(socle, acces, { nom, droits, gestes, portees: { porteeStructure } }) {
  const { om } = socle;
  /** Applique un geste à un poste ou à une échéance régulière ; `mot` lit l'objet dans les mots du contrat quand sa version est vérifiée. */
  const surLObjet = (action, kind, cle, mot, geste) => (ctx, id, input) => om.command(`${nom}${action}`, ctx, { ...input, [cle]: id }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const objet = acces.exiger(tx.draft, ctx, kind, id);
    verifierVersion(om, mot(tx.draft), objet, input);
    geste(tx, ctx, objet, input);
    return { [cle]: id, revision: objet.revision };
  });

  const creerPoste = (ctx, input) => om.command(`${nom}CreerPoste`, ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    return { posteId: gestes.saisirPoste(tx, porteeStructure(ctx), input).id };
  }, { creation: true });
  const modifierPoste = surLObjet('ModifierPoste', 'costCenter', 'posteId', (etat) => ({ lire: (p) => acces.lirePoste(etat, p) }), (tx, ctx, poste, input) => gestes.modifierPoste(tx, porteeStructure(ctx), poste, input));

  const creerSerie = (ctx, input) => om.command(`${nom}CreerSerie`, ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    return { serieId: gestes.saisirSerie(tx, porteeStructure(ctx), input).id };
  }, { creation: true });
  const modifierSerie = surLObjet('ModifierSerie', 'recurrence', 'serieId', () => SERIE, (tx, ctx, serie, input) => om.update(tx, serie, gestes.modifierSerie(tx, porteeStructure(ctx), serie, input).patch));
  /** Une échéance arrêtée garde ses paiements passés et n'attend plus rien après sa fin. */
  const arreter = surLObjet('ArreterSerie', 'recurrence', 'serieId', () => SERIE, (tx, _ctx, serie, input) => om.update(tx, serie, arreterSerie(serie, { fin: date('fin', input.fin) ?? today() })));

  return { creerPoste, modifierPoste, creerSerie, modifierSerie, arreterSerie: arreter };
}
