// Ce que les lectures `CHUB.FAMILLE.*` rendent à l'interface. Les montants sont en centimes et déjà calculés par la base.
// La liste exacte des champs est contrôlée par la photo du contrat (api/test/contrat/champs-chub.json).
export type Centimes = number;
export type Jour = string;

export interface ValeurDeListe { code: string; libelle: string }
export interface Nomme { id: string; nom: string }
/** Le visage d'un membre : sa couleur, et l'emblème qu'il a choisi. */
export interface AvecVisage { couleur: string; embleme: string | null }

export interface Foyer { id: string; revision: number; nom: string; devise: string; ancrage: number; demarrage: Jour; cadence?: string; cadencesAutorisees?: string[]; cyclesClos?: boolean; cle: string; argentDePoche: boolean }
export interface Droits { configurer: boolean; gerer: boolean; voirBudget: boolean; contribuer: boolean }
export interface Membre extends AvecVisage {
  id: string; revision: number; nom: string; role: string; statut: string; contribue: boolean; vueBudget: string; poidsVote: number; moi: boolean;
  revenuMensuelCents: Centimes | null; contributionFixeCents: Centimes | null; argentDePocheCents: Centimes | null; codeInvitation: string | null;
}
export interface LectureFoyer { foyer: Foyer | null; moi: Membre | null; droits: Droits | null; membres: (Nomme & AvecVisage & { role: string })[]; listes: Record<string, ValeurDeListe[]>; cleProposee?: string; cadencesAutorisees?: string[] }

/** Un cycle. Hors budget complet, seuls ses dates et son solde prévu sont rendus. */
export interface Cycle {
  id: string; cle: string; debut: Jour; fin: Jour; phase: string; clos: boolean; joursTotal: number; joursEcoules: number; joursRestants: number; soldeProjeteCents: Centimes;
  perimetre?: string | null; projetId?: string | null; revenusRecusCents?: Centimes | null; revenusAttendusCents?: Centimes | null; depensesRegleesCents?: Centimes | null; depensesEngageesCents?: Centimes | null;
  depensesPrevuesCents?: Centimes | null; depensesTotalCents?: Centimes | null; soldeRealiseCents?: Centimes | null; projetsReglesCents?: Centimes | null; retards?: number | null; retardsCents?: Centimes | null;
}
export interface CyclePropose { cle: string; debut: Jour; fin: Jour; phase: string; clos: boolean }

export interface CompteMembre {
  id: string; membreId: string; nom: string; attenduCents: Centimes; attenduRegleCents: Centimes; verseCents: Centimes; payeCents: Centimes; apporteCents: Centimes; rembourseCents: Centimes;
  revenusCents: Centimes; ecartCents: Centimes; soldeCents: Centimes; cumulCents: Centimes; pocheCents?: Centimes; pocheDepenseCents?: Centimes; pocheResteCents?: Centimes;
}
/** Un virement qui remet les comptes d'équerre ; `null` d'un côté désigne le pot commun. */
export interface Equilibre { id: string; deId: string | null; de: string | null; versId: string | null; vers: string | null; montantCents: Centimes }
export interface PartMembre { posteId: string | null; membreId: string; part: number }
export interface LectureMembres { cycle: Cycle; cycles: CyclePropose[]; membres: Membre[]; comptes: CompteMembre[]; equilibre: Equilibre[]; parts: PartMembre[] }

