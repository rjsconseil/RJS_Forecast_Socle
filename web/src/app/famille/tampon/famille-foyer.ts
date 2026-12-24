import { Injectable, Pipe, computed, inject, signal, type PipeTransform } from '@angular/core';
import { creerRelaisEcran } from '../../platform/tampon';
import { FamilleAcces } from './famille-acces';
import type { Droits, LectureFoyer } from './famille-modeles';

const AUCUN_DROIT: Droits = { configurer: false, gerer: false, voirBudget: false, contribuer: false };

/**
 * Le foyer ouvert, la personne connectée, ses droits et les noms des codes du serveur. Le cadre le lit une fois pour
 * toutes les pages ; il ne se relit que tant qu'une page de Budget Famille est affichée.
 */
@Injectable({ providedIn: 'root' })
export class FamilleFoyer {
  private readonly acces = inject(FamilleAcces);
  private readonly cadres = signal(0);
  private derniere: LectureFoyer | null = null;

  readonly relais = creerRelaisEcran({
    cle: () => this.cadres() > 0,
    charger: async (affiche: boolean) => {
      if (affiche || !this.derniere) this.derniere = await this.acces.lire('CHUB.FAMILLE.FOYER.LIRE');
      return this.derniere;
    },
    projeter: (brut) => ({ donnees: brut }),
  });
  readonly foyer = computed(() => this.relais.brut()?.foyer ?? null);
  readonly moi = computed(() => this.relais.brut()?.moi ?? null);
  readonly droits = computed(() => this.relais.brut()?.droits ?? AUCUN_DROIT);
  readonly membres = computed(() => this.relais.brut()?.membres ?? []);
  /** La répartition déjà choisie quand on crée un foyer (administration). */
  readonly cleProposee = computed(() => this.relais.brut()?.cleProposee ?? 'parts_egales');
  private readonly listes = computed(() => this.relais.brut()?.listes ?? {});

  /** Le cadre annonce qu'il s'affiche ; la fonction rendue annonce qu'il se ferme. */
  suivre(): () => void {
    this.cadres.update((n) => n + 1);
    return () => this.cadres.update((n) => n - 1);
  }
  liste(nom: string) { return this.listes()[nom] ?? []; }
  libelle(nom: string, code: string | null | undefined): string {
    return code ? this.liste(nom).find((v) => v.code === code)?.libelle ?? code : '';
  }
}

/** Le nom d'un code du serveur, tel que la base le déclare : `{{ m.role | familleCode: 'familleRole' }}`. */
@Pipe({ name: 'familleCode' })
export class FamilleCodePipe implements PipeTransform {
  private readonly foyer = inject(FamilleFoyer);
  transform(code: string | null | undefined, liste: string): string { return this.foyer.libelle(liste, code); }
}
