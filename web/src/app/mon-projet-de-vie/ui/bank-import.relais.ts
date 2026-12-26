import { Injectable, computed, inject, signal } from '@angular/core';
import { texteDuSite } from '../../core/textes';
import { traduireErreurTampon } from '../../platform/tampon';
import { MpvImportAcces, type ApercuImportBancaire, type LigneImportBancaire } from '../tampon';

/** Zone Tampon du dialogue d'import bancaire CSV / OFX : sépare la présentation de CHUB. */
@Injectable()
export class BankImportRelais {
  private readonly acces = inject(MpvImportAcces);
  readonly ouvert = signal(false);
  readonly contenu = signal('');
  readonly apercu = signal<ApercuImportBancaire | null>(null);
  readonly lignes = signal<LigneImportBancaire[]>([]);
  readonly chargement = signal(false);
  readonly erreur = signal<string | null>(null);

  readonly nombreSelectionnees = computed(() => this.lignes().filter((l) => l.selectionnee).length);

  ouvrir(): void {
    this.erreur.set(null);
    this.ouvert.set(true);
  }

  fermer(): void {
    this.ouvert.set(false);
    this.erreur.set(null);
  }

  definirContenu(texte: string): void {
    this.contenu.set(texte);
  }

  async lireFichier(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const fichier = input?.files?.[0];
    if (!fichier) return;
    this.contenu.set(await fichier.text());
    await this.analyser();
  }

  basculerLigne(fingerprint: string, checked: boolean): void {
    this.lignes.update((liste) => liste.map((l) => (l.fingerprint === fingerprint ? { ...l, selectionnee: checked } : l)));
  }

  changerPoste(fingerprint: string, costCenterRef: string): void {
    this.lignes.update((liste) => liste.map((l) => (l.fingerprint === fingerprint ? { ...l, costCenterRef } : l)));
  }

  async analyser(budgetId?: string): Promise<void> {
    const texte = this.contenu().trim();
    if (!texte) return;
    this.chargement.set(true);
    this.erreur.set(null);
    try {
      const res = await this.acces.apercevoir({ contenu: texte, format: 'auto', ...(budgetId ? { budgetId } : {}) });
      this.apercu.set(res);
      this.lignes.set(res.lignes);
    } catch (err) {
      this.erreur.set(traduireErreurTampon(err).messageUtilisateur);
    } finally {
      this.chargement.set(false);
    }
  }

  async importer(): Promise<string | null> {
    const etat = this.apercu();
    const retenues = this.lignes().filter((l) => l.selectionnee);
    if (!etat || !retenues.length) return null;
    this.chargement.set(true);
    this.erreur.set(null);
    try {
      const res = await this.acces.executer({
        budgetId: etat.budgetId,
        ignorerDoublons: true,
        lignes: retenues.map(({ date, direction, label, amount, costCenterRef, fitId }) => ({
          date, direction, label, amount, costCenterRef, fitId,
        })),
      });
      this.ouvert.set(false);
      this.contenu.set('');
      this.apercu.set(null);
      this.lignes.set([]);
      return texteDuSite('libelle.mpv.import.succes', {
        crees: res.createdCount,
        doublons: res.skippedDuplicatesCount,
      });
    } catch (err) {
      this.erreur.set(traduireErreurTampon(err).messageUtilisateur);
      return null;
    } finally {
      this.chargement.set(false);
    }
  }
}
