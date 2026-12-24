import { Injectable, inject } from '@angular/core';
import { traduireErreurTampon } from '../../../platform/tampon';
import { FamilleAcces } from '../famille-acces';
import { FamilleFoyer } from '../famille-foyer';
import { effetsDuMouvement } from '../famille-effets';
import type { Champ, Saisie } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import { jourLocal } from '../famille-jours';
import type { ApercuMouvement, Ecarte, LectureFiche, Mouvement, PosteAuChoix, ProjetAuChoix } from '../famille-modeles';
import { champ, depuisListe, depuisNoms, depuisTitres, depuisVisages, enEtape, enSaisie, enTexte } from './champs';

export interface ChoixDuMouvement { postes: readonly PosteAuChoix[]; projets: readonly ProjetAuChoix[] }

/** Saisir, régler, écarter et documenter un mouvement ; chaque effet se lit avant de valider. */
@Injectable({ providedIn: 'root' })
export class GestesMouvements {
  private readonly acces = inject(FamilleAcces);
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(FamilleFoyer);
  private readonly membres = () => depuisVisages(this.foyer.membres());
  private readonly nomDe = (id: string) => this.foyer.membres().find((m) => m.id === id)?.nom ?? '';
  private readonly effets = (brut: ApercuMouvement) => effetsDuMouvement(brut, this.nomDe);

  private champs({ postes, projets }: ChoixDuMouvement, creation: boolean): Champ[] {
    const est = (...natures: string[]) => (s: Saisie) => natures.includes(String(s['nature'])) && s['prive'] !== true;
    const lots = (s: Saisie) => depuisNoms(projets.find((p) => p.id === s['projetId'])?.lots ?? []);
    const { gerer } = this.foyer.droits();
    const poche = this.foyer.foyer()?.argentDePoche ?? false;
    return [
      ...enEtape('libelle.famille.etape.operation', [
        ...(creation && gerer ? [champ('nature', 'choix', 'libelle.site.project-detail.nature', { requis: true, boutons: true, choix: () => depuisListe(this.foyer.liste('familleNature')) })] : []),
        ...(creation && gerer && poche ? [champ('prive', 'case', 'libelle.famille.champ.prive', { aide: 'libelle.famille.aide.prive', visible: (s) => s['nature'] === 'depense' })] : []),
        champ('libelle', 'texte', 'libelle.commun.libelle', { requis: true }),
        champ('montant', 'montant', 'libelle.commun.montant', { requis: true }),
        champ('datePrevue', 'date', 'libelle.commun.date-prevue', { requis: true }),
      ]),
      ...enEtape('libelle.famille.etape.compte', [
        champ('posteId', 'choix', 'libelle.famille.champ.poste', {
          vide: 'libelle.famille.vide.sans-poste', visible: (s) => ['depense', 'recette'].includes(String(s['nature'])),
          choix: (s) => depuisNoms(postes.filter((p) => p.sens === s['nature'])),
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

  creer(choix: ChoixDuMouvement, jour: string, valeurs: Saisie = {}): void {
    const composer = ({ dejaRegle, ...entree }: Record<string, unknown>, saisie: Saisie) => ({ nature: saisie['nature'], ...entree, prive: saisie['nature'] === 'depense' && saisie['prive'] === true, statut: dejaRegle ? 'regle' : 'prevu' });
    this.gestes.ouvrir({
      cle: 'mouvement', titre: 'libelle.quotidien.gestion.saisir-un-mouvement', demande: 'CHUB.FAMILLE.MOUVEMENTS.CREER', champs: this.champs(choix, true),
      valeurs: { nature: 'depense', source: 'cycle', datePrevue: jour, datePaiement: jour, prive: !this.foyer.droits().gerer, ...valeurs },
      composer, apercu: { demande: 'CHUB.FAMILLE.MOUVEMENTS.APERCEVOIR', projeter: this.effets },
    });
  }

  modifier({ mouvement: m }: LectureFiche, choix: ChoixDuMouvement): void {
    const reste = m.etat === 'regle' ? ['montant', 'datePrevue', 'source'] : [];
    this.gestes.ouvrir({
      cle: 'mouvement', titre: 'libelle.famille.geste.modifier-un-mouvement', sujet: m.libelle, demande: 'CHUB.FAMILLE.MOUVEMENTS.MODIFIER', fixe: { id: m.id }, revision: m.revision ?? undefined,
      champs: this.champs(choix, false).filter((c) => !reste.includes(c.cle)),
      valeurs: {
        nature: m.nature, prive: m.prive, libelle: m.libelle, montant: enSaisie(m.montantPrevuCents), datePrevue: m.datePrevue, posteId: enTexte(m.posteId), payeurId: enTexte(m.payeurId), beneficiaireId: enTexte(m.beneficiaireId),
        projetId: enTexte(m.projetId), lotId: enTexte(m.lotId), source: m.source, regle: enTexte(m.regle), membreId: enTexte(m.membreId), note: m.note,
      },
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
    });
  }

  annulerReglement(m: Mouvement): void { void this.gestes.faire('CHUB.FAMILLE.MOUVEMENTS.ANNULER_REGLEMENT', { id: m.id }, m.revision ?? undefined, 'libelle.famille.message.reglement-annule'); }
  retablir(m: Ecarte): void { void this.gestes.faire('CHUB.FAMILLE.MOUVEMENTS.RETABLIR', { id: m.id }, m.revision, 'libelle.famille.message.retabli'); }

  ecarter(m: Mouvement): void {
    this.gestes.ouvrir({
      cle: 'ecarter', titre: 'libelle.famille.geste.ecarter-un-mouvement', sujet: m.libelle, demande: 'CHUB.FAMILLE.MOUVEMENTS.ECARTER', fixe: { id: m.id }, revision: m.revision ?? undefined, complet: true, valider: 'libelle.famille.action.ecarter', danger: true,
      champs: [
        champ('motif', 'texte', 'libelle.quotidien.indicateurs.pourquoi'),
        ...(m.serieId ? [] : [champ('definitif', 'case', 'libelle.famille.champ.supprimer', { aide: 'libelle.famille.aide.supprimer' })]),
      ],
    });
  }

  joindre(id: string): void {
    this.gestes.ouvrir({
      cle: 'joindre', titre: 'libelle.famille.geste.joindre', demande: 'CHUB.FAMILLE.MOUVEMENTS.JOINDRE', fixe: { id }, valeurs: { type: 'note' },
      champs: [
        champ('type', 'choix', 'libelle.parcours.demarrage.type', { requis: true, choix: () => depuisListe(this.foyer.liste('familleTypePiece')) }),
        champ('libelle', 'texte', 'libelle.famille.champ.titre', { requis: true }),
        champ('contenu', 'zone', 'libelle.famille.champ.contenu', { requis: true }),
      ],
    });
  }
}

/** Retire de l'envoi les champs restés vides, pour que le serveur garde ce qu'il connaît. */
const sansChampVide = (...cles: string[]) => (entree: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(entree).filter(([cle, valeur]) => !cles.includes(cle) || (valeur !== null && valeur !== '')));
