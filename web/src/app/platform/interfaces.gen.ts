// Fichier généré automatiquement par `scripts/generer-contrats-chub.mjs` depuis les fiches `shared/applications/`.
// Ne pas éditer à la main : relancer `npm run chub:contrats`.
import type { ApplicationDeclaration } from './application';
import { ASTRA_APPLICATION } from '../astra/astra.application';
import { MPV_APPLICATION } from '../mon-projet-de-vie/mpv.application';
import { FAMILLE_APPLICATION } from '../famille/famille.application';
import { FINANCER_APPLICATION } from '../financement/financer.application';

/** Les interfaces inscrites, dans l'ordre de leur numéro. */
export const INTERFACES_INSCRITES: readonly ApplicationDeclaration[] = [ASTRA_APPLICATION, MPV_APPLICATION, FAMILLE_APPLICATION, FINANCER_APPLICATION];
