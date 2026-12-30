const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

// Joue le vrai hook de la barre de recherche (`lib/search-opening.ts`), ses gestes et ses effets, sans rendu natif.
function harness(text = 'Napoléon') {
  let index = 0,
    focused = false,
    blurCount = 0,
    query = text
  const cleanups = new Set()
  const slots = [],
    effects = [],
    listeners = new Map(),
    frames = new Map()
  let frameId = 0,
    field,
    back
  const same = (a, b) => a !== undefined && a.length === b?.length && a.every((v, i) => v === b[i])
  const React = {
    useState(initial) {
      const id = index++
      slots[id] ??= { value: initial }
      return [
        slots[id].value,
        (value) => {
          slots[id].value = value
        },
      ]
    },
    useRef(initial) {
      const id = index++
      slots[id] ??= { current: initial }
      return slots[id]
    },
    useCallback(fn, deps) {
      const id = index++
      if (!slots[id] || !same(slots[id].deps, deps)) slots[id] = { value: fn, deps }
      return slots[id].value
    },
    useEffect(fn, deps) {
      const id = index++
      if (!slots[id] || !same(slots[id].deps, deps)) {
        slots[id]?.cleanup?.()
        slots[id] = { deps }
        effects.push(() => {
          slots[id].cleanup = fn()
        })
      }
    },
  }
  const mocks = {
    react: React,
    'expo-router': {
      useFocusEffect: (fn) =>
        React.useEffect(() => {
          const cleanup = fn()
          cleanups.add(cleanup)
          return () => {
            cleanups.delete(cleanup)
            cleanup?.()
          }
        }, [fn]),
    },
    'react-native': {
      Keyboard: {
        addListener(name, fn) {
          listeners.set(name, fn)
          return {
            remove() {
              listeners.delete(name)
            },
          }
        },
      },
      BackHandler: {
        addEventListener(_name, fn) {
          back = fn
          return {
            remove() {
              back = undefined
            },
          }
        },
      },
    },
  }
  const source = fs.readFileSync(path.join(__dirname, '../src/design-system/lib/search-opening.ts'), 'utf8')
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const module = { exports: {} }
  new Function('require', 'module', 'exports', 'requestAnimationFrame', 'cancelAnimationFrame', code)(
    (id) => {
      assert.ok(mocks[id], `Missing mock: ${id}`)
      return mocks[id]
    },
    module,
    module.exports,
    (fn) => {
      frames.set(++frameId, fn)
      return frameId
    },
    (id) => frames.delete(id),
  )
  const input = {
    isFocused: () => focused,
    focus() {
      focused = true
    },
    blur() {
      focused = false
      blurCount++
    },
  }
  const onChange = (value) => {
    query = value
  }
  const ref = { current: input }
  const render = () => {
    index = 0
    field = module.exports.useSearchOpening({ value: query, onChange }, ref)
    for (const effect of effects.splice(0)) effect()
    // Un effet a pu changer l'état : le rendu suivant le lit.
    index = 0
    field = module.exports.useSearchOpening({ value: query, onChange }, ref)
    return field
  }
  render()
  return {
    render,
    focus() {
      focused = true
      field.onFocus()
      return render()
    },
    blur() {
      focused = false
      field.onBlur()
      return render()
    },
    hideKeyboard() {
      field.hideKeyboard()
      if (!focused) field.onBlur()
      return render()
    },
    emit(name) {
      listeners.get(name)?.()
      return render()
    },
    flush() {
      const jobs = [...frames.values()]
      frames.clear()
      jobs.forEach((fn) => fn())
      return render()
    },
    open() {
      field.open()
      return render()
    },
    close() {
      field.close()
      return render()
    },
    leave() {
      cleanups.forEach((fn) => fn?.())
      return render()
    },
    back() {
      const handled = back?.()
      render()
      return handled
    },
    get query() {
      return query
    },
    get blurCount() {
      return blurCount
    },
  }
}

test('la loupe ouvre et donne le focus ; la flèche vide et referme', () => {
  const h = harness('')
  assert.equal(h.render().searching, false)
  assert.equal(h.open().searching, true)
  h.focus()
  assert.equal(h.close().searching, false)
  assert.equal(h.query, '')
  const typed = harness()
  assert.equal(typed.close().searching, false)
  assert.equal(typed.query, '')
})

test('un clavier rangé par le focus précédent ne referme pas la nouvelle recherche', () => {
  const h = harness('')
  assert.equal(h.focus().searching, true)
  assert.equal(h.emit('keyboardDidHide').searching, true)
  assert.equal(h.blurCount, 0)
})

test('un focus repris avant la fin de la perte de focus garde la recherche ouverte', () => {
  const h = harness('')
  h.focus()
  h.blur()
  h.focus()
  assert.equal(h.flush().searching, true)
})

test('sortir du champ referme une recherche vide, et garde un texte saisi', () => {
  const empty = harness('')
  empty.focus()
  empty.blur()
  assert.equal(empty.flush().searching, false)
  const typed = harness()
  typed.focus()
  typed.blur()
  assert.equal(typed.flush().searching, true)
  assert.equal(typed.query, 'Napoléon')
})

test('Entrée et Filtres rangent le clavier et gardent la recherche ouverte, même vide', () => {
  const h = harness('')
  h.focus()
  h.emit('keyboardDidShow')
  h.hideKeyboard()
  h.emit('keyboardDidHide')
  assert.equal(h.flush().searching, true)
  assert.equal(h.blurCount, 1)
  // Le champ repris puis quitté la referme de nouveau.
  h.focus()
  h.blur()
  assert.equal(h.flush().searching, false)
})

test('ranger le clavier de ce champ referme une recherche vide', () => {
  const h = harness('')
  h.focus()
  h.emit('keyboardDidShow')
  assert.equal(h.emit('keyboardDidHide').searching, false)
  assert.equal(h.blurCount, 1)
})

test("quitter l'écran range le clavier et garde le texte", () => {
  const h = harness()
  h.focus()
  h.blur()
  h.leave()
  assert.equal(h.flush().searching, true)
  assert.equal(h.query, 'Napoléon')
  const empty = harness('')
  empty.focus()
  assert.equal(empty.leave().searching, false)
})

test("le retour d'Android vide et referme ; sans recherche, il quitte l'écran", () => {
  const h = harness()
  assert.equal(h.back(), true)
  assert.equal(h.query, '')
  assert.equal(h.render().searching, false)
  assert.equal(h.back(), undefined)
})
