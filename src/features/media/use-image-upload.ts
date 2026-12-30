import { useState } from 'react'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { pickImage, uploadImage } from './media-service'

/** Choix d'une image envoyée au serveur, pour un formulaire : `onUploaded` reçoit son adresse. `crop: false` garde l'image entière. */
export function useImageUpload(onUploaded: (url: string) => void, aspect: [number, number], options?: { crop?: boolean }) {
  const t = useT()
  // Avancement de l'envoi (0 à 100) ; `undefined` hors envoi.
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const uploading = progress !== undefined
  const pick = async () => {
    const asset = await pickImage(aspect, options)
    if (!asset) return
    setProgress(0)
    try {
      onUploaded((await uploadImage(asset, setProgress)).url)
    } catch (error) {
      toastError(error, t('settings.imageError'))
    } finally {
      setProgress(undefined)
    }
  }
  return {
    uploading,
    progress,
    /** Consigne de l'`ImagePicker` pendant l'envoi : « Envoi de l'image · 42 % ». */
    progressHint: uploading ? t('media.uploadingPercent', { percent: progress }) : undefined,
    pick: () => void pick(),
  }
}
