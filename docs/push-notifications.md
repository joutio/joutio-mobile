# Push Expo — activation et validation

Le lot envoie les invitations (`CHALLENGE_RECEIVED`, dont les revanches), les relances
(`WIZZ`) et les joueurs qui cherchent un adversaire (`PLAYER_SEEKING`, « Me prévenir »). Un invité n'inscrit pas son appareil. Au premier plan, Joutio affiche des toasts cliquables depuis STOMP (secours Expo), sans bannière ni son système. Les toasts sont dédupliqués et exclus pendant le duel ; les revanches conservent leur modale.
Les préférences serveur `ROOM` et `REMATCH` sont respectées, relues à l'envoi.
Rangs/badges restent hors de ce lot ; leur réglage actuel ne déclenche aucun push.

## 1. Expo et Firebase Android

1. Se connecter au compte Expo souhaité (`npx eas-cli login`) puis rattacher/créer le projet
   (`npx eas-cli init`, dans ce dépôt). Reporter l'UUID affiché dans `.env.local` :
   `EXPO_PUBLIC_EAS_PROJECT_ID=<UUID>`. Si EAS renseigne `extra.eas.projectId`, la configuration
   le conserve également ; la variable d'environnement permet de le fournir en CI.
2. Dans Firebase, créer un projet et une application Android dont le package est **`com.joutio.app`**.
   Télécharger `google-services.json` et définir `GOOGLE_SERVICES_JSON` sur son chemin absolu
   dans `.env.local`. Ce fichier n'est pas la clé privée du compte de service.
3. Activer l'API Firebase Cloud Messaging v1 et créer les identifiants de compte de service
   pour FCM. Dans `npx eas-cli credentials --platform android`, associer ces identifiants
   au projet Expo et à `com.joutio.app`. Ne pas embarquer leur JSON privé dans l'application.
4. Relancer Metro après modification des variables et régénérer/compiler le natif :
   `npx expo prebuild --platform android --clean`, puis `npm run android:dev`.
   Les builds locaux restent compatibles avec Expo Push Service.

Référence : [configuration Expo Push](https://docs.expo.dev/push-notifications/push-notifications-setup/).
Expo Go Android ne permet pas ces push distants ; utiliser un dev build ou une release.

### APK de la CI

Configurer la variable de dépôt **`EXPO_PUBLIC_EAS_PROJECT_ID`** et le secret
**`GOOGLE_SERVICES_JSON_BASE64`** (contenu base64 de `google-services.json`). Le workflow
release fournit le fichier à Expo avant le prebuild et refuse une configuration push partielle.
Les identifiants FCM privés restent chez Expo, jamais dans les secrets publics de l'app.

### Canaux Android

Créés à chaque lancement (`createPushChannels`), avant toute demande d'autorisation ; le serveur les nomme dans chaque push. Un canal absent
du téléphone ferait perdre la notification.

| Canal | Contenu | Importance |
| --- | --- | --- |
| `challenges` | Défis et relances | Haute |
| `seekers` | Le premier joueur qui cherche, pendant une alerte : il sonne | Haute |
| `seekers-silent` | Les suivants, qui mettent cette notification à jour | Basse, sans son |

## 2. Serveur

L'envoi vit dans le module `notification` de `joutio-server` (tables `push_device` et `push_message`). Le canal est désactivé par défaut :
les appareils peuvent déjà s'inscrire, mais aucune livraison n'est préparée tant que
`JOUTIO_EXPO_PUSH_ENABLED=false`.

- **`JOUTIO_EXPO_PUSH_ENABLED=true`** active la mise en file et le worker d'envoi.
- **`JOUTIO_EXPO_PUSH_ACCESS_TOKEN`** contient le jeton d'accès Expo si la sécurité renforcée
  du projet Expo est activée. Le fournir via un Secret Kubernetes ; jamais dans une variable
  `EXPO_PUBLIC_*`. Sans sécurité renforcée, laisser cette valeur vide.

Une installation est inscrite par `PUT /api/me/push-devices/{installationId}` avec
`{ token, platform: "ANDROID"|"IOS" }`, retirée par `DELETE /api/me/push-devices/{installationId}`. Le joueur provient exclusivement du JWT ; un joueur ne retire que ses installations.
Une installation ou un jeton inscrits par un autre compte lui sont retirés : un appareil n'appartient qu'à un joueur.

Côté app, l'inscription est relancée à l'ouverture de session, au retour au premier plan et quand
le jeton de l'appareil change. Elle n'est renvoyée que si le couple compte, installation, jeton
change, ou après 12 h. `getExpoPushTokenAsync` ré-émet le jeton vers `addPushTokenListener` : le
listener ignore un jeton identique, sinon l'inscription boucle (plus d'une par seconde observée).

## 3. Validation Android

Sur un appareil Android (ou un émulateur avec Play Services), avec deux comptes Joutio :

- Autoriser les notifications dans Réglages › Notifications système.
- Envoyer un défi, une revanche et une relance depuis le second compte. Vérifier l'affichage
  avec l'app ouverte, en arrière-plan puis fermée normalement. Un arrêt forcé Android depuis
  les réglages peut empêcher toute livraison jusqu'à la prochaine ouverture.
- Toucher une invitation : ouvrir Défis ; toucher un wizz valide : ouvrir le salon.
  Tester aussi l'ouverture à froid, après connexion et après expiration/suppression de la salle.
- Désactiver `ROOM`, puis Revanches (`REMATCH`) ; vérifier le filtrage. Retirer l'autorisation système,
  rouvrir Joutio et vérifier le désenregistrement.
- Tester deux appareils sur le même compte, puis une déconnexion et une connexion avec un autre
  compte sur un appareil. Aucun nouvel envoi ne doit viser l'ancien compte après réaffectation.
