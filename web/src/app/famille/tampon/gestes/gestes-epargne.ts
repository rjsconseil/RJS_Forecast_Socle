import { Injectable, inject } from '@angular/core';
import { FamilleFoyer } from '../famille-foyer';
import { effetsDeLaSimulation } from '../famille-effets';
import type { Champ, Saisie } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import { texteDuCode } from '../famille-textes';
import type { LectureCloture, LecturePatrimoine, Objectif } from '../famille-modeles';
import { champ, depuisListe, depuisNoms, depuisTitres, enSaisie, enTexte } from './champs';

/** L'épargne du foyer : ses écritures, ses objectifs, les simulations, les photos et la clôture d'un cycle. */
@Injectable({ providedIn: 'root' })
export class GestesEpargne {
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(FamilleFoyer);

  mouvementer({ objectifs }: LecturePatrimoine, jour: string, valeurs: Saisie = {}): void {
    const actifs = depuisNoms(objectifs.filter((o) => o.statut === 'actif'));
    this.gestes.ouvrir({
      cle: 'epargne', titre: 'libelle.famille.geste.mouvement-d-epargne', demande: 'CHUB.FAMILLE.PATRIMOINE.MOUVEMENTER', valeurs: { origine: 'apport', jour, ...valeurs },
      champs: [
        champ('origine', 'choix', 'libelle.budget.operation.operation', { requis: true, boutons: true, choix: () => depuisListe(this.foyer.liste('familleOrigine'), ['cloture']) }),
        champ('montant', 'montant', 'libelle.commun.montant', { requis: true }),
        champ('jour', 'date', 'libelle.famille.champ.jour', { requis: true }),
        champ('objectifId', 'choix', 'libelle.commun.objectif', { vide: 'libelle.famille.vide.epargne-libre', choix: () => actifs }),
        champ('depuisLeStock', 'case', 'libelle.famille.champ.depuis-le-stock', { aide: 'libelle.famille.aide.depuis-le-stock', visible: (s) => !!s['objectifId'] && s['origine'] === 'apport' }),
        champ('libelle', 'texte', 'libelle.commun.libelle'),
      ],
    });
  }

  /** « Et si on ajoutait 1 500 € au voyage ? » La fenêtre ne fait que montrer : rien ne s'enregistre. */
  simuler({ objectifs, projets }: LecturePatrimoine): void {
    this.gestes.ouvrir({
      cle: 'simulation', titre: 'libelle.famille.geste.simuler', demande: 'CHUB.FAMILLE.PATRIMOINE.SIMULER', apercuSeul: true, valeurs: { cible: 'projet' },
      champs: [
        champ('montant', 'montant', 'libelle.famille.champ.montant-a-ajouter', { requis: true }),
        champ('cible', 'choix', 'libelle.famille.champ.pour', { requis: true, choix: () => [{ valeur: 'projet', libelle: this.texte('projet') }, { valeur: 'objectif', libelle: this.texte('objectif') }] }),
        champ('projetId', 'choix', 'libelle.commun.projet', { requis: true, choix: () => depuisTitres(projets), visible: (s) => s['cible'] === 'projet' }),
        champ('objectifId', 'choix', 'libelle.commun.objectif', { requis: true, choix: () => depuisNoms(objectifs), visible: (s) => s['cible'] === 'objectif' }),
      ],
      composer: ({ cible: _cible, ...entree }) => entree,
      apercu: { demande: 'CHUB.FAMILLE.PATRIMOINE.SIMULER', projeter: effetsDeLaSimulation },
    });
  }
  private readonly texte = (code: string) => texteDuCode('bloc', code);

  private champsDeLObjectif(projets: readonly { id: string; titre: string }[]): Champ[] {
    return [
      champ('nom', 'texte', 'libelle.site.calendar-settings-editor.nom', { requis: true }),
      champ('cible', 'montant', 'libelle.famille.champ.montant-vise', { requis: true }),
      champ('echeance', 'date', 'libelle.famille.champ.echeance', { aide: 'libelle.famille.aide.echeance' }),
      champ('projetId', 'choix', 'libelle.commun.projet', { vide: 'libelle.quotidien.vues.aucun-projet', choix: () => depuisTitres(projets) }),
    ];
  }
  creerObjectif({ projets }: LecturePatrimoine): void {
    this.gestes.ouvrir({ cle: 'objectif', titre: 'libelle.famille.geste.creer-un-objectif', demande: 'CHUB.FAMILLE.OBJECTIFS.CREER', champs: this.champsDeLObjectif(projets) });
  }
  modifierObjectif(o: Objectif, { projets }: LecturePatrimoine): void {
    this.gestes.ouvrir({
      cle: 'objectif', titre: 'libelle.famille.geste.modifier-un-objectif', sujet: o.nom, demande: 'CHUB.FAMILLE.OBJECTIFS.MODIFIER', fixe: { id: o.id }, revision: o.revision,
      champs: [...this.champsDeLObjectif(projets), champ('statut', 'choix', 'libelle.commun.statut', { requis: true, choix: () => depuisListe(this.foyer.liste('familleStatutObjectif')) })],
      valeurs: { nom: o.nom, cible: enSaisie(o.cibleCents), echeance: enTexte(o.echeance), projetId: enTexte(o.projetId), statut: o.statut },
    });
  }

  prendrePhoto(jour: string): void {
    this.gestes.ouvrir({
      cle: 'photo', titre: 'libelle.famille.geste.prendre-une-photo', demande: 'CHUB.FAMILLE.PHOTOS.PRENDRE', valeurs: { jour }, message: 'libelle.famille.message.photo-prise',
      champs: [champ('titre', 'texte', 'libelle.famille.champ.titre', { requis: true }), champ('jour', 'date', 'libelle.famille.champ.jour', { requis: true }), champ('note', 'zone', 'libelle.astra.historique.note')],
    });
  }

  /** Clôture d'un cycle, avec le résultat que la personne vient de relire. */
  cloturer({ cycle, resultatCents }: LectureCloture, periode: string): void {
    this.gestes.ouvrir({
      cle: 'cloture', titre: 'libelle.cycles.cloture.v2.cloturer-le-cycle', sujet: periode, demande: 'CHUB.FAMILLE.CLOTURE.VALIDER', fixe: { cycle: cycle.cle }, contexte: { expectedResultCents: resultatCents },
      valider: 'libelle.famille.action.valider-la-cloture', message: 'libelle.famille.message.cycle-clos', champs: [champ('note', 'zone', 'libelle.famille.champ.bilan-du-cycle', { aide: 'libelle.famille.aide.cloture' })],
    });
  }
}
