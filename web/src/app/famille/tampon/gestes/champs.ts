// Briques communes des formulaires : un champ, un montant prérempli, les listes d'un choix.
import type { Champ, ChoixDeChamp, TypeDeChamp } from '../famille-formulaire';
import type { AvecVisage, Nomme, ValeurDeListe } from '../famille-modeles';
import { signeDe } from '../famille-portraits';

export const champ = (cle: string, type: TypeDeChamp, label: string, options: Partial<Champ> = {}): Champ => ({ cle, type, label, ...options });

/** Range des champs dans une même étape de la fenêtre. */
export const enEtape = (etape: string, champs: readonly Champ[]): Champ[] => champs.map((c) => ({ ...c, etape }));

/** Un montant connu, remis dans un champ de saisie : centimes → « 12,5 ». */
export const enSaisie = (montantCents: number | null | undefined): string => (montantCents === null || montantCents === undefined ? '' : String(montantCents / 100).replace('.', ','));
export const enTexte = (valeur: string | number | null | undefined): string => (valeur === null || valeur === undefined ? '' : String(valeur));

export const depuisListe = (liste: readonly ValeurDeListe[], sauf: readonly string[] = []): ChoixDeChamp[] =>
  liste.filter((v) => !sauf.includes(v.code)).map((v) => ({ valeur: v.code, libelle: v.libelle }));
export const depuisNoms = (objets: readonly { id: string; nom: string }[]): ChoixDeChamp[] => objets.map((o) => ({ valeur: o.id, libelle: o.nom }));
/** Des personnes, avec leur visage : la fenêtre les propose en boutons. */
export const depuisVisages = (membres: readonly (Nomme & AvecVisage)[]): ChoixDeChamp[] => membres.map((m) => ({ valeur: m.id, libelle: m.nom, couleur: m.couleur, signe: signeDe(m.embleme, m.nom) }));
export const depuisTitres = (objets: readonly { id: string; titre: string }[]): ChoixDeChamp[] => objets.map((o) => ({ valeur: o.id, libelle: o.titre }));

/** Regroupe les champs `prefixe:<identifiant>` d'une saisie : [identifiant, valeur], et les retire de l'envoi. */
export function detacher(entree: Record<string, unknown>, prefixe: string): { reste: Record<string, unknown>; groupe: [string, unknown][] } {
  const marque = prefixe + ':';
  const groupe = Object.entries(entree).filter(([cle]) => cle.startsWith(marque)).map(([cle, valeur]): [string, unknown] => [cle.slice(marque.length), valeur]);
  return { reste: Object.fromEntries(Object.entries(entree).filter(([cle]) => !cle.startsWith(marque))), groupe };
}
