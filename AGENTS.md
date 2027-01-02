# AGENTS.md — joutio-mobile

App mobile de Joutio, **iOS et Android** (`com.joutio.app`), écrite à partir du lab
[`design/`](../../design/README.md) selon [`design/specs/mobile-kit.md`](../../design/specs/mobile-kit.md).
Le lab est la seule référence de rendu.

Lire : `../../AGENTS.md`, [`docs/frontend/`](../../docs/frontend/architecture.md), le contrat
[`docs/api/`](../../docs/api/README.md), la spec de l'écran (`design/specs/screens/`) et les écarts
de plateforme ([`design/specs/platforms/README.md`](../../design/specs/platforms/README.md)).

## Pile

Expo SDK 58, React Native 0.88 (New Architecture), expo-router, Reanimated 4, Gesture Handler 3,
TrueSheet, expo-image, Phosphor, Geist, Zustand, React Hook Form + Zod, expo-secure-store, expo-notifications,
`@joutio/client` (pin exact : écrans, actions et temps réel ;
`@tanstack/react-query` n'y est qu'en dépendance pair). **Dev build** (`expo-dev-client`), jamais
Expo Go, pas de cible web.

**Expo change à chaque SDK** : avant de toucher une API Expo, EAS ou React Native, lire la version
d'`expo` dans `package.json`, puis la doc versionnée (`https://docs.expo.dev/versions/v58.0.0/`,
`https://docs.expo.dev/llms.txt`). Installer par `npx expo install`. Une bibliothèque native exige
un nouveau dev build.

## Structure

```
src/
  app/            routes expo-router (couche mince) : (auth), (app) [(tabs) + tâches ciblées], j|p|t/[id], join/[roomId]
  design-system/  traduction native du lab (sans import de app/), rangée comme lui : atoms/, molecules/,
                  organisms/ (MorphingHeader, JoTabBar, MobileSheet, ToastHost…), templates/ (Screen, FormScreen,
                  ParallaxScreen, CollapsibleTabsScreen), lib/, theme/, vendor/ (Reacticx), tokens.generated.*
  features/<f>/   components/ hooks/ lib/ index.ts
  lib/            config, endpoints, auth (jetons, refresh), api-client (`HttpClient` de la lib), i18n, realtime (horloge
                  serveur, `realtime` : `createRealtime` de la lib)
  shared/         navigation (router protégé), stores, hooks, avatar, utils
modules/          modules Expo locaux (joutio-refresh)   patches/  patch-package (réappliqués au postinstall)
```

- Tout s'importe depuis `@/design-system`.
- Couches : un niveau n'importe que les précédents (atoms, molecules, organisms, templates) ; ce que plusieurs niveaux
  partagent va dans `lib/`. Vérifié par `scripts/check-layers.mjs`, joué par `npm run typecheck`.
- Le layout racine pose `JoutioClientProvider` (`api`, `realtime`, `Date.now`, `createJoutioQueryClient()`) avec
  **un cache par session** (`JoutioRoot`, clé `userId` du store de session).
- La navigation est protégée dans le layout racine : `Stack.Protected` bascule entre `(auth)` et `(app)` selon la
  session. Aucun écran ne redirige lui-même. Une connexion en attente rend `SignInActions` (date de naissance puis CGU,
  demandées par identity avant tout jeton) ; connecté, le joueur arrive sur l'Accueil. `useSessionScreen` n'est lu
  que sous session (`SignedInNavigation`).

## Règles

- **Textes** : aucun texte en dur. `useT()` / `t()` de `src/lib/i18n` (dictionnaire
  `@joutio/client/core/i18n`), appelés au moment de l'affichage (une liste de module devient une
  fonction).
  - Clés propres au mobile : `mobile.*` ; primitives : `ds.*`.
  - Langue de l'appareil avant connexion, puis celle de l'écran de session (`useSessionScreen().language`). Nombres et dates :
    `formatNumber`, `formatDate`.
  - Les tests node simulent `@/lib/i18n` (`tests/i18n-mock.cjs`).
- **Design** : aucune valeur en dur (`useTheme()`, `tokens`). `mix()` et `alpha()` remplacent
  `color-mix` et les opacités du lab.
  - Toujours `Text` avec une `variant`. Une face Geist par graisse : Android ignore `fontWeight`
    sur une police personnalisée.
  - Icônes importées une à une dans `design-system/icons.ts` : le paquet entier charge 3 000
    modules.
