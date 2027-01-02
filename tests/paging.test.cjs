// Ce qui reste à voir d'une liste, compté au même endroit pour toutes.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

function load(path) {
  const source = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const mod = { exports: {} }
  new Function('module', 'exports', source)(mod, mod.exports)
  return mod.exports
}

const { clientSource, feedFooterProps, pagedQuery } = load('src/shared/utils/paging.ts')

const page = (pageNumber, totalElements) => ({ games: { pageNumber, pageSize: 20, totalElements } })
const query = (pages, state = {}) => ({
  hasNextPage: true,
  isFetchingNextPage: false,
  isFetchNextPageError: false,
  fetchNextPage: () => undefined,
  data: pages && { pages },
  ...state,
})
const footer = (pages, state) => feedFooterProps(pagedQuery(query(pages, state), (screen) => screen.games))

test('what remains follows the last page shown', () => {
  assert.equal(footer([page(0, 55)]).remaining, 35)
  assert.equal(footer([page(0, 55), page(1, 55)]).remaining, 15)
  // Les premières pages ont quitté la mémoire : le rang de la dernière suffit.
  assert.equal(footer([page(4, 120)]).remaining, 20)
})

test('a last page that is not full leaves nothing, like a list not read yet', () => {
  assert.equal(footer([page(0, 7)], { hasNextPage: false }).remaining, 0)
  assert.equal(footer(undefined).remaining, 0)
})

test('the footer says loading, error, more or end', () => {
  assert.equal(footer([page(0, 55)]).state, 'more')
  assert.equal(footer([page(0, 55)], { isFetchingNextPage: true }).state, 'loading')
  assert.equal(footer([page(0, 55)], { isFetchNextPageError: true }).state, 'error')
  assert.equal(footer([page(0, 7)], { hasNextPage: false }).state, 'end')
})

test('a list held in memory ends when nothing remains', () => {
  let pages = 1
  const source = clientSource(pages, (update) => (pages = update(pages)), 12)
  assert.equal(feedFooterProps(source).state, 'more')
  source.fetchNextPage()
  assert.equal(pages, 2)
  assert.equal(feedFooterProps(clientSource(pages, () => undefined, 0)).state, 'end')
})
