const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
function load(path, mocks = {}, fetch) {
  const source = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    fileName: path,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', 'fetch', source)(
    (id) => {
      // `router` protégé contre le double appui : relaie le mock d'expo-router.
      if (id === '@/shared/navigation/router' && !(id in mocks) && 'expo-router' in mocks) return mocks['expo-router']
      if (id === '@/lib/i18n' && !(id in mocks)) return require('./i18n-mock.cjs')
      // Élément JSX rendu par un composant : sa description suffit, le harnais rend l'enfant lui-même.
      if (id === 'react/jsx-runtime' && !(id in mocks)) return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) }
      if (!(id in mocks)) throw new Error(`Unexpected dependency: ${id}`)
      return mocks[id]
    },
    mod,
    mod.exports,
    fetch,
  )
  return mod.exports
}
const targets = load('src/features/notifications/lib/push-target.ts')
// La politique des notifications est celle de la lib, chargée comme les sources de l'app.
const policy = load('node_modules/@joutio/client/dist/features/account/domain/notification-target.js')
const seekers = load('node_modules/@joutio/client/dist/features/account/domain/seeker-notice.js')
const names = load('node_modules/@joutio/client/dist/features/player/domain/name.js')
// Les opérations du contrat, telles que `request` de la lib les adresse : la méthode et le chemin rempli.
const pathOf = (path, parameters) => path.replace(/\{(\w+)\}/g, (_, name) => encodeURIComponent(String(parameters[name])))
const INSTALLATION = '12345678-1234-1234-1234-123456789012'
const DEVICE_PATH = `/api/me/push-devices/${INSTALLATION}`
const notice = {
  notificationId: 'n',
  userId: 'u',
  type: 'CHALLENGE_RECEIVED',
  sourceId: 's',
  gameId: null,
  roomId: null,
  expiresAt: new Date(Date.now() + 60000).toISOString(),
}
test('validates payloads and only accepts known notification types', () => {
  assert.deepEqual(targets.parsePushNotice(notice), notice)
  assert.deepEqual(targets.parsePushNotice({ ...notice, type: 'TOPIC_MEMBER_ADDED' }), { ...notice, type: 'TOPIC_MEMBER_ADDED' })
  assert.deepEqual(targets.parsePushNotice({ ...notice, type: 'PLAYER_REGISTERED' }), { ...notice, type: 'PLAYER_REGISTERED' })
  assert.deepEqual(targets.parsePushNotice({ ...notice, type: 'PLAYER_SEEKING' }), { ...notice, type: 'PLAYER_SEEKING' })
  const message = { ...notice, type: 'CHAT_MESSAGE', roomId: 'r' }
  assert.deepEqual(targets.parsePushNotice(message), message)
  assert.equal(targets.parsePushNotice({ ...message, roomId: {} }), null)
  assert.equal(targets.parsePushNotice({ url: 'https://untrusted.test' }), null)
  assert.equal(targets.parsePushNotice({ ...notice, type: 'UNKNOWN' }), null)
  assert.equal(targets.parsePushNotice({ ...notice, expiresAt: 'bad' }), null)
})
function runtime({ granted = true, configured = true } = {}) {
  let user = 'u',
    permission = granted
  const requests = [],
    events = [],
    storage = new Map()
  let token = async () => ({ data: 'ExpoPushToken[abc]' })
  const core = {
    pathOf,
    request: async (_http, method, path, options) => {
      requests.push({ method: method === 'put' ? 'REGISTER' : 'UNREGISTER', path: pathOf(path, options.path), body: options.body })
    },
  }
  const module = load(
    'src/features/notifications/lib/expo-push.ts',
    {
      '@joutio/client/core': core,
      'expo-constants': {
        __esModule: true,
        default: { sessionId: INSTALLATION, expoConfig: { extra: { eas: { projectId: configured ? 'project' : undefined } } } },
      },
      'expo-notifications': {
        getPermissionsAsync: async () => ({ granted: permission, status: permission ? 'granted' : 'denied' }),
        requestPermissionsAsync: async () => {
          events.push('permission')
          permission = true
        },
        IosAuthorizationStatus: { PROVISIONAL: 3 },
        AndroidImportance: { HIGH: 4, LOW: 2 },
        setNotificationChannelAsync: async (id, channel) => {
          events.push(`${id}:${channel.importance}`)
        },
        getExpoPushTokenAsync: () => token(),
      },
      'react-native': { Platform: { OS: 'android' } },
      zustand: {
        create: (initializer) => {
          let state = initializer()
          return {
            getState: () => state,
            setState: (patch) => {
              state = { ...state, ...patch }
            },
          }
        },
      },
      '@/lib/api': { api: {} },
      '@/lib/auth': { getUserId: () => user, getAccessToken: () => 'jwt' },
      '@/lib/config': { config: { apiUrl: 'https://api.example' } },
      '@/lib/storage': {
        getItem: async (key) => storage.get(key),
        setItem: async (key, value) => {
          storage.set(key, value)
        },
      },
    },
    async (url, options) => {
      requests.push({ method: 'RAW_UNREGISTER', url, options })
      return { ok: true }
    },
  )
  return {
    module,
    requests,
    events,
    setUser: (value) => {
      user = value
    },
    setToken: (fn) => {
      token = fn
    },
  }
}
test('registers the platform without any per-installation preference', async () => {
  const r = runtime()
  await r.module.syncExpoPush()
  assert.equal(r.requests.length, 1)
  assert.equal('rematches' in r.requests[0].body, false)
  assert.equal(r.requests[0].body.platform, 'ANDROID')
  assert.equal(r.requests[0].body.token, 'ExpoPushToken[abc]')
  assert.equal(r.requests[0].path, DEVICE_PATH)
})
test('an unchanged token is registered once, a new token or account registers again', async () => {
  const r = runtime()
  await r.module.syncExpoPush()
  await r.module.syncExpoPush()
  assert.equal(r.requests.length, 1)
  r.setToken(async () => ({ data: 'ExpoPushToken[new]' }))
  await r.module.syncExpoPush()
  assert.equal(r.requests.length, 2)
  r.setUser('other')
  await r.module.syncExpoPush()
  assert.equal(r.requests.length, 3)
})
test('logout forgets the registration so the next login registers again', async () => {
  const r = runtime()
  await r.module.syncExpoPush()
  await r.module.unregisterExpoPush(false)
  await r.module.syncExpoPush()
  assert.deepEqual(
    r.requests.map((request) => request.method),
    ['REGISTER', 'RAW_UNREGISTER', 'REGISTER'],
  )
})
test('only a renewed device token passes the token listener filter', () => {
  const r = runtime()
  assert.equal(r.module.devicePushTokenChanged({ type: 'ios', data: 'a' }), true)
  assert.equal(r.module.devicePushTokenChanged({ type: 'ios', data: 'a' }), false)
  assert.equal(r.module.devicePushTokenChanged({ type: 'ios', data: 'b' }), true)
})
test('unconfigured projects do not register', async () => {
  const r = runtime({ configured: false })
  await r.module.syncExpoPush()
  assert.equal(r.requests.length, 0)
})
test('revoked permissions remove the subscription', async () => {
  const r = runtime({ granted: false })
  await r.module.syncExpoPush()
  assert.equal(r.requests[0].method, 'UNREGISTER')
  assert.equal(r.requests[0].path, DEVICE_PATH)
})
test('Android channels exist before the permission prompt: seekers ring once, then update silently', async () => {
  const r = runtime({ granted: false })
  await r.module.requestPushPermission()
  assert.deepEqual(r.events, ['challenges:4', 'seekers:4', 'seekers-silent:2', 'permission'])
})
test('account switches during token retrieval cannot register the previous account', async () => {
  const r = runtime()
  let resolve, started
  const tokenStarted = new Promise((r) => {
    started = r
  })
  r.setToken(() => {
    started()
    return new Promise((r) => {
      resolve = r
    })
  })
  const syncing = r.module.syncExpoPush()
  await tokenStarted
  r.setUser('other')
  resolve({ data: 'ExpoPushToken[abc]' })
  await syncing
  assert.equal(r.requests.length, 0)
})
test('logout cancels pending registration then revokes with captured credentials', async () => {
  const r = runtime()
  let resolve, started
  const tokenStarted = new Promise((r) => {
    started = r
  })
  r.setToken(() => {
    started()
    return new Promise((r) => {
      resolve = r
    })
  })
  const syncing = r.module.syncExpoPush()
  await tokenStarted
  const logout = r.module.unregisterExpoPush()
  resolve({ data: 'ExpoPushToken[abc]' })
  await Promise.all([syncing, logout])
  assert.deepEqual(
    r.requests.map((r) => r.method),
    ['RAW_UNREGISTER'],
  )
  assert.equal(r.requests[0].options.method, 'DELETE')
  assert.equal(r.requests[0].url, `https://api.example${DEVICE_PATH}`)
  assert.equal(r.requests[0].options.headers.Authorization, 'Bearer jwt')
})