- **Gris** : iOS n'applique pas `filter: grayscale`. Un rang verrouillé passe par les images `*-locked.png`
  (`npm run assets:sync`) et par `greyscale` / `greyscaleSvg` (`design-system/theme/greyscale.ts`).
- **Composants Joutio seulement** (`design/specs/platforms/README.md`, gardé par `tests/native-components.test.cjs`) :
  - aucun composant natif là où un composant Joutio existe : ni `NativeTabs`, ni en-tête `native-stack`, ni
    `Switch`/`Alert`/`RefreshControl` de React Native ;
  - **feuilles** : TrueSheet est le moteur (comme Vaul sur le web), `MobileSheet` et `PersistentSheet` en sont la
    surcouche Joutio (surface, rayon, voile, poignée, en-tête, pied, hauteurs) ; aucun autre fichier n'emploie
    `<TrueSheet>`, et aucune feuille n'est redessinée à la main ;
  - `Segmented` est le seul composant d'onglets internes (`tabs`) ; `Dialog` est toujours centré ; le retour
    d'un écran poussé est un chevron ;
  - restent natifs, faute de composant Joutio : sélecteur de date (`@expo/ui`), pager (`@expo/ui/community/pager-view`),
    `KeyboardToolbar`. Restent au système : partage, photothèque, autorisations, connexion sociale, navigateur ;
  - `TrueSheetOverlay`, couche sans rendu, pose les dialogues, les toasts et les transitions plein écran
    (`AboveSheets`) Joutio au-dessus des feuilles ;
  - tout changement du lab est porté ici et au web dans la même tâche.
