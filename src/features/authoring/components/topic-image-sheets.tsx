import { useState } from 'react'
import { ImagePicker, MobileSheet, toast } from '@/design-system'
import { pickImage, uploadImage } from '@/features/media/media-service'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'

/** Vignette d'un sujet : paysage, comme `TopicCard`. */
const THUMBNAIL_ASPECT: [number, number] = [16, 9]

/**
 * Les feuilles Vignette et Pictogramme d'un sujet : l'image s'applique dès l'envoi, la corbeille la retire (`null`).
 * Le pictogramme est un PNG carré (transparence conservée) ; les SVG sont réservés au seed.
 */
export function TopicImageSheets({
  open,
  onClose,
  bannerUrl,
  pictogramUrl,
  bannerPending = false,
  pictogramPending = false,
  onBanner,
  onPictogram,
}: {
  open: 'image' | 'pictogram' | undefined
  onClose: () => void
  bannerUrl: string | undefined
  pictogramUrl: string | undefined
  bannerPending?: boolean
  pictogramPending?: boolean
  onBanner: (url: string | null) => void
  onPictogram: (url: string | null) => void
}) {
  const t = useT()
  // Avancement de l'envoi d'image (0 à 100) ; `undefined` hors envoi.
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const uploading = progress !== undefined

  const uploadThen = async (asset: Parameters<typeof uploadImage>[0], onUploaded: (url: string) => void, failure: (error: unknown) => void) => {
    setProgress(0)
    try {
      const media = await uploadImage(asset, setProgress)
      onUploaded(media.url)
    } catch (error) {
      failure(error)
    } finally {
      setProgress(undefined)
    }
  }

  const pickThumbnail = async () => {
    const asset = await pickImage(THUMBNAIL_ASPECT)
    if (!asset) return
    await uploadThen(asset, onBanner, (error) => toastError(error, t('mobile.authoring.thumbnailUploadFailed')))
  }

  const pickPictogram = async () => {
    const asset = await pickImage([1, 1], { crop: false })
    if (!asset) return
    if (asset.mimeType && asset.mimeType !== 'image/png') {
      toast.error(t('mobile.authoring.pictogramPng'), { description: t('mobile.authoring.pictogramSquare') })
      return
    }
    await uploadThen(asset, onPictogram, (error) => toastError(error, t('mobile.authoring.pictogramUploadFailed')))
  }

  return (
    <>
      <MobileSheet open={open === 'image'} onClose={onClose} title={t('workshop.thumbnail')} subtitle={t('workshop.optional')}>
        <ImagePicker
          image={bannerUrl}
          hint={uploading ? t('media.uploadingPercent', { percent: progress }) : t('settings.bannerHint')}
          progress={progress}
          busy={bannerPending}
          onPick={() => void pickThumbnail()}
          onRemove={() => onBanner(null)}
        />
      </MobileSheet>
      <MobileSheet open={open === 'pictogram'} onClose={onClose} title={t('workshop.pictogram')} subtitle={t('workshop.pictogramSub')}>
        <ImagePicker
          image={pictogramUrl}
          hint={uploading ? t('media.uploadingPercent', { percent: progress }) : t('workshop.pictogramHint')}
          progress={progress}
          busy={pictogramPending}
          onPick={() => void pickPictogram()}
          onRemove={() => onPictogram(null)}
        />
      </MobileSheet>
    </>
  )
}
