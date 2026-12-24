// Le mois pas à pas : le serveur dit où en est chaque étape et pourquoi ; ce fichier le met en phrases et dit où aller.
import { shortDate } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import { familleUrl, lienVers, type LienFamille } from '../famille-parcours';
import { moisDuCycle } from './famille-jours';
import type { EtapeDuMois } from './famille-modeles';

/** L'humeur du mois : un signe, un mot, et la phrase qu'on lit au conseil de famille. */
export const HUMEURS = {
  vide: { signe: '🌱', texte: 'libelle.famille.humeur.vide', phrase: 'libelle.famille.humeur.vide.phrase' },
  bien: { signe: '☀️', texte: 'libelle.famille.humeur.bien', phrase: 'libelle.famille.humeur.bien.phrase' },
  serre: { signe: '⛅', texte: 'libelle.famille.mois.a-surveiller', phrase: 'libelle.famille.humeur.serre.phrase' },
  rouge: { signe: '🌧️', texte: 'libelle.famille.humeur.rouge', phrase: 'libelle.famille.humeur.rouge.phrase' },
} as const;

export interface EtapeVue extends EtapeDuMois, LienFamille { icone: string; titre: string; phrase: string; agir: string }

const ETAPES: Record<string, { icone: string; titre: string }> = {
  preparer: { icone: 'budget', titre: 'libelle.famille.mois.preparer' },
  vivre: { icone: 'mouvements', titre: 'libelle.famille.mois.vivre' },
  decider: { icone: 'membres', titre: 'libelle.famille.mois.decider' },
  avancer: { icone: 'projets', titre: 'libelle.famille.mois.avancer' },
  conclure: { icone: 'recapitulatif', titre: 'libelle.famille.mois.conclure' },
};

/** Chaque motif du serveur : sa phrase, le bouton qui y répond et, s'il ne désigne pas un objet, la page qui le règle. */
const MOTIFS: Record<string, { phrase: string; agir: string; page: string }> = {
  'sans-revenu': { phrase: 'libelle.famille.mois.sans-revenu', agir: 'libelle.famille.agir.sans-revenu', page: 'budget' },
  'sans-depense': { phrase: 'libelle.famille.mois.sans-depense', agir: 'libelle.famille.agir.sans-depense', page: 'budget' },
  'sans-plafond': { phrase: 'libelle.famille.mois.sans-plafond', agir: 'libelle.famille.agir.sans-plafond', page: 'plafonds' },
  pret: { phrase: 'libelle.famille.mois.pret', agir: 'libelle.famille.agir.voir-le-budget', page: 'budget' },
  retard: { phrase: 'libelle.famille.mois.retard', agir: 'libelle.famille.agir.retard', page: 'mouvements' },
  decouvert: { phrase: 'libelle.famille.mois.decouvert', agir: 'libelle.famille.agir.decouvert', page: 'recapitulatif' },
  plafond: { phrase: 'libelle.famille.mois.plafond', agir: 'libelle.famille.agir.plafond', page: 'plafonds' },
  prochaine: { phrase: 'libelle.famille.mois.prochaine', agir: 'libelle.famille.agir.prochaine', page: 'mouvements' },
  tranquille: { phrase: 'libelle.famille.mois.tranquille', agir: 'libelle.famille.agir.prochaine', page: 'mouvements' },
  'mon-avis': { phrase: 'libelle.famille.mois.mon-avis', agir: 'libelle.famille.agir.repondre', page: 'votes' },
  'les-autres': { phrase: 'libelle.famille.mois.les-autres', agir: 'libelle.famille.agir.les-autres', page: 'votes' },
  'rien-a-decider': { phrase: 'libelle.famille.mois.rien-a-decider', agir: 'libelle.famille.agir.voir-les-votes', page: 'votes' },
  'mes-retards': { phrase: 'libelle.famille.mois.mes-retards', agir: 'libelle.famille.agir.mes-retards', page: 'taches' },
  demande: { phrase: 'libelle.famille.mois.demande', agir: 'libelle.famille.agir.demande', page: 'projets' },
  enveloppe: { phrase: 'libelle.famille.mois.enveloppe', agir: 'libelle.famille.agir.enveloppe', page: 'projets' },
  'leurs-retards': { phrase: 'libelle.famille.mois.leurs-retards', agir: 'libelle.famille.agir.leurs-retards', page: 'taches' },
  'mes-taches': { phrase: 'libelle.famille.mois.mes-taches', agir: 'libelle.famille.agir.voir-les-taches', page: 'taches' },
  'rien-a-faire': { phrase: 'libelle.famille.mois.rien-a-faire', agir: 'libelle.famille.agir.voir-les-projets', page: 'projets' },
  'sans-projet': { phrase: 'libelle.famille.mois.sans-projet', agir: 'libelle.famille.agir.voir-les-projets', page: 'projets' },
  cloture: { phrase: 'libelle.famille.mois.cloture', agir: 'libelle.famille.agir.cloture', page: 'cloture' },
  'conseil-tenu': { phrase: 'libelle.famille.mois.conseil-tenu', agir: 'libelle.famille.agir.relire-le-conseil', page: 'conseil' },
  'conseil-bientot': { phrase: 'libelle.famille.mois.conseil-bientot', agir: 'libelle.famille.agir.conseil', page: 'conseil' },
  'plus-tard': { phrase: 'libelle.famille.mois.plus-tard', agir: 'libelle.famille.agir.conseil', page: 'conseil' },
};
/** Ces motifs désignent un objet : l'étape ouvre directement cet objet. */
const PRECIS = ['retard', 'prochaine', 'mon-avis', 'mes-retards', 'demande', 'enveloppe', 'cloture'];

function lienDe(e: EtapeDuMois): LienFamille {
  if (!PRECIS.includes(e.motif) || !e.cibleType || !e.cibleId) return { lien: familleUrl(MOTIFS[e.motif]?.page ?? ''), requete: {} };
  const lien = lienVers(e.cibleType, e.cibleId, e.projetId);
  return e.cibleType === 'projet' ? { ...lien, requete: { onglet: 'finances' } } : lien;
}

export const etapesVues = (etapes: readonly EtapeDuMois[]): EtapeVue[] => etapes.map((e) => {
  const { icone, titre } = ETAPES[e.id], motif = MOTIFS[e.motif];
  const sujet = e.motif === 'cloture' && e.sujet ? moisDuCycle(e.sujet) : e.sujet;
  return { ...e, ...lienDe(e), icone, titre: texteDuSite(titre), phrase: texteDuSite(motif.phrase, { nombre: e.nombre ?? 0, sujet: sujet ?? '', date: shortDate(e.date), montant: e.montantCents ?? 0 }), agir: texteDuSite(motif.agir) };
});

/** La première étape qui demande un geste, sinon la première à surveiller ; `null` quand tout est à jour. */
export const etapeQuiPresse = (etapes: readonly EtapeVue[]): EtapeVue | null => etapes.find((e) => e.etat === 'a_faire') ?? etapes.find((e) => e.etat === 'a_surveiller') ?? null;
