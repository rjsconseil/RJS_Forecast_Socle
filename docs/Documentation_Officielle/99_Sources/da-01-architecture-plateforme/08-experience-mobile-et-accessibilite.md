---
titre: Textes, mobile et accessibilité
chapeau: Le site s'installe sur un téléphone, garde les saisies pendant une coupure, change de langue et de thème, et reste lisible par tous.
pieces: `REG_parameters`
---
## Rien en dur

- **Les textes** viennent des catalogues de `api/src/produit/textes/contenus/` et se modifient dans `/reglages/textes`. L'anglais existe pour les interfaces principales et ne se charge que s'il sert.
- **Les couleurs** sont des jetons : les thèmes clair, sombre et contraste changent tout le site d'un coup.
- **Les formats** (montants, dates, pourcentages) et les **seuils** se règlent une fois pour tous les écrans.
- **La carte des réglages** relie chaque réglage aux pages qu'il pilote.

Un contrôle par sujet (`controle:textes`, `controle:couleurs`, `controle:formats`, `controle:seuils`, `controle:carte`) refuse toute valeur écrite dans un écran.

## Sur téléphone

Le site s'installe comme une application. Une barre fixe en bas d'écran ouvre une dépense ou une entrée en deux gestes dans Mon projet de vie ; dans Budget Famille, elle montre aussi les votes en attente. Les cibles tactiles font au moins 44 points.

Le programme d'arrière-plan (`web/public/sw.js`) ne garde que des fichiers du site, jamais une réponse du serveur ni une page : aucune donnée personnelle ne reste dans ce cache.

## Pendant une coupure

Une saisie faite sans réseau est gardée dans le navigateur avec sa clé, affichée dans un bandeau, puis renvoyée dans l'ordre au retour de la connexion. La clé évite tout doublon. Une saisie repart vers son CHUB d'origine et sous le profil qui l'a faite, même si un autre CHUB a été ouvert entre-temps.

## Vérifié dans un vrai navigateur

- `npm run e2e:visuel` ouvre les écrans clés en grand et en petit format, puis dans les thèmes sombre et contraste.
- `npm run e2e:a11y` vérifie les titres, les libellés, la navigation au clavier, les contrastes (niveau AA) et la taille des cibles.

:::limite Écrans récents
Ces deux suites couvrent les interfaces du CHUB principal. Les écrans de la jambe 2 ont leurs essais de composants, sans parcours visuel complet.
:::
