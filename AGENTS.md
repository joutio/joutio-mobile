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
  app/            routes expo-router (couche mince) : (auth), (app) [(tabs) + tâches ciblées], (dev), j|p|t/[id], join/[roomId]
  design-system/  traduction native du lab (sans import de app/ ni dev/) : tokens.generated.*, theme/, primitives/,
                  mobile/ (Screen, MobileTopBar, JoTabBar, MobileSheet, ToastHost…), brand/, result/, duel/, vendor/ (Reacticx)
  features/<f>/   components/ hooks/ lib/ index.ts
  lib/            config, endpoints, auth (jetons, refresh), api-client (`HttpClient` de la lib), i18n, realtime (horloge
                  serveur), ws (STOMP, `realtime` : `RealtimeTransport` de la lib)
  shared/         navigation (router protégé), stores, hooks, avatar, utils
  dev/            démos du catalogue (admin seulement)
modules/          modules Expo locaux (bottom-load)   patches/  patch-package (réappliqués au postinstall)
```

- Tout s'importe depuis `@/design-system`.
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
- **Hybride natif** : chrome et contrôles standards natifs, teintés par les jetons :
  - en-têtes `native-stack` (`nativeHeaderOptions`), `Switch`, `Segmented` (sauf `scrollable` ou
    lié à un pager) ;
  - feuilles TrueSheet natives ;
  - `Menu` et `Dialog` restent ceux du lab, identiques sur les deux OS. `Dialog` est rendu sur
    `TrueSheetOverlay`, donc utilisable depuis une feuille ;
  - `MobileTopBar` seulement sans en-tête natif : 52 pt sur iOS, 64 dp sur Android.
- **Mouvement** : `animateTo()` (jetons `micro`, `base`, `exit`, `sheet`). Sous mouvement réduit,
  la valeur saute à sa cible et `onComplete` est toujours appelé.
  - Animer `transform` et `opacity` par Reanimated, jamais un `setState` par frame, jamais
    `width`/`height` image par image.
  - Séquences du lab : `useTimeline` + `keyframe()`.
- **Accessibilité** : cible 44 pt (`slopFor`), focus géré par `useModalFocus`, action nommée
  avec son contexte, état jamais porté par la seule couleur.
- Écrans toujours sombres (duel, intros, déblocages) : `ForceDark`. Toasts suspendus pendant le
  duel (`useToastSuppression`).
- **Navigation** :
  - **Barre d'onglets** : `NativeTabs` sur iOS (`UITabBarController`), `JoTabBar` sur Android.
    `JoTabBar` ne se démonte jamais.
  - La barre reste sur toute la consultation (piles `(tabs)/*`) ; les **tâches ciblées** et le plein
    écran vivent dans `(app)` et la recouvrent : duel, matchmaking, salon, résultat, éditeurs,
    atelier, suppression de compte.
  - Tout contenu défilant finit par `useTabBarInset()` (déjà compté par `Screen`, `ParallaxScreen`,
    `CollapsibleTabsScreen`).
  - Toujours `router` de `@/shared/navigation/router`, jamais d'`expo-router` : il ignore un
    double appui vers la même destination en moins de 700 ms.
- **Onglets** (barre principale et onglets internes) : les écrans restent montés, une bascule ne rend que ce qui change.
  - Aucun hook de chemin (`usePathname`, `useSegments`) dans un layout : il rend de nouveau tous les écrans en dessous à
    chaque bascule. Le lire dans un composant feuille qui remonte une valeur stable (`BannerGameWatch`).
  - Page d'onglet interne active : `useTabPageActive()`, jamais un état d'onglet tenu par l'écran. `TabsScrollView` et
    `CollapsibleTabsScreen` gardent l'onglet choisi (`initialValue`) ; un onglet imposé (paramètre, notification) passe
    par `tabsRef.current?.setIndex`. `bottomBar` et `floating` sont une fonction de l'onglet actif.
  - Un minuteur d'écran d'onglet ne tourne qu'au premier plan (`useFocusEffect`).
  - La racine d'un onglet n'attend pas de transition (`useTransitionDone(back)` : seul un écran poussé attend) ; jamais
    de montage différé à l'activation (essai `af08265`, annulé : pire).
  - Une liste non bornée d'une page d'onglet est virtualisée : `TabFlashList` et `ListGroupCell` pour la carte. Une
    liste courte ou bornée (montrée par tranches) reste un `.map()`.
- **Écran poussé** :
  - il s'ouvre immédiatement ;
  - ce qui est déjà connu passe en paramètre ;
  - le contenu lourd attend la fin de l'entrée (`useTransitionDone`) ;
  - des squelettes tiennent la place.
- **Bande du haut** : choisie par le layout `(app)` (`TopBannerProvider`), rendue par chaque écran
  (`TopBannerFrame`). Zone sûre par `useScreenTopInset()`, jamais `insets.top` dans `(app)`.
- **Feuilles** (`MobileSheet`) :
  - hauteur au contenu jusqu'à 80 % (`tall` : 92 %) ;
  - actions dans le `footer`, collé en bas et au-dessus du clavier ;
  - une étape suivante ouvre une nouvelle feuille ;
  - une liste paginée en feuille garde le défilement comme **enfant direct**. Pas de liste
    virtualisée en feuille : FlashList y est mesurée à 0 de haut.
- **Listes** :
  - toute liste non bornée finit par `FeedFooter` ;
  - le chargement de la suite passe par `DragToLoadMore` (module natif `modules/bottom-load`) ;
  - un rail horizontal possède le geste dès le toucher ; ne jamais désactiver le pager par un état
    React en cours de geste ;
  - pager horizontal : `@expo/ui/community/pager-view`.
- **Pull-to-refresh** : `refetch` des seuls hooks de l'écran (`useRefreshActive(...lectures)`), jamais une relecture
  globale. `haptic('light')` **une seule fois**, après le verrou anti-doublon, par
  `useGuardedRefresh` (déjà intégré à `Screen`, `ParallaxScreen`, `CollapsibleTabsScreen`,
  `useRefreshActive`). Interdits : un verrou ou un `setRefreshing` maison. `DragToLoadMore` vibre
  aussi une fois par chargement accepté.
- **Clavier** :
  - `Screen` défile dans un `KeyboardAwareScrollView` ;
  - formulaires à plusieurs champs : `FieldToolbar` et `returnKeyType="next"` ;
  - le champ entier remonte au-dessus du clavier (`field-reveal`).
- **Données** ([règle](../../docs/frontend/donnees-et-etat.md)) : l'app ne touche jamais au cache. Ni `useQueryClient`,
  ni `useQuery`/`useMutation`, ni clé, ni service de lecture ou d'écriture local : uniquement les hooks d'écran et
  d'action de `@joutio/client`, `userId` lu dans la session (`useSessionUserId`). ESLint interdit `@tanstack/react-query`
  hors du layout racine (pont réseau `onlineManager` ← `useNetworkStore`) et de `lib/visibility` (pont de premier plan
  `focusManager`, visibilité des écrans).
  - Un hook par écran (`useHomeScreen`, `useWorkshopTopicScreen`…), relu à l'ouverture, au retour au premier plan et
    sur un signal du fil tant qu'il est visible : `SignedInNavigation` monte `useFeed()`. Les écrans d'onglets restent
    montés : seul l'onglet affiché se relit sur un signal, jamais à un changement d'onglet.
  - Aucune action optimiste : le bouton attend la réponse. Toasts et navigation passent à `mutate(v, { onSuccess,
    onError })`, souvent dans un petit hook de feature (`use-play`, `use-social`, `use-topic`). L'atelier enveloppe
    ses commandes dans `useWorkshopCommand` (une ou plusieurs actions, feuille Premium sur un refus de plafond). Une
    sortie d'écran (supprimer, annuler un salon, accepter un défi) se fait dès l'appel.
  - Exceptions tenues ici : envoi d'images (`features/media`) ; rafale `/api/clock` (`lib/realtime/server-clock`) ;
    inscription push (`features/notifications/lib/expo-push`, par `request` de la lib, hors React) ; connexion
    identity (`useCommand` de la lib, hors BFF).
  - La coque (`useShellScreen`) porte la pastille des notifications, celle des défis reçus, la revanche reçue et les
    parties en cours. Les toasts de notification lisent `/user/queue/notifications` (`useNotificationToasts`,
    `NotificationsRuntime`).
- **Défis** : écran `useChallengesScreen` (onglets Reçus, Envoyés, Salons ; compteurs de l'écran). Accepter =
  `useAcceptChallenge` puis le salon que la saga crée (`useAcceptedChallengeStore.follow`) ; Refuser, Annuler, Relancer
  = `useDeclineChallenge`, `useCancelChallenge`, `useRemindChallenge` ; Tout refuser attend chaque refus. Revanche :
  `useRematchRequest` (`useIssueChallenge`, puis `useSentChallenge` et `useAcceptedChallenge`, échéance du serveur) ;
  reçue : `IncomingRematch` (`incomingRematch` de la coque).
- **Salon** : `useRoomScreen(roomId)` (écran, puis canal du salon dont l'abonnement vaut présence) ; refus d'entrée
  `useRoomRefusal`, « Réessayer » remonte le salon (clé `attempt`) pour rouvrir son canal ; relance de l'absent sur
  `reminderState(room, …)` et `useRemindRoom` ; la route ne reçoit que `roomId` (et `fromPush`). La bande « Partie en
  cours » lit `activeGames` de la coque ; une partie finie en sort sur le signal `GAMES`.
- **Lien partagé** : `pendingJoin` garde `/join/{roomId}` pendant la connexion, vidé à l'usage ou quand le salon a
  disparu.
- **Temps réel** : STOMP unique (`lib/ws.ts`), coupé de force en arrière-plan. Pour le reste :
  [architecture](../../docs/frontend/architecture.md#temps-réel).
- **Avatars** : DiceBear, avec l'avatar **du joueur affiché**, servi par l'écran dans sa `PlayerCard`
  (`playerAvatar(player)`) ; le mien vient de la session (`useMyAvatar()`). Badge Premium après chaque pseudonyme
  (`PlayerName`, `player.premium`).
- Réglages de l'appareil (vibrations, sons, détails du duel) : `useDeviceSettings`. Une seule
  feuille Premium : `usePremiumSheet().show()`.
- Le catalogue des composants est accessible depuis Réglages › Dev, pour un **admin** connecté
  seulement (`EXPO_PUBLIC_CATALOG`).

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
npm run test:refresh | test:refresh-haptic | test:push | test:search-header | test:api-client | test:headers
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
- Reanimated : `IOS/ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS` activés
  (`package.json > reanimated.staticFeatureFlags`, pris en compte au rebuild natif).
- `whatwg-fetch` sert seulement aux `FormData` de fichiers locaux (envoi d'images, avec
  progression) ; `expo/fetch` sert pour le JSON.
- Un module natif ajouté, un plugin ou `app.config.ts` modifiés : nouveau dev build
  (`npx expo prebuild --clean` si un plugin change). iOS se compile et se valide sur macOS.
