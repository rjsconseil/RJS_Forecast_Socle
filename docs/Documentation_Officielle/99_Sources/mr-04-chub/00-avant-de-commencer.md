---
titre: Avant de commencer
chapeau: CHUB est le passage unique entre un écran et le serveur. Un écran exprime une intention ; CHUB la contrôle et la confie au bon module.
---
## Deux sens pour un même mot

| Expression | Sens |
|---|---|
| **Le bus CHUB** | La partie du serveur qui reçoit et contrôle une demande. C'est le sujet de ce manuel |
| **Un CHUB** | Une pile complète qui sert un lot d'applications. C'est le sujet de `RJSF-DA-02` |

## Une demande

```json
{
  "demande": "CHUB.OPERATION.CREER",
  "entree": { "label": "Colle", "amountCents": 6000, "date": "2027-01-04" },
  "contexte": { "requestKey": "saisie-2027-01-04-001" }
}
```

- `demande` dit **quoi**, en trois ou quatre mots : `CHUB.<DOMAINE>.<OBJET>.<ACTION>`.
- `entree` porte ce que la personne a saisi.
- `contexte` porte ce que l'écran ajoute pour protéger l'écriture.

L'écran ne connaît aucune adresse de module. Un module peut donc changer sans qu'aucun écran ne bouge.

## Le catalogue en chiffres

564 demandes : 253 lectures, 22 aperçus, 282 écritures, 6 téléchargements et 1 flux. Le CHUB principal en porte 320, la jambe 2 en porte 244. Six autres demandes s'adressent directement au moteur de Financement.
