import { Injectable, computed, inject, signal } from '@angular/core';
import { texteDuSite } from '../../core/textes';
import type { ChubContexte } from '../../chub/chub-client.service';
import { creerRelaisAction, traduireErreurTampon } from '../../platform/tampon';
import { FamilleAcces, type DemandeFamille, type Entree } from './famille-acces';
import { composerEntree, erreursDeSaisie, saisieInitiale, type Champ, type Effets, type Geste, type Saisie } from './famille-formulaire';

interface Envoi { demande: DemandeFamille; entree: Entree; revision?: number; contexte?: ChubContexte }
/** Le résultat affiché en bas de l'écran ; `annuler` propose de revenir en arrière. */
export interface AnnonceFamille { texte: string; erreur: boolean; annuler?: () => void }

const ATTENTE_APERCU_MS = 350;

/**
 * Tous les gestes de l'application : ouvrir la fenêtre d'un geste, montrer son effet pendant la saisie, l'envoyer une
 * seule fois, puis annoncer le résultat. Un geste sans saisie (`faire`) part directement.
 */
@Injectable({ providedIn: 'root' })
export class FamilleGestes {
  private readonly acces = inject(FamilleAcces);
  private readonly nouvelEnvoi = () => creerRelaisAction<Envoi, Entree>({
    prefixeCle: 'famille',
    revision: ({ revision }) => revision,
    executer: ({ demande, entree, contexte }, technique) => this.acces.executer<Entree>(demande, entree, technique, contexte),
  });
  /** L'envoi de la fenêtre, et celui des gestes directs : l'un n'interrompt jamais l'autre. */
  private readonly envoi = this.nouvelEnvoi();
  private readonly direct = this.nouvelEnvoi();
  /** Les gestes directs partent l'un après l'autre, dans l'ordre où ils sont faits. */
  private suite: Promise<unknown> = Promise.resolve();
  private gestesEnAttente = 0;

  readonly ouvert = signal<Geste | null>(null);
  readonly saisie = signal<Saisie>({});
  readonly effets = signal<Effets | null>(null);
  readonly annonce = signal<AnnonceFamille | null>(null);
  private readonly controle = signal<Record<string, string>>({});
  readonly refusApercu = signal<string | null>(null);
  readonly enCours = computed(() => this.envoi.enCours() || this.direct.enCours());
  readonly erreur = computed(() => this.envoi.messageErreur());
  readonly depassement = computed(() => this.envoi.diagnostic()?.code === 'OVERRUN_AUTHORIZATION_REQUIRED');
  readonly erreursChamps = computed<Readonly<Record<string, string>>>(() => ({ ...this.envoi.erreursChamps(), ...this.controle() }));
  private minuterie: ReturnType<typeof setTimeout> | null = null;
  private demandeApercu = 0;

  ouvrir(geste: Geste): void {
    this.vider();
    this.saisie.set(saisieInitiale(geste));
    this.ouvert.set(geste);
    this.preparerApercu();
  }

  fermer(): void {
    this.ouvert.set(null);
    this.vider();
  }

  changer(cle: string, valeur: Saisie[string]): void {
    this.saisie.update((s) => ({ ...s, [cle]: valeur }));
    this.controle.set({});
    this.envoi.reinitialiser();
    this.preparerApercu();
  }

  /** Vérifie ces champs de la fenêtre et montre ce qui manque ; `true` quand tout est rempli. */
  controler(champs: readonly Champ[]): boolean {
    const geste = this.ouvert();
    const erreurs = geste ? erreursDeSaisie({ ...geste, champs }, this.saisie()) : {};
    this.controle.set(Object.fromEntries(Object.entries(erreurs).map(([champ, cle]) => [champ, texteDuSite(cle)])));
    return !Object.keys(erreurs).length;
  }

  async valider(): Promise<void> {
    const geste = this.ouvert();
    if (!geste) return;
    if (!this.controler(geste.champs)) return;
    const resultat = await this.envoi.soumettre({ demande: geste.demande, entree: composerEntree(geste, this.saisie()), revision: geste.revision, contexte: geste.contexte });
    if (!resultat) return;
    this.fermer();
    this.annoncer(texteDuSite(geste.message ?? 'libelle.famille.message.enregistre'));
    geste.apres?.(resultat);
  }

  /**
   * Un geste sans fenêtre : relance, tâche faite, vote, règlement annulé. Rend `false` si le serveur l'a refusé.
   * Avec `annuler`, l'annonce propose de revenir en arrière ; il reçoit la réponse du geste (dont la nouvelle révision).
   */
  faire(demande: DemandeFamille, entree: Entree, revision?: number, message = 'libelle.famille.message.enregistre', annuler?: (resultat: Entree) => void): Promise<boolean> {
    const partir = async () => {
      const resultat = await this.direct.soumettre({ demande, entree, revision });
      const refus = this.direct.messageErreur();
      // Sans réponse ni refus, le compte a changé entre-temps : il n'y a rien à annoncer.
      if (resultat || refus !== null) this.annoncer(refus ?? texteDuSite(message), refus !== null, annuler && resultat ? () => annuler(resultat) : undefined);
      this.direct.reinitialiser();
      return resultat !== null;
    };
    const geste = this.gestesEnAttente++ ? this.suite.then(partir) : partir();
    this.suite = geste.catch(() => undefined).finally(() => { this.gestesEnAttente--; });
    return geste;
  }

  async telecharger(demande: DemandeFamille, entree: Entree): Promise<void> {
    try {
      await this.acces.telecharger(demande, entree);
      this.annoncer(texteDuSite('libelle.famille.message.telecharge'));
    } catch (erreur) {
      this.annoncer(traduireErreurTampon(erreur).messageUtilisateur, true);
    }
  }

  annoncer(texte: string, erreur = false, annuler?: () => void): void { this.annonce.set({ texte, erreur, annuler }); }

  private vider(): void {
    if (this.minuterie) clearTimeout(this.minuterie);
    this.demandeApercu++;
    this.effets.set(null);
    this.controle.set({});
    this.refusApercu.set(null);
    this.annonce.set(null);
    this.envoi.reinitialiser();
  }

  /** L'aperçu suit la saisie, une fois qu'elle est complète ; seule la dernière réponse compte. */
  private preparerApercu(): void {
    const geste = this.ouvert();
    if (this.minuterie) clearTimeout(this.minuterie);
    const demande = ++this.demandeApercu;
    this.refusApercu.set(null);
    if (!geste?.apercu) return;
    if (Object.keys(erreursDeSaisie(geste, this.saisie())).length) { this.effets.set(null); return; }
    this.minuterie = setTimeout(() => void this.lireApercu(geste, demande), ATTENTE_APERCU_MS);
  }

  private async lireApercu(geste: Geste, demande: number): Promise<void> {
    const { apercu } = geste;
    if (!apercu) return;
    const entree: Entree = { ...composerEntree(geste, this.saisie()), ...apercu.fixe };
    for (const champ of apercu.sans ?? []) delete entree[champ];
    try {
      const brut = await this.acces.apercevoir<never>(apercu.demande, entree);
      if (demande === this.demandeApercu) this.effets.set(apercu.projeter(brut));
    } catch (erreur) {
      if (demande !== this.demandeApercu) return;
      this.effets.set(null);
      this.refusApercu.set(traduireErreurTampon(erreur).messageUtilisateur);
    }
  }
}
