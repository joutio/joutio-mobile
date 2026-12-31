# JoutioRefresh

Tirés natifs d'une liste, avec la pastille « j » dessinée par le système. Module Expo local (`modules/`) ; refaire le
dev build après une modification native. Aucun événement par image vers JS.

## Rafraîchir (`JoutioRefresh`)

Utilisé par `PullToRefresh` (design-system), donc par `Screen`, les listes qui se tirent et, sur Android,
`ParallaxScreen`.

La vue enveloppe la liste sans la remplacer et ne pose aucun geste dessus. Android reçoit par le défilement imbriqué ce
que le `ScrollView` ne peut pas défiler (`nestedScrollEnabled` requis). iOS lit le rebond natif. Le contenu retenu
pendant la lecture est déplacé en natif.

Sous une image d'en-tête (`heroHeight`, `heroReach`, `hold`, Android), le contenu du défilement descend à la place de la liste, et la
vue de `nativeID` `joutio-hero` grandit pour couvrir la place ouverte. Elle n'a aucun style animé : la parallaxe reste
sur son parent.

JS ne reçoit que `onPullRefresh` (relâcher armé) et `onPullMark` (passage d'un cran de vibration, `marks`), et donne
`refreshing`, les couleurs et les durées. Au relâcher, `onPullMark` vaut `-1` : la montée des vibrations repart de zéro.

## Charger la suite (`JoutioLoadMore`)

Posée par `FeedFooter` autour de l'annonce du pied (`LoadMoreZone`) : la vue trouve le défilement qui la contient, sans
envelopper ni reparenter la liste (feuilles TrueSheet, FlashList, onglets). Elle dessine la pastille sur l'annonce, qui
s'efface dessous. JS ne reçoit que `onLoad` et `onPullMark` (comme au rafraîchissement, `marks`) et donne `enabled` et
`loading` ; un chargement qu'il ne confirme pas
en 500 ms est abandonné.

- Android observe la fenêtre de l'activité avant React et TrueSheet. Il ne prend qu'un geste à un doigt vers le haut, en
  bas de liste, annule une fois le toucher en cours et fait suivre le contenu. Le rappel de la fenêtre est rendu quand la
  dernière vue s'en va. Une fenêtre `Dialog` à part demanderait son propre rattachement.
- iOS s'ajoute au geste du `UIScrollView` et observe son rebond, sans remplacer son délégué.

Validation : `joutio://catalog/native-load-more` (normal, lent, erreur, local, dernière page).
