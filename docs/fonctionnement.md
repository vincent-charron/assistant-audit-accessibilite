# Fonctionnement détaillé

Documentation technique de l'extension : construction, structure du code, mise en évidence sans modifier la page et comportement de chaque outil. Pour l'installation et la prise en main, voir le [README](../README.md).

Extension d'aide à l'audit RGAA 4.1.2. Un panneau latéral liste les 106 critères par thématique, et chaque critère propose les bookmarklets qui aident à le vérifier.
L'interface utilise le Design System VC de [vincentcharron.fr](https://www.vincentcharron.fr).

## Build

```
node build.mjs         # dist/chrome/ et dist/firefox/
node build.mjs --zip   # + dist/assistant-audit-accessibilite-chrome.zip et dist/assistant-audit-accessibilite-firefox.zip
npx web-ext lint -s dist/firefox   # vérification Firefox (0 erreur)
```

Le code **et le manifeste** sont communs aux deux navigateurs : `extension/manifest.json` déclare à la fois les clés Chrome/Edge (`side_panel`, `background.service_worker`) et les clés Firefox (`sidebar_action`, `background.scripts`, `browser_specific_settings`). Chaque navigateur ignore les clés de l'autre, avec un avertissement. `node build.mjs` produit des manifestes nettoyés : `dist/chrome/` sans les clés Firefox, `dist/firefox/` sans les clés Chrome (0 avertissement au chargement).

## Structure

```
extension/
  manifest.json            manifeste unique Chrome/Edge + Firefox
  background.js            ouverture du panneau (sidePanel ou sidebarAction)
  data/criteres.js         critères RGAA 4.1.2
  data/bookmarklets.js     catalogue des bookmarklets + correspondance avec les critères
  content/core.css         styles des annotations dans la page (couleurs du Design System VC)
  content/core.js          moteur commun (API window.VCBM) : calque superposé, reset, compteur, noms accessibles
  content/bm/<id>.js       un fichier par bookmarklet
  sidepanel/               interface du panneau (Design System VC, polices auto-hébergées)
  icons/                   icônes (favicon vincentcharron.fr)
build.mjs                  génération des paquets Chrome et Firefox
```

Toutes les classes et identifiants injectés dans les pages audités utilisent le préfixe `vc-bm-`.

## Mise en évidence sans casser la mise en page

La page auditée n'est jamais modifiée : aucun élément n'y est inséré et aucune classe ni aucun style n'est posé sur ses éléments.
Les cadres et les messages sont dessinés dans un **calque superposé** (`#vc-bm-layer`) :
- le calque est en `position: fixed` et ne capte pas les clics (`pointer-events: none`) ;
- il est ajouté à `<html>`, hors du `<body>` ;
- chaque cadre est placé avec `getBoundingClientRect()` et recalculé au défilement, au redimensionnement et toutes les 500 ms (contenus dynamiques) ;
- les messages sont des étiquettes placées au-dessus ou en dessous de l'élément, sans se chevaucher ; pour un grand bloc, dans son coin supérieur visible ;
- seuls les éléments visibles à l'écran sont dessinés ;
- un élément affiché seulement au survol ou au focus (sous-menu, infobulle, dialogue fermé…) n'a de cadre et d'encart que lorsqu'il apparaît, à côté de lui ; le calque se met à jour au survol et au focus. Exceptions, accrochées au premier ancêtre affiché : les contenus masqués pour les lecteurs d'écran (`sr-only`, 1 px) et le bookmarklet 10.8 Contenus cachés.

Ce calque est vérifié sur une page de test pour chaque bookmarklet : la position et la taille de tous les éléments, leurs attributs `class` et `style` et le nombre de nœuds du `<body>` restent identiques.
Seuls les outils dont c'est le but modifient volontairement le rendu : « Désactiver CSS », « Espacement du texte » et « Désactiver les images de fond ».
Les messages peuvent être masqués avec <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>N</kbd>.

La bordure qui entoure un élément prend la couleur de son encart : vert par défaut, accent pour « nom visible ≠ nom accessible », rouge pour une alerte. Si l'encart a plusieurs messages, l'alerte l'emporte, puis l'accent. Sans encart affiché, la bordure garde sa couleur habituelle.

Chaque encart a une petite barre d'outils, seule partie du calque qui capte la souris (les clics n'atteignent pas la page) :
- **⠿** : déplace l'encart par glisser-déposer le long de son élément. L'encart reste accolé à l'élément ou posé dessus, et garde sa position au défilement ; double-clic : position automatique.
- **− / +** : masque ou rétablit le contenu supplémentaire (noms et descriptions accessibles, propriétés de nommage). Ce bouton n'apparaît que si l'encart affiche un tel contenu.

Ces boutons sont hors de l'ordre de tabulation (`tabindex="-1"`) pour ne pas fausser l'audit du parcours clavier de la page.

**Listes (liens, images)** : les éléments d'une même liste (`ul`, `ol`, `menu`, rôles list / menu / menubar / tablist / listbox) partagent un encart commun, accroché à la liste, avec la liste numérotée de leurs messages ; au-dessus de chaque élément, une pastille porte son numéro (de la couleur de son message). Le bouton − réduit la liste. Un élément seul dans sa liste garde son propre encart.

