import { Injectable, inject } from '@angular/core';
import { texteDuSite } from '../../../core/textes';
import { creerRelaisEcran, traduireErreurTampon } from '../../../platform/tampon';
import { imageDeLObjectif } from '../epargne-images';
import { effetsDeLEpargne, effetsDeLObjectif, resumeDeLaCloture, resumeDeLaPhoto } from '../epargne-effets';
import { FamilleAcces, type Entree } from '../famille-acces';
import { FamilleFoyer } from '../famille-foyer';
import { effetsDeLaSimulation } from '../famille-effets';
import type { Champ, ChoixDeChamp, Saisie } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import { moisDuCycle } from '../famille-jours';
import { imageDuProjet } from '../famille-portraits';
import type { ActifFamille, ApercuEpargne, ApercuObjectif, ApercuPhoto, DetailActifsFamille, LectureCloture, LecturePatrimoine, Objectif, ProjetReserve } from '../famille-modeles';
import { champ, depuisListe, enEtape, enSaisie, enTexte } from './champs';

const t = texteDuSite;
/** Prendre l'argent ailleurs que sur un objectif, ou le laisser sans but : les deux réponses qui ne nomment personne. */
const LIBRE = 'libre';
const DEHORS = 'dehors';
const est = (cle: string, ...valeurs: string[]) => (s: Saisie) => valeurs.includes(String(s[cle]));

/** D'où vient l'argent et où il va, dits au serveur avec ses propres mots. */
function ecritureDe(s: Saisie): Entree {
  if (s['source'] === 'objectif') return { origine: 'retrait', objectifId: s['deObjectif'] };
  if (s['source'] === LIBRE) return s['versDeLibre'] === DEHORS ? { origine: 'retrait', objectifId: null } : { origine: 'apport', objectifId: s['versDeLibre'], depuisLeStock: true };
  return { origine: s['source'] === 'depart' ? 'depart' : 'apport', objectifId: s['vers'] === LIBRE ? null : s['vers'] };
}

/** L'épargne du foyer : ses mouvements, ses objectifs, les simulations, les photos et la clôture d'un cycle. */
@Injectable({ providedIn: 'root' })
export class GestesEpargne {
  private readonly acces = inject(FamilleAcces);
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(FamilleFoyer);
  /** Ce que gardera la photo du jour choisi, relu à chaque changement de date tant que la fenêtre est ouverte. */
  private readonly photo = creerRelaisEcran<string | null, ApercuPhoto | null, ApercuPhoto | null>({
    cle: () => (this.gestes.ouvert()?.cle === 'photo' ? String(this.gestes.saisie()['jour'] ?? '') || null : null),
    charger: async (jour) => (jour ? this.acces.apercevoir<ApercuPhoto>('CHUB.FAMILLE.PHOTOS.APERCEVOIR', { jour }) : null),
    projeter: (brut) => ({ donnees: brut }),
  });

  /** Un objectif à choisir : son image, son nom, et ce qui aide à décider. */
  private readonly enChoix = (o: Objectif, aide: string): ChoixDeChamp => ({ valeur: o.id, libelle: o.nom, signe: imageDeLObjectif(o), aide });
  private readonly aRemplir = (o: Objectif): ChoixDeChamp =>
    this.enChoix(o, o.cyclePresent?.manqueCents ? t('libelle.famille.epargne.choix.manque', { montant: o.cyclePresent.manqueCents }) : t('libelle.famille.epargne.choix.reste', { montant: o.chiffres.resteCents }));

