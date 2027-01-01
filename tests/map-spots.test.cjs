'use strict'
// `design/specs/components/matchmaking.md` § MatchmakingMap : les épingles de recherche sont tirées sur la terre ferme.
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join, resolve } = require('node:path')
const test = require('node:test')
const ts = require('typescript')

const ROOT = resolve(__dirname, '..')

function load(name, requires = {}) {
  const source = readFileSync(join(ROOT, 'src/design-system/lib', `${name}.ts`), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const module = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(module, module.exports, (id) => requires[id])
  return module.exports
}

const land = load('map-land')
const { foundLatitude, pickSpots, PIN_SLOTS, PIN_LATITUDES } = load('map-spots', { './map-land': land })

const rings = readFileSync(join(ROOT, 'assets/brand/world-map.svg'), 'utf8')
  .match(/ d="([^"]+)"/)[1]
  .split('Z')
  .filter(Boolean)
  .map((ring) =>
    ring
      .slice(1)
      .split('L')
      .map((point) => point.split(' ').map(Number)),
  )

function onLand(lon, lat) {
  const x = ((lon + 180) / 360) * 1000
  const y = ((90 - lat) / 180) * 500
  let inside = false
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]
      const [xj, yj] = ring[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
    }
  }
  return inside
}

test('every generated point is on the land of the drawn map', () => {
  assert.ok(land.MAP_LAND.length > 500)
  assert.deepEqual(
    land.MAP_LAND.filter(([lon, lat]) => !onLand(lon, lat)),
    [],
  )
})

test('pins are drawn on land, between the top bar and the bottom actions, without stacking', () => {
  for (let draw = 0; draw < 50; draw++) {
    const spots = pickSpots(PIN_SLOTS)
    for (const spot of spots) {
      assert.ok(onLand(spot.lon, spot.lat))
      assert.ok(spot.lat >= PIN_LATITUDES.min && spot.lat <= PIN_LATITUDES.max)
    }
    assert.equal(new Set(spots.map((spot) => `${spot.lon},${spot.lat}`)).size, PIN_SLOTS)
  }
})

test('a country too far north or south is brought back between the top bar and the opponent card', () => {
  assert.equal(foundLatitude(12.4), 12.4)
  assert.equal(foundLatitude(46.6), 20)
  assert.equal(foundLatitude(64.5), 20)
  assert.equal(foundLatitude(-34.6), -15)
})
