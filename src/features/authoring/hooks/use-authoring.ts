import { premiumOfferOf, quotaProblemOf } from '@joutio/client/account'
import type { MessageKey } from '@joutio/client/core/i18n'
import { useNewTopicScreen, useWorkshopScreen } from '@joutio/client/workshop'
import { useState } from 'react'
import { toast } from '@/design-system'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { t } from '@/lib/i18n'

/**
 * Atelier : les écrans lisent `@joutio/client/workshop` et appellent ses actions ; l'app n'y ajoute que ses retours
 * (toasts, feuille Premium sur un refus de plafond), portés par `useWorkshopCommand`.
 */

/** Les retours d'une commande : toast de succès facultatif, toast d'erreur et sa description. */
export interface CommandFeedback {
  success?: MessageKey
  error: MessageKey
  description?: MessageKey
}

/**
 * Un refus de plafond : la feuille Premium chiffrée par le refus quand Premium monte ce plafond, un toast sinon (joueur
 * déjà Premium). Vrai si l'erreur en était un.
 */
function offerPremium(error: unknown): boolean {
  const offer = premiumOfferOf(error)
  if (offer) {
    usePremiumSheet.getState().show(offer)
    return true
  }
  if (quotaProblemOf(error) === null) return false
  toast.error(t('mobile.authoring.toast.limitReached'))
  return true
}

/**
 * Une commande de l'atelier, d'une ou plusieurs actions (une par langue modifiée) : `run` attend qu'elles soient toutes
 * acceptées, puis affiche le succès et appelle `then` (fermer une feuille, revenir) ; un refus ouvre la feuille Premium
 * ou affiche l'erreur.
 */
export function useWorkshopCommand(feedback: CommandFeedback) {
  const [pending, setPending] = useState(false)
  /** La promesse ne rejette jamais, le refus est annoncé ici : un dialog sans contrôle d'origine la rend (`confirm`, `leave`). */
  const send = (work: () => Promise<unknown>, then: (() => void) | undefined, leaving: boolean) => {
    setPending(true)
    let accepted = false
    return work()
      .then(
        () => {
          accepted = true
          if (feedback.success) toast.success(t(feedback.success))
          then?.()
        },
        (error: unknown) => {
          if (offerPremium(error)) return
          toast.error(t(feedback.error), { description: t(feedback.description ?? 'home.errorText') })
        },
      )
      .finally(() => {
        if (!(leaving && accepted)) setPending(false)
      })
  }
  const confirm = (work: () => Promise<unknown>, then?: () => void) => send(work, then, false)
  const run = (work: () => Promise<unknown>, then?: () => void) => void confirm(work, then)
  /** Comme `confirm`, pour une commande dont le succès quitte l'écran : il reste en attente jusqu'à son départ. */
  const leave = (work: () => Promise<unknown>, then: () => void) => send(work, then, true)
  return { pending, run, confirm, leave }
}

/**
 * Sujet publié qui porte déjà ce nom (2026-11-16) : avertissement non bloquant de la feuille « Nouveau sujet ». Lu 300 ms
 * après la dernière frappe (temporisation de l'app), dès 3 caractères ; rien tant que la saisie court.
 */
export function useSameNameTopic(name: string) {
  const search = useDebounced(name.trim(), 300)
  const screen = useNewTopicScreen(search)
  return search === name.trim() ? (screen.data?.sameName ?? null) : null
}

/**
 * Les plafonds de création du joueur (`quota` de Mes sujets), pour le bandeau des sujets gelés d'une page de l'atelier :
 * le même cache que l'onglet Création.
 */
export const useCreationQuota = () => useWorkshopScreen().data?.pages[0]?.quota
