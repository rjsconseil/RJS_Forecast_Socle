---
titre: Les noms
chapeau: Un nom dit où vit une pièce. Ces règles sont en vigueur et contrôlées.
---
| Préfixe | Appartient à | Langue |
|---|---|---|
| `M_`, `m_` | Moteur du site | Anglais |
| `F_`, `f_` | Moteur de Financement | Anglais |
| `2M_`, `2m_` | Moteur 2IAM | Anglais |
| `REG_`, `SY_` | Réglages et système | Selon l'objet |
| `MB_`, `MQ_`, `MP_`, `PT_`, `CL_`, `FN_` | Services et sections du site | Selon l'objet |
| `FB_` | Budget Famille | Français |
| `AA_<section>_` | Espaces par section | Français |
| `PRG_`, `EP_<sujet>_` | Programme et Exploitation | Selon l'objet |
| `CHUB.<DOMAINE>.<OBJET>.<ACTION>` | Une demande | Français |

Un objet métier en base porte sa sorte puis sa section : `PROC_`, `FUNC_`, `TRIG_PRE_`, `TRIG_AFT_`, `TRIG_UPD_`. Seuls les moteurs emploient leur préfixe. `npm run controle:moteur` et `npm run controle:noms` le vérifient.

## Les mots de la plateforme

| Dire | Ne plus dire |
|---|---|
| Un CHUB, le CHUB principal | Jambe 1, CHUB n° 1 |
| Jambe 2 | CHUB n° 2, CHUB d'exploitation |
| Répliques | Cellules, paquets d'utilisateurs |
| Façade | Porte n° 1, dispatcheur double |
| Mon projet de vie | BPM-Astra |

« Jambe 1 » reste dans des noms de fichiers et de réglages. Les changer casserait des installations sans rien apporter.