export interface ChiffresPoste {
  prevuCents: Centimes; engageCents: Centimes; regleCents: Centimes; totalCents: Centimes; plafondCents: Centimes | null; margeCents: Centimes | null; depassementCents: Centimes; precedentCents: Centimes | null;
  niveau: string; nombre: number; groupe: string; sens: string; ordre: number; posteId: string | null; nom: string | null; id: string; cycle: string;
}
export interface Poste { id: string; revision: number; nom: string; sens: string; groupe: string; standard: boolean; archive: boolean; regle: string | null; plafondCents: Centimes | null; niveau: string | null; suivi: TotalPlafonds | null; chiffres: ChiffresPoste | null; payeurs: PartDuPoste[] }
/** Les plafonds du cycle pris ensemble : combien de postes suivis, combien dépassés, ce qu'ils permettent et consomment. */
export interface TotalPlafonds {
  plafonnes: number; depasses: number; aSurveiller: number; plafondCents: Centimes; consommeCents: Centimes; resteCents: Centimes; depassementCents: Centimes; partConsommee: number; niveau: string;
  regleCents: Centimes; aReglerCents: Centimes; precedentCents: Centimes | null; ecartCents: Centimes | null;
}
/** Ce qu'une personne (ou le pot commun, `null`) paie dans un poste. */
export interface PartDuPoste { membreId: string | null; montantCents: Centimes; part: number | null }
/** Le budget type : ce que les échéances régulières font entrer et sortir en moyenne chaque mois. */
export interface BudgetType { nombre: number; entreesCents: Centimes; chargesCents: Centimes; soldeCents: Centimes; partCharges: number | null }
export interface Serie {
  id: string; revision: number; libelle: string; sens: string; montantCents: Centimes; cadence: string; debut: Jour; fin: Jour | null; posteId: string | null; poste: string | null;
  payeurId: string | null; payeur: string | null; membreId: string | null; membre: string | null;
  arreteeLe: Jour | null; moyenneCents: Centimes | null; prochaine: Jour | null;
}
export interface LectureBudget {
  cycle: Cycle; cycles: CyclePropose[]; postes: Poste[]; sansPoste: ChiffresPoste | null; series: Serie[]; seriesArretees: Serie[]; regulier: BudgetType | null; comptes: CompteMembre[]; detail: boolean; plafonds: TotalPlafonds | null;
}

export interface Mouvement {
  id: string; mouvementId: string | null; serieId: string | null; revision: number | null; libelle: string; nature: string; source: string; etat: string; retard: boolean; cycle: string; prive: boolean;
  datePrevue: Jour; datePaiement: Jour | null; dateCompte: Jour; montantCents: Centimes; montantPrevuCents: Centimes; posteId: string | null; posteNom: string | null; projetId: string | null; projetTitre: string | null;
  lotId: string | null; lotNom: string | null; payeurId: string | null; payeur: string | null; membreId: string | null; membre: string | null; beneficiaireId: string | null; beneficiaire: string | null;
}
export interface Ecarte { id: string; revision: number; libelle: string; montantCents: Centimes; datePrevue: Jour; motif: string | null }
export interface PosteAuChoix { id: string; nom: string; sens: string; groupe: string }
export interface ProjetAuChoix { id: string; titre: string; gabarit: string; lots: Nomme[] }
/** Un total de la base : celui d'un cycle, d'un jour, d'un poste, d'une personne ou d'un projet (`cle` vide : sans poste, pot commun, hors projet). */
export interface Regroupement {
  id: string; axe: string; cle: string | null; nombre: number; aReglerNombre: number; retards: number; revenusRecusCents: Centimes; aRecevoirCents: Centimes; depensesRegleesCents: Centimes; aReglerCents: Centimes; retardsCents: Centimes;
  horsCycleCents: Centimes; internesCents: Centimes; soldeProjeteCents: Centimes; depensesTotalCents: Centimes; precedentCents: Centimes | null; ecartCents: Centimes | null; part: number | null;
}
/** Des mouvements réunis, leurs identifiants dans l'ordre où on les lit. `chiffres` manque quand la base n'a pas exactement ce total. */
export interface GroupeDeMouvements { id: string; axe: string; cle: string | null; libelle: string | null; nombre: number; lignes: string[]; chiffres: Regroupement | null; plafond: TotalPlafonds | null }
export interface ArgentDePoche { pocheCents: Centimes; pocheDepenseCents: Centimes; pocheResteCents: Centimes }
/** Ce qui presse dans le cycle : le plus ancien retard, le plus gros dépassement, le prochain règlement. */
export interface PrioriteDuCycle { retards: number; retard: Mouvement | null; prochain: Mouvement | null; depasses: number; depasse: { posteId: string; nom: string; depassementCents: Centimes } | null }
export interface LectureMouvements {
  cycle: Cycle; cycles: CyclePropose[]; mouvements: Mouvement[]; total: number; ecartes: Ecarte[]; postes: PosteAuChoix[]; projets: ProjetAuChoix[];
  vue: string; compteurs: { tous: number; entrees: number; depenses: number; retards: number; aPayer: number }; groupes: GroupeDeMouvements[]; bilan: Regroupement | null; poche: ArgentDePoche | null; priorite: PrioriteDuCycle;
}
export interface Piece { id: string; type: string; libelle: string; contenu: string; auteur: string | null; creeLe: string }
export interface LectureFiche {
  mouvement: Mouvement & { regle: string | null; note: string; dateImputation: Jour | null; auteur: string | null }; pieces: Piece[]; clos: boolean;
  poste: { id: string; nom: string; suivi: TotalPlafonds | null } | null; serie: { id: string; cadence: string; debut: Jour; fin: Jour | null; arreteeLe: Jour | null } | null;
}
/** Ce qu'il faut savoir d'un poste pour régler son plafond : il se règle depuis sa carte comme depuis son explication. */
export type PosteAPlafonner = Pick<Poste, 'id' | 'revision' | 'nom' | 'groupe' | 'plafondCents' | 'chiffres'>;
export interface Explication { cycle: Cycle; poste: Omit<PosteAPlafonner, 'chiffres'>; chiffres: ChiffresPoste | null; causes: Mouvement[]; suivi: TotalPlafonds | null; total: Regroupement | null; payeurs: PartDuPoste[] }

