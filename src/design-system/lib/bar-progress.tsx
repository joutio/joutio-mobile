import { createContext, useContext, type ReactNode } from 'react'
import type { SharedValue } from 'react-native-reanimated'

/** Repli de la barre sur une image : 0 sur l'image, 1 une fois la barre opaque. Absent : une barre ordinaire. */
const BarProgressContext = createContext<SharedValue<number> | null>(null)

/** Posé par `ParallaxScreen` et `CollapsibleTabsScreen` autour de leur barre. */
export function BarProgressProvider({ progress, children }: { progress: SharedValue<number>; children: ReactNode }) {
  return <BarProgressContext.Provider value={progress}>{children}</BarProgressContext.Provider>
}

export const useBarProgress = () => useContext(BarProgressContext)
