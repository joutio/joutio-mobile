import { useEffect, useRef, useState } from 'react'
import { TrueSheetOverlay } from '@lodev09/react-native-true-sheet'
import { BackHandler, Pressable, StyleSheet, View } from 'react-native'
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { create } from 'zustand'
import { focusAccessibility, type ViewRef } from '../a11y'
import { haptic } from '../haptics'
import type { Icon } from '../icons'
import { useReducedMotion } from '../motion'
import { alpha } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { Button } from '../atoms/button'
import type { ButtonTone, ButtonVariant } from '../atoms/button-styles'
import { Text } from '../atoms/text'
import { useT } from '@/lib/i18n'

export interface DialogAction {
  label: string
  variant?: ButtonVariant
  tone?: ButtonTone
  /**
   * Une confirmation ne rend rien : le dialog se ferme et l'attente se montre sur le contrôle d'origine. Sans contrôle
   * d'origine (menu, sortie d'écran), rendre la promesse : le bouton charge jusqu'à sa résolution.
   */
  onPress?: () => unknown
}

export type DialogTone = 'neutral' | 'accent' | 'danger'

export interface DialogOptions {
  title: string
  message?: string
  /** Icône dans une tuile de 56 pt, au-dessus du titre. */
  icon?: Icon
  /** Couleur de la tuile : `neutral` (`raised`), `accent` (`warm`), `danger` (`wrong` à 16 %). */
  tone?: DialogTone
  /** L'action principale en premier. Une action `plain` sert d'annulation. */
  actions: DialogAction[]
  /** Fermeture sans choix (voile, retour Android, remplacement par un autre dialog) ; avec `showDialog` uniquement. */
  onClose?: () => void
  /**
   * Le dialog a quitté l'écran (fin de l'animation de fermeture). Un écran système à présenter ensuite (sélecteur de
   * photo) attend ce signal plutôt que le toucher du bouton (2026-11-16).
   */
  onDismissed?: () => void
}

export interface DialogProps extends DialogOptions {
  open: boolean
  /** Fermeture par voile/retour, ou après la réussite de l’action asynchrone choisie. */
  onClose: () => void
}

/** Mouvement du `Menu` : ouverture en ressort, fermeture en 140 ms. */
const OPEN_SPRING = { mass: 1, stiffness: 520, damping: 34, reduceMotion: ReduceMotion.Never }
const CLOSE_TIMING = { duration: 140, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never }

/**
 * Confirmation Joutio (`feedback.md` § Dialog) : se déconnecter, abandonner un duel, quitter un salon, supprimer.
 * Toujours centrée (320 pt max), jamais en feuille ; tuile d'icône, titre, message, actions pleine largeur empilées.
 * Même mouvement que `Menu` : le panneau grandit de 86 % à 100 % en ressort depuis son centre, le voile suit ; la fermeture le rétracte en 140 ms. Sous mouvement réduit, il apparaît d'un coup.
 */