- Une revanche n'étant valide que quelques secondes, elle peut expirer avant livraison.

## 4. Exploitation et limites

La file est la table `push_message`, remplie dans la transaction de la notification. Toutes les 2 s, les messages dus
sont pris pour 60 s, envoyés par lots de 50, puis notés. Une notification antérieure à l'inscription de l'installation
n'est pas envoyée.

Les envois sont dédupliqués par notification/installation. Les erreurs transitoires ont au plus
5 tentatives, avec attente croissante ; l'expiration arrête les envois. Les reçus sont consultés
15 min après acceptation par Expo. `DeviceNotRegistered` supprime le token. Les suppressions
et suspensions de compte retirent les abonnements ; les suppressions d'inbox annulent les envois
encore en attente. Une préférence `ROOM` est relue avant chaque envoi.

Surveiller les logs `Expo push refused` et `Expo push call failed`. Contrôles SQL,
sans exporter les tokens :

```sql
SELECT status, count(*) FROM push_message GROUP BY status;
SELECT count(*) FROM push_message WHERE status IN ('PENDING', 'SENT') AND due_at < now() - interval '2 minutes';
SELECT count(*) FROM push_device;
```

Le worker purge son journal après 7 jours. Les abonnements restent jusqu'à désinscription,
réaffectation, suppression de compte ou reçu d'invalidation. Pour couper le canal, remettre
`JOUTIO_EXPO_PUSH_ENABLED=false` ; les envois en attente seront réévalués à la réactivation.

Le reçu confirme le transfert à FCM/APNs, pas l'affichage sur l'appareil. Un crash après acceptation
Expo mais avant persistance du ticket peut produire un doublon : la livraison n'est pas exactly-once.
Un push déjà transmis à l'OS ne peut pas être retiré par une suppression d'inbox. Une déconnexion
hors ligne ne garantit pas la révocation serveur ; la prochaine inscription réaffecte le token.
Les bannières portent un texte générique, sans pseudonyme ni contenu privé, sauf `PLAYER_SEEKING`, dont le titre nomme ceux qui cherchent.

Référence : [tickets, reçus et erreurs Expo](https://docs.expo.dev/push-notifications/sending-notifications/).

## 5. iOS (étape suivante)

Pour **`com.joutio.app`**, configurer le compte Apple Developer, la capacité Push Notifications
et la clé APNs du projet Expo (`npx eas-cli credentials --platform ios`). Recréer les profils de
provisioning si nécessaire, puis régénérer/compiler avec `npm run ios` sur macOS et reprendre la
matrice de validation sur appareil. Le plugin `expo-notifications` est déjà dans `app.config.ts`.
Les identifiants Apple et la validation iOS ne sont pas inclus dans les vérifications locales Linux.

## Vérifications automatisées

Mobile : `npm run typecheck`, `npm run test:push`, `npm run doctor`.
Serveur, depuis `services/joutio-server` : `mvn test -Dtest=PushTests`.


## Navigation et recette du catalogue admin

Le catalogue ne s’ouvre plus au lancement. Sur un APK CI, Réglages › Dev est visible seulement pour les
administrateurs (`ROLE_ADMIN` dans le JWT). `EXPO_PUBLIC_CATALOG=false` peut désactiver cette surface.
Vérifier une connexion admin, une connexion joueur, un lancement sans session et un lien direct `joutio://catalog`.
Un changement de rôle prend effet au renouvellement du JWT ; un rôle n’est jamais déduit de l’adresse email.

Les entrées de la boîte de réception, les toasts et les push utilisent la même navigation :

| Type | Écran |
| --- | --- |
| FOLLOW | Fiche du joueur |
| CHALLENGE_RECEIVED (dont revanche) | Défis |
| CHALLENGE_ACCEPTED, CHALLENGE_DECLINED | Aucun : informative, marquée lue |
| WIZZ | Salle ; elle décide ensuite du passage vers le duel |
| PLAYER_SEEKING | Jouer ; son toast, un seul par alerte, ne s'affiche pas devant Jouer |
| QUESTION_REPORTED | Modération du sujet, onglet Signalements |
| TOPIC_UNPUBLISHED | Édition du sujet |
| TOPIC_MEMBER_ADDED | Le sujet dans l'atelier (`sourceId`) |
| ACCOUNT_SUSPENDED | Session suspendue |
| PLAYER_REGISTERED (staff) | Fiche du nouveau joueur (`sourceId`) |

Les push sont limités à CHALLENGE_RECEIVED, WIZZ, PLAYER_SEEKING, TOPIC_MEMBER_ADDED, CHAT_MESSAGE et, pour le staff, PLAYER_REGISTERED.
Une cible absente ou expirée affiche une explication puis Défis pour une invitation, ou l’inbox sinon.
Une lecture initiale vérifie les cibles joueur/auteur ; un échec réseau propose de réessayer via l’inbox.

Recette complémentaire avec deux comptes sur l’APK CI :

- Vérifier un toast pour un follow, un défi normal, un refus, une acceptation et un wizz, puis toucher chaque toast.
- Vérifier une seule présentation si Expo et STOMP reçoivent la même notification ; aucune sur une suppression.
- Pendant un duel, aucune interruption par toast ; une revanche conserve son traitement existant.
- Toucher un push avec app arrêtée, en arrière-plan, sur le catalogue admin et avant connexion.
  La destination doit survivre au démarrage et ne s’ouvrir qu’une fois.
- Tester un push expiré, une salle supprimée et un push adressé au compte précédemment connecté.
- Tester le marquage lu au toucher et son rollback hors ligne ; la navigation ne dépend pas du succès de la commande.
