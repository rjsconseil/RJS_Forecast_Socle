---
titre: Créer une nouvelle application N3 avec app:creer
chapeau: Utiliser l'usine CLI npm run app:creer pour générer en une commande une application souveraine N3 100 % conforme à CHUB, RJSF TM et la Frontière #1.
pieces: `M_app_signatures`, `M_app_module_params`, `M_interfaces`
---
## Ce que produit l'usine `npm run app:creer`

L'usine CLI (`scripts/creer-application.mjs`) évite toute erreur de plomberie manuelle lors de la création d'une application N3. En une seule commande, elle génère l'intégralité du squelette côté base, serveur, textes, contrats et front Angular.

{{figure: parcours-nouvelle-app-n3 | Flux de génération d'une application souveraine N3 avec npm run app:creer. :: La fiche JSON unique shared/applications/<id>.json pilote ensuite toute la génération automatique des contrats et du routage.}}

## Commande et options disponibles

```bash
# Prévisualisation sans écriture (--dry-run)
npm run app:creer -- \
  --id voyages \
  --libelle "Voyages" \
  --prefix VY \
  --services financement,budget \
  --dry-run

# Création effective dans le dépôt
npm run app:creer -- \
  --id voyages \
  --libelle "Voyages" \
  --prefix VY \
  --services financement,budget
```

| Option | Rôle | Règle de validation |
|---|---|---|
| `--id` | Identifiant unique et route `/<id>` | Minuscules + tirets (`/^[a-z][a-z0-9-]*$/`), unique. |
| `--libelle` | Nom affiché dans `/modules`, `/admin/interfaces` et la carte | Texte lisible en français. |
| `--prefix` | Préfixe SQL 2 à 5 majuscules (ex. `VY`) | Ne commence pas par `M` ou `F`, et n'est pas un préfixe réservé (`CL`, `MP`, `MQ`, `MB`, `PT`, `FN`, `REG`, `SY`, `AA`, `OM`). |
| `--services` | Modules N2 consommés (`budget`, `patrimoine`, `financement`, `cycle`, `calendar`, `navigation`) | Génère la signature et les profils `M_app_module_params`. |
| `--suite` | Prépare une application de la suite d'exploitation : fiche, cadre commun et premier outil | `pilotage`, `maintenance`, `mco`, `supervision` ou `plateforme`. |
| `--sans-sql` | N'ajoute ni fichier SQL ni fichier d'états dédiés | Utile pour une application purement d'orchestration N2. |

## Synchroniser contrats et textes juste après génération

Une fois les fichiers créés par `app:creer`, quatre commandes suffisent à intégrer complètement la nouvelle application dans toute la plateforme :

```bash
npm run textes:site -- --maj
npm run chub:contrats -- --maj
SOCLE_PG_URL_ESSAIS=postgres://rjsdesign@localhost:5432/socle_test npm run contrat -- --maj
npm run chub:schemas -- --maj
```

Dès cet instant, l'application apparaît dans `M_interfaces`, `/admin/interfaces`, la carte des réglages (`controle:carte`), le contrat TypeScript (`chub-contrats.gen.ts`) et le document OpenAPI 3.1.0 (`chub-openapi.json`).

## Transporter une application

Une application se range dans un paquet, puis s'installe sur une autre plateforme de même famille.

```bash
npm run app:empaqueter -- --id voyages --tarball
npm run app:installer -- --paquet voyages.tgz --dry-run
npm run app:installer -- --paquet voyages.tgz
npm run app:desinstaller -- --id voyages
```

Le paquet refuse d'emporter un fichier du socle. La désinstallation garde les données ; les effacer demande une option à part et une confirmation.

## La servir par un CHUB

Une application livrée est servie par tous les CHUB qui n'ont pas de lot. Pour la réserver à un CHUB, l'ajouter à la liste `applications` de sa fiche, puis redémarrer ({{DA-02 § 5}}).

:::retenir
Ne jamais recopier manuellement une application existante : `npm run app:creer` garantit dès la première seconde la conformité aux contrôles.
:::

:::detail
Source de l'usine et fiche de référence : `scripts/creer-application.mjs`, `shared/applications/financer.json`, `m_moteur/shared/m_registrations.mjs`.
:::
