import { Image } from 'expo-image'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Avatar, AVATAR_SIZES } from '../atoms/avatar'
import { CameraIcon } from '../icons'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { Menu, type MenuItem } from './menu'
import { useT } from '@/lib/i18n'

export interface ProfileCoverProps {
  name: string
  /** Avatar. */
  src?: string
  banner?: string
  /** Envoi en cours : la bannière ne se touche plus. */
  busy?: boolean
  onAvatar: () => void
  /** Sans bannière : en choisir une. Avec, `menu` s'ouvre sous sa pastille. */
  onBanner: () => void
  menu: MenuItem[]
}

const BANNER = 160
const RING = 4

/** En-tête d'Éditer le profil : la bannière et l'avatar centré à cheval dessus, comme sur le Profil. Chacun se touche en entier. */
export function ProfileCover({ name, src, banner, busy = false, onAvatar, onBanner, menu }: ProfileCoverProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const { width } = useWindowDimensions()
  const avatar = AVATAR_SIZES.xxl
  return (
    <View style={{ height: BANNER + avatar / 2 }}>
      <View style={{ height: BANNER, backgroundColor: colors.raised }}>
        {banner && <Image source={banner} contentFit="cover" style={StyleSheet.absoluteFill} />}
      </View>
      <View style={{ position: 'absolute', top: tokens.space[4], right: tokens.space[4] }}>
        <Menu items={menu}>
          {(open) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(banner ? 'editProfile.changeBanner' : 'editProfile.addBanner')}
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              onPress={banner ? open : onBanner}
              // Toute la bannière est la cible ; le menu, lui, s'ancre à la pastille.
              hitSlop={{ top: tokens.space[4], right: tokens.space[4], left: width - 44 - tokens.space[4], bottom: BANNER - 44 - tokens.space[4] }}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radius.full,
                backgroundColor: colors.mediaScrim,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <CameraIcon size={22} color={colors.onMedia} />
            </Pressable>
          )}
        </Menu>
      </View>
      {/* La taille du Profil, à moitié sur la bannière ; le filet le détache de l'image. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('editProfile.editAvatar')}
        onPress={onAvatar}
        style={({ pressed }) => ({
          position: 'absolute',
          bottom: -RING,
          alignSelf: 'center',
          padding: RING,
          borderRadius: radius.full,
          backgroundColor: colors.bg,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Avatar name={name} src={src} size="xxl" decorative />
        <View
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: 36,
            height: 36,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.full,
            backgroundColor: colors.raised,
            borderWidth: 2,
            borderColor: colors.bg,
          }}
        >
          <CameraIcon size={18} color={colors.text} />
        </View>
      </Pressable>
    </View>
  )
}