test('accepts an omitted game, requires the source and drops arbitrary navigation fields', () => {
  const { gameId, ...minimal } = notice
  assert.deepEqual(targets.parsePushNotice({ ...minimal, url: 'https://untrusted.test' }), { ...minimal, gameId: null })
  // Un défi reçu ou une relance désigne toujours sa salle.
  assert.equal(targets.parsePushNotice({ ...notice, sourceId: null }), null)
  assert.equal(targets.parsePushNotice({ ...notice, notificationId: '' }), null)
  assert.equal(targets.parsePushNotice({ ...notice, gameId: {} }), null)
  assert.equal(targets.parsePushNotice({ ...notice, userId: '' }), null)
})

// Minimal hook runner: effects/dependencies/state are exercised without a native renderer.
function hooks() {
  const slots = [],
    effects = []
  let cursor = 0,
    dirty = false,
    component
  const react = {
    useRef: (initial) => {
      const i = cursor++
      return (slots[i] ??= { current: initial })
    },
    useState: (initial) => {
      const i = cursor++
      if (!(i in slots)) slots[i] = initial
      return [
        slots[i],
        (value) => {
          const next = typeof value === 'function' ? value(slots[i]) : value
          if (!Object.is(next, slots[i])) {
            slots[i] = next
            dirty = true
          }
        },
      ]
    },
    useEffect: (effect, deps) => {
      const i = cursor++
      const previous = slots[i]
      if (!previous || deps.some((value, index) => !Object.is(value, previous.deps[index]))) {
        slots[i] = { deps, cleanup: previous?.cleanup }
        effects.push(() => {
          slots[i].cleanup?.()
          slots[i].cleanup = effect()
        })
      }
    },
    useCallback: (callback) => callback,
  }
  const render = () => {
    cursor = 0
    dirty = false
    component()
    effects.splice(0).forEach((effect) => effect())
  }
  return {
    react,
    mount: (fn) => {
      component = fn
      render()
    },
    render,
    flush: async () => {
      for (let n = 0; n < 8; n++) {
        await Promise.resolve()
        if (dirty) render()
      }
    },
    unmount: () => slots.forEach((slot) => slot?.cleanup?.()),
  }
}

