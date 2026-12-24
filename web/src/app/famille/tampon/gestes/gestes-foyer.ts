import { Injectable, inject } from '@angular/core';
import { texteDuSite } from '../../../core/textes';
import { FamilleFoyer } from '../famille-foyer';
import type { Champ, Saisie } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import type { Cycle, Membre, PartMembre, Poste, Serie } from '../famille-modeles';
import { signeDe } from '../famille-portraits';
import { groupesAuChoix, texteDuCode, type FamilleDeCodes } from '../famille-textes';
import { champ, depuisListe, depuisNoms, depuisVisages, detacher, enEtape, enSaisie, enTexte } from './champs';

/** Le foyer, ses membres, ses clés de partage, ses postes et ses échéances régulières. */
@Injectable({ providedIn: 'root' })
export class GestesFoyer {
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(FamilleFoyer);

  private readonly nom = champ('nom', 'texte', 'libelle.site.calendar-settings-editor.nom', { requis: true });
  private readonly membres = () => depuisVisages(this.foyer.membres());
  /** Les choix d'une liste du serveur, chacun avec ce qu'il veut dire : la fenêtre en fait des tuiles. */
  private readonly expliques = (liste: string, famille: FamilleDeCodes, sauf: string[] = []) => () => depuisListe(this.foyer.liste(liste), sauf).map((c) => ({ ...c, aide: texteDuCode(famille, c.valeur) }));
  private readonly cles = (sauf: string[] = []) => this.expliques('familleCle', 'partage', ['personnel', ...sauf]);

  configurerFoyer(): void {
    const f = this.foyer.foyer();
    if (!f) return;
    this.gestes.ouvrir({
      cle: 'foyer', titre: 'libelle.famille.geste.regler-le-foyer', demande: 'CHUB.FAMILLE.FOYER.CONFIGURER', revision: f.revision,
      champs: [
        this.nom,
        champ('ancrage', 'nombre', 'libelle.famille.champ.ancrage', { requis: true, aide: 'libelle.famille.aide.ancrage' }),
        champ('demarrage', 'date', 'libelle.famille.champ.demarrage', { requis: true }),
        champ('argentDePoche', 'case', 'libelle.famille.champ.argent-de-poche-active', { aide: 'libelle.famille.aide.argent-de-poche' }),
      ],
      valeurs: { nom: f.nom, ancrage: String(f.ancrage), demarrage: f.demarrage, argentDePoche: f.argentDePoche },
    });
  }

  /** Ce que chacun choisit pour lui-même : sa couleur et son emblème, visibles à côté de son nom partout. */
  private visage(): Champ[] {
    return [
      champ('couleur', 'choix', 'libelle.famille.champ.couleur', { requis: true, choix: (s) => depuisListe(this.foyer.liste('familleCouleur')).map((c) => ({ ...c, couleur: c.valeur, signe: signeDe(String(s['embleme'] ?? ''), String(s['nom'] ?? '')) })) }),
      champ('embleme', 'choix', 'libelle.famille.champ.embleme', { vide: 'libelle.famille.vide.son-initiale', choix: (s) => depuisListe(this.foyer.liste('familleEmbleme')).map((c) => ({ ...c, couleur: String(s['couleur'] ?? ''), signe: signeDe(c.valeur, c.libelle) })) }),
    ];
  }

  private profil(moi: boolean, invitation = false): Champ[] {
    const complet = this.foyer.droits().configurer;
    const revenu = champ('revenuMensuel', 'montant', 'libelle.famille.champ.revenu-mensuel', { aide: 'libelle.famille.aide.revenu-mensuel' });
    if (!complet) return moi ? [this.nom, ...this.visage(), revenu] : [];
    const contribue = (s: Saisie) => s['contribue'] === true;
    return [
      ...enEtape('libelle.famille.etape.qui', [
        this.nom, ...(invitation ? [] : this.visage()),
        champ('role', 'choix', 'libelle.site.budget-test.role', { requis: true, choix: this.expliques('familleRole', 'role') }),
        champ('vueBudget', 'choix', 'libelle.famille.champ.vue-budget', { requis: true, choix: this.expliques('familleVueBudget', 'vue'), visible: (s) => !['parent_pilote', 'co_pilote'].includes(String(s['role'])) }),
      ]),
      ...enEtape('libelle.famille.etape.argent', [
        champ('contribue', 'case', 'libelle.famille.champ.contribue', { aide: 'libelle.famille.aide.contribue' }),
        { ...revenu, visible: contribue },
        champ('contributionFixe', 'montant', 'libelle.famille.champ.contribution-fixe', { aide: 'libelle.famille.aide.contribution-fixe', visible: contribue }),
        champ('argentDePoche', 'montant', 'libelle.famille.champ.argent-de-poche', { visible: () => this.foyer.foyer()?.argentDePoche ?? false }),
      ]),
      ...enEtape('libelle.famille.etape.voix', [champ('poidsVote', 'nombre', 'libelle.famille.champ.poids-vote', { requis: true, aide: 'libelle.famille.aide.poids-vote' })]),
    ];
  }

