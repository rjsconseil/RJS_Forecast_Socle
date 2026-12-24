// Un geste de Budget Famille : les champs qu'il demande, la demande CHUB qu'il envoie et l'aperçu qu'il montre avant.
// Une seule fenêtre (composants/famille-dialogue) affiche tous les gestes ; ce fichier traduit la saisie.
import { parseAmount } from '../../core/format';
import type { ChubContexte } from '../../chub/chub-client.service';
import type { DemandeFamille, Entree } from './famille-acces';

export type Valeur = string | boolean | string[];
export type Saisie = Record<string, Valeur>;
/**
 * Un choix possible. Avec un `signe`, la fenêtre montre des boutons dessinés : un visage quand il a une `couleur`, sinon un
 * emblème. Avec une `aide`, chaque choix devient une tuile expliquée.
 */
export interface ChoixDeChamp { valeur: string; libelle: string; signe?: string; couleur?: string | null; aide?: string }
export type TypeDeChamp = 'texte' | 'zone' | 'montant' | 'nombre' | 'date' | 'heure' | 'choix' | 'case' | 'plusieurs';

export interface Champ {
  cle: string;
  /** Clé du texte affiché. `intitule` le remplace quand il nomme quelqu'un (« Part de Bruno en % »). */
  label: string;
  intitule?: string;
  type: TypeDeChamp;
  aide?: string;
  requis?: boolean;
  choix?: (saisie: Saisie) => readonly ChoixDeChamp[];
  /** Clé du premier choix quand rien n'est obligatoire (« Aucun », « Pot commun »). */
  vide?: string;
  /** Un choix court se montre en boutons côte à côte plutôt qu'en liste. */
  boutons?: boolean;
  /** Clé du titre de l'étape où ranger le champ : la fenêtre numérote les étapes. */
  etape?: string;
  visible?: (saisie: Saisie) => boolean;
}

/** Une ligne d'un aperçu : son texte et le même chiffre de la base, avant et après le geste. */
export interface LigneEffet { libelle: string; avantCents: number | null; apresCents: number | null; alerte?: boolean }
export interface Effets { lignes: readonly LigneEffet[]; notes: readonly string[]; alertes: readonly string[] }

/** Une ligne du résumé montré à côté de la saisie : ce qu'on est en train de décider, en mots. */
export interface LigneDeResume { libelle: string; valeur: string; ton?: 'danger' | 'attente' | 'succes' }

export interface Geste {
  cle: string;
  titre: string;
  /** Nom de l'objet concerné, affiché sous le titre. */
  sujet?: string;
  demande: DemandeFamille;
  champs: readonly Champ[];
  valeurs?: Saisie;
  /** Champs toujours envoyés, hors de la saisie (identifiant de l'objet…). */
  fixe?: Entree;
  /** Version relue de l'objet : seuls les champs changés partent alors, sauf avec `complet`. */
  revision?: number;
  complet?: boolean;
  contexte?: ChubContexte;
  valider?: string;
  message?: string;
  danger?: boolean;
  /** La fenêtre ne fait que montrer un effet : rien ne s'envoie. */
  apercuSeul?: boolean;
  /** Une étape à la fois, avec « Retour » et « Suivant » ; le bouton d'envoi arrive à la dernière. */
  pas?: boolean;
  /** Le résumé de la saisie, à droite, quand le geste n'a pas d'aperçu du serveur. Aucun calcul : on redit ce qui est saisi. */
  resume?: (saisie: Saisie) => readonly LigneDeResume[];
  /** Dernière mise en forme avant l'envoi (listes, valeurs regroupées). */
  composer?: (entree: Entree, saisie: Saisie) => Entree;
  apercu?: { demande: DemandeFamille; fixe?: Entree; sans?: readonly string[]; projeter: (brut: never) => Effets };
  apres?: (resultat: Entree) => void;
}

const VIDES: Partial<Record<TypeDeChamp, Valeur>> = { case: false, plusieurs: [] };
export const estVisible = (champ: Champ, saisie: Saisie): boolean => champ.visible?.(saisie) ?? true;

export interface EtapeDeSaisie { titre: string; numero: number; champs: Champ[] }
/** Les champs regroupés sous le titre de leur étape, dans l'ordre où ils arrivent ; un champ sans étape reste avec les précédents. */
export function parEtapes(champs: readonly Champ[]): EtapeDeSaisie[] {
  const etapes: EtapeDeSaisie[] = [];
  for (const champ of champs) {
    const courante = etapes.at(-1);
    if (courante && (!champ.etape || champ.etape === courante.titre)) courante.champs.push(champ);
    else etapes.push({ titre: champ.etape ?? '', numero: etapes.length + 1, champs: [champ] });
  }
  return etapes;
}

export function saisieInitiale(geste: Geste): Saisie {
  return { ...geste.valeurs, ...Object.fromEntries(geste.champs.map((c) => [c.cle, geste.valeurs?.[c.cle] ?? VIDES[c.type] ?? ''])) };
}

function traduire(champ: Champ, valeur: Valeur): unknown {
  if (champ.type === 'case' || champ.type === 'plusieurs') return valeur;
  const texte = String(valeur).trim();
  if (champ.type === 'montant' || champ.type === 'nombre') return parseAmount(texte);
  if (champ.type === 'zone' || champ.type === 'texte') return texte;
  return texte === '' ? null : texte;
}

/** Champs qui empêchent l'envoi : vides alors qu'ils sont demandés, ou nombres illisibles. Clé du champ → clé du texte. */
export function erreursDeSaisie(geste: Geste, saisie: Saisie): Record<string, string> {
  const erreurs: Record<string, string> = {};
  for (const champ of geste.champs.filter((c) => estVisible(c, saisie))) {
    const valeur = traduire(champ, saisie[champ.cle]);
    if (valeur === 'invalid') erreurs[champ.cle] = 'libelle.famille.erreur.nombre-illisible';
    else if (champ.requis && (valeur === null || valeur === '' || (Array.isArray(valeur) && !valeur.length))) erreurs[champ.cle] = 'libelle.famille.erreur.champ-a-remplir';
  }
  return erreurs;
}

/** La saisie telle que le serveur la lit. En modification, un champ resté tel quel ne part pas. */
export function composerEntree(geste: Geste, saisie: Saisie): Entree {
  const initiale = saisieInitiale(geste);
  const change = (cle: string) => geste.revision === undefined || geste.complet || JSON.stringify(saisie[cle]) !== JSON.stringify(initiale[cle]);
  const lus = geste.champs.filter((c) => estVisible(c, saisie) && change(c.cle)).map((c): [string, unknown] => [c.cle, traduire(c, saisie[c.cle])]);
  const entree = { ...Object.fromEntries(lus), ...geste.fixe };
  return geste.composer ? geste.composer(entree, saisie) : entree;
}
