import { Injectable, inject } from '@angular/core';
import { cents, enCentimes, parseAmount, shortDate } from '../../../core/format';
import { texteDuSite } from '../../../core/textes';
import { traduireErreurTampon } from '../../../platform/tampon';
import { FamilleAcces } from '../famille-acces';
import { FamilleFoyer } from '../famille-foyer';
import { effetsDuMouvement } from '../famille-effets';
import type { Champ, ChoixDeChamp, LigneDeResume, Saisie } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import { imageDuPoste } from '../famille-images';
import { jourLocal } from '../famille-jours';
import type { ApercuMouvement, Ecarte, LectureFiche, Mouvement, PosteAuChoix, ProjetAuChoix } from '../famille-modeles';
import { champ, depuisListe, depuisNoms, depuisTitres, depuisVisages, enEtape, enSaisie, enTexte } from './champs';

/** Les sortes de mouvement et de document, avec leur image et ce qu'elles veulent dire. */
const NATURES: Record<string, readonly [signe: string, aide: string]> = {
  depense: ['🛒', 'libelle.famille.nature.depense-aide'], recette: ['💶', 'libelle.famille.nature.recette-aide'],
  versement: ['🏡', 'libelle.famille.nature.versement-aide'], remboursement: ['🤝', 'libelle.famille.nature.remboursement-aide'],
};
const DOCUMENTS: Record<string, readonly [signe: string, aide: string]> = {
  note: ['📝', 'libelle.famille.document.note-aide'], lien: ['🔗', 'libelle.famille.document.lien-aide'],
};
const expliques = (choix: readonly ChoixDeChamp[], mots: typeof NATURES): ChoixDeChamp[] => choix.map((c) => (mots[c.valeur] ? { ...c, signe: mots[c.valeur][0], aide: texteDuSite(mots[c.valeur][1]) } : c));

export interface ChoixDuMouvement { postes: readonly PosteAuChoix[]; projets: readonly ProjetAuChoix[] }

/** Saisir, régler, écarter et documenter un mouvement ; chaque effet se lit avant de valider. */
@Injectable({ providedIn: 'root' })
export class GestesMouvements {
  private readonly acces = inject(FamilleAcces);
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(FamilleFoyer);
  private readonly membres = () => depuisVisages(this.foyer.membres());
  private readonly nomDe = (id: string) => this.foyer.membres().find((m) => m.id === id)?.nom ?? '';
  /** « Ce que ça change » ne montre que ce qui change ; si rien ne bouge, on montre où on en est. */
  private readonly effets = (brut: ApercuMouvement) => {
    const effets = effetsDuMouvement(brut, this.nomDe), changees = effets.lignes.filter((l) => l.avantCents !== l.apresCents);
    return changees.length ? { ...effets, lignes: changees } : effets;
  };