## Correspondance bookmarklets ↔ critères

| Bookmarklet | Critères |
|---|---|
| Désactiver CSS | 10.2, 10.3 |
| Forcer le focus | 10.7, 12.8 |
| Réinitialisation des bookmarklets | outil général |
| 01 Images | 1.1 à 1.8 |
| 01.9 Images légendées | 1.9 |
| 02 Cadres | 2.1, 2.2 |
| 03.1 / 10.9 Couleur ou forme | 3.1, 10.9 |
| 03.2 Contrastes des textes | 3.2 (+ vérification manuelle 3.2 et 3.3 dans le panneau) |
| 04.8 Non temporel | 4.8, 4.9 |
| 05 Tableaux | 5.1 à 5.8 (switch de thématique) |
| 05.1 Résumés des tableaux | 5.1 |
| 05.3 Ordre d'accès aux cellules | 5.3 |
| 05.4 Titres des tableaux | 5.4 |
| 05.6 En-têtes des tableaux | 5.6 |
| 06 Liens | 6.1, 6.2 |
| 07.1 Scripts | 7.1, 7.2, 7.3 |
| 07.5 Statut | 7.5 |
| 08 Langue et direction | 8.3, 8.4, 8.7, 8.8, 8.10 |
| 08.2 Validation | 8.1, 8.2 |
| 08.9 Sémantique | 8.9 |
| 09.1 Titres | 9.1 |
| 09.2 / 12.6 Structure | 9.2, 12.6 |
| 09.3 Listes | 9.3 |
| 09.4 Citations | 9.4 |
| 10.1 Attributs et balises de présentation | 10.1 |
| 10.2 Contenus CSS | 10.2 |
| 10.5.3 Désactiver les images de fond | 10.5 |
| 10.6 Liens en environnement de texte | 10.6 |
| 10.8 Contenus cachés | 10.8 |
| 10.12 Espacement | 10.12 |
| 11.1 Formulaires | 11.1, 11.2, 11.9 |
| 11.5 Regroupements | 11.5, 11.6, 11.7 |
| 11.13 Autocomplete | 11.13 |
| 12.10 Raccourcis clavier | 12.10 |
| 13.3 Documents | 13.3 |

## Comportement

- Activer un bookmarklet efface d'abord les annotations des autres.
  Exceptions : « Désactiver CSS » et « Forcer le focus » se cumulent avec les autres.
  Ce comportement se règle avec l'option `exclusive` dans `core.js`.
- Chaque bookmarklet à état s’active et se désactive avec un **switch** (composant Switch du Design System VC, celui du sélecteur de thème du site). Les actions ponctuelles (Réinitialisation des bookmarklets, Validation, Raccourcis clavier) restent des boutons.
- Le bloc « Outils généraux » (Réinitialisation des bookmarklets, switch « Mode sombre ») et le choix de la thématique restent toujours visibles en haut du panneau. Le mode sombre / clair suit la préférence du navigateur tant que l'utilisateur ne l'a pas changé ; son choix est mémorisé.
- Le panneau liste les critères par thématique (liste « Thématique » pour filtrer). Chaque « Critère x.y » est un lien vers le critère sur le site officiel du RGAA (accessibilite.numerique.gouv.fr), ouvert dans un nouvel onglet.
- Les thématiques Images, Cadres, Tableaux, Liens, Scripts et Formulaires ont un switch unique en tête de bloc (« Identifier les tableaux », etc.) au lieu d'un bouton par critère. Les autres switchs portent un libellé d'action (« Identifier les titres », « Montrer les langues et directions », « Validation W3C »…), qui devient « Ne plus… » quand le bookmarklet est actif ; le bookmarklet Couleur ou forme a un libellé propre à chaque critère (3.1 couleur, 10.9 forme).
- Le compteur des bookmarklets actifs (nombre d’éléments, erreurs…) s’affiche dans un bandeau en bas du panneau latéral, plus dans la page.
- Raccourcis dans la page : <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>Retour arrière</kbd> (réinitialiser les bookmarklets),
  <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>N</kbd> (messages), <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>H</kbd> (éléments cachés).
- Le code s'exécute dans le monde isolé de l'extension et les styles sont injectés via `insertCSS` : la CSP des sites audités ne bloque rien.
- **01 Images** : un switch unique en tête du bloc « 1. Images » (« Identifier les images du site » / « Ne plus identifier les images du site »). Deux cases, cochées par défaut, apparaissent quand il est actif :
  - « Ne pas inclure les liens-images » : les images contenues dans un lien sont ignorées (décochée : analysées, et le lien est entouré) ;
  - « Ne pas inclure les images n'apparaissant pas sur la page » : pas d'encart pour les images non visibles (non affichées, 1 px, hors du document, opacité nulle, rognées par un conteneur). La visibilité est réévaluée en continu : une image qui apparaît (carrousel…) reçoit son encart, une image qui disparaît le perd ; les images ajoutées au DOM déclenchent une nouvelle analyse. Décochée, les images consécutives hors écran sont regroupées dans un message numéroté.
