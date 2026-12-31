---
titre: Quatre parcours de bout en bout
chapeau: Les pièces sont connues une par une. Voici ce qui se passe quand elles travaillent ensemble, dans quatre moments de la vie du site.
image: quatre trajets, capot ouvert, pour voir tourner tout ce qui a été décrit
---
## Ouvrir un écran

Il est huit heures. Léa ouvre la page de ses enveloppes pour la première fois de la journée. Cette nuit, le serveur a préparé les calculs du jour (chapitre 24). Depuis, elle n'a noté qu'une course.

{{figure: parcours-lecture | Une lecture, de l'écran à la base et retour. :: Un seul aller et un seul retour vers la base, quel que soit le nombre de tableaux de la page.}}

L'étape 4 est celle qui fait la vitesse. Six tableaux sont demandés. La base compare six empreintes (chapitre 8). Quatre n'ont pas bougé depuis la nuit : elle ressort les lignes déjà rangées. Deux dépendent des mouvements, et la course du matin en a fait avancer le compteur : elle les recalcule.

L'étape 8 est discrète. Une fois la réponse partie, le m_shell demande à la base de ranger les deux résultats neufs. Léa n'attend pas ce rangement, et l'ouverture suivante n'aura plus rien à calculer.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Enregistrer une dépense

À midi, Léa note un repas de 14 € sur son téléphone.

{{figure: parcours-ecriture | Une écriture, de l'écran à la base et retour. :: Les étapes 5 à 7 forment une seule transaction.}}

Quatre protections se succèdent sans qu'elle les voie. Le carnet de reçus écarte une demande envoyée deux fois. Le module vérifie que la période est ouverte et que l'argent peut sortir de là. La base refuse un montant négatif ou un projet inconnu. La révision empêche d'écrire sur un état dépassé.

La réponse contient déjà le nouveau reste du mois, parce que la base l'a calculé avant de confirmer. L'écran n'a rien à deviner. Et l'ordinateur resté ouvert à la maison reçoit l'annonce au même moment.

## Changer une formule

Le soir, un administrateur décide que la marge d'un poste ne doit plus retirer ce qui reste à payer. Il ouvre les réglages, modifie la formule `budget.marge` et enregistre.

{{figure: parcours-formule | Une formule réglée, de la page des réglages au calcul recompilé. :: Aucun code n'est livré, aucun serveur n'est redémarré.}}

Le Moteur a fait trois choses qu'une personne oublierait. Il a refusé d'avance une formule qui emploierait un ingrédient inconnu. Il a recompilé les seules fonctions qui s'en servent. Et il a fait avancer les compteurs, si bien qu'aucun résultat calculé avec l'ancienne formule ne pourra être resservi.

Le carnet garde l'ancienne valeur. Revenir en arrière est un réglage comme un autre.

:::detail Clés Pivots `PF-*` (section)
`budget.marge` (`PF-J1N-0386` · `PF-J2N-0396`) — Onglet(s) : `03c_J1_Socle_N0_N2`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Clôturer un cycle

Quelques jours plus tard, le 25 décembre, le cycle de Léa est terminé depuis la veille. Le suivant est commencé, mais il attend : tant que le cycle passé n'est pas clôturé, le budget n'accepte pas d'écriture datée du nouveau. Ce verrou est un réglage de BPM.

Léa parcourt les points du cycle. Elle valide ce qui a été payé. Le remboursement qu'elle attendait n'est pas arrivé : elle le reporte à janvier. Quand tout est traité, elle confirme.

{{figure: parcours-cloture | La clôture d'un cycle. :: Tout est écrit dans la même transaction : la clôture, l'instantané, le résultat, les reports et l'ouverture du cycle suivant.}}

Trois refus sont possibles, et chacun dit quoi faire. Un point n'est pas traité, et la clôture n'est pas à cent pour cent. Un contrôle de cohérence échoue, et rien ne se fige avant qu'il soit rétabli. Le résultat a changé depuis que Léa l'a lu, et le Moteur lui demande de le relire plutôt que d'enregistrer un montant qu'elle n'a pas vu.

Une fois la clôture confirmée, le cycle ne bouge plus. Ses chiffres viennent de l'instantané (chapitre 11), et toute écriture datée de ce cycle est refusée.

:::retenir
Quatre gestes très différents, et le même chemin : on entre par CHUB, on passe par le m_shell, un module décide, la base calcule et confirme, tout le monde est prévenu.
:::

:::detail
**Pour suivre une demande dans le code :** le nom de la demande mène à la route, dans `api/src/produit/chub-catalogue.mjs` ; la route mène au module ; le module mène à la commande. Le classeur RJSF-RP-04 donne ces trois informations sur la même ligne. **Pour suivre un calcul :** le nom de la lecture mène à la procédure, dans `M_readings`, et la procédure à ses tables et à ses formules, dans `M_procedures`.
:::

:::detail Clés Pivots `PF-*` (section)
`api/src/produit/chub-catalogue.mjs` (`PF-CHC-0001`) ; `M_readings` (`PF-J1M-0598` · `PF-J2M-0654`) ; `M_procedures` (`PF-J1M-0604` · `PF-J2M-0660`) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
