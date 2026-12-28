import { CrownSimpleIcon, ImageIcon, ListGroup, ListRow, PencilSimpleIcon, SquaresFourIcon, StickerIcon, TextAlignLeftIcon } from '@/design-system'
import { useT } from '@/lib/i18n'

/** La section Sujet de « Mon sujet », enregistré ou non. Gelé (`editable` à faux), les lignes restent sans s'ouvrir. */
export function TopicRows({
  editable,
  onName,
  onDescription,
  onUniverse,
  onImage,
  onPictogram,
  onTitles,
}: {
  editable: boolean
  onName: () => void
  onDescription: () => void
  onUniverse: () => void
  onImage: () => void
  onPictogram: () => void
  onTitles: () => void
}) {
  const t = useT()
  const rows = [
    { icon: PencilSimpleIcon, label: t('workshop.name'), open: onName },
    { icon: TextAlignLeftIcon, label: t('workshop.description'), open: onDescription },
    { icon: SquaresFourIcon, label: t('topics.universes'), open: onUniverse },
    { icon: ImageIcon, label: t('workshop.thumbnail'), open: onImage },
    { icon: StickerIcon, label: t('workshop.pictogram'), open: onPictogram },
    { icon: CrownSimpleIcon, label: t('workshop.titles'), open: onTitles },
  ]
  return (
    <ListGroup surface="surface">
      {rows.map(({ icon, label, open }, index) => (
        <ListRow
          key={label}
          icon={icon}
          label={label}
          control={editable ? 'chevron' : 'none'}
          disabled={!editable}
          onPress={editable ? open : undefined}
          last={index === rows.length - 1}
        />
      ))}
    </ListGroup>
  )
}
