import { createContext } from 'react'

/** Marge entre le champ actif et le haut du clavier. */
export const KEYBOARD_GAP = 24

/** Cette marge, plus ce que l'écran pose sur le clavier (barre d'envoi ou barre ‹ › OK) : pour un défilement posé dans `Screen`. */
export const KeyboardGapContext = createContext(KEYBOARD_GAP)