/** Où en est un projet. Sans le budget complet, le serveur rend vides ses montants, sa part consommée et son niveau. */
export interface ChiffresProjet {
  id: string; enveloppeCents: Centimes | null; nonRegleCents: Centimes | null; disponibleCents: Centimes | null; regleCents: Centimes | null; regleCycleCents: Centimes | null; reglePatrimoineCents: Centimes | null; regleCagnotteCents: Centimes | null;
  engageCents: Centimes | null; repartiCents: Centimes | null; horsLotCents: Centimes | null; depassementCents: Centimes | null; accordeCents: Centimes | null; demandeCents: Centimes | null; resteCycleCents: Centimes | null; restePatrimoineCents: Centimes | null;
  cagnotteVerseeCents: Centimes | null; cagnotteSoldeCents: Centimes | null; avancement: number | null; etapesFaites: number; etapesTotal: number; participants: number; sujetsOuverts: number;
  joursAvantDepart: number | null; prochaineCents: Centimes | null; prochaineDate: Jour | null; partConsommee: number | null; niveau: string | null;
  resteReserveCents: Centimes | null; enveloppeSiAccordCents: Centimes | null; disponibleSiAccordCents: Centimes | null; joursTotal: number | null; joursEcoules: number | null; resteCagnotteCents: Centimes | null;
}
/** Des tâches ou des projets comptés par la base : l'ensemble, ou un groupe (statut, échéance, personne, lot, projet, jour). Les montants ne viennent qu'avec le budget complet. */
export interface Groupe {
  axe: string; cle: string; nombre: number; ouvertes: number; faites: number; enRetard: number; aReserver: number; avancement: number | null; coutCents?: Centimes; engageCents?: Centimes; regleCents?: Centimes;
}
/** Ce qu'il y a de plus utile à faire dans un projet : le nombre de cas, puis le plus pressant. */
export interface ActionDeProjet { action: string; nombre: number; cibleId: string; libelle: string; date: Jour | null; montantCents: Centimes | null }
export interface EtalementProjet {
  periodes: number; parPeriodeCents: Centimes; debut: string | null; provisionneCents: Centimes; epargneAffecteeCents: Centimes; dotationPeriodeCents: Centimes;
}
export interface Projet {
  id: string; revision: number; titre: string; description: string | null; gabarit: string; statut: string; debut: Jour | null; fin: Jour | null; responsableId: string | null; responsable: string | null;
  enveloppeCycleCents: Centimes | null; enveloppePatrimoineCents: Centimes | null; enveloppeCagnotteCents: Centimes | null; chiffres: ChiffresProjet; statutsPossibles: string[];
  participantIds: string[]; suivi: Groupe | null; actions: ActionDeProjet[]; etalementActif?: boolean; etalement?: EtalementProjet | null;
}
export interface SyntheseProjets {
  projets: number; enveloppeCents: Centimes; regleCents: Centimes; engageCents: Centimes; nonRegleCents: Centimes; disponibleCents: Centimes; etapesTotal: number; etapesFaites: number; avancement: number | null; partConsommee: number;
}
export interface LectureProjets { projets: Projet[]; groupes: Groupe[]; synthese: SyntheseProjets | null; membres: Nomme[] }
export interface ChiffresLot { montantCents: Centimes | null; reserveCents: Centimes | null; engageCents: Centimes | null; regleCents: Centimes | null; nonRegleCents: Centimes | null; libreCents: Centimes | null; depassementCents: Centimes | null; clos: boolean }
export interface Lot { id: string; revision: number; nom: string; categorie: string | null; statut: string; chiffres: ChiffresLot }
export interface Jalon {
  id: string; revision: number; type: string; titre: string; jour: Jour | null; heure: string | null; dureeMinutes: number | null; responsableId: string | null; responsable: string | null;
  statut: string; lotId: string | null; lot: string | null; optionId: string | null; note: string | null; modifiable: boolean;
  echeance: string; joursRestants: number | null; aReserver: boolean; coutCents: Centimes | null; lotChiffres: { montantCents: Centimes; engageCents: Centimes; regleCents: Centimes } | null;
}
export interface Avis { id: string; membreId: string; membre: string; position: string | null; reaction: string | null; commentaire: string | null; moi: boolean }
export interface Option {
  id: string; revision: number; titre: string; description: string | null; coutCents: Centimes | null; parPersonneCents: Centimes | null; lien: string | null; jour: Jour | null; heure: string | null; dureeMinutes: number | null;
  etiquettes: string | null; avantages: string | null; inconvenients: string | null; statut: string; auteurId: string; auteur: string; contrePropositionDeId: string | null; contrePropositionDe: string | null;
  resteApresCents: Centimes | null; depassementLotCents: Centimes | null; voix: number | null; scoreCentiemes: number | null; rang: number | null; votes: { membreId: string; membre: string; valeur: number }[]; avis: Avis[];
  synthese: { coupsDeCoeur: number; pour: number; neutres: number; reserves: number; vetos: number }; sansAvis: Nomme[];
}
export interface Sujet {
  id: string; revision: number; projetId: string; lotId: string | null; lot: string | null; titre: string; description: string | null; mode: string; statut: string; dateLimite: Jour | null; quorum: number; secret: boolean;
  consultatif: boolean; relanceLe: Jour | null; closLe: Jour | null; conclusion: string | null; auteurId: string; auteur: string; cache: boolean; votants: number; ontVote: number; quorumAtteint: boolean;
  joursRestants: number | null; delaiPasse: boolean; sansVote: Nomme[]; gagnantId: string | null; exAequo: boolean; monBulletin: Choix[]; options: Option[]; resultat: ResultatDeVote | null;
}
/** Ce qu'une décision a produit : les propositions retenues, leurs tâches et ce qu'elles coûtent. */
export interface ResultatDeVote { optionIds: string[]; taches: { id: string; titre: string; statut: string; jour: Jour | null }[]; coutCents: Centimes | null }
export interface Choix { optionId: string; valeur: number }
/** Un projet où ajouter une tâche ou un vote : ses lots ouverts, et si la personne y participe. */
export interface ProjetOuvert { id: string; titre: string; gabarit: string; statut: string; participantIds: string[]; participe: boolean; lots: Nomme[] }
export type JalonDeProjet = Jalon & { projet: string; projetId: string };
export type SujetDeProjet = Sujet & { projet: string };
export interface LectureJalons { projets: ProjetOuvert[]; taches: JalonDeProjet[]; groupes: Groupe[] }
export interface LectureSujets { projets: ProjetOuvert[]; sujets: SujetDeProjet[] }
export interface Depassement { id: string; revision: number; montantCents: Centimes | null; motif: string; statut: string; demandeurId: string | null; sujetId: string | null; demandeur: string | null; decideur: string | null; decideLe: Jour | null; reponse: string | null }
export interface LectureProjet {
  projet: Projet; groupes: Groupe[]; participe: boolean; participants: { membreId: string; nom: string; cagnotteViseeCents: Centimes | null }[]; lots: Lot[]; jalons: Jalon[]; sujets: Sujet[]; depassements: Depassement[]; mouvements: Mouvement[];
}

