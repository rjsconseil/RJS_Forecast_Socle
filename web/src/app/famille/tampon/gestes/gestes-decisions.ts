import { Injectable, inject } from '@angular/core';
import { cents, shortDate } from '../../../core/format';
import { texteDuSite } from '../../../core/textes';
import { FamilleAcces } from '../famille-acces';
import { FamilleFoyer } from '../famille-foyer';
import { effetsDeLaDecision } from '../famille-effets';
import type { Champ, LigneDeResume, Saisie } from '../famille-formulaire';
import { FamilleGestes } from '../famille-gestes';
import type { ApercuSujet, Choix, Nomme, Option, Sujet } from '../famille-modeles';
import { REGLES_DU_VOTE, SIGNES_DES_AVIS } from '../votes-mots';
import { champ, depuisListe, depuisNoms, depuisTitres, enEtape, enSaisie, enTexte } from './champs';
import { projetsOuRefus } from './gestes-projets';

const t = texteDuSite;
const VETO = 'veto_motive';
const REACTIONS = ['👍', '❤️', '😂', '🤔'];

/** Les décisions d'un projet : ouvrir un vote, proposer, donner son avis, voter, relancer et décider. */
@Injectable({ providedIn: 'root' })
export class GestesDecisions {
  private readonly acces = inject(FamilleAcces);
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(FamilleFoyer);

