const listeners = new Set<() => void>()

/** Le joueur a touché l'app : appelé par le layout des écrans connectés, à chaque toucher. */
export const touched = () => listeners.forEach((listener) => listener())

/** Prévient à chaque toucher ; rend de quoi arrêter. */
export function onTouch(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