export interface Alerte { id: string; type: string; niveau: string; priorite: number; date: Jour | null; montantCents: Centimes | null; libelle: string; cibleType: string; cibleId: string; projetId: string | null }
export interface Attente { id: string; type: string; sujetId: string; sujet: string; projetId: string; projet: string; dateLimite: Jour | null; relance: boolean; nombre: number }
export interface Tache { id: string; revision: number; titre: string; jour: Jour | null; statut: string; projetId: string; projet: string }
export interface Patrimoine { id: string; courant: boolean; stockCents: Centimes; libreCents: Centimes; reserveCents: Centimes; affecteCents: Centimes; projetsCents: Centimes; epargneCents: Centimes; variationCents: Centimes }
/** Une étape du mois : où elle en est, pourquoi, et l'objet qu'elle désigne s'il y en a un. */
export interface EtapeDuMois {
  id: string; etat: 'a_jour' | 'a_surveiller' | 'a_faire'; motif: string; nombre: number | null; montantCents: Centimes | null; date: Jour | null; sujet: string | null;
  cibleType: string | null; cibleId: string | null; projetId: string | null;
}
/** Ce que chacun porte : ses tâches encore à faire, les réponses qu'on attend de lui, et sa première tâche. */
export interface Charge { id: string; membreId: string; nom: string; taches: number; tachesEnRetard: number; tachesFaites: number; questions: number; prochaineLimite: Jour | null; projets: number; premiere: Tache | null }
/** Ce qui n'est encore ni payé ni reçu dans le cycle, retards compris. */
export interface Reglements { nombre: number; enRetard: number; aRecevoir: number; lignes: Mouvement[] }
/** Le conseil de famille : ce qu'on a retenu du dernier ; puis, pour chaque temps du prochain, qui le présente, qui le remplace et combien de points on y verra. */
export interface TempsDuConseil { id: string; membreId: string | null; suppleants: string[]; nombre: number | null }
export interface Conseil { dernier: { id: string; titre: string; jour: Jour; note: string | null; auteurId: string } | null; ordreDuJour: TempsDuConseil[] }
export interface PremierPas { id: string; fait: boolean }
export interface LectureCockpit {
  aujourdhui: Jour; cycle: Cycle; detail: boolean; attentes: Attente[]; taches: Tache[]; alertes: Alerte[]; nombreAlertes: number; projets: Projet[]; comptes: CompteMembre[]; equilibre: Equilibre[];
  patrimoine: Patrimoine | null; prochaines: Mouvement[]; humeur: 'vide' | 'bien' | 'serre' | 'rouge'; plafonds: TotalPlafonds | null; etapes: EtapeDuMois[]; charges: Charge[]; conseil: Conseil; reglements: Reglements; premiersPas: PremierPas[];
}

