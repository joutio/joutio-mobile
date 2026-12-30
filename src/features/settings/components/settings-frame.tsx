import { router } from '@/shared/navigation/router'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { ListGroup, Screen, SectionHeader, tokens, type LoadMoreOptions } from '@/design-system'
import { useT } from '@/lib/i18n'

export type SettingsPage = 'account' | 'privacy' | 'notifications' | 'game' | 'help'

export const openSettingsPage = (page: SettingsPage) => router.push({ pathname: '/profile/settings/[page]', params: { page } })

/**
 * Cadre d'une page des Réglages : retour « Profil » à la racine, « Réglages » dans une catégorie, `back`
 * dans une page poussée depuis une catégorie.
 */
export function SettingsFrame({
  title,
  root = false,
  back: backLabel,
  overlay,
  loadMore,
  children,
}: {
  title: string
  root?: boolean
  /** Libellé du retour d'une page poussée depuis une catégorie (« Confidentialité et sécurité »). */
  back?: string
  overlay?: ReactNode
  /** Suite d'une liste paginée, chargée en bas de page (`DragToLoadMore`). */
  loadMore?: LoadMoreOptions
  children: ReactNode
}) {
  const t = useT()
  const back = backLabel ?? t(root ? 'nav.profile' : 'profile.settings')
  return (
    <Screen
      title={title}
      back={back}
      onBack={() => router.back()}
      overlay={overlay}
      loadMore={loadMore}
      contentStyle={{ flexGrow: 1, gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {children}
    </Screen>
  )
}

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={{ gap: tokens.space[3] }}>
      {title && <SectionHeader title={title} />}
      <ListGroup surface="surface">{children}</ListGroup>
    </View>
  )
}