  /** La question, comment on y répond, puis jusqu'à quand. Une façon de voter ne change plus après le premier vote : elle ne se propose plus. */
  private champsDuSujet(lots: (saisie: Saisie) => readonly Nomme[], { avant = [], fige = false }: { avant?: readonly Champ[]; fige?: boolean } = {}): Champ[] {
    return [
      ...enEtape('libelle.famille.etape.question', [
        ...avant,
        champ('titre', 'texte', 'libelle.famille.champ.question', { requis: true, aide: 'libelle.famille.aide.question' }),
        champ('description', 'zone', 'libelle.bpm.project-editors.description'),
      ]),
      ...(fige ? [] : enEtape('libelle.famille.etape.comment-voter', [
        champ('mode', 'choix', 'libelle.famille.champ.mode', { requis: true, boutons: true, choix: () => depuisListe(this.foyer.liste('familleMode')).map((c) => ({ ...c, aide: REGLES_DU_VOTE[c.valeur] ? t(REGLES_DU_VOTE[c.valeur]) : undefined })) }),
        champ('secret', 'case', 'libelle.famille.champ.secret', { aide: 'libelle.famille.aide.secret' }),
        champ('consultatif', 'case', 'libelle.famille.champ.consultatif', { aide: 'libelle.famille.aide.consultatif' }),
      ])),
      ...enEtape('libelle.famille.etape.delai', [
        champ('dateLimite', 'date', 'libelle.famille.champ.date-limite'),
        champ('quorum', 'nombre', 'libelle.famille.champ.quorum', { aide: 'libelle.famille.aide.quorum' }),
        champ('lotId', 'choix', 'libelle.famille.champ.lot-du-vote', { vide: 'libelle.famille.vide.nouveau-lot', aide: 'libelle.famille.aide.lot-du-vote', choix: (s) => depuisNoms(lots(s)), visible: (s) => lots(s).length > 0 }),
      ]),
    ];
  }
  /** Ce qu'on est en train de demander à la famille, redit au fur et à mesure. */
  private readonly resumerLeSujet = (s: Saisie): LigneDeResume[] => [
    { libelle: t('libelle.famille.champ.question'), valeur: String(s['titre']) || t('libelle.famille.resume.a-choisir') },
    { libelle: t('libelle.famille.champ.mode'), valeur: this.foyer.libelle('familleMode', String(s['mode'])) },
    { libelle: t('libelle.famille.resume.qui-voit'), valeur: t(s['secret'] ? 'libelle.famille.resume.vote-secret' : 'libelle.famille.resume.vote-visible') },
    { libelle: t('libelle.famille.resume.qui-decide'), valeur: t(s['consultatif'] ? 'libelle.famille.resume.parents-seuls' : 'libelle.famille.resume.parents-voix') },
    { libelle: t('libelle.famille.champ.date-limite'), valeur: s['dateLimite'] ? shortDate(String(s['dateLimite'])) : t('libelle.famille.resume.sans-limite') },
  ];
  /** Trois étapes ; dès que la question est posée, la fenêtre de la première proposition s'ouvre. */
  private demander(champs: readonly Champ[], valeurs: Saisie, fixe?: Record<string, unknown>): void {
    this.gestes.ouvrir({
      cle: 'sujet', titre: 'libelle.famille.geste.ouvrir-un-vote', demande: 'CHUB.FAMILLE.SUJETS.CREER', fixe, champs, valeurs: { mode: 'unique', ...valeurs }, pas: true, resume: this.resumerLeSujet, valider: 'libelle.famille.action.poser-la-question',
      message: 'libelle.famille.message.question-posee', apres: (r) => this.proposer({ id: String(r['sujetId']), titre: t('libelle.famille.vote.premiere-proposition') }),
    });
  }
  ouvrirSujet(projetId: string, lots: readonly Nomme[]): void { this.demander(this.champsDuSujet(() => lots), {}, { id: projetId }); }
  /** Ouvrir un vote depuis n'importe quelle page : le projet se choisit dans la fenêtre. */
  async ouvrirVote(): Promise<void> {
    const projets = await projetsOuRefus(this.acces, this.gestes, this.foyer.droits().gerer);
    if (!projets) return;
    const lots = (s: Saisie) => projets.find((p) => p.id === s['id'])?.lots ?? [];
    this.demander(this.champsDuSujet(lots, { avant: [champ('id', 'choix', 'libelle.commun.projet', { requis: true, choix: () => depuisTitres(projets) })] }), { id: projets[0].id });
  }
  modifierSujet(s: Sujet, lots: readonly Nomme[]): void {
    this.gestes.ouvrir({
      cle: 'sujet', titre: 'libelle.famille.geste.modifier-un-vote', sujet: s.titre, demande: 'CHUB.FAMILLE.SUJETS.MODIFIER', fixe: { id: s.id }, revision: s.revision, champs: this.champsDuSujet(() => lots, { fige: s.ontVote > 0 }),
      valeurs: { titre: s.titre, description: enTexte(s.description), mode: s.mode, dateLimite: enTexte(s.dateLimite), quorum: String(s.quorum), lotId: enTexte(s.lotId), secret: s.secret, consultatif: s.consultatif },
    });
  }
  annulerSujet(s: Sujet): void {
    this.gestes.ouvrir({
      cle: 'annuler-sujet', titre: 'libelle.famille.geste.annuler-un-vote', sujet: s.titre, demande: 'CHUB.FAMILLE.SUJETS.MODIFIER', fixe: { id: s.id, statut: 'annule' }, revision: s.revision, champs: [],
      valider: 'libelle.famille.action.annuler-le-vote', danger: true,
    });
  }
  relancer(s: Sujet): void { void this.gestes.faire('CHUB.FAMILLE.SUJETS.RELANCER', { id: s.id }, s.revision, 'libelle.famille.message.relance'); }