function pushRuntime() {
  const h = hooks()
  const state = { ready: false, authenticated: false }
  let segments = ['index'],
    responseListener,
    beforeClear,
    lastResolve
  const opened = [],
    clears = []
  const notifications = {
    DEFAULT_ACTION_IDENTIFIER: 'default',
    setNotificationHandler: () => {},
    getLastNotificationResponseAsync: () =>
      new Promise((resolve) => {
        lastResolve = resolve
      }),
    addNotificationResponseReceivedListener: (listener) => {
      responseListener = listener
      return { remove() {} }
    },
    clearLastNotificationResponseAsync: async () => {
      clears.push(true)
    },
  }
  const open = async (...args) => {
    opened.push(args)
  }
  const runtime = load('src/features/notifications/components/expo-push-runtime.tsx', {
    'expo-notifications': notifications,
    'expo-router': {
      router: {
        replace: () => {
          segments = ['(app)', '(tabs)', 'home']
          h.render()
        },
      },
      useSegments: () => segments,
      useRootNavigationState: () => ({ key: 'root' }),
    },
    react: h.react,
    '@joutio/client/account': policy,
    '@/features/auth/session-store': { useSessionStore: (select) => select(state) },
    '@/lib/auth': {
      getUserId: () => 'u',
      onBeforeSessionClear: (callback) => {
        beforeClear = callback
        return () => {}
      },
    },
    '../hooks/use-open-notification': { useOpenNotification: () => open },
    '../lib/expo-push': { createPushChannels: async () => {} },
    '../lib/push-target': targets,
  })
  const response = (data = notice) => ({ actionIdentifier: 'default', notification: { request: { content: { data } } } })
  // Le runtime rend `PendingPush` une fois la session ouverte : ses hooks suivent ceux du runtime.
  h.mount(() => {
    const pending = runtime.ExpoPushRuntime()
    return pending ? pending.type(pending.props) : null
  })
  return {
    ...h,
    state,
    opened,
    clears,
    response,
    emit: (data) => responseListener(response(data)),
    last: (data) => lastResolve(data ? response(data) : null),
    beforeClear: () => beforeClear(),
    enter: () => {
      state.ready = true
      state.authenticated = true
      h.render()
    },
    inApp: () => {
      segments = ['(app)', '(tabs)', 'home']
      h.render()
    },
  }
}

