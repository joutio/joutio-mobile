import type { PlayerAvatar } from '@joutio/client/player'
import { createContext, useContext, useState, type ReactNode } from 'react'

interface AvatarDraft {
  /** Choix validé dans Mon avatar, enregistré avec le reste du profil ; absent : l'avatar porté. */
  picked?: PlayerAvatar
  validate: (avatar: PlayerAvatar) => void
}

const AvatarDraftContext = createContext<AvatarDraft>({ validate: () => undefined })

export const useAvatarDraft = () => useContext(AvatarDraftContext)

/** Tenu par la pile d'Éditer le profil : ses deux écrans partagent le même brouillon, perdu en la quittant. */
export function AvatarDraftProvider({ children }: { children: ReactNode }) {
  const [picked, validate] = useState<PlayerAvatar>()
  return <AvatarDraftContext.Provider value={{ picked, validate }}>{children}</AvatarDraftContext.Provider>
}
