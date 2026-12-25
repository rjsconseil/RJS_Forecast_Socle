import { Injectable, inject } from '@angular/core';
import { cents, shortDate } from '../../../core/format';
import { texteDuSite } from '../../../core/textes';
import { FamilleFoyer } from '../famille-foyer';
import type { Champ, Saisie } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import { imageDuPoste } from '../famille-images';
import type { Cycle, Membre, PartMembre, Poste, Serie } from '../famille-modeles';
import { signeDe } from '../famille-portraits';
import { groupesAuChoix, texteDuCode, type FamilleDeCodes } from '../famille-textes';
import { champ, depuisListe, depuisVisages, detacher, enEtape, enSaisie, enTexte } from './champs';
import { changements, montantSaisi, type Changement } from './relecture';

/** De l'argent qui sort ou qui entre, en image. */
const SENS: Record<string, readonly [signe: string, aide: string]> = { depense: ['🛒', 'libelle.famille.nature.depense-aide'], recette: ['💶', 'libelle.famille.nature.recette-aide'] };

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
    const cadences = f.cadencesAutorisees ?? [];
    const multiCadences = cadences.length > 1 && !f.cyclesClos;
    this.gestes.ouvrir({
      cle: 'foyer', titre: 'libelle.famille.geste.regler-le-foyer', demande: 'CHUB.FAMILLE.FOYER.CONFIGURER', revision: f.revision,
      champs: [
        this.nom,
        champ('ancrage', 'nombre', 'libelle.famille.champ.ancrage', { requis: true, aide: 'libelle.famille.aide.ancrage' }),
        champ('demarrage', 'date', 'libelle.famille.champ.demarrage', { requis: true }),
        ...(multiCadences ? [champ('cadence', 'choix', 'libelle.famille.reglages.cadence', {
          requis: true, boutons: true,
          choix: () => cadences.map((c) => ({ valeur: c, libelle: texteDuCode('cadence', c) })),
        })] : []),
        champ('argentDePoche', 'case', 'libelle.famille.champ.argent-de-poche-active', { aide: 'libelle.famille.aide.argent-de-poche' }),
      ],
      valeurs: { nom: f.nom, ancrage: String(f.ancrage), demarrage: f.demarrage, ...(multiCadences ? { cadence: f.cadence ?? 'monthly' } : {}), argentDePoche: f.argentDePoche },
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
  private readonly groupe = champ('groupe', 'choix', 'libelle.famille.champ.groupe', { requis: true, choix: () => groupesAuChoix().map((g) => ({ ...g, signe: imageDuPoste(null, g.valeur) })) });
  private readonly sens = champ('sens', 'choix', 'libelle.famille.champ.sens', {
    requis: true, choix: () => depuisListe(this.foyer.liste('familleSens')).map((c) => ({ ...c, signe: SENS[c.valeur]?.[0], aide: SENS[c.valeur] ? texteDuSite(SENS[c.valeur][1]) : undefined })),
  });

  creerPoste(): void {
    this.gestes.ouvrir({
      cle: 'poste', titre: 'libelle.famille.geste.ajouter-un-poste', demande: 'CHUB.FAMILLE.POSTES.CREER', valeurs: { sens: 'depense', groupe: 'autre' }, valider: 'libelle.famille.action.ajouter-le-poste', message: 'libelle.famille.message.poste-ajoute',
      champs: [
        ...enEtape('libelle.famille.etape.operation', [this.nom, this.sens]),
        ...enEtape('libelle.famille.etape.ranger', [this.groupe, ...(this.foyer.droits().configurer ? [{ ...this.plafond, visible: (s: Saisie) => s['sens'] === 'depense' }] : [])]),
      ],
      resume: (s) => [
        { libelle: texteDuSite('libelle.famille.champ.poste'), valeur: `${imageDuPoste(String(s['nom']), String(s['groupe']))} ${String(s['nom']) || '…'}` },
        { libelle: texteDuSite('libelle.famille.champ.groupe'), valeur: texteDuCode('groupe', String(s['groupe'])) },
        ...(s['sens'] === 'depense' ? [{ libelle: texteDuSite('libelle.famille.champ.plafond'), valeur: s['plafond'] ? montantSaisi(s['plafond']) : texteDuSite('libelle.budget.plafond.sans-plafond-2') }] : []),
      ],
    });
  }
  modifierPoste(p: Poste): void {
    this.gestes.ouvrir({
      cle: 'poste', titre: 'libelle.famille.geste.modifier-un-poste', sujet: p.nom, demande: 'CHUB.FAMILLE.POSTES.MODIFIER', fixe: { id: p.id }, revision: p.revision,
      champs: [this.nom, this.groupe, ...(p.sens === 'depense' && this.foyer.droits().configurer ? [this.plafond] : []), champ('archive', 'case', 'libelle.famille.champ.archive', { aide: 'libelle.famille.aide.archive' })],
      valeurs: { nom: p.nom, groupe: p.groupe, plafond: enSaisie(p.plafondCents), archive: p.archive },
      resume: (s) => {
        const limite = (saisi: unknown) => (saisi ? montantSaisi(saisi) : texteDuSite('libelle.budget.plafond.sans-plafond-2')), ouiNon = (v: unknown) => texteDuSite(v ? 'libelle.famille.mot.oui' : 'libelle.famille.mot.non');
        return changements([
          ['libelle.site.calendar-settings-editor.nom', p.nom, String(s['nom'])], ['libelle.famille.champ.groupe', texteDuCode('groupe', p.groupe), texteDuCode('groupe', String(s['groupe']))],
          ...(p.sens === 'depense' && this.foyer.droits().configurer ? [['libelle.famille.champ.plafond', limite(enSaisie(p.plafondCents)), limite(s['plafond'])]] as Changement[] : []),
          ['libelle.famille.champ.archive', ouiNon(p.archive), ouiNon(s['archive'])],
        ]);
      },
    });
  }

  /** Fixer, changer ou retirer (`null`) le plafond d'un poste, sans toucher au reste de ses réglages ; l'annonce propose de remettre l'ancien. */
  plafonner(p: Pick<Poste, 'id' | 'revision' | 'plafondCents'>, cents: number | null): Promise<boolean> {
    const envoyer = (plafondCents: number | null, revision: number, annuler?: (r: Record<string, unknown>) => void) =>
      this.gestes.faire('CHUB.FAMILLE.POSTES.MODIFIER', { id: p.id, plafond: plafondCents === null ? null : plafondCents / 100 }, revision, plafondCents === null ? 'libelle.famille.message.plafond-retire' : 'libelle.famille.message.plafond-enregistre', annuler);
    return envoyer(cents, p.revision, (r) => void envoyer(p.plafondCents, Number(r['revision'])));
  }

  /** Une échéance régulière en trois étapes. Le sens ne se demande que si les postes proposés vont dans les deux. */
  private champsDeSerie(postes: readonly Poste[]): Champ[] {
    const ouverts = postes.filter((p) => !p.archive), deuxSens = new Set(ouverts.map((p) => p.sens)).size > 1;
    const revenu = (s: Saisie) => (deuxSens ? s['sens'] : ouverts[0]?.sens) === 'recette';
    return [
      ...enEtape('libelle.famille.etape.operation', [
        ...(deuxSens ? [this.sens] : []),
        champ('libelle', 'texte', 'libelle.commun.libelle', { requis: true }),
        champ('montant', 'montant', 'libelle.famille.champ.montant-a-chaque-fois', { requis: true }),
      ]),
      ...enEtape('libelle.famille.etape.rythme', [
        champ('cadence', 'choix', 'libelle.famille.champ.cadence', { requis: true, boutons: true, choix: () => depuisListe(this.foyer.liste('familleCadence')) }),
        champ('debut', 'date', 'libelle.famille.champ.premiere-date', { requis: true }),
        champ('fin', 'date', 'libelle.famille.champ.derniere-date', { aide: 'libelle.famille.aide.derniere-date' }),
      ]),
      ...enEtape('libelle.famille.etape.compte-et-qui', [
        champ('posteId', 'choix', 'libelle.famille.champ.poste', {
          requis: true, choix: (s) => ouverts.filter((p) => !deuxSens || p.sens === s['sens']).map((p) => ({ valeur: p.id, libelle: `${imageDuPoste(p.nom, p.groupe)} ${p.nom}` })),
        }),
        champ('payeurId', 'choix', 'libelle.famille.champ.payeur', { vide: 'libelle.famille.vide.pot-commun', choix: this.membres, visible: (s) => !revenu(s) }),
        champ('membreId', 'choix', 'libelle.famille.champ.membre-concerne', { vide: 'libelle.famille.vide.tout-le-foyer', choix: this.membres, visible: (s) => !revenu(s) }),
        champ('membreId', 'choix', 'libelle.famille.champ.qui-recoit', { vide: 'libelle.famille.vide.pot-commun', choix: this.membres, visible: revenu }),
      ]),
    ];
  }
  private readonly nomDe = (id: unknown, sinon: string) => this.foyer.membres().find((m) => m.id === id)?.nom ?? texteDuSite(sinon);
  private readonly jourSaisi = (saisi: unknown, sinon = '…') => (saisi ? shortDate(String(saisi)) : sinon);

  creerSerie(postes: readonly Poste[], cycle: Cycle, sens = 'depense'): void {
    this.gestes.ouvrir({
      cle: 'serie', titre: 'libelle.famille.geste.ajouter-une-echeance-reguliere', demande: 'CHUB.FAMILLE.SERIES.CREER', champs: this.champsDeSerie(postes), valeurs: { sens, cadence: 'monthly', debut: cycle.debut },
      valider: 'libelle.famille.action.ajouter-l-echeance', message: 'libelle.famille.message.echeance-ajoutee',
      composer: ({ sens: _sens, ...entree }) => entree,
      resume: (s) => {
        const poste = postes.find((p) => p.id === s['posteId']), revenu = (poste?.sens ?? s['sens']) === 'recette';
        return [
          { libelle: String(s['libelle']) || texteDuSite('libelle.commun.libelle'), valeur: montantSaisi(s['montant']) },
          { libelle: this.foyer.libelle('familleCadence', String(s['cadence'])), valeur: texteDuSite(s['fin'] ? 'libelle.famille.resume.du-au' : 'libelle.famille.resume.a-partir-du', { debut: this.jourSaisi(s['debut']), fin: this.jourSaisi(s['fin']) }) },
          { libelle: texteDuSite('libelle.famille.champ.poste'), valeur: poste ? `${imageDuPoste(poste.nom, poste.groupe)} ${poste.nom}` : '…' },
          { libelle: texteDuSite(revenu ? 'libelle.famille.champ.qui-recoit' : 'libelle.famille.champ.payeur'), valeur: this.nomDe(s[revenu ? 'membreId' : 'payeurId'], 'libelle.famille.vide.pot-commun') },
        ];
      },
    });
  }
  /** Changer une échéance régulière. Le sens suit son poste : on ne propose que ceux du même côté. */
  modifierSerie(s: Serie, postes: readonly Poste[]): void {
    const nomDuPoste = (id: unknown) => postes.find((p) => p.id === id)?.nom ?? s.poste ?? '', toujours = texteDuSite('libelle.famille.resume.sans-fin');
    this.gestes.ouvrir({
      cle: 'serie', titre: 'libelle.famille.geste.modifier-une-echeance-reguliere', sujet: s.libelle, demande: 'CHUB.FAMILLE.SERIES.MODIFIER', fixe: { id: s.id }, revision: s.revision, champs: this.champsDeSerie(postes.filter((p) => p.sens === s.sens)),
      valeurs: { libelle: s.libelle, montant: enSaisie(s.montantCents), posteId: enTexte(s.posteId), cadence: s.cadence, debut: s.debut, fin: enTexte(s.fin), payeurId: enTexte(s.payeurId), membreId: enTexte(s.membreId) },
      resume: (x) => changements([
        ['libelle.commun.libelle', s.libelle, String(x['libelle'])], ['libelle.commun.montant', cents(s.montantCents), montantSaisi(x['montant'])],
        ['libelle.famille.champ.cadence', this.foyer.libelle('familleCadence', s.cadence), this.foyer.libelle('familleCadence', String(x['cadence']))],
        ['libelle.famille.champ.premiere-date', shortDate(s.debut), this.jourSaisi(x['debut'])], ['libelle.famille.champ.derniere-date', this.jourSaisi(s.fin, toujours), this.jourSaisi(x['fin'], toujours)],
        ['libelle.famille.champ.poste', nomDuPoste(s.posteId), nomDuPoste(x['posteId'])],
        s.sens === 'recette'
          ? ['libelle.famille.champ.qui-recoit', this.nomDe(s.membreId, 'libelle.famille.vide.pot-commun'), this.nomDe(x['membreId'], 'libelle.famille.vide.pot-commun')]
          : ['libelle.famille.champ.payeur', this.nomDe(s.payeurId, 'libelle.famille.vide.pot-commun'), this.nomDe(x['payeurId'], 'libelle.famille.vide.pot-commun')],
      ]),
    });
  }
  /** Arrêter après une date : ce qui est déjà payé reste. L'annonce propose de reprendre, tant que l'échéance avait commencé. */
  arreterSerie(s: Serie, cycle: Cycle): void {
    let fin = '';
    this.gestes.ouvrir({
      cle: 'arreter', titre: 'libelle.famille.geste.arreter-une-echeance', sujet: s.libelle, demande: 'CHUB.FAMILLE.SERIES.ARRETER', fixe: { id: s.id }, revision: s.revision, complet: true, danger: true, valider: 'libelle.famille.geste.arreter-une-echeance',
      champs: [champ('fin', 'date', 'libelle.famille.champ.derniere-date', { requis: true, aide: 'libelle.famille.aide.arret' })], valeurs: { fin: cycle.fin },
      composer: (entree) => { fin = String(entree['fin']); return entree; },
      resume: (x) => [
        { libelle: this.foyer.libelle('familleCadence', s.cadence), valeur: cents(s.montantCents) },
        { libelle: texteDuSite('libelle.famille.resume.s-arrete'), valeur: this.jourSaisi(x['fin']), ton: 'attente' },
        { libelle: texteDuSite('libelle.famille.resume.deja-paye'), valeur: texteDuSite('libelle.famille.resume.ne-bouge-pas') },
      ],
      apres: (r) => this.gestes.annoncer(texteDuSite('libelle.famille.message.echeance-arretee'), false, fin < s.debut ? undefined : () =>
        void this.gestes.faire('CHUB.FAMILLE.SERIES.MODIFIER', { id: s.id, fin: s.fin }, Number(r['revision']), 'libelle.famille.message.echeance-reprise')),
    });
  }
}
