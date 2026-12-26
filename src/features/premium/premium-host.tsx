import { View } from 'react-native'
import {
  Button,
  ChartLineUpIcon,
  CheckIcon,
  CrownSimpleIcon,
  LightningIcon,
  ListGroup,
  ListRow,
  MobileSheet,
  PencilSimpleIcon,
  ProhibitIcon,
  Text,
  tokens,
  useDeviceSettings,
  UserCircleIcon,
  useTheme,
  type Icon,
} from '@/design-system'
import { t, useT, type MessageKey } from '@/lib/i18n'
import { usePremiumSheet, type PremiumContext } from './premium-store'

/** Avantages sans chiffres (`premium.md` § 1) : seule l'accroche est chiffrée, par le refus qui l'ouvre. */
const PERKS: { icon: Icon; label: MessageKey }[] = [
  { icon: ProhibitIcon, label: 'premium.perkAds' },
  { icon: LightningIcon, label: 'premium.perkLimits' },
  { icon: ChartLineUpIcon, label: 'premium.perkStats' },
  { icon: UserCircleIcon, label: 'premium.perkAvatars' },
  { icon: PencilSimpleIcon, label: 'premium.perkCreation' },
]

/** L'accroche : l'offre, ou le plafond atteint chiffré par le refus (le plafond du joueur, celui de Premium). */
function pitchOf(context: PremiumContext): string {
  if (context === 'offer') return t('premium.soonPitch')
  if (context === 'team') return t('premium.limitTeam')
  const { limit, premiumLimit: premium } = context
  switch (context.reason) {
    case 'quota':
      return t('premium.quotaReason', { limit, premium })
    case 'drafts':
      return t('premium.limitDrafts', { limit, premium })
    case 'topics':
      return t('premium.limitTopics', { premium })
    case 'questions':
      return t('premium.limitQuestions', { limit, premium })
    case 'frozen':
      return t('premium.limitFrozen', { premium })
    case 'team':
      return t('premium.limitTeam')
  }
}

/**
 * Feuille Premium (`premium.md`), état **Bientôt** : l'offre n'est pas ouverte (achat StoreKit / Play Billing à venir),
 * ni prix ni essai ; « Rejoindre la liste », puis « Tu es sur la liste ». Rendue une fois, dans le layout `(app)`.
 */
export function PremiumHost() {
  const t = useT()
  const { colors, radius } = useTheme()
  const open = usePremiumSheet((state) => state.open)
  const context = usePremiumSheet((state) => state.context)
  const hide = usePremiumSheet((state) => state.hide)
  const joined = useDeviceSettings((state) => state.premiumWaitlist)
  const set = useDeviceSettings((state) => state.set)
  return (
    <MobileSheet
      open={open}
      onClose={hide}
      title={t('pending.premium')}
      tall
      footer={
        <View style={{ gap: tokens.space[3] }}>
          <Button
            full
            icon={joined ? CheckIcon : undefined}
            variant={joined ? 'gray' : 'filled'}
            tone={joined ? 'neutral' : 'accent'}
            disabled={joined}
            onPress={() => set({ premiumWaitlist: true })}
          >
            {joined ? t('premium.joined') : t('premium.join')}
          </Button>
          <Text variant="caption" color="muted" align="center">
            {t('premium.waitlistText')}
          </Text>
        </View>
      }
    >
      <View style={{ gap: tokens.space[5] }}>
        {/* La marge contient les coins de la pastille inclinée, sinon rognés en haut du défilement. */}
        <View style={{ alignItems: 'center', gap: tokens.space[3], paddingTop: tokens.space[1] }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: radius.lg,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.accent,
              transform: [{ rotate: '-6deg' }],
            }}
          >
            <CrownSimpleIcon size={32} weight="fill" color={colors.onAccent} />
          </View>
          <Text variant="title2" align="center" accessibilityRole="header">
            {t('premium.headline')}
          </Text>
          <Text variant="callout" color="muted" align="center">
            {pitchOf(context)}
          </Text>
        </View>
        <ListGroup>
          {PERKS.map((perk, index) => (
            <ListRow key={perk.label} icon={perk.icon} label={t(perk.label)} control="none" last={index === PERKS.length - 1} />
          ))}
        </ListGroup>
      </View>
    </MobileSheet>
  )
}