  /** L'essentiel d'abord ; la date, la durée et le lien se demandent seulement si on veut préciser. */
  private readonly champsDeLOption = [
    champ('titre', 'texte', 'libelle.famille.champ.proposition', { requis: true }),
    champ('cout', 'montant', 'libelle.famille.champ.cout', { aide: 'libelle.famille.aide.cout' }),
    champ('avantages', 'zone', 'libelle.famille.champ.avantages'),
    champ('inconvenients', 'zone', 'libelle.famille.champ.inconvenients'),
    champ('precisions', 'case', 'libelle.famille.champ.precisions', { aide: 'libelle.famille.aide.precisions' }),
    ...[
      champ('description', 'zone', 'libelle.bpm.project-editors.description'),
      champ('jour', 'date', 'libelle.famille.champ.jour'),
      champ('heure', 'heure', 'libelle.famille.champ.heure'),
      champ('dureeMinutes', 'nombre', 'libelle.famille.champ.duree'),
      champ('etiquettes', 'texte', 'libelle.famille.champ.etiquettes', { aide: 'libelle.famille.aide.etiquettes' }),
      champ('lien', 'texte', 'libelle.famille.champ.lien', { aide: 'libelle.famille.aide.lien' }),
    ].map((c) => ({ ...c, visible: (s: Saisie) => s['precisions'] === true })),
  ];
  private readonly sansPrecisions = ({ precisions: _, ...reste }: Record<string, unknown>) => reste;
  proposer(s: Pick<Sujet, 'id' | 'titre'>, contre?: Option): void {
    this.gestes.ouvrir({
      cle: 'option', titre: contre ? 'libelle.famille.geste.contre-proposer' : 'libelle.famille.geste.proposer-une-option', sujet: contre?.titre ?? s.titre, demande: 'CHUB.FAMILLE.OPTIONS.PROPOSER', composer: this.sansPrecisions,
      fixe: { id: s.id, ...(contre ? { contrePropositionDeId: contre.id } : {}) }, champs: this.champsDeLOption, valider: 'libelle.famille.action.proposer', message: 'libelle.famille.message.proposition',
    });
  }
  modifierOption(o: Option): void {
    this.gestes.ouvrir({
      cle: 'option', titre: 'libelle.famille.geste.modifier-une-option', sujet: o.titre, demande: 'CHUB.FAMILLE.OPTIONS.MODIFIER', fixe: { id: o.id }, revision: o.revision, champs: this.champsDeLOption, composer: this.sansPrecisions,
      valeurs: {
        precisions: !!(o.description || o.jour || o.heure || o.dureeMinutes || o.etiquettes || o.lien),
        titre: o.titre, description: enTexte(o.description), cout: enSaisie(o.coutCents), lien: enTexte(o.lien), jour: enTexte(o.jour), heure: enTexte(o.heure), dureeMinutes: enTexte(o.dureeMinutes),
        etiquettes: enTexte(o.etiquettes), avantages: enTexte(o.avantages), inconvenients: enTexte(o.inconvenients),
      },
    });
  }
  retirerOption(o: Option): void { void this.gestes.faire('CHUB.FAMILLE.OPTIONS.MODIFIER', { id: o.id, statut: o.statut === 'ecartee' ? 'proposee' : 'ecartee' }, o.revision); }

  /** Un avis part au clic ; seul un veto demande de dire pourquoi. */
  donnerAvis(o: Option, position: string): void {
    if (position === VETO) this.commenter(o, position);
    else void this.gestes.faire('CHUB.FAMILLE.AVIS.DONNER', { id: o.id, position }, undefined, 'libelle.famille.message.avis-donne');
  }
  /** Mon avis en entier : ce que j'en pense, un mot si je veux, et une réaction. */
  commenter(o: Option, position?: string): void {
    const mien = o.avis.find((a) => a.moi);
    const veto = (s: Saisie) => s['position'] === VETO;
    this.gestes.ouvrir({
      cle: 'avis', titre: 'libelle.famille.geste.donner-mon-avis', sujet: o.titre, demande: 'CHUB.FAMILLE.AVIS.DONNER', fixe: { id: o.id }, message: 'libelle.famille.message.avis-donne', valider: 'libelle.famille.geste.donner-mon-avis',
      champs: [
        champ('position', 'choix', 'libelle.famille.champ.position', { choix: () => depuisListe(this.foyer.liste('famillePosition')).map((c) => ({ ...c, signe: SIGNES_DES_AVIS[c.valeur] })) }),
        champ('commentaire', 'zone', 'libelle.famille.champ.un-mot', { visible: (s) => !veto(s) }),
        champ('commentaire', 'zone', 'libelle.famille.champ.pourquoi', { requis: true, visible: veto }),
        champ('reaction', 'choix', 'libelle.famille.champ.reaction', { boutons: true, vide: 'libelle.bpm.act-budget-type.aucune', choix: () => REACTIONS.map((r) => ({ valeur: r, libelle: r })) }),
      ],
      valeurs: { position: position ?? enTexte(mien?.position), commentaire: enTexte(mien?.commentaire), reaction: enTexte(mien?.reaction) },
      composer: ({ position: choisie, reaction, ...reste }) => ({ ...reste, ...(choisie ? { position: choisie } : {}), ...(reaction || mien?.reaction ? { reaction } : {}) }),
    });
  }