export interface VoteOuvert { id: string; titre: string; votants: number; ontVote: number; joursRestants: number | null }
export interface ChiffresObjectif { id: string; avancement: number | null; placeCents: Centimes; resteCents: Centimes; effortMensuelCents: Centimes | null; moisRestants: number | null; delaiPasse: boolean }
export interface LectureRecapitulatif {
  jour: Jour; fige: boolean; perimetre: string; synthese: Cycle; cycles: CyclePropose[]; projetsProposes: { id: string; titre: string }[]; postes: ChiffresPoste[]; principales: Mouvement[];
  membres: (CompteMembre & { depenses: Mouvement[] })[]; equilibre: Equilibre[]; projets: (ChiffresProjet & { titre: string; statut: string; votes: VoteOuvert[] })[]; patrimoine: Patrimoine | null;
  objectifs: (ChiffresObjectif & { nom: string; cibleCents: Centimes; echeance: Jour | null })[]; alertes: Alerte[]; mouvements: Mouvement[];
  repartitions: Record<AxeDesDepenses, PartDuCycle[]> & { total: Pick<PartDuCycle, 'depensesTotalCents' | 'precedentCents' | 'ecartCents'> | null };
}
/** Ce par quoi on réunit les dépenses d'un cycle ; `groupe` est la nature d'un poste (logement, quotidien, enfants…). */
export type AxeDesDepenses = 'poste' | 'groupe' | 'personne' | 'projet';
/** Une part des dépenses du cycle, à côté du cycle d'avant. */
export interface PartDuCycle {
  cle: string | null; libelle: string | null; nombre: number | null; depensesTotalCents: Centimes; depensesRegleesCents: Centimes | null; aReglerCents: Centimes | null; precedentCents: Centimes | null; ecartCents: Centimes | null; part: number | null;
}

// ---------- épargne et bilans ----------

/** Un cycle vécu : ses points réglés, ce qu'il garde, ce qu'il met de côté, et ce que vaut l'épargne à sa fin. */
export interface SuiviCycle {
  id: string; points: number; traites: number; restants: number; retards: number; avancementCloture: number; recettes: number; recettesFaites: number; depenses: number; depensesFaites: number;
  internes: number; internesFaits: number; sansPoste: number; partConservee: number | null; ecartRevenusCents: Centimes | null; ecartDepensesCents: Centimes | null; ecartSoldeCents: Centimes | null;
  miseDeCoteCents: Centimes; apresClotureCents: Centimes | null; depensesMoyennesCents: Centimes | null; epargneMoyenneCents: Centimes | null; moisCouverts: number | null; palier: string | null;
  hauteur: number; meilleur: boolean; taches: number; votes: number;
}
/** Le prochain cycle à clore, et les points qu'il lui reste à régler. */
export interface CycleAClore { cle: string; debut: Jour; fin: Jour; soldeRealiseCents: Centimes; restants: number }
/** L'épargne visée d'un cycle, ce qui a été placé sur les objectifs et ce qui a été mis de côté en tout. */
export interface VisePlace { viseeCents: Centimes; placeCents: Centimes; manqueCents: Centimes; tenu: boolean }
export interface EpargneVisee extends VisePlace { miseDeCoteCents: Centimes }
export interface EffortDuCycle extends VisePlace { id: string; cycle: string; objectifId: string | null }
export interface ObjectifDuCycle extends VisePlace, Nomme { echeance: Jour | null; gabarit: string | null }

