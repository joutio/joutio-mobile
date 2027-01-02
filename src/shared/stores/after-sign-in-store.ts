import type { Href } from 'expo-router'
import { create } from 'zustand'

/**
 * Où aller une fois la session ouverte (`app/index.tsx`), plutôt que sur l'Accueil : le salon du lien ouvert sans session, ou l'écran d'où
 * un invité est parti se connecter.
 */
interface AfterSignInState {
  href: Href | null
  set: (href: Href | null) => void
}

export const useAfterSignIn = create<AfterSignInState>((set) => ({ href: null, set: (href) => set({ href }) }))
