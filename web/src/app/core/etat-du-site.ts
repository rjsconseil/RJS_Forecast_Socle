/** Une anomalie trouvée dans les données par la nuit. */
export interface AnomalieDeLaNuit { regle: string; nombre: number; message: string }

/** Le bilan d'une nuit : sauvegarde, restauration d'essai, contrôle des données (scripts/exploitation/nuit.mjs). */
export interface NuitDuSite {
  le: string;
  dureeMs: number;
  etat: 'ok' | 'anomalies' | 'echec';
  sauvegarde: { fichier: string; octets: number } | null;
  restauration: { reussie: boolean; tables: number } | null;
  integrite: { controles: number; resultatsRecalcules: number; anomalies: AnomalieDeLaNuit[] } | null;
  rotation: { gardees: number; retirees: number } | null;
  preparation: { profils: number } | null;
  erreurs: { etape: string; message: string }[];
}

/** `coupees` : sauvegardes arrêtées par réglage ; `jamais` : aucune nuit notée ; `retard` : la dernière date de plus de 36 heures ; sinon l'issue de la dernière. */
export type EtatDesNuits = 'ok' | 'anomalies' | 'echec' | 'retard' | 'jamais' | 'coupees';
export interface EtatDuSite { etat: EtatDesNuits; derniereSauvegardeLe: string | null; nuits: NuitDuSite[] }

/** Ce que dit chaque état, et ce qu'il y a à faire. */
export const ETATS_LISIBLES: Readonly<Record<EtatDesNuits, { nom: string; conseil: string }>> = {
  ok: { nom: 'En ordre', conseil: 'La dernière nuit s’est bien passée.' },
  anomalies: { nom: 'À regarder', conseil: 'La sauvegarde est bonne, mais le contrôle a trouvé une anomalie dans les données.' },
  echec: { nom: 'En échec', conseil: 'Le travail de la dernière nuit n’est pas allé au bout.' },
  retard: { nom: 'En retard', conseil: 'Aucune nuit notée depuis plus de 36 heures. Le travail reprend à la prochaine ouverture de session du poste.' },
  coupees: { nom: 'Coupées', conseil: 'Les sauvegardes automatiques sont arrêtées par réglage (SOCLE_SAUVEGARDES=non). Tes données ne sont plus copiées.' },
  jamais: { nom: 'Pas encore lancé', conseil: 'Le travail de la nuit n’a pas encore tourné sur ce poste.' },
};