- **06 Liens** : la case « Montrer seulement les erreurs et avertissements » (décochée par défaut, visible quand le switch est actif) masque les encarts et les cadres des liens sans erreur détectée automatiquement (aucun ⛔ / ⚠️, pas d'écart nom visible / nom accessible). Le compteur indique le nombre de liens masqués ; le tableau de la console liste toujours tous les liens.
- **02 Cadres** : un switch unique en tête du bloc « 2. Cadres » (« Identifier les cadres » / « Ne plus identifier les cadres »). Les résultats (title, aria-hidden, masquage CSS, src) s'affichent sous le switch ; « Montrer le cadre n » fait défiler la page jusqu'au cadre et le signale.
- **03.2 Contrastes des textes** : liste, dans la carte du critère 3.2, les éléments texte visibles avec leur couleur, leur couleur de fond (couleurs uniquement ; une image de fond est signalée) et le contraste calculé, avec ✓ / ✗ selon le seuil (4.5:1, ou 3:1 pour les grands textes ≥ 24px ou ≥ 18.66px en gras). Les éléments partageant les mêmes informations (couleurs, taille, graisse, image de fond) sont regroupés en une seule ligne, avec la liste repliable des éléments et un seul bouton « Montrer les n éléments » qui les met tous en avant. Dans la page, rien n'est entouré à l'activation : seul l'élément choisi avec « Montrer » est mis en avant, et un nouveau « Montrer » remplace le précédent. Activer un autre bookmarklet (y compris « Forcer le focus » ou « Désactiver CSS », qui se cumulent) ou « Réinitialisation des bookmarklets » retire cette mise en avant.
- **Vérification manuelle des contrastes** :
  - 3.2 : « Texte » (le bouton « Choisir un texte dans la page » relève la couleur, la taille et la graisse de l'élément cliqué) et « Fonds » (pipette) ;
  - 3.3 : « Premier plan » et « Fonds » (pipettes), seuil 3:1. Sous 3:1, un lien « Trouver des couleurs conformes avec Contrast-Finder » ouvre app.contrast-finder.org avec les deux couleurs préremplies et la recherche déjà lancée (ratio 3, couleur de premier plan à ajuster, fond conservé).
  - La pipette affiche en temps réel, dans une loupe qui suit le curseur, la couleur survolée (zoom sur les pixels, pastille, code hexa) ; le champ et le contraste du panneau se mettent à jour en direct. Clic : couleur retenue ; Échap : couleur précédente rétablie. Elle lit les pixels d'une capture de l'onglet (annotations masquées), refaite après un défilement de la page. Fonctionnement identique dans Chrome/Edge et Firefox.
- **5.1 / 5.3 / 5.4 / 5.6 Tableaux** : un switch par critère, en plus du switch de thématique.
  - 5.1 : résumé de chaque tableau (caption, attribut summary, aria-describedby) ; tableau sans résumé : « Aucun résumé détecté » en bleu.
  - 5.3 : cellules numérotées dans l'ordre de restitution (1, 2, 3…), pastille dans le coin de chaque cellule.
  - 5.4 : titre de chaque tableau (caption, title, aria-label, aria-labelledby) ; tableau sans titre : « Aucun titre détecté » en bleu.
  - 5.6 : l'encart affiche seulement la balise utilisée (ex. `<th scope="col">`) ; en-têtes de colonne en vert, de ligne en bleu (selon scope / le rôle, ou déduits de la position).
- **8.5** : le titre de la page est affiché directement dans la carte du critère (« Titre de la page détecté : … »).
- **9.1 Titres** : la structure simplifiée des titres s'affiche sous le switch, indentée selon le niveau (à la manière de HeadingsMap), avec les niveaux sautés et l'absence de h1 ; les titres cachés (display: none, visibility: hidden) n'y figurent pas ; un clic sur un titre le montre dans la page.
- **9.2 Structure** : la liste des éléments de structure (header, nav, main, footer, landmarks ARIA) s'affiche sous le switch, avec un bouton « Montrer » pour chacun.
- **10.7 / 12.8 Forcer le focus** : double anneau accolé (bleu foncé contre l'élément, jaune autour).
- **11.13 Autocomplete** : la liste des valeurs possibles s'affiche sous le switch quand il est actif, terminée par un second switch « Ne plus identifier les autocompletes ».
- **12.10 Raccourcis clavier** : un spinner animé s'affiche sur le bouton pendant le test, puis le résultat dans le panneau.
- **Pipette et « Choisir un texte dans la page »** : pendant la sélection, un écran transparent empêche les survols de la page (menus, :hover) ; la couleur relevée est celle de l'état normal. L'option « Vérifier les survols » (décochée par défaut) laisse la page réagir au survol ; la capture est refaite quand le curseur s'immobilise.
- **08.2 Validation** : c'est le panneau qui envoie le code source généré au validateur W3C, nettoyé des annotations de l'extension.