  /** Le vote part au clic. Qui avait déjà voté peut revenir à son choix d'avant ; un premier vote se change, il ne s'efface pas. */
  voter(s: Sujet, choix: readonly Choix[]): Promise<boolean> {
    const avant = s.monBulletin;
    return this.gestes.faire('CHUB.FAMILLE.VOTES.EXPRIMER', { id: s.id, choix }, undefined, 'libelle.famille.message.vote-enregistre', avant.length ? () => void this.voter({ ...s, monBulletin: [] }, avant) : undefined);
  }

  /** Décider : ce que la décision va créer et son effet sur l'enveloppe se lisent avant de valider. */
  clore(s: Sujet): void {
    const enLice = s.options.filter((o) => o.statut !== 'ecartee');
    const resultat = (o: Option) => [o.voix === null ? '' : t('libelle.famille.vote.nombre-de-voix', { nombre: o.voix }), o.coutCents === null ? '' : cents(o.coutCents, 'carte')].filter(Boolean).join(' · ');
    this.gestes.ouvrir({
      cle: 'decision', titre: 'libelle.famille.geste.prendre-la-decision', sujet: s.titre, demande: 'CHUB.FAMILLE.SUJETS.CLORE', fixe: { id: s.id }, revision: s.revision, complet: true, valider: 'libelle.famille.action.valider-la-decision', message: 'libelle.famille.message.decision-prise',
      champs: [
        champ('optionIds', 'plusieurs', 'libelle.famille.champ.options-retenues', { requis: true, aide: s.cache ? 'libelle.famille.aide.vote-secret' : 'libelle.famille.aide.options-retenues', choix: () => enLice.map((o) => ({ valeur: o.id, libelle: o.titre, aide: resultat(o) || undefined })) }),
        // Accorder plus ne se demande que si la décision fait dépasser l'enveloppe.
        champ('depassement', 'montant', 'libelle.famille.champ.depassement-accorde', { aide: 'libelle.famille.aide.depassement-accorde', visible: (x) => !!x['depassement'] || !!this.gestes.effets()?.alertes.length || this.gestes.depassement() }),
        ...(s.quorumAtteint ? [] : [champ('forcer', 'case', 'libelle.famille.champ.forcer', { aide: 'libelle.famille.aide.forcer' })]),
        champ('conclusion', 'zone', 'libelle.famille.champ.conclusion', { aide: 'libelle.famille.aide.conclusion' }),
      ],
      valeurs: { optionIds: s.gagnantId && !s.exAequo ? [s.gagnantId] : [] },
      apercu: { demande: 'CHUB.FAMILLE.SUJETS.APERCEVOIR', projeter: (a: ApercuSujet) => ({ ...effetsDeLaDecision(a), notes: this.ceQuiSeraCree(s, a.optionIds) }) },
    });
  }
  /** Une tâche ou une activité par proposition retenue, confiée à qui décide ; le reste est mis de côté. */
  private ceQuiSeraCree(s: Sujet, optionIds: readonly string[]): string[] {
    const retenues = s.options.filter((o) => optionIds.includes(o.id));
    return [
      ...retenues.map((o) => (o.jour ? t('libelle.famille.effet.activite-creee', { titre: o.titre, date: o.jour }) : t('libelle.famille.effet.tache-creee', { titre: o.titre }))),
      ...(!s.lotId && retenues.some((o) => o.coutCents) ? [t('libelle.famille.effet.lot-cree', { titre: s.titre })] : []),
    ];
  }
}