  private champs({ postes, projets }: ChoixDuMouvement, creation: boolean): Champ[] {
    const est = (...natures: string[]) => (s: Saisie) => natures.includes(String(s['nature'])) && s['prive'] !== true;
    const lots = (s: Saisie) => depuisNoms(projets.find((p) => p.id === s['projetId'])?.lots ?? []);
    const { gerer } = this.foyer.droits();
    const poche = this.foyer.foyer()?.argentDePoche ?? false;
    return [
      ...enEtape('libelle.famille.etape.operation', [
        ...(creation && gerer ? [champ('nature', 'choix', 'libelle.site.project-detail.nature', { requis: true, choix: () => expliques(depuisListe(this.foyer.liste('familleNature')), NATURES) })] : []),
        ...(creation && gerer && poche ? [champ('prive', 'case', 'libelle.famille.champ.prive', { aide: 'libelle.famille.aide.prive', visible: (s) => s['nature'] === 'depense' })] : []),
        champ('libelle', 'texte', 'libelle.commun.libelle', { requis: true }),
        champ('montant', 'montant', 'libelle.commun.montant', { requis: true }),
        champ('datePrevue', 'date', 'libelle.commun.date-prevue', { requis: true }),
      ]),
      ...enEtape('libelle.famille.etape.compte', [
        champ('posteId', 'choix', 'libelle.famille.champ.poste', {
          vide: 'libelle.famille.vide.sans-poste', visible: (s) => ['depense', 'recette'].includes(String(s['nature'])),
          choix: (s) => postes.filter((p) => p.sens === s['nature']).map((p) => ({ valeur: p.id, libelle: `${imageDuPoste(p.nom, p.groupe)} ${p.nom}` })),
        }),
        champ('projetId', 'choix', 'libelle.commun.projet', { vide: 'libelle.quotidien.vues.aucun-projet', choix: () => depuisTitres(projets), visible: est('depense') }),
        champ('lotId', 'choix', 'libelle.famille.champ.lot', { vide: 'libelle.famille.vide.hors-lot', choix: lots, visible: (s) => est('depense')(s) && lots(s).length > 0 }),
        champ('source', 'choix', 'libelle.famille.champ.source', { requis: true, choix: () => depuisListe(this.foyer.liste('familleSource')), visible: (s) => est('depense')(s) && !!s['projetId'] }),
      ]),
      ...enEtape('libelle.famille.etape.qui-paie', [
        champ('payeurId', 'choix', 'libelle.famille.champ.payeur', { vide: 'libelle.famille.vide.pot-commun', choix: this.membres, visible: est('depense') }),
        champ('payeurId', 'choix', 'libelle.patrimoine.situation.verse-par', { requis: true, choix: this.membres, visible: est('versement', 'remboursement') }),
        champ('beneficiaireId', 'choix', 'libelle.famille.champ.qui-recoit', { vide: 'libelle.famille.vide.pot-commun', choix: this.membres, visible: est('recette') }),
        champ('beneficiaireId', 'choix', 'libelle.famille.champ.membre-rembourse', { requis: true, choix: this.membres, visible: est('remboursement') }),
        champ('regle', 'choix', 'libelle.famille.champ.regle', { vide: 'libelle.famille.vide.regle-du-poste', aide: 'libelle.famille.aide.regle', choix: () => depuisListe(this.foyer.liste('familleCle'), ['montant_fixe']), visible: est('depense') }),
        champ('membreId', 'choix', 'libelle.famille.champ.membre-concerne', { requis: true, choix: this.membres, visible: (s) => est('depense')(s) && s['regle'] === 'personnel' }),
      ]),
      ...enEtape('libelle.famille.etape.reglement', [
        ...(creation ? [
          champ('dejaRegle', 'case', 'libelle.famille.champ.deja-regle'),
          champ('datePaiement', 'date', 'libelle.famille.champ.date-paiement', { requis: true, visible: (s) => s['dejaRegle'] === true }),
          champ('dateImputation', 'date', 'libelle.famille.champ.date-imputation', { aide: 'libelle.famille.aide.date-imputation', visible: (s) => s['dejaRegle'] === true }),
        ] : []),
        champ('note', 'zone', 'libelle.astra.historique.note'),
      ]),
    ];
  }

  /** Saisir depuis n'importe quelle page : les postes et les projets proposés se lisent à l'ouverture. */
  async saisir(valeurs: Saisie = {}): Promise<void> {
    try {
      this.creer(await this.acces.lire('CHUB.FAMILLE.MOUVEMENTS.LISTER', { taille: 1 }), jourLocal(), valeurs);
    } catch (erreur) {
      this.gestes.annoncer(traduireErreurTampon(erreur).messageUtilisateur, true);
    }
  }

  /** Corriger depuis n'importe quelle liste : la fiche complète et les choix se lisent à l'ouverture. */
  async corriger(id: string): Promise<void> {
    try {
      const [fiche, choix] = await Promise.all([this.acces.lire('CHUB.FAMILLE.MOUVEMENTS.FICHE.LIRE', { id }), this.acces.lire('CHUB.FAMILLE.MOUVEMENTS.LISTER', { taille: 1 })]);
      this.modifier(fiche, choix);
    } catch (erreur) {
      this.gestes.annoncer(traduireErreurTampon(erreur).messageUtilisateur, true);
    }
  }

  creer(choix: ChoixDuMouvement, jour: string, valeurs: Saisie = {}): void {
    const composer = ({ dejaRegle, ...entree }: Record<string, unknown>, saisie: Saisie) => ({ nature: saisie['nature'], ...entree, prive: saisie['nature'] === 'depense' && saisie['prive'] === true, statut: dejaRegle ? 'regle' : 'prevu' });
    this.gestes.ouvrir({
      cle: 'mouvement', titre: 'libelle.quotidien.gestion.saisir-un-mouvement', demande: 'CHUB.FAMILLE.MOUVEMENTS.CREER', champs: this.champs(choix, true),
      valeurs: { nature: 'depense', source: 'cycle', datePrevue: jour, datePaiement: jour, prive: !this.foyer.droits().gerer, ...valeurs },
      composer, valider: 'libelle.famille.geste.ajouter-le-mouvement', message: 'libelle.famille.message.mouvement-ajoute', apercu: { demande: 'CHUB.FAMILLE.MOUVEMENTS.APERCEVOIR', projeter: this.effets },
    });
  }

