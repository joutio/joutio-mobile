import { MAP_LAND } from './map-land'

export type MapSpot = { lon: number; lat: number }

/** Épingles d'une recherche : une surgit toutes les 210 ms et chacune vit 16 fois ce temps. */
export const PIN_STAGGER_MS = 210
export const PIN_SLOTS = 16
export const PIN_CYCLE_MS = PIN_SLOTS * PIN_STAGGER_MS

/** Bande de latitudes des épingles de recherche : au-dessus des actions du bas ; en haut, elles peuvent passer derrière l'en-tête. */
export const PIN_LATITUDES = { min: -32, max: 52 }
/**
 * Latitudes où l'épingle de l'adversaire et son nom restent entre l'en-tête (mode et sujet) et sa carte, sur l'écran le plus court. Plus au nord ou plus au sud, la
 * carte du monde se décale pour l'y ramener.
 */
export const FOUND_LATITUDES = { min: -15, max: 20 }

/** Où se lit cette latitude une fois la carte décalée. */
export const foundLatitude = (lat: number) => Math.min(FOUND_LATITUDES.max, Math.max(FOUND_LATITUDES.min, lat))

/** Écart minimal entre deux épingles, en degrés. */
const MIN_GAP = 14

const SPOTS: readonly MapSpot[] = MAP_LAND.filter(([, lat]) => lat >= PIN_LATITUDES.min && lat <= PIN_LATITUDES.max).map(([lon, lat]) => ({ lon, lat }))

const apart = (a: MapSpot, b: MapSpot) => {
  const lon = Math.abs(a.lon - b.lon)
  return Math.hypot(Math.min(lon, 360 - lon), a.lat - b.lat) >= MIN_GAP
}

/** Un point de terre au hasard, à l'écart des épingles déjà posées. */
export function pickSpot(taken: readonly MapSpot[], random: () => number = Math.random): MapSpot {
  const free = SPOTS.filter((spot) => taken.every((other) => apart(spot, other)))
  const pool = free.length > 0 ? free : SPOTS
  return pool[Math.floor(random() * pool.length)]!
}

export function pickSpots(count: number, random: () => number = Math.random): MapSpot[] {
  const spots: MapSpot[] = []
  while (spots.length < count) spots.push(pickSpot(spots, random))
  return spots
}