export interface Photo {
  id: string; type: string; titre: string; jour: Jour; cycleCle: string; cycleDebut: Jour; cycleFin: Jour; resultatCents: Centimes; note: string | null; auteurId: string | null; auteur: string | null; creeLe: string;
}
export interface LigneComparee { bloc: string; cle: string; libelle: string | null; avantCents: Centimes | null; apresCents: Centimes | null; tendance: string; ecartCents: Centimes | null; sens: string }
export interface Comparaison { a: Photo; b: Photo; lignes: LigneComparee[] }
export interface ApercuPhoto {
  jour: Jour; cycle: { cle: string; debut: Jour; fin: Jour }; revenusCents: Centimes; depensesCents: Centimes; soldeCents: Centimes; stockCents: Centimes; postes: number; membres: number; projets: number; objectifs: number;
}

export interface BilanCycle {
  cle: string; annee: string; debut: Jour; fin: Jour; phase: string; clos: boolean; photoId: string | null; revenusCents: Centimes; depensesCents: Centimes; projetsCents: Centimes; soldeCents: Centimes; note: string | null;
  auteurId: string | null; auteur: string | null; closLe: string | null; suivi: SuiviCycle | null; visee: EpargneVisee | null;
}
export interface BilanAnnee {
  id: string; cycles: number; cyclesClos: number; revenusCents: Centimes; depensesCents: Centimes; projetsCents: Centimes; soldeCents: Centimes; epargneCents: Centimes; epargneProjetsCents: Centimes; stockCents: Centimes;
}
export interface DuProjet { projetId: string | null; projet: string | null; gabarit: string | null }
export interface NatureDuCycle { cle: string; montantCents: Centimes; partDesDepenses: number; precedentCents: Centimes; ecartCents: Centimes }
export interface PosteDuBilan { posteId: string | null; nom: string | null; regleCents: Centimes; plafondCents: Centimes | null; margeCents: Centimes | null; sens: string }
export interface ProjetDuCycle extends DuProjet { montantCents: Centimes; regleCycleCents: Centimes; reglePatrimoineCents: Centimes; regleCagnotteCents: Centimes }
/** De quoi un cycle est fait, et ce que la famille y a fait ensemble. */
export interface DetailDuCycle {
  cle: string; natures: NatureDuCycle[]; postes: PosteDuBilan[]; projets: ProjetDuCycle[]; objectifs: ObjectifDuCycle[];
  taches: (DuProjet & { id: string; titre: string; jour: Jour; membreId: string | null; membre: string | null })[];
  votes: (DuProjet & { id: string; titre: string; conclusion: string | null; closLe: Jour; statut: string })[];
}
export interface LectureBilans { cycles: BilanCycle[]; annees: BilanAnnee[]; detail: DetailDuCycle; aClore: CycleAClore | null }

/** Une étape de la clôture : son état et le nombre de points qu'elle attend. */
export interface EtapeDeCloture { cle: string; etat: string; nombre: number }
export interface Verification { cle: string; lignes: { id: string; libelle: string; montantCents: Centimes; date: Jour | null }[] }
export interface LectureCloture {
  cycle: Cycle; aFermer: { cle: string; debut: Jour; fin: Jour }[]; points: Mouvement[]; postes: ChiffresPoste[]; membres: CompteMembre[]; equilibre: Equilibre[]; pret: boolean; resultatCents: Centimes; patrimoine: Patrimoine | null;
  cycles: CyclePropose[]; suivi: SuiviCycle; visee: EpargneVisee | null; objectifs: ObjectifDuCycle[]; verifications: Verification[]; etapes: EtapeDeCloture[]; horsProjets: Cycle; suivant: Cycle | null; photo: Photo | null;
}

