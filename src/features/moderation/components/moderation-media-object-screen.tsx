import {
  staffMediaDate,
  staffMediaDeletion,
  staffMediaFileName,
  staffMediaPlace,
  staffMediaSize,
  staffMediaTrace,
  staffMediaUnused,
  useDeleteStaffMedia,
  useStaffMediaObjectScreen,
  type StaffMediaPlace,
  type StaffMediaUploader,
} from '@joutio/client/moderation'
import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import {
  Avatar,
  Button,
  EmptyState,
  ListGroup,
  ListRow,
  Screen,
  SectionHeader,
  showDialog,
  Skeleton,
  tokens,
  TrashIcon,
  UserIcon,
  WarningCircleIcon,
} from '@/design-system'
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

/** Un endroit où l'image s'affiche : il ouvre le dossier du joueur, ou le sujet. */
function Place({ last, ...place }: StaffMediaPlace & { last: boolean }) {
  const t = useT()
  const { name, detail } = staffMediaPlace(place, t)
  const { player, topic } = place
  const open = player
    ? () => router.push({ pathname: '/moderation/players/[userId]', params: { userId: player.playerId } })
    : topic
      ? () => router.push({ pathname: '/workshop/[id]', params: { id: topic.topicId } })
      : undefined
  return <ListRow label={name} sub={detail} control={open ? 'chevron' : 'none'} onPress={open} last={last} />
}

/** Une image stockée (`moderation.md` § 7) : entière, puis où elle est utilisée, qui l'a envoyée et son fichier ; la supprimer en barre basse. */
export function ModerationMediaObjectScreen() {
  const t = useT()
  const language = useLanguage()
  const { width, height } = useWindowDimensions()
  const [ratio, setRatio] = useState<number>()
  const { key } = useLocalSearchParams<{ key: string }>()
  const read = useStaffMediaObjectScreen(key)
  const remove = useDeleteStaffMedia(key)
  const image = read.data

  // La suppression quitte l'écran : le dialogue la porte. Il dit d'emblée ce qu'elle casse ; le serveur ne redemande un accord
  // que si l'image a été utilisée entre-temps.
  const confirm = (used: number) => {
    const { title, message, confirm: label } = staffMediaDeletion(used, image?.traces ?? [], t)
    const erase = (): Promise<void> =>
      remove({ force: used > 0 }).then(
        (result) => (result === 'referenced' ? confirm(1) : router.back()),
        (error: unknown) => {
          toastError(error)
          throw error
        },
      )
    showDialog({
      title,
      message,
      tone: 'danger',
      icon: TrashIcon,
      actions: [
        { label, tone: 'destructive', onPress: erase },
        { label: t('topic.cancel'), variant: 'plain' },
      ],
    })
  }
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
        {/* L'image entière, d'un bord à l'autre : jamais recadrée, c'est elle qu'on modère. */}
        <Image
          source={image.url}
          accessibilityLabel={staffMediaFileName(image)}
          contentFit="contain"
          onLoad={({ source }) => setRatio(source.width / source.height)}
          style={{ marginHorizontal: -tokens.space[5], height: Math.min(Math.max(width / (ratio ?? 1.6), 160), height * 0.4) }}
        />
        <View style={section}>
          <SectionHeader title={t('moderation.mediaUsedIn')} />
          <ListGroup surface="surface">
            {image.places.map((place, index) => (
              <Place
                key={`${place.use}-${place.player?.playerId ?? place.topic?.topicId}`}
                {...place}
                last={index === image.places.length + image.traces.length - 1}
              />
            ))}
            {image.traces.map((trace, index) => {
              const { name, detail } = staffMediaTrace(trace, t)
              return <ListRow key={trace} label={name} sub={detail} control="none" last={index === image.traces.length - 1} />
            })}
            {staffMediaUnused(image) && <ListRow label={t('moderation.mediaNotUsed')} control="none" last />}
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
        <View style={section}>
          <SectionHeader title={t('moderation.mediaFile')} />
          <ListGroup surface="surface">
            <ListRow label={t('moderation.mediaAdded')} control="value" value={staffMediaDate(image, language)} />
            <ListRow label={t('moderation.mediaSize')} control="value" value={staffMediaSize(image.sizeBytes, t, language)} />
            {image.origin === 'SEED' && <ListRow label={t('moderation.mediaAddedBy')} control="value" value={t('moderation.mediaJoutio')} />}
            <ListRow label={t('moderation.mediaName')} sub={staffMediaFileName(image)} control="none" truncate last />
          </ListGroup>
        </View>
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
            <Button full size="L" variant="tinted" tone="destructive" icon={TrashIcon} onPress={() => confirm(image.places.length)}>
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