  modifier({ mouvement: m }: LectureFiche, choix: ChoixDuMouvement): void {
    const reste = m.etat === 'regle' ? ['montant', 'datePrevue', 'source'] : [];
    const poste = (id: string | null) => choix.postes.find((p) => p.id === id)?.nom ?? texteDuSite('libelle.famille.vide.sans-poste');
    this.gestes.ouvrir({
      cle: 'mouvement', titre: 'libelle.famille.geste.modifier-un-mouvement', sujet: m.libelle, demande: 'CHUB.FAMILLE.MOUVEMENTS.MODIFIER', fixe: { id: m.id }, revision: m.revision ?? undefined,
      champs: this.champs(choix, false).filter((c) => !reste.includes(c.cle)),
      valeurs: {
        nature: m.nature, prive: m.prive, libelle: m.libelle, montant: enSaisie(m.montantPrevuCents), datePrevue: m.datePrevue, posteId: enTexte(m.posteId), payeurId: enTexte(m.payeurId), beneficiaireId: enTexte(m.beneficiaireId),
        projetId: enTexte(m.projetId), lotId: enTexte(m.lotId), source: m.source, regle: enTexte(m.regle), membreId: enTexte(m.membreId), note: m.note,
      },
      // Avant de valider, on relit ce qui change, avant et après.
      resume: (s) => changements([
        ['libelle.commun.libelle', m.libelle, String(s['libelle'])],
        ...(reste.length ? [] : [['libelle.commun.montant', cents(m.montantPrevuCents), montantSaisi(s['montant'])], ['libelle.commun.date-prevue', shortDate(m.datePrevue), shortDate(String(s['datePrevue']))]] as Changement[]),
        ['libelle.famille.champ.poste', poste(m.posteId), poste(enTexte(s['posteId'] as string) || null)],
        ...(m.nature === 'depense' && !m.prive ? [['libelle.famille.champ.payeur', this.payeur(m.payeurId), this.payeur(enTexte(s['payeurId'] as string) || null)]] as Changement[] : []),
      ]),
    });
  }

  /** La fiche de confirmation d'un règlement : cycle, poste, projet et lot, patrimoine et solde de chacun, avant et après. */
  regler(m: Pick<Mouvement, 'id' | 'nature' | 'libelle' | 'revision' | 'montantCents' | 'prive' | 'payeurId'>, jour: string): void {
    this.gestes.ouvrir({
      cle: 'regler', titre: m.nature === 'recette' ? 'libelle.famille.geste.confirmer-la-reception' : 'libelle.famille.geste.confirmer-le-reglement', sujet: m.libelle,
      demande: 'CHUB.FAMILLE.MOUVEMENTS.REGLER', fixe: { id: m.id }, revision: m.revision ?? undefined, complet: true, valider: 'libelle.famille.action.confirmer', message: 'libelle.famille.message.regle',
      champs: [
        champ('montantRegle', 'montant', 'libelle.famille.champ.montant-regle', { requis: true }),
        champ('datePaiement', 'date', 'libelle.famille.champ.date-paiement', { requis: true }),
        champ('dateImputation', 'date', 'libelle.famille.champ.date-imputation', { aide: 'libelle.famille.aide.date-imputation' }),
        ...(m.nature === 'depense' && !m.prive ? [champ('payeurId', 'choix', 'libelle.famille.champ.payeur', { vide: 'libelle.famille.vide.pot-commun', choix: this.membres })] : []),
        champ('note', 'zone', 'libelle.astra.historique.note'),
      ],
      valeurs: { montantRegle: enSaisie(m.montantCents), datePaiement: jour, payeurId: enTexte(m.payeurId) },
      composer: sansChampVide('dateImputation', 'note'),
      apercu: { demande: 'CHUB.FAMILLE.MOUVEMENTS.APERCEVOIR', fixe: { mouvementId: m.id }, sans: ['id'], projeter: this.effets },
      apres: (r) => this.proposerDAnnuler('libelle.famille.message.regle', 'CHUB.FAMILLE.MOUVEMENTS.ANNULER_REGLEMENT', r, 'libelle.famille.message.reglement-annule'),
    });
  }

