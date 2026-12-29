import {
  staffMediaDate,
  staffMediaFileName,
  staffMediaOriginLabel,
  staffMediaSize,
  useDeleteStaffMedia,
  useStaffMediaObjectScreen,
  type StaffMediaUploader,
} from '@joutio/client/moderation'
import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { Avatar, Button, EmptyState, ListGroup, ListRow, Screen, SectionHeader, showDialog, Skeleton, tokens, TrashIcon, useTheme, UserIcon, WarningCircleIcon } from '@/design-system'
import { errorText, toastError } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'

function Uploader({ playerId, player, last }: StaffMediaUploader & { last: boolean }) {
  const t = useT()
  if (!player) return <ListRow icon={UserIcon} label={t('moderation.reporterDeleted')} control="none" last={last} />
  return (
    <ListRow
      leading={<Avatar name={player.pseudonym} src={playerAvatar(player)} size="sm" />}
      label={player.pseudonym}
      onPress={() => router.push({ pathname: '/moderation/players/[userId]', params: { userId: playerId } })}
      last={last}
    />
  )
}

/** Une image stockée (`moderation.md` § 7) : entière, puis ce qu'on en sait et qui l'a envoyée ; la supprimer en barre basse. */
export function ModerationMediaObjectScreen() {
  const t = useT()
  const language = useLanguage()
  const { colors, radius } = useTheme()
  const { key } = useLocalSearchParams<{ key: string }>()
  const read = useStaffMediaObjectScreen(key)
  const remove = useDeleteStaffMedia(key)
  const image = read.data

  // La suppression quitte l'écran : le dialogue la porte. Refusée parce que l'image s'affiche, un second accord est demandé.
  const erase = (force: boolean, shown: number): Promise<void> =>
    remove({ force }).then(
      (result) => (result === 'referenced' ? confirmShown(shown) : router.back()),
      (error: unknown) => {
        toastError(error)
        throw error
      },
    )
  const cancel = { label: t('topic.cancel'), variant: 'plain' } as const
  const confirmShown = (shown: number) =>
    showDialog({
      title: t('moderation.mediaDeleteShownTitle'),
      message: shown > 1 ? t('moderation.mediaDeleteShownMany', { count: shown }) : t('moderation.mediaDeleteShownOne'),
      tone: 'danger',
      icon: WarningCircleIcon,
      actions: [{ label: t('moderation.mediaDeleteAnyway'), tone: 'destructive', onPress: () => erase(true, shown) }, cancel],
    })
  const confirm = (shown: number) =>
    showDialog({
      title: t('moderation.mediaDeleteTitle'),
      message: t('moderation.mediaDeleteText'),
      tone: 'danger',
      icon: TrashIcon,
      actions: [{ label: t('moderation.mediaDelete'), tone: 'destructive', onPress: () => erase(false, shown) }, cancel],
    })
  const section = { gap: tokens.space[4] }

  const content = () => {
    // L'image lue reste à l'écran : sa suppression la fait relire avant le retour.
    if (read.isError && !image)
      return (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('moderation.mediaFileError')}
          description={errorText(read.error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={read.isRefetching} onPress={() => void read.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      )
    if (!image)
      return (
        <View accessible accessibilityLabel={t('common.loading')} style={section}>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} shape="row" />
          ))}
        </View>
      )
    return (
      <>
        <Image
          source={image.url}
          accessibilityLabel={staffMediaFileName(image)}
          contentFit="contain"
          style={{ width: '100%', height: 280, borderRadius: radius.lg, backgroundColor: colors.surface }}
        />
        <View style={section}>
          <SectionHeader title={t('moderation.mediaFile')} />
          <ListGroup surface="surface">
            <ListRow label={t('moderation.mediaName')} sub={staffMediaFileName(image)} control="none" truncate />
            <ListRow label={t('moderation.mediaOrigin')} control="value" value={staffMediaOriginLabel(image, t)} />
            <ListRow label={t('moderation.mediaSize')} control="value" value={staffMediaSize(image.sizeBytes, t, language)} />
            <ListRow label={t('moderation.mediaAdded')} control="value" value={staffMediaDate(image, language)} />
            <ListRow label={t('moderation.mediaViews')} control="value" value={String(image.shown)} last />
          </ListGroup>
        </View>
        {image.uploaders.length > 0 && (
          <View style={section}>
            <SectionHeader title={t('moderation.mediaSentBy')} />
            <ListGroup surface="surface">
              {image.uploaders.map((uploader, index) => (
                <Uploader key={uploader.playerId} {...uploader} last={index === image.uploaders.length - 1} />
              ))}
            </ListGroup>
          </View>
        )}
      </>
    )
  }

  return (
    <Screen
      title={t('moderation.image')}
      back={t('moderation.media')}
      onBack={() => router.back()}
      bottomBar={
        image ? (
          <View style={{ paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}>
            <Button full size="L" variant="tinted" tone="destructive" icon={TrashIcon} onPress={() => confirm(image.shown)}>
              {t('moderation.mediaDelete')}
            </Button>
          </View>
        ) : undefined
      }
      contentStyle={{ flexGrow: 1, gap: tokens.space[7], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {content()}
    </Screen>
  )
}