- **Mouvement** : `animateTo()` (jetons `micro`, `base`, `exit`, `sheet`). Sous mouvement réduit,
  la valeur saute à sa cible et `onComplete` est toujours appelé.
  - Animer `transform` et `opacity` par Reanimated, jamais un `setState` par frame, jamais
    `width`/`height` image par image (la largeur d'un titre long qui se replie change par pas de 8 pt).
  - Séquences du lab : `useTimeline` + `keyframe()`.
- **Accessibilité** : cible 44 pt (`slopFor`), focus géré par `useModalFocus`, action nommée
  avec son contexte, état jamais porté par la seule couleur.
- Thème : tous les écrans suivent la préférence (Système, Clair, Sombre), aucun ne le force (gardé par
  `tests/theme-scope.test.cjs`) ; sur une image, `colors.onMedia` et `colors.mediaScrim`. Toasts suspendus pendant le
  duel (`useToastSuppression`).
- **Navigation** :
  - **Barre d'onglets** : `JoTabBar` (`BottomNav` du lab) sur iOS comme sur Android, même géométrie (80 pt plus la zone
    sûre basse). Elle ne se démonte jamais.
  - La barre reste sur toute la consultation (piles `(tabs)/*`) ; les **tâches ciblées** et le plein
    écran vivent dans `(app)` et la recouvrent : duel, matchmaking, salon, résultat, éditeurs,
    atelier, suppression de compte, modération.
  - **L'éclair** (`action` de `BottomNav`) : une action, jamais un onglet ; l'appui court ouvre `/quick-match`. L'appui long (`usePresencePeek`, 900 ms) fait sortir la carte du joueur
    (`PresencePeek`), à glisser : à gauche ni visible ni prévenu, en haut ses réglages, à droite visible et prévenu (`lib/peek-side.ts`). Il clignote tant que « Me prévenir » est
    actif (`alerted`), jamais pour « Visible » seul ; son état est lu dans la barre, pas dans le layout.
  - La scène descend de 44 pt derrière la barre (`BOTTOM_NAV_OVERLAP`), pour se voir dans l'encoche de l'éclair. `useBottomInset()` donne la place basse à réserver, dans
    les onglets comme ailleurs (zone sûre, et ce dont l'éclair dépasse : `BOTTOM_NAV_RISE`) : déjà comptée par `Screen`, `ParallaxScreen`, `CollapsibleTabsScreen`. Une liste portée par l'écran (`scroll={false}`) la rend elle-même en fin de
    contenu (`ScrollEndContext`) : toujours `LoadMoreScrollView`, `TabScrollView`, `TabList` ou `TabFlashList` ; un `ScrollView` nu dans un onglet ajoute `useBottomInset()`.
  - **Bouton flottant** : toujours à la hauteur qu'il a au-dessus de la barre d'onglets, présente ou non
    (`FloatingSlot`). Une page d'onglets réserve sa place par `useFloatingClearance()`.
  - Toujours `router` de `@/shared/navigation/router`, jamais d'`expo-router` : il ignore un
    double appui vers la même destination en moins de 700 ms.
- **Barre du haut** (tout écran titré) : elle appartient à `Screen` (`title`, `subtitle`, `badge`, `back`/`onBack`,
  `actions`, `brand`, `compact`, `sticky`, `header` pour un parcours sur mesure), rendue par `MorphingHeader` (grand titre
  replié à gauche) ; pas d'autre barre de titre. `ParallaxScreen` reprend les mêmes noms. Un titre long a deux
  places, la largeur de l'écran puis celle de la barre entre retour et actions, et passe peu à peu de l'une à l'autre
  (`collapseWidth`).
  - La barre et le bloc collé ont le fond de l'écran, opaque : **aucun filet**, aucun flou, aucun voile dans l'app.
  - Tout bouton d'une barre est un `BarButton` (retour : `BarBackButton`), rond `raised` de 44 pt ; sur une image il part de
    `mediaScrim` et devient `raised` avec le repli. `IconButton` dans `actions` ou `header` fait échouer `npm run typecheck`
    (`scripts/check-layers.mjs`). Trois actions au plus, loupe comprise.
  - Recherche d'un écran : `search` de `Screen`. Une loupe s'étend sur toute la barre (`SearchBar`, transformations et opacités
    seules) ; « Trier et filtrer » n'apparaît que là, le total et le tri restent en tête de liste (`ListSummary`, avec le nombre de
    filtres actifs). Ouverture, focus, clavier et retour d'Android : `lib/search-opening.ts` (`tests/search-opening.test.cjs`).
  - Recherche globale, sans barre d'onglets (`hidden` de `JoTabBar` : elle reste montée) : loupe de l'Accueil, ou ligne « Chercher « … » partout » de Sujets (`/topics/search?q=`) et de Social (`/social/search?q=`).
  - `TabsScrollView` (`intro` défile au-dessus des onglets) et `LoadMoreScrollView` se branchent seuls sur le grand titre ;
    une liste (`ListHeaderComponent`) ou un état hors défilement (squelette, erreur) pose `LargeTitleSpacer` en tête.
  - Sur une image, `ParallaxScreen` et `CollapsibleTabsScreen` font monter le nom dans la barre
    (`design/specs/components/navigation.md`).
  - Course ajoutée seulement à un contenu qui déborde de moins que le titre (`useTitleRoom`, patch des onglets) : un
    contenu qui tient, un état vide ou en échec ne défile pas et reste centré (`flexGrow: 1`, `EmptyState`). Le
    repli d'un titre est une seule courbe (`collapseScale`).
- **Actions en bas d'écran** : toujours dans la barre basse (`Screen` `bottomBar`, `FormScreen` `footer`), les boutons dans
  `BottomActions`. Les trois gabarits posent la même `BottomBar` (filet, fond, zone sûre). Elle agit : ce qui ouvre un
  écran est une ligne de liste à chevron. Trois
  exceptions, celles du lab : Connexion, carte « Aucun adversaire trouvé », page 1 du Résultat.
