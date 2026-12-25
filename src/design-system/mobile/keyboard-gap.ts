import { createContext } from 'react'

/** Marge entre le champ actif et le haut du clavier. */
export const KEYBOARD_GAP = 24

/** Cette marge, plus la barre d'envoi et la barre ‹ › OK de l'écran : pour un défilement posé dans `Screen`. */
export const KeyboardGapContext = createContext(KEYBOARD_GAP)