  inviter(): void {
    this.gestes.ouvrir({
      cle: 'inviter', titre: 'libelle.famille.geste.inviter-un-membre', demande: 'CHUB.FAMILLE.MEMBRES.INVITER', champs: this.profil(false, true), valider: 'libelle.famille.action.creer-l-invitation', pas: true,
      message: 'libelle.famille.message.invitation-prete', valeurs: { role: 'membre_contributeur', vueBudget: 'synthese', poidsVote: '1' },
    });
  }

  modifierMembre(m: Membre): void {
    this.gestes.ouvrir({
      cle: 'membre', titre: 'libelle.famille.geste.modifier-un-membre', sujet: m.nom, demande: 'CHUB.FAMILLE.MEMBRES.MODIFIER', fixe: { id: m.id }, revision: m.revision, champs: this.profil(m.moi),
      valeurs: {
        nom: m.nom, couleur: m.couleur, embleme: enTexte(m.embleme), role: m.role, vueBudget: m.vueBudget, contribue: m.contribue, poidsVote: String(m.poidsVote),
        revenuMensuel: enSaisie(m.revenuMensuelCents), contributionFixe: enSaisie(m.contributionFixeCents), argentDePoche: enSaisie(m.argentDePocheCents),
      },
    });
  }

  retirerMembre(m: Membre): void {
    this.gestes.ouvrir({
      cle: 'retirer', titre: 'libelle.famille.geste.retirer-un-membre', sujet: m.nom, demande: 'CHUB.FAMILLE.MEMBRES.MODIFIER', fixe: { id: m.id, statut: 'retire' }, revision: m.revision, champs: [],
      valider: 'libelle.famille.action.retirer-du-foyer', danger: true,
    });
  }
  reinviter(m: Membre): void { void this.gestes.faire('CHUB.FAMILLE.MEMBRES.MODIFIER', { id: m.id, statut: 'invite' }, m.revision, 'libelle.famille.message.invitation-creee'); }

  /** La clé du foyer, ou la règle propre d'un poste ; les pourcentages se donnent membre par membre. */
  configurerCle(parts: readonly PartMembre[], contributeurs: readonly Membre[], poste?: Poste): void {
    const f = this.foyer.foyer();
    if (!f) return;
    const posteId = poste?.id ?? null;
    const part = (id: string) => enTexte(parts.find((p) => p.posteId === posteId && p.membreId === id)?.part);
    this.gestes.ouvrir({
      cle: 'cle', titre: poste ? 'libelle.famille.geste.regle-du-poste' : 'libelle.famille.geste.cle-du-foyer', sujet: poste?.nom, demande: 'CHUB.FAMILLE.CLES.CONFIGURER',
      revision: (poste ?? f).revision, complet: true, fixe: poste ? { posteId: poste.id } : {},
      champs: [
        champ('cle', 'choix', 'libelle.famille.champ.cle', { requis: !poste, vide: poste ? 'libelle.famille.vide.cle-du-foyer' : undefined, choix: this.cles(poste ? ['montant_fixe'] : []) }),
        ...contributeurs.map((m) => champ('part:' + m.id, 'nombre', 'libelle.famille.champ.part', { intitule: texteDuSite('libelle.famille.champ.part', { nom: m.nom }), requis: true, visible: (s) => s['cle'] === 'pourcentages' })),
      ],
      valeurs: { cle: poste ? poste.regle ?? '' : f.cle, ...Object.fromEntries(contributeurs.map((m) => ['part:' + m.id, part(m.id)])) },
      // Une part en % se lit telle quelle sur 100 € de dépenses.
      resume: (s) => (s['cle'] === 'pourcentages' ? contributeurs.map((m) => ({ libelle: texteDuSite('libelle.famille.partage.sur-cent', { nom: m.nom }), valeur: s['part:' + m.id] ? `${s['part:' + m.id]} €` : '—' })) : []),
      composer: (entree) => {
        const { reste, groupe } = detacher(entree, 'part');
        return groupe.length ? { ...reste, parts: groupe.map(([membreId, valeur]) => ({ membreId, part: valeur })) } : reste;
      },
    });
  }

  // ---------- postes et échéances régulières ----------

  private readonly plafond = champ('plafond', 'montant', 'libelle.famille.champ.plafond', { aide: 'libelle.famille.aide.plafond' });
  private readonly groupe = champ('groupe', 'choix', 'libelle.famille.champ.groupe', { requis: true, choix: groupesAuChoix });