  private payeur(id: string | null): string { return id ? this.nomDe(id) : texteDuSite('libelle.famille.vide.pot-commun'); }

  annulerReglement(m: Mouvement): void { void this.gestes.faire('CHUB.FAMILLE.MOUVEMENTS.ANNULER_REGLEMENT', { id: m.id }, m.revision ?? undefined, 'libelle.famille.message.reglement-annule'); }
  retablir(m: Ecarte): void { void this.gestes.faire('CHUB.FAMILLE.MOUVEMENTS.RETABLIR', { id: m.id }, m.revision, 'libelle.famille.message.retabli'); }

  /** Un doigt a glissé ? Le geste qu'on vient de faire se reprend depuis l'annonce, sur la version qu'il vient d'écrire. */
  private proposerDAnnuler(message: string, demande: 'CHUB.FAMILLE.MOUVEMENTS.ANNULER_REGLEMENT' | 'CHUB.FAMILLE.MOUVEMENTS.RETABLIR', resultat: Record<string, unknown>, retour: string): void {
    this.gestes.annoncer(texteDuSite(message), false, () => void this.gestes.faire(demande, { id: resultat['mouvementId'] }, Number(resultat['revision']), retour));
  }

  ecarter(m: Mouvement): void {
    let definitif = false;
    this.gestes.ouvrir({
      cle: 'ecarter', titre: 'libelle.famille.geste.ecarter-un-mouvement', sujet: m.libelle, demande: 'CHUB.FAMILLE.MOUVEMENTS.ECARTER', fixe: { id: m.id }, revision: m.revision ?? undefined, complet: true, valider: 'libelle.famille.action.ecarter', danger: true,
      champs: [
        champ('motif', 'texte', 'libelle.quotidien.indicateurs.pourquoi', { aide: 'libelle.famille.aide.ecarter' }),
        ...(m.serieId ? [] : [champ('definitif', 'case', 'libelle.famille.champ.supprimer', { aide: 'libelle.famille.aide.supprimer' })]),
      ],
      composer: (entree) => { definitif = entree['definitif'] === true; return entree; },
      apres: (r) => { if (!definitif) this.proposerDAnnuler('libelle.famille.message.ecarte', 'CHUB.FAMILLE.MOUVEMENTS.RETABLIR', r, 'libelle.famille.message.retabli'); },
    });
  }

  joindre(id: string): void {
    this.gestes.ouvrir({
      cle: 'joindre', titre: 'libelle.famille.geste.joindre', demande: 'CHUB.FAMILLE.MOUVEMENTS.JOINDRE', fixe: { id }, valeurs: { type: 'note' },
      champs: [
        champ('type', 'choix', 'libelle.parcours.demarrage.type', { requis: true, choix: () => expliques(depuisListe(this.foyer.liste('familleTypePiece')), DOCUMENTS) }),
        champ('libelle', 'texte', 'libelle.famille.champ.titre', { requis: true }),
        champ('contenu', 'texte', 'libelle.famille.champ.adresse-du-lien', { requis: true, aide: 'libelle.famille.aide.adresse-du-lien', visible: (s) => s['type'] === 'lien' }),
        champ('contenu', 'zone', '§champ.texte-de-la-note=Texte de la note§', { requis: true, visible: (s) => s['type'] !== 'lien' }),
      ],
    });
  }
}

type Changement = readonly [cle: string, avant: string, apres: string];
/** Ce qui change dans une correction : « 118,00 € → 120,00 € ». On redit la saisie, on ne calcule rien. */
function changements(champs: readonly Changement[]): LigneDeResume[] {
  const lignes = champs.filter(([, avant, apres]) => avant !== apres).map(([cle, avant, apres]): LigneDeResume => ({ libelle: texteDuSite(cle), valeur: `${avant} → ${apres}`, ton: 'attente' }));
  return lignes.length ? lignes : [{ libelle: texteDuSite('libelle.famille.resume.rien-ne-change'), valeur: '' }];
}
const montantSaisi = (saisi: unknown): string => { const lu = parseAmount(String(saisi ?? '')); return typeof lu === 'number' ? cents(enCentimes(lu)) : '…'; };

/** Retire de l'envoi les champs restés vides, pour que le serveur garde ce qu'il connaît. */
const sansChampVide = (...cles: string[]) => (entree: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(entree).filter(([cle, valeur]) => !cles.includes(cle) || (valeur !== null && valeur !== '')));
