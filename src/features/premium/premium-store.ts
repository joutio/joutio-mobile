import type { PremiumOffer } from '@joutio/client/account'
import { create } from 'zustand'

/**
 * Ce qui ouvre la feuille : `offer` (Réglages, Maîtrise, avatar…), `team` (inviter une équipe) ou l'offre d'un refus
 * de plafond, qui chiffre l'accroche (`premiumOfferOf`).
 */
export type PremiumContext = 'offer' | 'team' | PremiumOffer

interface PremiumState {
  open: boolean
  context: PremiumContext
  show: (context?: PremiumContext) => void
  hide: () => void
}

/** Feuille Premium unique (`premium.md`), ouverte depuis Réglages, Maîtrise, l'éditeur d'avatar ou un plafond. */
export const usePremiumSheet = create<PremiumState>((set) => ({
  open: false,
  context: 'offer',
  show: (context = 'offer') => set({ open: true, context }),
  hide: () => set({ open: false }),
}))
