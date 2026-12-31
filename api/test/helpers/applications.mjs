// Ce que les applications inscrites (`shared/applications/`) ajoutent au socle. Les tests qui recensent tout le site gardent
// les nombres exacts du socle et lisent ici la part de chaque application : une application de plus n'en change aucun.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { CHUB_CATALOGUE } from '../../src/produit/chub-catalogue.mjs';
import { FICHES, lirePiece } from '../../../m_moteur/shared/m_registrations.mjs';

export const APPLICATIONS = FICHES.map((f) => f.id);
/** Les applications N3 montées sur le moteur principal (schéma `public`). */
export const APPLICATIONS_PRINCIPALES = FICHES.filter((f) => f.moteur === 'principal').map((f) => f.id);
/** Les applications qui ont leur propre section de tables. */
export const AVEC_SECTION = FICHES.filter((f) => f.section);
const SCRIPTS = new Set(FICHES.flatMap((f) => f.sql).map((chemin) => basename(chemin)));

/** Un objet de la base vient-il du script d'une application ? */
export const duneApplication = ({ fichier }) => SCRIPTS.has(fichier);
/** Les demandes que chaque application apporte par sa propre liste (`demandes` de sa fiche). */
export const demandesDesApplications = CHUB_CATALOGUE.filter((d) => FICHES.some((f) => f.demandes && f.id === d.acteur)).length;
/** Le nom d'un objet commence-t-il par le préfixe d'une application (`PROC_FB_…`) ? */
export const auPrefixeDuneApplication = (nom) => AVEC_SECTION.some((f) => nom.includes(`_${f.section.prefix}_`));
/** Le code SQL de toutes les applications. */
export const sqlDesApplications = () => FICHES.flatMap((f) => f.sql).map((chemin) => readFileSync(lirePiece(chemin).url, 'utf8')).join('\n');