export interface Ecriture { id: string; origine: string; libelle: string; montantCents: Centimes; jour: Jour; objectifId: string | null; objectif: string | null; auteur: string | null }
/** Ce qui entre dans l'épargne, ce qui en sort, ou ce qui s'y range sur un objectif. */
export interface MouvementEpargne {
  id: string; sorte: string; sens: string; libelle: string; montantCents: Centimes; jour: Jour; objectifId: string | null; objectif: string | null; projetId: string | null; projet: string | null; membreId: string | null; membre: string | null;
}
/** Où en est un objectif : l'état que la base lui donne, sa raison, et le rythme tenu face à celui qu'il faudrait. */
export interface SuiviObjectif {
  id: string; etat: string; raison: string; rythmeCents: Centimes | null; tenue: number | null; manqueCents: Centimes | null; cycles: number | null; atteintLe: Jour | null; moisDeRetard: number | null; joursRestants: number | null; dernierLe: Jour | null;
}
/** « Et si on mettait 50 € de plus par cycle ? » : quand l'objectif serait réuni. */
export interface EssaiObjectif { id: string; objectifId: string; plusCents: Centimes; juste: boolean; parCycleCents: Centimes; cycles: number; atteintLe: Jour; moisGagnes: number | null; tenu: boolean | null }
export interface Objectif {
  id: string; revision: number; nom: string; cibleCents: Centimes; echeance: Jour | null; statut: string; projetId: string | null; projet: string | null; gabarit: string | null; chiffres: ChiffresObjectif; suivi: SuiviObjectif;
  cyclePresent: EffortDuCycle | null; essais: EssaiObjectif[];
}
/** Tous les objectifs ensemble : combien dans chaque état, ce qu'ils visent, ce qu'ils ont, et le prochain à se remplir. */
export interface ObjectifsVises {
  id: string; enCours: number; enBonneVoie: number; aSurveiller: number; enRetard: number; atteints: number; abandonnes: number; viseCents: Centimes; placeCents: Centimes; resteCents: Centimes; avancement: number | null;
  effortMensuelCents: Centimes; rythmeCents: Centimes; prochainId: string | null; prochainLe: Jour | null;
}
/** L'épargne à la fin d'un cycle ; `hauteur` est celle de sa barre, en %. */
export interface EtapePatrimoine extends Patrimoine { debut: Jour | null; fin: Jour | null; clos: boolean; hauteur: number; meilleur: boolean; miseDeCoteCents: Centimes | null }
export interface ProjetReserve { id: string; titre: string; gabarit: string; statut: string; restePatrimoineCents: Centimes; reglePatrimoineCents: Centimes }
export interface TauxActifFamille { type: string; label: string; annualRatePct: number; annualRateBps: number }
export interface ActifFamille {
  id: string; patrimoineId: string; revision: number; label: string; assetType: string; assetTypeLabel: string; status: string; acquisitionDate: Jour;
  acquisitionValueCents: Centimes; patrimoineContributionCents: Centimes; budgetContributionCents: Centimes; fundingMode: 'patrimoine' | 'budget' | 'mixed';
  annualRatePct: number | null; effectiveAnnualRatePct: number; valuationMethod: 'compound' | 'linear' | null; effectiveValuationMethod: 'compound' | 'linear';
  residualValueCents: Centimes; currentValueCents: Centimes; valueDeltaCents: Centimes; disposalDate: Jour | null; disposalValueCents: Centimes | null; note: string | null;
}
export interface DetailActifsFamille {
  patrimoineId: string; actifsActifs: boolean; liquiditesCents: Centimes; activeAssetCount: number; disposedAssetCount: number;
  actifsAcquisitionCents: Centimes; actifsValeurActuelleCents: Centimes; actifsEcartValeurCents: Centimes;
  actifsPartPatrimoineCents: Centimes; actifsPartBudgetCents: Centimes; patrimoineTotalCents: Centimes;
  valuationMethod: 'compound' | 'linear'; standardRates: Record<string, TauxActifFamille>; assets: ActifFamille[];
}
export interface LecturePatrimoine {
  cycle: Cycle; suivi: SuiviCycle; aClore: CycleAClore | null; courant: Patrimoine | null; historique: EtapePatrimoine[]; ecritures: Ecriture[]; mouvements: MouvementEpargne[]; visees: ObjectifsVises; effort: EffortDuCycle | null;
  objectifs: Objectif[]; projets: ProjetReserve[]; actifsActifs?: boolean; detailActifs?: DetailActifsFamille | null;
}
export interface Evenement {
  id: string; date: Jour; heure: string | null; type: string; libelle: string; montantCents: Centimes | null; etat: string; cibleId: string; projetId: string | null; projet: string | null; gabarit: string | null;
  membreId: string | null; membre: string | null; prive: boolean; payeurId: string | null; fait: boolean; revision: number | null;
}
/** Ce qui entre et ce qui sort un jour, une semaine, un mois ou une année ; rendu avec le budget complet. */
export interface PeriodeTotalisee { id: string; periode: 'jour' | 'semaine' | 'mois' | 'annee'; debut: Jour; fin: Jour; entreesCents: Centimes; sortiesCents: Centimes; soldeCents: Centimes; nombre: number; aRegler: number }
export interface LectureCalendrier { debut: Jour; fin: Jour; aujourdhui: Jour; periodes: PeriodeTotalisee[]; evenements: Evenement[] }