  /** Bouger l'épargne : d'où vient l'argent, où il va, combien. L'effet sur l'objectif se lit avant de valider. */
  mouvementer({ objectifs, courant }: LecturePatrimoine, jour: string, valeurs: Saisie = {}): void {
    const actifs = objectifs.filter((o) => o.statut === 'actif');
    const pleins = objectifs.filter((o) => o.chiffres.placeCents > 0);
    const noms = new Map(objectifs.map((o) => [o.id, o.nom]));
    const libre: ChoixDeChamp = { valeur: LIBRE, libelle: t('libelle.famille.vide.epargne-libre'), signe: '💰', aide: t('libelle.famille.epargne.choix.libre') };
    const sources: ChoixDeChamp[] = [
      { valeur: 'nouveau', signe: '💶', libelle: t('libelle.famille.epargne.source.nouveau'), aide: t('libelle.famille.epargne.source.nouveau.aide') },
      { valeur: LIBRE, signe: '💰', libelle: t('libelle.famille.epargne.source.libre'), aide: t('libelle.famille.epargne.source.libre.aide', { montant: courant?.libreCents ?? 0 }) },
      ...(pleins.length ? [{ valeur: 'objectif', signe: '🎯', libelle: t('libelle.famille.epargne.source.objectif'), aide: t('libelle.famille.epargne.source.objectif.aide') }] : []),
      { valeur: 'depart', signe: '🌱', libelle: t('libelle.famille.epargne.source.depart'), aide: t('libelle.famille.epargne.source.depart.aide') },
    ];
    this.gestes.ouvrir({
      cle: 'epargne', titre: 'libelle.famille.geste.mouvement-d-epargne', demande: 'CHUB.FAMILLE.PATRIMOINE.MOUVEMENTER', message: 'libelle.famille.message.epargne-a-jour', valider: 'libelle.famille.epargne.valider',
      valeurs: { source: 'nouveau', vers: LIBRE, versDeLibre: actifs[0]?.id ?? DEHORS, deObjectif: pleins[0]?.id ?? '', jour, ...valeurs },
      champs: [
        ...enEtape('libelle.famille.epargne.etape.source', [
          champ('source', 'choix', 'libelle.famille.epargne.champ.source', { requis: true, choix: () => sources }),
          champ('deObjectif', 'choix', 'libelle.famille.epargne.champ.de-objectif', { requis: true, visible: est('source', 'objectif'), choix: () => pleins.map((o) => this.enChoix(o, t('libelle.famille.epargne.choix.range', { montant: o.chiffres.placeCents }))) }),
        ]),
        ...enEtape('libelle.famille.epargne.etape.cible', [
          champ('vers', 'choix', 'libelle.famille.epargne.champ.vers', { requis: true, visible: est('source', 'nouveau', 'depart'), choix: () => [libre, ...actifs.map(this.aRemplir)] }),
          champ('versDeLibre', 'choix', 'libelle.famille.epargne.champ.vers', {
            requis: true, visible: est('source', LIBRE),
            choix: () => [...actifs.map(this.aRemplir), { valeur: DEHORS, libelle: t('libelle.famille.epargne.choix.dehors'), signe: '👋', aide: t('libelle.famille.epargne.choix.dehors.aide') }],
          }),
        ]),
        ...enEtape('libelle.famille.epargne.etape.montant', [
          champ('montant', 'montant', 'libelle.commun.montant', { requis: true }), champ('jour', 'date', 'libelle.famille.champ.jour', { requis: true }), champ('libelle', 'texte', 'libelle.famille.epargne.champ.mot'),
        ]),
      ],
      composer: ({ montant, jour: le, libelle }, saisie) => ({ montant, jour: le, libelle, ...ecritureDe(saisie) }),
      apercu: { demande: 'CHUB.FAMILLE.PATRIMOINE.APERCEVOIR', sans: ['libelle'], projeter: (brut: ApercuEpargne) => effetsDeLEpargne(brut, (id) => noms.get(id) ?? '') },
    });
  }

  /** La même fenêtre depuis une page qui n'a pas lu l'épargne : elle se lit à l'ouverture. */
  private async mouvementerDepuis(jour: string, valeurs: Saisie): Promise<void> {
    try {
      this.mouvementer(await this.acces.lire('CHUB.FAMILLE.PATRIMOINE.LIRE'), jour, valeurs);
    } catch (erreur) {
      this.gestes.annoncer(traduireErreurTampon(erreur).messageUtilisateur, true);
    }
  }
  /** « Bouger l'épargne », depuis n'importe quelle page. */
  bouger(jour: string): Promise<void> { return this.mouvementerDepuis(jour, {}); }
  /** Ce qu'un cycle demandait encore pour un objectif, noté au jour dit. */
  rangerPour(objectifId: string, montantCents: number, jour: string): Promise<void> { return this.mouvementerDepuis(jour, { source: 'nouveau', vers: objectifId, montant: enSaisie(montantCents) }); }
  /** Une fois le résultat d'un cycle versé : en ranger une part sur un objectif. */
  rangerDuLibre(jour: string): Promise<void> { return this.mouvementerDepuis(jour, { source: LIBRE }); }