- **Onglets** (barre principale et onglets internes) : les écrans restent montés, une bascule ne rend que ce qui change.
  - Un onglet interne porte son nom seul, jamais un total ; `badge` dit qu'une action y attend le joueur. Le total se lit en
    tête de page (`ListSummary`), avec le tri à droite, choisi dans `SortSheet` (`shared/components`).
  - Aucun hook de chemin (`usePathname`, `useSegments`) dans un layout : il rend de nouveau tous les écrans en dessous à
    chaque bascule. Le lire dans un composant feuille qui remonte une valeur stable (`BannerGameWatch`).
  - Page d'onglet interne active : `useTabPageActive()`, jamais un état d'onglet tenu par l'écran. `TabsScrollView` et
    `CollapsibleTabsScreen` gardent l'onglet choisi (`initialValue`) ; un onglet imposé (paramètre, notification) passe
    par `tabsRef.current?.setIndex`. Seul Social tient le sien (`value`) : sa loupe n'existe que sur Joueurs. `bottomBar` et `floating` sont une fonction de l'onglet actif.
  - Un minuteur d'écran d'onglet ne tourne qu'au premier plan (`useFocusEffect`).
  - **Aucune animation décorative sans fin** sur un élément répété ou dans une page d'onglet (reflet des badges : deux
    passages à l'apparition) : les pages gardées continuent de s'animer et saturent le thread UI.
  - La racine d'un onglet n'attend pas de transition (`useTransitionDone(back)` : seul un écran poussé attend) ; jamais
    de montage différé à l'activation (essai `af08265`, annulé : pire).
  - Une liste non bornée d'une page d'onglet est virtualisée : `TabFlashList` et `ListGroupCell` pour la carte. Une
    liste courte ou bornée (montrée par tranches) reste un `.map()`.
- **L'animation avant le réseau**, partout :
  - un écran empilé ne lit ses données qu'une fois son entrée finie (`useScreenVisible` de `lib/visibility`, aucun écran
    n'a à le faire) ; une racine d'onglet n'attend pas ;
  - une feuille qui charge (requête, longue liste) attend `onDidPresent` (`enabled` du hook), des `Skeleton` à sa place,
    et repart à `onDismissed`.
- **Écran poussé** :
  - il s'ouvre immédiatement ;
  - ce qui est déjà connu passe en paramètre ;
  - le contenu lourd attend la fin de l'entrée (`useTransitionDone`) ;
  - des squelettes tiennent la place.
- **Bande du haut** : choisie par le layout `(app)` (`TopBannerProvider`), rendue par chaque écran
  (`TopBannerFrame`), sauf le Résultat pour la connexion (`WithoutTopBanner`). Zone sûre par `useScreenTopInset()`, jamais `insets.top` dans `(app)`.
- **Feuilles** (`MobileSheet`) :
  - hauteur au contenu jusqu'à 80 % (`tall` : 92 %) ;
  - sur iOS 26 et suivants, le système détache la feuille des bords sous le cran `tall` (marges et coins bas
    arrondis) : écart assumé avec le lab, sans réglage dans TrueSheet ;
  - actions dans le `footer`, collé en bas et au-dessus du clavier ;
  - une étape suivante ouvre une nouvelle feuille ;
  - une liste paginée en feuille garde le défilement comme **enfant direct**. Pas de liste
    virtualisée en feuille : FlashList y est mesurée à 0 de haut.
- **Formulaires** : jamais dans une feuille. Toute saisie au clavier ou tout envoi a son écran `FormScreen`, route de
  `(app)` (`design/specs/components/formulaires.md`, gardé par `tests/form-sheets.test.cjs`). Envoi en barre basse
  (`FormScreen` `footer`), jamais dans la barre du haut ; contenu par langue : `FormScreen` `tabs`, libellés nommant la
  langue ; barre ‹ › OK : `fieldToolbar`.
- **Listes** :
  - toute liste non bornée finit par `FeedFooter`, qui dit ce qui reste (`feedFooterProps` et `pagedQuery` de `shared/utils/paging`, seul endroit où il se compte) ; un aperçu finit par `SeeAllRow` ;
  - le chargement de la suite passe par `DragToLoadMore` (geste et pastille natifs, `modules/joutio-refresh`, posés par `FeedFooter` autour de son annonce : `LoadMoreZone`) ;
  - un rail horizontal possède le geste dès le toucher ; ne jamais désactiver le pager par un état
    React en cours de geste ;
  - pager horizontal : `@expo/ui/community/pager-view`.
