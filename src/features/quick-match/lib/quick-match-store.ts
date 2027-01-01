import type { TopicItem } from '@joutio/client/topics'
import { create } from 'zustand'

/** Ce que le serveur ne sait pas encore : le sujet choisi avant d'être partant, et la partie rapide qui vient de s'ouvrir. */
export const useQuickMatchStore = create<{ topic: TopicItem | null; opened: string | null }>(() => ({ topic: null, opened: null }))