export function Dialog({ open, onClose, onDismissed, title, message, icon: IconComponent, tone = 'neutral', actions }: DialogProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const titleRef = useRef<ViewRef>(null)
  const [pendingAction, setPendingAction] = useState<DialogAction | null>(null)
  const choosing = useRef(false)
  const dismiss = () => {
    if (!choosing.current) onClose()
  }
  const [mounted, setMounted] = useState(open)
  const progress = useSharedValue(0)
  const dismissed = useRef(onDismissed)
  dismissed.current = onDismissed
  const shown = useRef(false)
  useEffect(() => {
    if (mounted) shown.current = true
    else if (shown.current) {
      shown.current = false
      dismissed.current?.()
    }
  }, [mounted])
  // Retour Android : ferme le dialog sans choix (l'overlay n'a pas de `onRequestClose`, contrairement à `Modal`).
  const dismissRef = useRef(dismiss)
  dismissRef.current = dismiss
  useEffect(() => {
    if (!open) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      dismissRef.current()
      return true
    })
    return () => subscription.remove()
  }, [open])

  useEffect(() => {
    if (open) {
      choosing.current = false
      setPendingAction(null)
      setMounted(true)
      haptic(tone === 'danger' ? 'warning' : 'light')
      focusAccessibility(titleRef)
      progress.value = 0
      progress.value = reduced ? 1 : withSpring(1, OPEN_SPRING)
      return
    }
    if (reduced) {
      progress.value = 0
      setMounted(false)
      return
    }
    progress.value = withTiming(0, CLOSE_TIMING, (finished) => {
      if (finished) scheduleOnRN(setMounted, false)
    })
  }, [open, reduced, tone, progress])

  const scrimStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, progress.value * 1.6) }))
  const panelStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value * 1.6),
    transform: [{ scale: 0.86 + 0.14 * progress.value }],
  }))

  if (!mounted && !open) return null

  const tile = {
    neutral: { backgroundColor: colors.raised, color: colors.text },
    accent: { backgroundColor: colors.warm, color: colors.accentInk },
    danger: { backgroundColor: alpha(colors.wrong, 0.16), color: colors.wrong },
  }[tone]

  // Async commands keep their button loading until the server response; failures stay retryable.
  const choose = async (action: DialogAction) => {
    if (choosing.current) return
    choosing.current = true
    try {
      const result = action.onPress?.()
      if (result instanceof Promise) {
        setPendingAction(action)
        await result
      }
      // Le bouton garde son chargement pendant la fermeture : l'attente n'est levée qu'à la réouverture.
      onClose()
    } catch {
      /* Mutation hooks own rollback and error messages. */
      choosing.current = false
      setPendingAction(null)
    }
  }

  return (
    // `TrueSheetOverlay` (2026-11-16, remplace `Modal`) : couche native au-dessus de toute feuille présentée. Une `Modal`
    // se présentait depuis le contrôleur racine, qui présente déjà la TrueSheet : le dialog ouvert depuis une feuille
    // (vignette, pictogramme) n'était pas touchable. Aucun contrôleur n'est présenté : le sélecteur de photo s'ouvre
    // ensuite sans course avec une modale en train de partir.
    <TrueSheetOverlay>
      <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', paddingHorizontal: tokens.space[4] }]}>
        <Animated.View style={[StyleSheet.absoluteFill, scrimStyle]}>
          <Pressable
            accessibilityLabel={t('play.close')}
            accessibilityRole="button"
            onPress={dismiss}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
          />
        </Animated.View>

        <Animated.View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={[
            {
              width: '100%',
              maxWidth: 320,
              alignItems: 'center',
              gap: tokens.space[2],
              paddingHorizontal: tokens.space[4],
              paddingTop: tokens.space[6],
              paddingBottom: tokens.space[4],
              backgroundColor: colors.surface,
              borderRadius: radius.xl,
              boxShadow: colors.shadow,
            },
            panelStyle,
          ]}
        >
          {IconComponent && (
            <View
              style={{
                width: 56,
                height: 56,
                marginBottom: tokens.space[1],
                borderRadius: radius.md,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: tile.backgroundColor,
              }}
            >
              <IconComponent size={28} weight="fill" color={tile.color} />
            </View>
          )}
          <View ref={titleRef} accessible accessibilityRole="header" accessibilityLabel={title}>
            <Text variant="title2" align="center">
              {title}
            </Text>
          </View>
          {message && (
            <Text color="muted" align="center">
              {message}
            </Text>
          )}
          <View style={{ alignSelf: 'stretch', marginTop: tokens.space[3], gap: tokens.space[2] }}>
            {actions.map((action) => {
              const variant = action.variant ?? 'gray'
              return (
                <Button
                  key={action.label}
                  full
                  variant={variant}
                  tone={action.tone ?? (variant === 'filled' ? 'accent' : 'neutral')}
                  size={variant === 'plain' ? 'M' : 'L'}
                  loading={pendingAction === action}
                  disabled={pendingAction !== null}
                  onPress={() => void choose(action)}
                >
                  {action.label}
                </Button>
              )
            })}
          </View>
        </Animated.View>
      </View>
    </TrueSheetOverlay>
  )
}

interface DialogStore {
  current: (DialogOptions & { key: number }) | null
  open: boolean
  show: (options: DialogOptions) => void
  /** Ferme le dialog `key` ; un dialog remplacé ne ferme pas son successeur. */
  close: (key: number) => void
}

let sequence = 0

const useDialogStore = create<DialogStore>((set) => ({
  current: null,
  open: false,
  show: (options) =>
    set((state) => {
      // Un dialog encore ouvert est remplacé : il se ferme sans choix (sa promesse éventuelle se résout).
      const replaced = state.open ? state.current : null
      if (replaced) queueMicrotask(() => replaced.onClose?.())
      return { current: { ...options, key: ++sequence }, open: true }
    }),
  close: (key) => set((state) => (state.current?.key === key ? { open: false } : state)),
}))

/** Confirmation impérative, rendue par `DialogHost` (monté une fois dans le layout racine). */
export function showDialog(options: DialogOptions) {
  useDialogStore.getState().show(options)
}

/** Hôte des `showDialog` : un dialog à la fois, le suivant remplace le précédent. */
export function DialogHost() {
  const current = useDialogStore((state) => state.current)
  const open = useDialogStore((state) => state.open)
  const close = useDialogStore((state) => state.close)
  const chosen = useRef(false)
  if (!current) return null
  const { key, ...options } = current
  return (
    <Dialog
      key={key}
      {...options}
      actions={current.actions.map((action) => ({
        ...action,
        onPress: () => {
          chosen.current = true
          try {
            const result = action.onPress?.()
            if (result instanceof Promise)
              return result.catch((error: unknown) => {
                chosen.current = false
                throw error
              })
            return result
          } catch (error) {
            chosen.current = false
            throw error
          }
        },
      }))}
      open={open}
      onClose={() => {
        close(key)
        // Le choix est marqué avant l’action ; les fermetures sans choix restent distinguées.
        queueMicrotask(() => {
          if (!chosen.current) options.onClose?.()
          chosen.current = false
        })
      }}
    />
  )
}
