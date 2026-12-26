import PagerView, { type PagerViewRef } from '@expo/ui/community/pager-view'
import { useScreenTopInset } from '../mobile/top-banner'
import { useRef, type ReactNode } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ShareNetworkIcon } from '../icons'
import { Button } from '../primitives/button'
import { TOP_BAR_HEIGHT } from '../mobile/mobile-top-bar'
import { IconButton } from '../primitives/icon-button'
import { PageDots, usePagerPosition } from '../primitives/page-dots'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { UnlockActiveContext } from './unlock-content'
import { useT } from '@/lib/i18n'

export interface UnlockSequenceProps {
  /** Un déblocage par page : `RankPromotion`, `TitleUnlock` ou `BadgeUnlock`. */
  pages: readonly ReactNode[]
  /** Page affichée. */
  step: number
  /** Page choisie au balayage ou par « Continuer ». */
  onStepChange: (step: number) => void
  /** « Tout passer », ou « Voir le résultat » sur la dernière page. */
  onDone: () => void
  /** Partage du déblocage affiché. */
  onShare?: () => void
}

/** Plein écran de la séquence de déblocages après un duel : une page par déblocage, balayables. */
export function UnlockSequence({ pages, step, onStepChange, onDone, onShare }: UnlockSequenceProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const insets = useSafeAreaInsets()
  const screenTop = useScreenTopInset()
  const pager = useRef<PagerViewRef>(null)
  const { position, onPageScroll } = usePagerPosition(step)
  const steps = pages.length
  const last = step >= steps - 1
  const next = () => {
    if (last) return onDone()
    pager.current?.setPage(step + 1)
    onStepChange(step + 1)
  }
  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: colors.bg, paddingTop: screenTop }}>
      <View style={{ height: TOP_BAR_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingLeft: tokens.space[5], paddingRight: tokens.space[3] }}>
        <View style={{ flex: 1 }} />
        <PageDots count={steps} index={step} position={position} />
        <View style={{ flex: 1, alignItems: 'flex-end' }}>
          {!last && (
            <Button variant="plain" tone="neutral" size="M" onPress={onDone}>
              {t('ds.skipAll')}
            </Button>
          )}
        </View>
      </View>
      {/* Balayage horizontal entre les déblocages (pager natif) ; chacun tient entre les deux barres, sans défiler
          (2026-11-16) : son héros se comprime sur un écran court. */}
      <PagerView
        ref={pager}
        style={{ flex: 1 }}
        initialPage={step}
        onPageScroll={onPageScroll}
        onPageSelected={(event) => onStepChange(event.nativeEvent.position)}
      >
        {pages.map((page, index) => (
          <View key={index} style={{ flex: 1, overflow: 'hidden' }}>
            <UnlockActiveContext.Provider value={index === step}>{page}</UnlockActiveContext.Provider>
          </View>
        ))}
      </PagerView>
      <View
        style={{
          flexDirection: 'row',
          gap: tokens.space[3],
          paddingHorizontal: tokens.space[6],
          paddingTop: tokens.space[4],
          paddingBottom: insets.bottom + tokens.space[7],
        }}
      >
        <IconButton
          icon={ShareNetworkIcon}
          label={t('profile.share')}
          variant="gray"
          size="L"
          onPress={onShare}
          style={{ width: 52, borderRadius: radius.sm }}
        />
        <View style={{ flex: 1 }}>
          <Button full onPress={next}>
            {last ? t('ds.seeResult') : t('common.continue')}
          </Button>
        </View>
      </View>
    </View>
  )
}