  /** Mettre de côté pour un objectif : la fenêtre s'ouvre avec ce qu'il lui manque dans le cycle en cours. */
  epargnerPour(o: Objectif, lecture: LecturePatrimoine, jour: string): void {
    this.mouvementer(lecture, jour, { source: 'nouveau', vers: o.id, montant: o.cyclePresent?.manqueCents ? enSaisie(o.cyclePresent.manqueCents) : '' });
  }

  /** Compléter un objectif d'un coup, avec ce que l'épargne a de libre. */
  completer(o: Objectif, lecture: LecturePatrimoine, jour: string): void {
    this.mouvementer(lecture, jour, { source: LIBRE, versDeLibre: o.id, montant: enSaisie(o.chiffres.resteCents) });
  }

  /** Se servir de ce qui est rangé sur un objectif : la somme sort de l'épargne. */
  utiliser(o: Objectif, lecture: LecturePatrimoine, jour: string): void {
    this.mouvementer(lecture, jour, { source: 'objectif', deObjectif: o.id, montant: enSaisie(o.chiffres.placeCents) });
  }

  /** « Et si on prenait 1 500 € sur l'épargne libre pour le voyage ? » La fenêtre ne fait que montrer : rien ne s'enregistre. */
  simuler({ objectifs, projets }: LecturePatrimoine, valeurs: Saisie = {}): void {
    const enProjet = (p: ProjetReserve): ChoixDeChamp => ({ valeur: p.id, libelle: p.titre, signe: imageDuProjet(p.gabarit) });
    const actifs = objectifs.filter((o) => o.statut === 'actif');
    this.gestes.ouvrir({
      cle: 'simulation', titre: 'libelle.famille.geste.simuler', demande: 'CHUB.FAMILLE.PATRIMOINE.SIMULER', apercuSeul: true, valeurs: { cible: actifs.length ? 'objectif' : 'projet', objectifId: actifs[0]?.id ?? '', projetId: projets[0]?.id ?? '', ...valeurs },
      champs: [
        champ('montant', 'montant', 'libelle.famille.epargne.simulation.montant', { requis: true }),
        champ('cible', 'choix', 'libelle.famille.epargne.simulation.pour', { requis: true, boutons: true, choix: () => [
          ...(actifs.length ? [{ valeur: 'objectif', libelle: t('libelle.famille.epargne.simulation.objectif') }] : []), ...(projets.length ? [{ valeur: 'projet', libelle: t('libelle.famille.epargne.simulation.projet') }] : []),
        ] }),
        champ('objectifId', 'choix', 'libelle.commun.objectif', { requis: true, choix: () => actifs.map((o) => ({ valeur: o.id, libelle: o.nom, signe: imageDeLObjectif(o) })), visible: est('cible', 'objectif') }),
        champ('projetId', 'choix', 'libelle.commun.projet', { requis: true, choix: () => projets.map(enProjet), visible: est('cible', 'projet') }),
      ],
      composer: ({ cible, ...entree }) => (cible === 'objectif' ? { ...entree, depuisLeStock: true } : entree),
      apercu: { demande: 'CHUB.FAMILLE.PATRIMOINE.SIMULER', projeter: effetsDeLaSimulation },
    });
  }