  creerPoste(): void {
    this.gestes.ouvrir({
      cle: 'poste', titre: 'libelle.famille.geste.ajouter-un-poste', demande: 'CHUB.FAMILLE.POSTES.CREER', valeurs: { sens: 'depense', groupe: 'autre' },
      champs: [this.nom, champ('sens', 'choix', 'libelle.famille.champ.sens', { requis: true, choix: () => depuisListe(this.foyer.liste('familleSens')) }), this.groupe,
        ...(this.foyer.droits().configurer ? [{ ...this.plafond, visible: (s: Saisie) => s['sens'] === 'depense' }] : [])],
    });
  }
  modifierPoste(p: Poste): void {
    this.gestes.ouvrir({
      cle: 'poste', titre: 'libelle.famille.geste.modifier-un-poste', sujet: p.nom, demande: 'CHUB.FAMILLE.POSTES.MODIFIER', fixe: { id: p.id }, revision: p.revision,
      champs: [this.nom, this.groupe, ...(p.sens === 'depense' && this.foyer.droits().configurer ? [this.plafond] : []), champ('archive', 'case', 'libelle.famille.champ.archive', { aide: 'libelle.famille.aide.archive' })],
      valeurs: { nom: p.nom, groupe: p.groupe, plafond: enSaisie(p.plafondCents), archive: p.archive },
    });
  }

  /** Fixer, changer ou retirer (`null`) le plafond d'un poste, sans toucher au reste de ses réglages ; l'annonce propose de remettre l'ancien. */
  plafonner(p: Pick<Poste, 'id' | 'revision' | 'plafondCents'>, cents: number | null): Promise<boolean> {
    const envoyer = (plafondCents: number | null, revision: number, annuler?: (r: Record<string, unknown>) => void) =>
      this.gestes.faire('CHUB.FAMILLE.POSTES.MODIFIER', { id: p.id, plafond: plafondCents === null ? null : plafondCents / 100 }, revision, plafondCents === null ? 'libelle.famille.message.plafond-retire' : 'libelle.famille.message.plafond-enregistre', annuler);
    return envoyer(cents, p.revision, (r) => void envoyer(p.plafondCents, Number(r['revision'])));
  }

  private champsDeSerie(postes: readonly Poste[]): Champ[] {
    return [
      champ('libelle', 'texte', 'libelle.commun.libelle', { requis: true }),
      champ('montant', 'montant', 'libelle.commun.montant', { requis: true }),
      champ('posteId', 'choix', 'libelle.famille.champ.poste', { requis: true, choix: () => depuisNoms(postes.filter((p) => !p.archive)) }),
      champ('cadence', 'choix', 'libelle.famille.champ.cadence', { requis: true, choix: () => depuisListe(this.foyer.liste('familleCadence')) }),
      champ('debut', 'date', 'libelle.famille.champ.premiere-date', { requis: true }),
      champ('fin', 'date', 'libelle.famille.champ.derniere-date'),
      champ('payeurId', 'choix', 'libelle.famille.champ.payeur', { vide: 'libelle.famille.vide.pot-commun', choix: this.membres }),
      champ('membreId', 'choix', 'libelle.famille.champ.membre-concerne', { vide: 'libelle.famille.vide.tout-le-foyer', choix: this.membres }),
    ];
  }
  creerSerie(postes: readonly Poste[], cycle: Cycle): void {
    this.gestes.ouvrir({
      cle: 'serie', titre: 'libelle.famille.geste.ajouter-une-echeance-reguliere', demande: 'CHUB.FAMILLE.SERIES.CREER', champs: this.champsDeSerie(postes), valeurs: { cadence: 'monthly', debut: cycle.debut },
    });
  }
  modifierSerie(s: Serie, postes: readonly Poste[]): void {
    this.gestes.ouvrir({
      cle: 'serie', titre: 'libelle.famille.geste.modifier-une-echeance-reguliere', sujet: s.libelle, demande: 'CHUB.FAMILLE.SERIES.MODIFIER', fixe: { id: s.id }, revision: s.revision, champs: this.champsDeSerie(postes),
      valeurs: { libelle: s.libelle, montant: enSaisie(s.montantCents), posteId: enTexte(s.posteId), cadence: s.cadence, debut: s.debut, fin: enTexte(s.fin), payeurId: enTexte(s.payeurId), membreId: enTexte(s.membreId) },
    });
  }
  arreterSerie(s: Serie, cycle: Cycle): void {
    this.gestes.ouvrir({
      cle: 'arreter', titre: 'libelle.famille.geste.arreter-une-echeance', sujet: s.libelle, demande: 'CHUB.FAMILLE.SERIES.ARRETER', fixe: { id: s.id }, revision: s.revision, complet: true,
      champs: [champ('fin', 'date', 'libelle.famille.champ.derniere-date', { requis: true, aide: 'libelle.famille.aide.arret' })], valeurs: { fin: cycle.fin }, valider: 'libelle.famille.action.arreter',
    });
  }
}
