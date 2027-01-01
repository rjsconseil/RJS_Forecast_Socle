// Fichier généré automatiquement par `scripts/generer-contrats-chub.mjs` depuis les fiches `shared/applications/`.
// Ne pas éditer à la main : relancer `npm run chub:contrats`.
import type { ApplicationDeclaration } from './application';
import { MPV_APPLICATION } from '../mon-projet-de-vie/mpv.application';
import { FAMILLE_APPLICATION } from '../famille/famille.application';
import { FINANCER_APPLICATION } from '../financement/financer.application';
import { PROGRAMME_APPLICATION } from '../programme/programme.application';
import { MAINTENANCE_APPLICATION } from '../exp/maintenance.application';
import { FORGE_APPLICATION } from '../forge/forge.application';
import { TICKETING_APPLICATION } from '../ticketing/ticketing.application';
import { CONNAISSANCE_APPLICATION } from '../connaissance/connaissance.application';
import { MCO_APPLICATION } from '../exp/mco.application';
import { SUPERVISION_APPLICATION } from '../exp/supervision.application';

/** Les interfaces inscrites, dans l'ordre de leur numéro. */
export const INTERFACES_INSCRITES: readonly ApplicationDeclaration[] = [MPV_APPLICATION, FAMILLE_APPLICATION, FINANCER_APPLICATION, PROGRAMME_APPLICATION, MAINTENANCE_APPLICATION, FORGE_APPLICATION, TICKETING_APPLICATION, CONNAISSANCE_APPLICATION, MCO_APPLICATION, SUPERVISION_APPLICATION];