// ---------- aperçus ----------

export interface AxesMouvement { cycle: Cycle | null; poste: ChiffresPoste | null; membres: CompteMembre[]; projet: ChiffresProjet | null; lot: ChiffresLot | null; patrimoine: Patrimoine | null }
export interface ApercuMouvement {
  mouvement: { nature: string; libelle: string; montantCents: Centimes; datePrevue: Jour; datePaiement: Jour | null; dateImputation: Jour | null; payeurId: string | null; source: string };
  decale: boolean; avant: AxesMouvement; apres: AxesMouvement;
}
export interface ApercuSujet { sujetId: string; optionIds: string[]; avant: { projet: ChiffresProjet; lot: ChiffresLot | null }; apres: { projet: ChiffresProjet; lot: ChiffresLot | null } }
interface VueSimulee { patrimoine: Patrimoine; projet: ChiffresProjet | null; objectif: ChiffresObjectif | null }
export interface SimulationPatrimoine { possible: boolean; avant: VueSimulee; apres: VueSimulee }
/** Ce que changerait un mouvement d'épargne : la part libre, et l'objectif avec son état. `refus` dit ce qui manquerait. */
interface EpargneVue { patrimoine: Patrimoine; objectif: (ChiffresObjectif & { suivi: SuiviObjectif; cyclePresent: EffortDuCycle | null }) | null }
export interface ApercuEpargne { possible: boolean; refus: string | null; avant: EpargneVue; apres: EpargneVue }
/** Le rythme que demanderait un objectif, à côté de ce que la famille met de côté d'habitude. */
export interface ApercuObjectif {
  cibleCents: Centimes; placeCents: Centimes; resteCents: Centimes; cyclesAvantLaDate: number | null; parCycleCents: Centimes | null; passee: boolean; effortPresentCents: Centimes; effortTotalCents: Centimes;
  habitudeCents: Centimes | null; cyclesAuRythme: number | null;
}

/** Chaque lecture et ce qu'elle rend. */
export interface LecturesFamille {
  'CHUB.FAMILLE.FOYER.LIRE': LectureFoyer;
  'CHUB.FAMILLE.MEMBRES.LIRE': LectureMembres;
  'CHUB.FAMILLE.COCKPIT.LIRE': LectureCockpit;
  'CHUB.FAMILLE.BUDGET.LIRE': LectureBudget;
  'CHUB.FAMILLE.POSTES.EXPLIQUER': Explication;
  'CHUB.FAMILLE.MOUVEMENTS.LISTER': LectureMouvements;
  'CHUB.FAMILLE.MOUVEMENTS.FICHE.LIRE': LectureFiche;
  'CHUB.FAMILLE.RECAPITULATIF.LIRE': LectureRecapitulatif;
  'CHUB.FAMILLE.PHOTOS.LISTER': { photos: Photo[] };
  'CHUB.FAMILLE.PHOTOS.COMPARER': Comparaison;
  'CHUB.FAMILLE.PROJETS.LISTER': LectureProjets;
  'CHUB.FAMILLE.PROJETS.LIRE': LectureProjet;
  'CHUB.FAMILLE.JALONS.LISTER': LectureJalons;
  'CHUB.FAMILLE.SUJETS.LISTER': LectureSujets;
  'CHUB.FAMILLE.CLOTURE.LIRE': LectureCloture;
  'CHUB.FAMILLE.BILANS.LIRE': LectureBilans;
  'CHUB.FAMILLE.PATRIMOINE.LIRE': LecturePatrimoine;
  'CHUB.FAMILLE.CALENDRIER.LIRE': LectureCalendrier;
}
