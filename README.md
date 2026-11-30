# Assistant d'audit d'accessibilité (RGAA)

Extension pour **Chrome, Edge et Firefox** qui accompagne l'audit d'accessibilité d'un site selon le **RGAA 4.1.2**.

Un panneau latéral liste les 106 critères par thématique. Chaque critère propose les outils qui aident à le vérifier : mise en évidence des éléments concernés dans la page, résultats dans le panneau, vérifications manuelles.

La page auditée n'est **jamais modifiée** : les cadres et les encarts sont dessinés dans un calque superposé. La mise en page reste intacte.

> L'extension aide à repérer et à vérifier : elle ne remplace pas le jugement de l'auditeur. Un critère ne se valide pas automatiquement.

## Fonctionnalités

- **Les 106 critères du RGAA 4.1.2** dans un panneau latéral, filtrables par thématique. Chaque numéro de critère renvoie à sa fiche sur le site officiel du RGAA.
- **Un switch par outil.** « Identifier les titres » devient « Ne plus identifier les titres » une fois actif. Les thématiques Images, Cadres, Tableaux, Liens, Scripts et Formulaires ont aussi un switch commun en tête de bloc.
- **Encarts dans la page**, accrochés aux éléments concernés :
  - couleur selon le résultat : vert, jaune pour un écart entre nom visible et nom accessible, rouge pour une erreur, bleu pour une information ;
  - bordure de l'élément de la même couleur ;
  - déplaçables le long de leur élément ;
  - contenu supplémentaire repliable.
- **Listes regroupées.** Les liens ou les images d'une même liste partagent un encart numéroté, et chaque élément porte une pastille avec son numéro.
- **Contenus dynamiques suivis.** Un élément qui n'apparaît qu'au survol (sous-menu, carrousel…) n'a d'encart que lorsqu'il est visible, à côté de lui.
- **Résultats dans le panneau** :
  - structure des titres, à la manière de HeadingsMap ;
  - liste des régions de la page (landmarks) ;
  - liste des cadres ;
  - contrastes des textes, regroupés par couleurs ;
  - titre de la page ;
  - valeurs possibles d'`autocomplete`.
