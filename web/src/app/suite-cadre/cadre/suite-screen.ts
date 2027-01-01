import { Injectable, signal, type TemplateRef } from '@angular/core';
import type { Params } from '@angular/router';
import type { SuiteBridge, SuiteCreation } from '../contrat/suite-application';

/** Ce qu'un outil ouvert met dans le cadre à la place de ce que l'application y met d'ordinaire. */
export interface SuiteScreenParts {
  /** Ses gestes de « Nouveau », et ce qu'il fait quand l'un d'eux est choisi. */
  readonly creations: readonly SuiteCreation[];
  readonly create: (kind: string) => void;
  /** Ses liens « Aller vers ». */
  readonly bridges: readonly SuiteBridge[];
  /** Ses commandes dans la barre de titre (un choix de période). */
  readonly commands?: TemplateRef<unknown>;
  /** La lecture en cours, emportée d'un onglet à l'autre (la période choisie). */
  readonly carry?: Params;
}

/**
 * L'emplacement de l'outil ouvert dans le cadre commun. L'outil s'y pose à l'ouverture et s'en retire à la fermeture ;
 * l'application n'a rien à savoir de lui. Tant qu'il y est, le cadre tait aussi la priorité et l'invitation à initialiser de
 * l'application : elles parlent d'autres écrans. Un outil qui n'y pose rien laisse au cadre les gestes de l'application.
 */
@Injectable()
export class SuiteScreenSlot {
  readonly parts = signal<SuiteScreenParts | null>(null);
}