  private champsDeLObjectif(projets: readonly ProjetReserve[]): Champ[] {
    return [
      ...enEtape('libelle.famille.objectif.etape.quoi', [
        champ('nom', 'texte', 'libelle.site.calendar-settings-editor.nom', { requis: true }),
        champ('projetId', 'choix', 'libelle.famille.objectif.champ.projet', { vide: 'libelle.quotidien.vues.aucun-projet', choix: () => projets.map((p) => ({ valeur: p.id, libelle: p.titre, signe: imageDuProjet(p.gabarit) })) }),
      ]),
      ...enEtape('libelle.famille.objectif.etape.combien', [
        champ('cible', 'montant', 'libelle.famille.champ.montant-vise', { requis: true }), champ('echeance', 'date', 'libelle.famille.champ.echeance', { aide: 'libelle.famille.objectif.aide.echeance' }),
      ]),
    ];
  }
  creerObjectif({ projets }: LecturePatrimoine, valeurs: Saisie = {}): void {
    this.gestes.ouvrir({
      cle: 'objectif', titre: 'libelle.famille.geste.creer-un-objectif', demande: 'CHUB.FAMILLE.OBJECTIFS.CREER', champs: this.champsDeLObjectif(projets), valeurs, message: 'libelle.famille.message.objectif-cree',
      valider: 'libelle.famille.objectif.valider', apercu: { demande: 'CHUB.FAMILLE.OBJECTIFS.APERCEVOIR', sans: ['nom', 'projetId'], projeter: (a: ApercuObjectif) => effetsDeLObjectif(a, null) },
    });
  }
  modifierObjectif(o: Objectif, { projets }: LecturePatrimoine): void {
    const aides: Record<string, Partial<ChoixDeChamp>> = {
      actif: { signe: '🌱', aide: t('libelle.famille.objectif.statut.actif') }, atteint: { signe: '🎉', aide: t('libelle.famille.objectif.statut.atteint') }, abandonne: { signe: '📌', aide: t('libelle.famille.objectif.statut.abandonne') },
    };
    this.gestes.ouvrir({
      cle: 'objectif', titre: 'libelle.famille.geste.modifier-un-objectif', sujet: o.nom, demande: 'CHUB.FAMILLE.OBJECTIFS.MODIFIER', fixe: { id: o.id }, revision: o.revision, complet: true,
      champs: [
        ...this.champsDeLObjectif(projets),
        ...enEtape('libelle.famille.objectif.etape.statut', [champ('statut', 'choix', 'libelle.commun.statut', { requis: true, choix: () => depuisListe(this.foyer.liste('familleStatutObjectif')).map((c) => ({ ...c, ...aides[c.valeur] })) })]),
      ],
      valeurs: { nom: o.nom, cible: enSaisie(o.cibleCents), echeance: enTexte(o.echeance), projetId: enTexte(o.projetId), statut: o.statut },
      apercu: { demande: 'CHUB.FAMILLE.OBJECTIFS.APERCEVOIR', sans: ['id', 'nom', 'projetId', 'statut'], fixe: { objectifId: o.id }, projeter: (a: ApercuObjectif) => effetsDeLObjectif(a, o) },
    });
  }
  /** La somme est là : l'objectif rejoint les réussites. On peut revenir en arrière tout de suite. */
  marquerAtteint(o: Objectif): void {
    void this.gestes.faire('CHUB.FAMILLE.OBJECTIFS.MODIFIER', { id: o.id, statut: 'atteint' }, o.revision, 'libelle.famille.message.objectif-atteint',
      (resultat) => void this.gestes.faire('CHUB.FAMILLE.OBJECTIFS.MODIFIER', { id: o.id, statut: 'actif' }, resultat['revision'] as number));
  }
  /** Un objectif laissé de côté repart là où il en était. */
  reprendre(o: Objectif): void {
    void this.gestes.faire('CHUB.FAMILLE.OBJECTIFS.MODIFIER', { id: o.id, statut: 'actif' }, o.revision, 'libelle.famille.message.objectif-repris');
  }

  /** Garder les chiffres d'un jour. À droite, ce que la photo contiendra. */
  prendrePhoto(jour: string): void {
    this.gestes.ouvrir({
      cle: 'photo', titre: 'libelle.famille.geste.prendre-une-photo', demande: 'CHUB.FAMILLE.PHOTOS.PRENDRE', valeurs: { jour }, message: 'libelle.famille.message.photo-prise', valider: 'libelle.famille.photo.garder',
      champs: [
        champ('titre', 'texte', 'libelle.famille.champ.titre', { requis: true, aide: 'libelle.famille.photo.aide.titre' }), champ('jour', 'date', 'libelle.famille.champ.jour', { requis: true }),
        champ('note', 'zone', 'libelle.famille.photo.champ.note', { aide: 'libelle.famille.photo.aide.note' }),
      ],
      resume: () => resumeDeLaPhoto(this.photo.brut()),
    });
  }

