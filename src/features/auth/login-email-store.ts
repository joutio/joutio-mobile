import { create } from 'zustand'

/** L'e-mail saisi à la connexion, en mémoire : l'écran du code l'affiche et le renvoie. */
interface LoginEmailState {
  email: string
  setEmail: (email: string) => void
}

export const useLoginEmailStore = create<LoginEmailState>((set) => ({
  email: '',
  setEmail: (email) => set({ email }),
}))