test('cold-start click waits for auth and the app route before navigating once', async () => {
  const r = pushRuntime()
  r.last(notice)
  await r.flush()
  assert.equal(r.opened.length, 0)
  r.enter()
  await r.flush()
  assert.equal(r.opened.length, 0) // index redirect has not mounted the app yet
  r.inApp()
  await r.flush()
  assert.equal(r.opened.length, 1)
  assert.equal(r.opened[0][0].notificationId, notice.notificationId)
  r.emit(notice)
  await r.flush()
  assert.equal(r.opened.length, 1)
})

test('live click wins over an asynchronous old last response; wrong recipients are ignored', async () => {
  const r = pushRuntime()
  r.enter()
  r.inApp()
  r.emit({ ...notice, notificationId: 'new' })
  r.last({ ...notice, notificationId: 'old' })
  await r.flush()
  assert.deepEqual(
    r.opened.map(([notice]) => notice.notificationId),
    ['new'],
  )
  r.emit({ ...notice, notificationId: 'wrong-account', userId: 'other' })
  await r.flush()
  assert.equal(r.opened.length, 1)
})

test('logout clears pending clicks and the native last response', async () => {
  const r = pushRuntime()
  r.emit(notice)
  await r.flush()
  await r.beforeClear()
  r.enter()
  r.inApp()
  await r.flush()
  assert.equal(r.opened.length, 0)
  assert.equal(r.clears.length, 1)
})

test('opening a notification marks read and routes at once, without a preliminary read', async () => {
  const routes = [],
    reads = [],
    messages = []
  const session = { authenticated: true, userId: 'u' }
  const mod = load('src/features/notifications/hooks/use-open-notification.ts', {
    'expo-router': {
      router: {
        push: (route) => routes.push(route),
        navigate: (route) => routes.push(route),
      },
    },
    react: { useCallback: (callback) => callback },
    '@joutio/client/account': { ...policy, useReadNotification: () => ({ mutate: ({ path }) => reads.push(path.notificationId) }) },
    '@/design-system': { toast: { info: (message) => messages.push(message) } },
    '@/lib/auth': { clearSession: async () => {} },
    '@/lib/realtime/server-clock': { readServerNow: () => Date.now() },
    '@/features/auth/session-store': { useSessionStore: { getState: () => session } },
  })
  const open = mod.useOpenNotification()
  await open(notice)
  assert.deepEqual(routes, [{ pathname: '/social', params: { tab: 'challenges' } }])
  assert.deepEqual(reads, ['n'])
  await open({ ...notice, type: 'WIZZ' })
  assert.deepEqual(routes.at(-1), { pathname: '/room/[roomId]', params: { roomId: 's', fromPush: '1' } })
  // Signalement : l'écran du signalement nomme le sujet et la question, puis ouvre leurs Signalements.
  await open({ ...notice, type: 'QUESTION_REPORTED' })
  assert.deepEqual(routes.at(-1), { pathname: '/workshop/reports/[reportId]', params: { reportId: 's', from: 'notifications' } })
  await open({ ...notice, type: 'FOLLOW', actor: { playerId: 'p' } })
  assert.deepEqual(routes.at(-1), { pathname: '/home/player/[id]', params: { id: 'p' } })
  // Message : le salon avant la partie ; le chat par-dessus le résultat ensuite.
  await open({ ...notice, type: 'CHAT_MESSAGE', roomId: 'r' })
  assert.deepEqual(routes.at(-1), { pathname: '/room/[roomId]', params: { roomId: 'r', fromPush: '1' } })
  await open({ ...notice, type: 'CHAT_MESSAGE', gameId: 'g' })
  assert.deepEqual(routes.slice(-2), [
    { pathname: '/result/[gameId]', params: { gameId: 'g' } },
    { pathname: '/result/[gameId]/chat', params: { gameId: 'g' } },
  ])
  // Expirée : retombée sur l'onglet des défis, avec son message.
  await open({ ...notice, expiresAt: new Date(Date.now() - 1000).toISOString() })
  assert.deepEqual(routes.at(-1), { pathname: '/social', params: { tab: 'challenges' } })
  assert.equal(messages.length, 1)
  const count = routes.length
  await open(notice, 'other')
  assert.equal(routes.length, count) // destinataire d'un autre compte : rien ne s'ouvre
})