  /**
   * Clore un cycle, avec le résultat que la personne vient de relire. Quand il en reste, la fenêtre propose d'en ranger
   * ensuite une part sur un objectif.
   */
  cloturer(d: LectureCloture, jour: string): void {
    let suite = false;
    this.gestes.ouvrir({
      cle: 'cloture', titre: 'libelle.cycles.cloture.v2.cloturer-le-cycle', sujet: moisDuCycle(d.cycle.cle), demande: 'CHUB.FAMILLE.CLOTURE.VALIDER', fixe: { cycle: d.cycle.cle }, contexte: { expectedResultCents: d.resultatCents },
      valider: 'libelle.famille.action.valider-la-cloture', message: 'libelle.famille.message.cycle-clos',
      champs: [
        champ('note', 'zone', 'libelle.famille.photo.champ.note', { aide: 'libelle.famille.cloture.aide.note' }),
        ...(d.resultatCents > 0 ? [champ('ranger', 'case', 'libelle.famille.cloture.champ.ranger', { aide: 'libelle.famille.cloture.aide.ranger' })] : []),
      ],
      resume: () => resumeDeLaCloture(d),
      composer: ({ ranger: choisi, ...entree }) => { suite = choisi === true; return entree; },
      apres: () => { if (suite) void this.rangerDuLibre(jour); },
    });
  }

  // ---------- actifs patrimoniaux (Évolution A, conditionnel à patrimoine.actifsActifs) ----------

  private choixTypesActif(detail: DetailActifsFamille): ChoixDeChamp[] {
    return Object.values(detail.standardRates).map((r) => ({ valeur: r.type, libelle: t('libelle.famille.actifs.type-taux', { type: r.label, taux: r.annualRatePct }) }));
  }

  private readonly choixMethodesActif = (): ChoixDeChamp[] => [
    { valeur: 'compound', libelle: t('libelle.patrimoine.actifs.methode-composee') },
    { valeur: 'linear', libelle: t('libelle.patrimoine.actifs.methode-lineaire') },
  ];

  creerActif(detail: DetailActifsFamille, jour: string): void {
    const types = this.choixTypesActif(detail);
    this.gestes.ouvrir({
      cle: 'actif', titre: 'libelle.patrimoine.actifs.ajouter', demande: 'CHUB.FAMILLE.ACTIFS.CREER',
      message: 'libelle.famille.actifs.message-ajoute',
      valeurs: { assetType: types[0]?.valeur ?? 'immobilier', acquisitionDate: jour, fundingMode: 'patrimoine', valuationMethod: '' },
      champs: [
        champ('label', 'texte', 'libelle.famille.actifs.col-nom', { requis: true }),
        champ('assetType', 'choix', 'libelle.famille.actifs.col-type', { requis: true, choix: () => types }),
        champ('acquisitionDate', 'date', 'libelle.patrimoine.actifs.date-acquisition', { requis: true }),
        champ('acquisitionValue', 'montant', 'libelle.famille.actifs.col-acquisition', { requis: true }),
        champ('fundingMode', 'choix', 'libelle.famille.actifs.mode', {
          requis: true, boutons: true,
          choix: () => [
            { valeur: 'patrimoine', libelle: t('libelle.famille.actifs.mode-patrimoine') },
            { valeur: 'budget', libelle: t('libelle.famille.actifs.mode-budget') },
            { valeur: 'mixed', libelle: t('libelle.famille.actifs.mode-mixte') },
          ],
        }),
        champ('patrimoineContribution', 'montant', 'libelle.famille.actifs.part-patrimoine', { requis: true, visible: est('fundingMode', 'mixed') }),
        champ('budgetContribution', 'montant', 'libelle.famille.actifs.part-budget', { requis: true, visible: est('fundingMode', 'mixed') }),
        champ('annualRatePct', 'nombre', 'libelle.famille.actifs.taux-personnalise'),
        champ('valuationMethod', 'choix', 'libelle.patrimoine.actifs.methode', { vide: 'libelle.famille.actifs.methode-defaut', choix: this.choixMethodesActif }),
        champ('residualValue', 'montant', 'libelle.famille.actifs.valeur-residuelle'),
      ],
      composer: ({ fundingMode, patrimoineContribution, budgetContribution, ...reste }) => {
        const acq = reste['acquisitionValue'];
        if (fundingMode === 'budget') return { ...reste, patrimoineContribution: 0, budgetContribution: acq };
        if (fundingMode === 'mixed') return { ...reste, patrimoineContribution, budgetContribution };
        return { ...reste, patrimoineContribution: acq, budgetContribution: 0 };
      },
    });
  }