- **Pull-to-refresh** : `refetch` des seuls hooks de l'écran (`useRefreshActive(...lectures)`), jamais une relecture
  globale. La vibration monte avec la traction (`usePullHaptics`, `design/specs/components/contenu.md` § Tiré pour
  rafraîchir) ; `haptic('light')` au relâcher seulement si l'armement n'a pas été ressenti, par
  `useGuardedRefresh` (déjà intégré à `Screen`, `ParallaxScreen`, `CollapsibleTabsScreen`,
  `useRefreshActive`). **Jamais de `RefreshControl`** : son inset laisse la liste décalée. Trois porteurs du geste :
  - `PullToRefresh` (`Screen`, listes, `ParallaxScreen` sur Android) : module `modules/joutio-refresh`, geste et
    pastille natifs, seuls le relâcher et les crans de vibration reviennent en JS ; la liste prend les props rendues,
    `nestedScrollEnabled` compris. Sous une image d'en-tête, le natif zoome la vue `joutio-hero` ;
  - onglets : la bibliothèque (patch) et `PullIndicator`. Sur iOS, le natif dit si un doigt tire (`dragging` de
    `onHeaderOffsetChange`), liste comme en-tête : aucune liste n'a à le signaler ;
  - `ParallaxScreen` sur iOS : `usePullRefresh`, qui lit le rebond pour zoomer l'image, et `PullIndicator`.
  Une prop de vue native ne porte jamais le nom d'un style (`top`…) : React le lirait comme de la mise en page.
  Tout geste de défilement maison accepte le pavé tactile à deux doigts
  (`enableTrackpadTwoFingerGesture`, `allowedScrollTypesMask`).
  Interdits : un verrou ou un `setRefreshing` maison. `DragToLoadMore` monte la
  même vibration (`usePullMarks`, crans envoyés par le natif) et vibre `light` seulement si l'armement n'a pas été
  ressenti.
- **Clavier** :
  - `Screen` défile dans un `KeyboardAwareScrollView` ;
  - **jamais de `KeyboardAwareScrollView` dans une page d'onglets** : il change à chaud la classe de la vue native que
    les onglets observent (KVO) et iOS plante (2026-12-25) ; `FormScreen` `tabs` réserve la hauteur du clavier lui-même ;
  - formulaire à plusieurs champs : `fieldToolbar` (barre ‹ › OK, `returnKeyType="next"`), la barre basse reste derrière le clavier ;
    à un seul champ : la barre basse monte au-dessus du clavier ;
  - le champ entier remonte au-dessus du clavier (`field-reveal`).
