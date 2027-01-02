// Ce que la session retient d'un invité qui crée son compte : même joueur, plus aucune porte fermée.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

function load(path, mocks) {
  const source = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', source)(
    (id) => {
      if (!(id in mocks)) throw new Error(`Unexpected dependency: ${id}`)
      return mocks[id]
    },
    mod,
    mod.exports,
  )
  return mod.exports
}

function sessionStore() {
  let user = 'guest'
  const { useSessionStore } = load('src/features/auth/session-store.ts', { zustand: require('zustand'), '@/lib/auth': { getUserId: () => user } })
  return {
    state: () => useSessionStore.getState(),
    signIn: (id) => {
      user = id
      useSessionStore.getState().setSession(true)
    },
  }
}

const PENDING = { signInId: 's', actions: [], termsVersion: null }

test('a guest who signs up keeps the same player and is registered at once', () => {
  const store = sessionStore()
  store.signIn('guest')
  assert.equal(store.state().registered, false)
  store.signIn('guest')
  assert.equal(store.state().registered, true)
  assert.equal(store.state().userId, 'guest')
})

test('a known address opens the other account, which was never a guest', () => {
  const store = sessionStore()
  store.signIn('guest')
  store.signIn('member')
  assert.equal(store.state().registered, false)
  assert.equal(store.state().userId, 'member')
})

test('reopening the session of a guest does not register him', () => {
  const store = sessionStore()
  store.signIn('guest')
  store.state().setSession(false)
  store.signIn('guest')
  assert.equal(store.state().registered, false)
})

test('a suspended account tried by a guest leaves his session open', () => {
  const store = sessionStore()
  store.signIn('guest')
  store.state().setPendingSignIn(PENDING)
  store.state().refuseSignIn()
  assert.equal(store.state().authenticated, true)
  assert.equal(store.state().userId, 'guest')
  assert.equal(store.state().pendingSignIn, null)
  assert.equal(store.state().endReason, 'suspended')
})