/** Ce que dit un toast, avec les vrais textes. */
const toasts = load('src/features/notifications/lib/notification-toast.ts', {
  '@joutio/client/account': seekers,
  '@joutio/client/player': names,
  './notification-presentation': { notificationTitle: (_notification, actor) => `title ${actor}` },
})

test('a player seeking an opponent has one toast per alert, and none in front of Jouer', () => {
  const topic = { name: 'Rois de France' }
  const ada = { player: { pseudonym: 'Ada', guest: false }, topic }
  const bob = { player: { pseudonym: 'Bob', guest: false }, topic: null }
  const alert = { ...notice, type: 'PLAYER_SEEKING', actor: ada.player, topic, seekers: [ada] }
  const first = toasts.notificationToast(alert, false)
  assert.equal(first.id, 'seekers:s')
  assert.match(first.title, /Ada/)
  assert.equal(first.description, 'Rois de France')
  const second = toasts.notificationToast({ ...alert, notificationId: 'other', seekers: [ada, bob] }, false)
  assert.equal(second.id, first.id)
  assert.match(second.title, /Ada.*Bob/)
  assert.equal(toasts.notificationToast(alert, true), null)
  // Les autres notifications s'annoncent aussi devant Jouer ; un invité y porte son nom.
  const message = { ...notice, type: 'CHAT_MESSAGE', actor: { pseudonym: 'x', guest: true } }
  assert.deepEqual(toasts.notificationToast(message, true), { id: 'notification:n', title: 'title Invité' })
})

test('notification toasts are announced only in the foreground and outside the duel', () => {
  const shown = []
  let visible, announce
  let active = true,
    suspended = 0,
    pathname = '/home'
  const runtime = load('src/features/notifications/components/notifications-runtime.tsx', {
    '@joutio/client/account': {
      useNotificationToasts: (isVisible, toast) => {
        visible = isVisible
        announce = toast
      },
    },
    react: { useCallback: (callback) => callback },
    '@/design-system': { toast: { show: (toast) => shown.push(toast) }, useToastStore: (select) => select({ suspended }) },
    '@/lib/visibility': { useAppVisible: () => active },
    '../hooks/use-open-notification': { useOpenNotification: () => async () => {} },
    'expo-router': { usePathname: () => pathname },
    '../lib/notification-toast': toasts,
  })
  runtime.NotificationsRuntime()
  assert.equal(visible, true)
  announce({ ...notice, actor: { pseudonym: 'Ada' } })
  assert.equal(shown.length, 1)
  assert.equal(shown[0].id, 'notification:n')
  assert.equal(shown[0].title, 'title Ada')
  assert.equal(typeof shown[0].onPress, 'function')
  pathname = '/quick-match/presence'
  runtime.NotificationsRuntime()
  announce({ ...notice, type: 'PLAYER_SEEKING', actor: null, topic: null, seekers: [] })
  assert.equal(shown.length, 1) // ceux qui cherchent sont déjà à l'écran
  suspended = 1
  runtime.NotificationsRuntime()
  assert.equal(visible, false) // duel : toasts suspendus
  suspended = 0
  active = false
  runtime.NotificationsRuntime()
  assert.equal(visible, false) // arrière-plan
})

test('a delayed native last response cannot restore a click cleared by logout', async () => {
  const r = pushRuntime()
  await r.beforeClear()
  r.last(notice)
  r.enter()
  r.inApp()
  await r.flush()
  assert.equal(r.opened.length, 0)
})