  modifierActif(a: ActifFamille, detail: DetailActifsFamille): void {
    const types = this.choixTypesActif(detail);
    this.gestes.ouvrir({
      cle: 'actif', titre: 'libelle.famille.actifs.modifier', sujet: a.label, demande: 'CHUB.FAMILLE.ACTIFS.MODIFIER',
      fixe: { id: a.id }, revision: a.revision, message: 'libelle.patrimoine.actifs.modifie',
      champs: [
        champ('label', 'texte', 'libelle.famille.actifs.col-nom', { requis: true }),
        champ('assetType', 'choix', 'libelle.famille.actifs.col-type', { requis: true, choix: () => types }),
        ...(a.status !== 'disposed' ? [
          champ('annualRatePct', 'nombre', 'libelle.famille.actifs.taux-personnalise'),
          champ('valuationMethod', 'choix', 'libelle.patrimoine.actifs.methode', { vide: 'libelle.famille.actifs.methode-defaut', choix: this.choixMethodesActif }),
          champ('residualValue', 'montant', 'libelle.famille.actifs.valeur-residuelle'),
        ] : []),
      ],
      valeurs: {
        label: a.label, assetType: a.assetType,
        ...(a.status !== 'disposed' ? {
          annualRatePct: a.annualRatePct == null ? '' : String(a.annualRatePct),
          valuationMethod: enTexte(a.valuationMethod),
          residualValue: enSaisie(a.residualValueCents),
        } : {}),
      },
    });
  }

  reevaluerActif(a: ActifFamille, jour: string): void {
    this.gestes.ouvrir({
      cle: 'actif-reeval', titre: 'libelle.patrimoine.actifs.reevaluer', sujet: a.label, demande: 'CHUB.FAMILLE.ACTIFS.REEVALUER',
      fixe: { id: a.id }, revision: a.revision, complet: true, message: 'libelle.patrimoine.actifs.reevalue',
      champs: [
        champ('valuationDate', 'date', 'libelle.patrimoine.actifs.date-reevaluation', { requis: true }),
        champ('value', 'montant', 'libelle.astra.calculs-saisis.nouvelle-valeur', { requis: true }),
        champ('note', 'texte', 'libelle.astra.historique.note'),
      ],
      valeurs: { valuationDate: jour, value: enSaisie(a.currentValueCents), note: '' },
    });
  }

  cederActif(a: ActifFamille, jour: string): void {
    this.gestes.ouvrir({
      cle: 'actif-cession', titre: 'libelle.patrimoine.actifs.ceder', sujet: a.label, demande: 'CHUB.FAMILLE.ACTIFS.CEDER',
      fixe: { id: a.id }, revision: a.revision, complet: true, danger: true, message: 'libelle.famille.actifs.message-cede',
      champs: [
        champ('disposalDate', 'date', 'libelle.patrimoine.actifs.date-cession', { requis: true }),
        champ('disposalValue', 'montant', 'libelle.famille.actifs.valeur-cession', { requis: true }),
        champ('note', 'texte', 'libelle.astra.historique.note'),
      ],
      valeurs: { disposalDate: jour, disposalValue: enSaisie(a.currentValueCents), note: '' },
    });
  }
}