- **Vérification manuelle des contrastes (3.2 et 3.3)** :
  - une pipette avec loupe affiche la couleur survolée en temps réel ;
  - la sélection d'un texte relève sa couleur, sa taille et sa graisse ;
  - le contraste est calculé avec le seuil WCAG applicable ;
  - sous 3:1, un lien ouvre [Contrast-Finder](https://app.contrast-finder.org/) avec les couleurs déjà remplies.
- **Mode sombre et mode clair.** L'extension suit la préférence du navigateur, et le choix inverse est mémorisé.
- **Raccourcis dans la page** :
  - <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>Retour arrière</kbd> réinitialise ;
  - <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>N</kbd> masque les messages ;
  - <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>H</kbd> masque les éléments cachés.

## Installation

L'extension n'est pas encore publiée sur les boutiques. Elle s'installe à partir des sources.

### Préparer les fichiers

Il faut [Node.js](https://nodejs.org/) 18 ou plus récent, sans aucune dépendance à installer.

```sh
git clone https://github.com/vincent-charron/assistant-audit-accessibilite.git
cd assistant-audit-accessibilite
node build.mjs
```

Le dossier `dist/` contient alors une version pour chaque navigateur : `dist/chrome/` et `dist/firefox/`.

### Chrome et Edge

1. Ouvrir `chrome://extensions` (ou `edge://extensions`) et activer le **mode développeur**.
2. Cliquer sur **Charger l'extension non empaquetée** et choisir le dossier `dist/chrome/`.
3. Cliquer sur l'icône de l'extension (ou <kbd>Alt</kbd>+<kbd>Maj</kbd>+<kbd>R</kbd>) pour ouvrir le panneau latéral.

### Firefox (version 140 ou plus récente)

1. Ouvrir `about:debugging#/runtime/this-firefox`.
2. Cliquer sur **Charger un module complémentaire temporaire…** et choisir `dist/firefox/manifest.json`.
3. Cliquer sur l'icône de l'extension (ou <kbd>Alt</kbd>+<kbd>Maj</kbd>+<kbd>R</kbd>) pour ouvrir la barre latérale.
4. Au premier usage, cliquer sur **Autoriser l'accès aux sites** dans le panneau. Firefox n'accorde pas d'office cette permission.

Firefox retire un module temporaire à sa fermeture : il faut le recharger à chaque session.

## Utilisation

1. Ouvrir la page à auditer, puis le panneau de l'extension.
2. Choisir une thématique dans la liste « Thématique », ou parcourir tous les critères.
3. Activer le switch d'un critère : les éléments concernés sont entourés dans la page et les résultats s'affichent dans le panneau.
4. Le bandeau en bas du panneau résume les compteurs des outils actifs.
5. **Réinitialisation des bookmarklets** retire toutes les annotations.

Activer un outil retire celles des autres. « Désactiver les CSS » et « Forcer le focus » sont les seuls outils qui se cumulent avec les autres.

## Outils par critère

| Critères | Outil |
|---|---|
| 1.1 à 1.8 | Identifier les images du site (thématique) |
| 1.9 | Identifier les images légendées |
| 2.1, 2.2 | Identifier les cadres (thématique) |
| 3.1, 10.9 | Identifier les informations données par la couleur / par la forme |
| 3.2 | Lister les contrastes des textes, et vérification manuelle |
| 3.3 | Vérification manuelle des contrastes |
| 4.8, 4.9 | Identifier les médias non temporels |
| 5.1 à 5.8 | Identifier les tableaux (thématique) |
| 5.1 | Identifier les résumés des tableaux |
| 5.3 | Identifier l'ordre d'accès aux cellules |
| 5.4 | Identifier les titres des tableaux |
| 5.6 | Identifier les en-têtes de ligne et de colonne |
| 6.1, 6.2 | Identifier les liens (thématique) |
| 7.1, 7.2, 7.3 | Identifier les scripts (thématique) |
| 7.5 | Identifier les messages de statut |
| 8.1, 8.2 | Validation W3C (envoi du code source généré au validateur Nu) |
| 8.3, 8.4, 8.7, 8.8, 8.10 | Montrer les langues et directions |
| 8.5 | Titre de la page affiché directement |
| 8.9 | Identifier les sémantiques |
| 9.1 | Identifier les titres, et structure des titres |
| 9.2, 12.6 | Identifier les structures, et liste des régions |
| 9.3 | Identifier les listes |
| 9.4 | Identifier les citations |
| 10.1 | Identifier les attributs et balises de présentation |
| 10.2, 10.3 | Désactiver les CSS |
| 10.2 | Identifier les contenus CSS |
| 10.5 | Désactiver les images de fond |
| 10.6 | Identifier les liens en environnement de texte |
| 10.7, 12.8 | Forcer le focus (double anneau) |
| 10.8 | Identifier les contenus cachés |
| 10.12 | Augmenter les espacements du texte |
| 11.1, 11.2, 11.9 | Identifier les formulaires (thématique) |
| 11.5, 11.6, 11.7 | Identifier les regroupements de formulaire |
| 11.13 | Identifier les autocompletes, et valeurs possibles |
| 12.10 | Tester les raccourcis clavier |
| 13.3 | Identifier les documents |

Le comportement détaillé de chaque outil est décrit dans [docs/fonctionnement.md](docs/fonctionnement.md).

## Confidentialité

L'extension ne collecte aucune donnée. Elle n'envoie rien à un serveur, sauf dans ces deux cas, déclenchés par l'utilisateur :

- **Validation W3C** : le code source de la page est envoyé au validateur Nu du W3C, dans un nouvel onglet ;
- **Lien vers Contrast-Finder** : les deux couleurs sont transmises dans l'adresse du lien.

Les permissions demandées sont l'accès aux sites, l'onglet actif et le panneau latéral. Elles servent à analyser la page affichée.

## Développement

```
extension/
  manifest.json          manifeste unique Chrome/Edge et Firefox
  background.js          ouverture du panneau
  data/                  critères RGAA, catalogue des outils, valeurs d'autocomplete
  content/core.js        moteur commun : calque superposé, encarts, noms accessibles, pipette
  content/core.css       styles des annotations dans la page
  content/bm/*.js        un fichier par outil
  sidepanel/             interface du panneau
  icons/
build.mjs                génère dist/chrome et dist/firefox (option --zip pour les archives)
docs/fonctionnement.md   documentation technique détaillée
```

- **Pas de dépendance ni d'étape de compilation** : le code est en JavaScript natif, Manifest V3.
- **`build.mjs`** produit, pour chaque navigateur, un manifeste débarrassé des clés de l'autre, ce qui évite les avertissements au chargement.
- **Ajouter un outil** :
  - créer `extension/content/bm/<id>.js`, qui appelle `VCBM.define('<id>', { run(ctx) { … } })` ;
  - déclarer l'outil dans `extension/data/bookmarklets.js`, avec ses critères et ses libellés.

Les signalements et suggestions sont les bienvenus dans les [issues](https://github.com/vincent-charron/assistant-audit-accessibilite/issues).

## Crédits

Ce projet a été conçu par Vincent Charron et développé avec l'aide de [Claude Code](https://claude.com/claude-code), l'assistant de programmation d'Anthropic.

## Licence

© 2026 Vincent Charron – [vincentcharron.fr](https://www.vincentcharron.fr)

Ce projet est distribué sous la licence [PolyForm Noncommercial 1.0.0](LICENSE.md), avec une autorisation supplémentaire pour les audits facturés.

- **Autorisé** : l'utiliser, l'étudier, le modifier et le partager, gratuitement, pour tout usage non commercial. Cela vaut pour les particuliers, les associations, les établissements d'enseignement et de recherche et les organismes publics.
- **Autorisé pour les audits facturés** : s'en servir comme outil pour réaliser des audits d'accessibilité payants, en indépendant ou en entreprise, à condition de **citer l'extension dans chaque rapport d'audit**, avec son nom, son auteur et l'adresse du dépôt. Par exemple :
  > Audit réalisé avec l'aide de l'extension Assistant d'audit d'accessibilité (RGAA) de Vincent Charron – https://github.com/vincent-charron/assistant-audit-accessibilite
- **Interdit sans accord** : tout autre usage commercial, par exemple vendre ou distribuer l'extension contre rémunération, ou l'intégrer à un produit ou un service payant. Pour un tel usage, contactez l'auteur.
- **À conserver** : en cas de redistribution, la licence et la mention de copyright.

Ce n'est pas une licence « open source » au sens de l'OSI, car elle restreint l'usage commercial.

### Logo

Le logo de Vincent Charron (icônes du dossier `extension/icons/`) **n'est pas couvert par la licence** : tous droits réservés. Une copie ou une version modifiée de l'extension qui est redistribuée doit utiliser ses propres icônes.

### Éléments tiers

| Élément | Auteur | Licence |
|---|---|---|
| Critères du RGAA 4.1.2 (`extension/data/criteres.js`) | DINUM | [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) |
| Police Luciole | Laurent Bourcellier et Jonathan Perez | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) |
| Police Outfit | The Outfit Project Authors | [SIL Open Font License 1.1](https://openfontlicense.org/) |
| Police Fira Code | The Fira Code Project Authors | [SIL Open Font License 1.1](https://openfontlicense.org/) |

Ces éléments restent soumis à leur propre licence.