- **Données** ([règle](../../docs/frontend/donnees-et-etat.md)) : l'app ne touche jamais au cache. Ni `useQueryClient`,
  ni `useQuery`/`useMutation`, ni clé, ni service de lecture ou d'écriture local : uniquement les hooks d'écran et
  d'action de `@joutio/client`, `userId` lu dans la session (`useSessionUserId`). ESLint interdit `@tanstack/react-query`
  hors du layout racine (pont réseau `onlineManager` ← `useNetworkStore`) et de `lib/visibility` (pont de premier plan
  `focusManager`, visibilité des écrans).
  - Un hook par écran (`useHomeScreen`, `useWorkshopTopicScreen`…), relu à l'ouverture, au retour au premier plan et
    sur un signal du fil tant qu'il est visible : `SignedInNavigation` monte `useRealtime()`. Les écrans d'onglets restent
    montés : seul l'onglet affiché se relit sur un signal, jamais à un changement d'onglet.
  - Le contrôle pressé charge et se désactive (`loading`), ses voisins sont désactivés ; la durée minimale vient de la
    lib (500 ms), aucun minuteur d'écran. Un dialog de
    confirmation se ferme au choix et l'attente se montre sur le contrôle d'origine (rien à rendre, `run` de l'atelier) ;
    sans contrôle d'origine (menu, sortie d'écran), il reçoit la promesse (`mutateAsync`, `confirm`, `leave`)
    (`design/specs/components/button.md` § Attente d'une action).
  - Aucune action optimiste : le bouton attend la réponse. Toasts et navigation passent à `mutate(v, { onSuccess,
    onError })`, souvent dans un petit hook de feature (`use-play`, `use-social`, `use-topic`). Erreurs : `toastError`
    (action) et `errorText` (écran en échec) de `@/lib/errors`, jamais un message réseau écrit à la main
    ([données](../../docs/frontend/donnees-et-etat.md)). L'atelier enveloppe
    ses commandes dans `useWorkshopCommand` (une ou plusieurs actions, feuille Premium sur un refus de plafond). Une
    sortie d'écran (supprimer, archiver, annuler un salon) attend la réponse, spinner jusqu'au départ (`leave` de
    l'atelier ; `useResetOnReturn` pour un écran resté monté).
  - Exceptions tenues ici : envoi d'images (`features/media`) ; rafale `/api/clock` (`lib/realtime/server-clock`) ;
    inscription push (`features/notifications/lib/expo-push`, par `request` de la lib, hors React) ; connexion
    identity (`useCommand` de la lib, hors du contrat typé).
  - La coque (`useShellScreen`) porte la pastille des notifications, celle des défis reçus, la revanche reçue et les
    parties en cours. Les toasts de notification lisent `/user/queue/notifications` (`useNotificationToasts`,
    `NotificationsRuntime`) ; celui d'un joueur suivi qui arrive, `/user/queue/presence` (`useArrivalToasts`, `ArrivalsRuntime`).
- **Social** : onglets Défis, Salons, Joueurs (`/social?tab=` depuis une notification ; sinon `openingSection` choisit une fois). Défis et Salons lisent `useChallengeList`
  (`useChallengesScreen`), Joueurs `useSocialScreen` ; tous les défis reçus : `/social/challenges`. Pastilles : défis reçus, et défis acceptés sur Salons ; leur somme est celle de l'onglet Social. Accepter =
  `useAcceptChallenge` puis le salon que le serveur crée (`useAcceptedChallengeStore.follow`) ; Refuser, Annuler, Relancer
  = `useDeclineChallenge`, `useCancelChallenge`, `useRemindChallenge` ; Tout refuser attend chaque refus. Revanche :
  `useRematchRequest` (`useIssueChallenge`, puis `useSentChallenge` et `useAcceptedChallenge`, échéance du serveur) ;
  reçue : `IncomingRematch` (`incomingRematch` de la coque).
- **Recherche d'adversaire** : créée au geste (`useCreateMatchmaking`), démarrée par son écran une fois les volets de
  `SearchIntro` rouverts (`useSearchStart`) ; sa durée se lit sur elle (`searchSecondsOf`). Depuis la fiche sujet et le résultat (« Nouvel
  adversaire »), les volets se ferment dès le geste (`intro`). Apparié, `VersusIntro` se
  ferme sur la recherche sans montrer le salon (`VersusTransitionHost`, `useRoomDuel`) et reste jusqu'au départ (`stays`), puis
  s'ouvre sur l'annonce de la manche 1 (`release` ; `handOver` par l'arène seulement si elle arrive en retard) ; adversaire absent ou échec, il
  s'ouvre sur « Duel abandonné » (`/matchmaking/aborted`), qui lit la raison sur le salon (`duelAbortOf`, sur la partie s'il y en a une). Contre le robot (fiche, résultat, « S'entraîner » pendant ou après une recherche, que `useSearchStop` annule d'abord), même chemin : `startFromRoom`.
- **Jouer** (`quick-match-screen`, `/quick-match`) : ceux qui attendent (`useSearchesScreen`) en cartes (`useSeekerDeck`, `SwipeDeck`). Une carte choisie montre l'adversaire trouvé sur le même écran
  (`FoundMatch`, sur `MatchmakingStage`, la scène partagée avec la recherche), puis `startFromRoom`. Sujet `null` : au hasard, sans entraînement ni défi. Retour d'iOS par le bord seulement
  (`fullScreenGestureEnabled: false`) : au milieu, glisser à droite joue.
- **Partie rapide** (`features/quick-match`) : `useMyQuickMatch` dit et change sa présence et « Me prévenir », chaque contrôle attendant sa réponse (`QuickPlayControls`, aussi aux pages
  `/quick-match/{presence,notify,settings}`). Le joueur n'est présent que Jouer devant lui (`useQuickMatchPresence`) ; `lib/touches` dit chaque toucher. Choisi par un autre, il le voit sur ce même écran.
  App quittée ou ailleurs : `PLAYER_SEEKING`, en push ou en toast, ramène à Jouer. Autorisation coupée : « Activer » ouvre la demande ou les réglages du téléphone (`usePushPermission`).
- **Invité** (`docs/api/compte.md` § Jouer sans compte) : `useIsGuest()` sous session, `useAskAccount()(raison, retour)` pour tout ce qui demande un compte. Une seule page, `(app)/account` : Connexion poussée, qui
  s'efface à l'inscription (même joueur, `registered` du store de session) ; un compte déjà connu change de session et l'app repart sur `retour`. L'invité n'appelle **aucune route fermée** : ses écrans sont à part
  (`GuestHome`, `GuestTopic`, `GuestTab`), sans les lectures du joueur, et push, toasts et arrivées ne sont pas montés. Un joueur qui peut être un invité se nomme par `playerName` et n'a pas de fiche.
- **Départ d'un duel** : même chemin depuis un salon visible (défi, lien partagé). `useRoomDuel`, et l'arène après un
  rechargement (`useDuelReady`), disent le joueur prêt une fois le « VS » en place, le duel lu et la première image
  chargée (`loadImage`) ; partie annulée faute de préparation (`PLAYERS_NOT_READY`) : « Duel abandonné ».
- **Salon** : `useRoomScreen(roomId)` (écran ordinaire) et `useRoomPresence(roomId)`
  (entre et sort ; `refusal`, « Réessayer » = `retry`) ; relance de l'absent sur
  `reminderState(room, …)` et `useRemindRoom` ; départ annoncé par `useRoomStart` (bouton d'annulation à décompte pour les deux joueurs, lancé quand `RoomPlayers` a fini de jouer l'arrivée : `onReady`) ; la route ne reçoit que `roomId` (et `fromPush`). La bande « Partie en
  cours » lit `activeGames` de la coque ; une partie finie en sort sur le signal `GAMES`.
- **Chat de partie** (`features/chat`) : `useChat` donne au salon et au résultat le bouton de la barre, les bulles, Interagir et sa feuille ; `ChatScreen` est
  le fil. Routes `room/[roomId]/chat` et `result/[gameId]/chat`, poussées sur l'écran, qui reste monté : le joueur y est toujours présent.
  Le chat du salon se ferme quand `chat` redevient nul ; le salon, qui retrouve le focus, lance alors la partie.
- **Après la connexion** : `useAfterSignIn` garde l'écran demandé (`/join/{roomId}`, ou celui d'où vient un invité), ouvert une fois par `app/index.tsx`. Sans session, un salon partagé propose « Jouer sans
  compte » : l'invité est créé, puis entre dans le salon.
- **Temps réel** : Une connexion (`lib/realtime`, `createRealtime`), fermée en
  arrière-plan (l'état iOS `inactive` compte comme premier plan, `lib/visibility`). Pour le reste :
  [architecture](../../docs/frontend/architecture.md#temps-réel).
- **Avatars** : DiceBear, avec l'avatar **du joueur affiché**, servi par l'écran dans sa `PlayerCard`
  (`playerAvatar(player)`) ; le mien vient de la session (`useMyAvatar()`). Badge Premium après chaque pseudonyme
  (`PlayerName`, `player.premium`).
- Réglages de l'appareil (vibrations, sons, détails du duel) : `useDeviceSettings`. Une seule
  feuille Premium : `usePremiumSheet().show()`.
- **Réglages et Modération** s'ouvrent par la barre du Profil seulement (aucune autre roue dentée) ; le staff y a le marteau, ce qui
  attend en rouge, repris sur l'onglet Profil. Aucune description sur les lignes ; la valeur en cours là où elle se lit d'un mot.
- **Éditer le profil** (`(app)/edit-profile`, `index` et `avatar`) : une pile, un brouillon. Mon avatar **valide** son choix
  (`useAvatarDraft`), Éditer le profil enregistre tout.
- Grilles de vignettes (Sujets, Médias) : `shared/utils/tile-grid.ts`, colonnes, décalage et pages en rangées pleines.
- **Modération** (`(app)/moderation`) : protégée par `staff` de la session dans le layout `(app)`, sans barre d'onglets.
  Les Signalements d'une question sont un seul rendu, `QuestionReportsView`, pour l'équipe du sujet et pour le staff, qui n'en
  lisent pas le même dossier ; la fiche de l'auteur d'un signalement a sa route dans chacune des
  deux piles (`moderation/player/[id]`, `workshop/player/[id]`). Les sujets et leurs questions
  signalées se gèrent dans l'onglet Sujets, avec des filtres en plus. Joueurs : tous les comptes, recherche et filtres
  cumulés ; dossier (`players/[userId]`), ses signalements (`players/[userId]/reports`) et pages de son passé
  (`players/[userId]/[past]`). Une décision a son écran (`players/[userId]/{suspension,reinstatement,closure}`, la dernière pour
  un signalement ou pour tous), ouvert selon les `actions` du dossier. Contenus signalés comme illicites : `notices[/[id][/decision]]`, avec `topicId`
  quand ils s'ouvrent depuis Mon sujet. Une alerte ouvre `reports/[reportId]`, remplacé par le dossier du joueur, ou le contenu signalé.
  Images stockées : `media` et `media/object` (`key`) ; la place qu'elles prennent : `storage`. Bugs signalés : `bugs[/[id]]` ; on les signale depuis Aide et à propos (`(app)/report/bug`).
  Premium s'y lit sans aucun bouton : le staff le donne et le retire sur le web seulement (`tests/staff-premium.test.cjs`).

## Configuration

- Sans `.env.local`, l'app cible la **production** (`api.joutio.com`, `identity.joutio.com`). Les
  `EXPO_PUBLIC_*` sont figées dans le bundle : `npx expo start -c` après un changement.
- `ios/` et `android/` sont générés (CNG) : configurer `app.config.ts` et les plugins.
- **Connexion sociale** : [`docs/social-login.md`](docs/social-login.md). **Push Expo** :
  [`docs/push-notifications.md`](docs/push-notifications.md).
- Liens universels `go.joutio.com` : `associatedDomains` et `intentFilters` dans `app.config.ts`.
- `@joutio/client` : `.npmrc` du projet et un jeton `read:packages` dans `~/.npmrc`
  (`make bootstrap`).

## Commandes

```bash
npm install
npm run ios | npm run android      # dev build (simulateur, émulateur ou appareil)
npm run android:dev                # Android signé joutio-preview (Google et Facebook actifs), voir README
npm start                          # Metro pour un dev build déjà installé
npm run typecheck && npm run lint && npm test   # npm test : tous les tests node de tests/
npm run doctor
npm run test:refresh | test:refresh-haptic | test:push | test:search-opening | test:api-client
npm run tokens:sync | tokens:check | assets:sync   # après « npm run tokens » dans design/
npm run format
```

Guide d'installation (macOS, Linux, émulateurs, appareil USB ou Wi-Fi) : [`README.md`](README.md).

## Release

- `.github/workflows/release.yml` à chaque push sur `main` (hors `*.md`) :
  1. typecheck et tests push ;
  2. semantic-release (action partagée, profil `npm`) ;
  3. `expo prebuild` ;
  4. APK release arm64 signé `joutio-preview` (secrets `ANDROID_KEYSTORE_*`), attaché à `vX.Y.Z`.
- `versionCode = 10 000 000 + major·10⁶ + minor·10³ + patch`. Ne jamais changer la version à la
  main.
- **Commits sans ligne de co-auteur** dans ce dépôt.

## Pièges

- `patches/react-native+0.88.1.patch` borne à 1 s l'inertie retenue par
  `ScrollView._isAnimating()` : sans lui, les touchers sont perdus après une inertie (iOS).
  Revérifier le hunk à chaque montée de React Native.
- Le patch de `react-native-collapsible-tabs-native` arbitre la direction du geste avant le
  refresh Android et le pager.
- `@react-native-menu/menu` est incompatible avec RN 0.88 : ne pas y revenir.
- Un worklet capture les fonctions qu'il appelle **là où il est déclaré** : déclarer d'abord celles-ci, sinon elles valent
  `undefined` et l'écran ne s'ouvre pas (0.45.0 à 0.48.1). Ni TypeScript ni ESLint ne le voient ; un test de worklets passe par le
  plugin (`tests/hero-transform.test.cjs`).
- Reanimated : `IOS/ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS` activés
  (`package.json > reanimated.staticFeatureFlags`, pris en compte au rebuild natif).
- `whatwg-fetch` sert seulement aux `FormData` de fichiers locaux (envoi d'images, avec
  progression) ; `expo/fetch` sert pour le JSON.
- Un module natif ajouté, un plugin ou `app.config.ts` modifiés : nouveau dev build
  (`npx expo prebuild --clean` si un plugin change). iOS se compile et se valide sur macOS.
