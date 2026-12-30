import { zodResolver } from '@hookform/resolvers/zod'
import {
  MAX_BIO,
  MAX_PSEUDONYM,
  profileSchema,
  useClearBanner,
  useClearBio,
  useClearCountry,
  useProfileEditScreen,
  useUpdateBanner,
  useUpdateBio,
  useUpdateCountry,
  useUpdatePseudonym,
  useWearAvatar,
} from '@joutio/client/player'
import { countryFlag, countryName } from '@joutio/client/core/geo'
import { useSessionScreen } from '@joutio/client/account'
import { useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm, useFormState, useWatch } from 'react-hook-form'
import { View } from 'react-native'
import { z } from 'zod'
import {
  Button,
  FieldRow,
  ImageIcon,
  ListGroup,
  ListRow,
  FormScreen,
  ProfileCover,
  ProgressBar,
  showDialog,
  toast,
  Text,
  tokens,
  TrashIcon,
  useTheme,
  WarningIcon,
} from '@/design-system'
import { useAvatarDraft } from '@/features/avatar'
import { BASE_AVATAR } from '@/features/avatar/lib/avatar-preview'
import { pickImage, uploadImage } from '@/features/media/media-service'
import { CountryPicker } from '@/features/settings/components/country-picker'
import { pseudonymError, pseudonymHint } from '@/features/settings/lib/pseudonym-messages'
import { profileSaveError, usePseudonymCheck } from '../hooks/use-profile'
import { playerAvatar } from '@/shared/utils/avatar'
import { currentLanguage, useT } from '@/lib/i18n'
import { toastError } from '@/lib/errors'

/** Ratio de la bannière du profil (lab : 320 de haut sur la largeur du téléphone). */
const BANNER_ASPECT: [number, number] = [5, 4]

/**
 * Profil et bannière : la bannière est une URL déjà envoyée, sans règle de saisie. Les règles du pseudonyme sont
 * appliquées par `usePseudonymCheck`, seulement s'il a changé : un pseudonyme antérieur aux règles reste enregistrable
 * avec le reste du profil.
 */
const schema = profileSchema.extend({ pseudonym: z.string().trim(), bannerUrl: z.string().nullable() })

/**
 * Éditer le profil (`design/specs/screens/editer-profil.md`) : page ouverte par le joueur en tête des Réglages ou
 * par le bouton du Profil. L'en-tête montre le profil tel qu'il sera ; pseudonyme vérifié en direct, bio et pays dans une carte,
 * partis des valeurs de `ProfileEditScreen`. Un seul « Enregistrer » : une action par champ modifié, avatar compris (un champ vidé
 * s'efface), la page se ferme quand toutes ont réussi. Quitter avec des modifications demande confirmation. La date de naissance est dans
 * Réglages › Compte.
 */
export function EditProfileScreen() {
  const t = useT()
  const { colors, radius } = useTheme()
  const navigation = useNavigation()
  const me = useProfileEditScreen().data
  const { from } = useLocalSearchParams<{ from?: string }>()
  const player = useSessionScreen().data?.player
  // Choix validé dans Mon avatar, enregistré avec le reste.
  const { picked } = useAvatarDraft()
  const worn = me?.avatar ?? BASE_AVATAR
  const avatar = picked ?? worn
  const initial = useMemo(
    () => ({ pseudonym: me?.pseudonym ?? '', bio: me?.bio ?? '', country: me?.country ?? null, bannerUrl: me?.bannerUrl ?? null }),
    [me?.pseudonym, me?.bio, me?.country, me?.bannerUrl],
  )
  const form = useForm({ resolver: zodResolver(schema), mode: 'onChange', defaultValues: initial })
  // Lu à chaque rendu, avant tout court-circuit : react-hook-form ne suit `isValid` qu'une fois lu.
  const { isValid } = useFormState({ control: form.control })
  // Profil arrivé après l'ouverture : le brouillon part des valeurs enregistrées.
  const loaded = me !== undefined
  const seeded = useRef(false)
  useEffect(() => {
    // Une seule fois, à l'arrivée du profil : un profil poussé ensuite n'écrase pas le brouillon.
    if (!loaded || seeded.current) return
    seeded.current = true
    form.reset(initial)
  }, [loaded, form, initial])
  const [pseudonym, bio, country, bannerUrl] = useWatch({ control: form.control, name: ['pseudonym', 'bio', 'country', 'bannerUrl'] })
  const draft = { pseudonym, bio, country, bannerUrl }
  const setCountry = (value: string | null) => form.setValue('country', value, { shouldValidate: true })
  const setBanner = (value: string | null) => form.setValue('bannerUrl', value, { shouldValidate: true })
  const [countryOpen, setCountryOpen] = useState(false)
  // Avancement de l'envoi d'image (0 à 100) ; `undefined` hors envoi.
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const uploading = progress !== undefined
  const [saving, setSaving] = useState(false)
  const savePseudonym = useUpdatePseudonym()
  const saveBio = useUpdateBio()
  const clearBio = useClearBio()
  const saveCountry = useUpdateCountry()
  const clearCountry = useClearCountry()
  const saveBanner = useUpdateBanner()
  const clearBanner = useClearBanner()
  const saveAvatar = useWearAvatar()
  const check = usePseudonymCheck(draft.pseudonym, me?.pseudonym)
  const changed = {
    pseudonym: draft.pseudonym.trim() !== initial.pseudonym,
    bio: draft.bio.trim() !== initial.bio,
    country: draft.country !== initial.country,
    bannerUrl: draft.bannerUrl !== initial.bannerUrl,
    avatar: JSON.stringify(avatar) !== JSON.stringify(worn),
  }
  const dirty = Object.values(changed).some(Boolean)
  const pseudonymOk = !changed.pseudonym || check.state === 'available'

  // Retour système, geste ou Annuler avec des modifications : confirmation. « Abandonner » lève d'abord la protection,
  // puis rejoue le retour au rendu suivant : rejoué tout de suite, il était de nouveau intercepté et la feuille
  // revenait (2026-11-14).
  const [discarding, setDiscarding] = useState<Parameters<typeof navigation.dispatch>[0] | null>(null)
  useEffect(() => {
    if (discarding) navigation.dispatch(discarding)
  }, [discarding, navigation])
  usePreventRemove(dirty && !saving && !discarding, ({ data }) =>
    showDialog({
      icon: WarningIcon,
      title: t('editProfile.discardTitle'),
      message: t('editProfile.discardText'),
      actions: [
        { label: t('duel.abandon'), variant: 'tinted', tone: 'destructive', onPress: () => setDiscarding(data.action) },
        { label: t('editProfile.keepEditing'), variant: 'plain', tone: 'neutral' },
      ],
    }),
  )

  const picking = useRef(false)
  const pickBanner = async () => {
    if (uploading || picking.current) return
    picking.current = true
    try {
      const asset = await pickImage(BANNER_ASPECT)
      if (!asset) return
      setProgress(0)
      const media = await uploadImage(asset, setProgress)
      setBanner(media.url)
    } catch (error) {
      toastError(error, t('settings.imageError'))
    } finally {
      picking.current = false
      setProgress(undefined)
    }
  }

  const save = form.handleSubmit(async (values) => {
    setSaving(true)
    try {
      // Une action par champ changé, envoyées ensemble ; un champ vidé s'efface (`DELETE`).
      const commands: Promise<unknown>[] = []
      if (changed.pseudonym) commands.push(savePseudonym.mutateAsync({ body: { pseudonym: values.pseudonym } }))
      if (changed.bio) commands.push(values.bio ? saveBio.mutateAsync({ body: { bio: values.bio } }) : clearBio.mutateAsync(undefined))
      if (changed.country) commands.push(values.country ? saveCountry.mutateAsync({ body: { country: values.country } }) : clearCountry.mutateAsync(undefined))
      if (changed.bannerUrl)
        commands.push(values.bannerUrl ? saveBanner.mutateAsync({ body: { bannerUrl: values.bannerUrl } }) : clearBanner.mutateAsync(undefined))
      if (changed.avatar) commands.push(saveAvatar.mutateAsync({ body: avatar }))
      await Promise.all(commands)
      toast.success(t('editProfile.saved'))
      router.back()
    } catch (error) {
      // La page reste ouverte avec le brouillon.
      profileSaveError(error)
      setSaving(false)
    }
  })

  return (
    <FormScreen
      title={t('profile.edit')}
      back={t(from === 'settings' ? 'profile.settings' : 'nav.profile')}
      onBack={() => router.back()}
      fieldToolbar
      footer={
        <Button full size="L" loading={saving} disabled={!dirty || !pseudonymOk || !isValid || uploading || saving} onPress={() => void save()}>
          {t('settings.save')}
        </Button>
      }
      overlay={<CountryPicker open={countryOpen} onClose={() => setCountryOpen(false)} value={draft.country} onChange={setCountry} />}
    >
      {/* D'un bord à l'autre, comme sur le Profil. */}
      <View style={{ marginHorizontal: -tokens.space[5] }}>
        <ProfileCover
          name={draft.pseudonym || t('mobile.authoring.me')}
          src={player ? playerAvatar({ ...player, avatar }) : undefined}
          banner={draft.bannerUrl ?? undefined}
          busy={uploading}
          onAvatar={() => router.push('/edit-profile/avatar')}
          onBanner={() => void pickBanner()}
          menu={[
            { label: t('editProfile.changeBanner'), icon: ImageIcon, onPress: () => void pickBanner() },
            { label: t('editProfile.removeBanner'), icon: TrashIcon, destructive: true, onPress: () => setBanner(null) },
          ]}
        />
        {uploading && (
          <View
            style={{
              position: 'absolute',
              top: tokens.space[3],
              left: tokens.space[3],
              right: tokens.space[3],
              gap: tokens.space[2],
              paddingHorizontal: tokens.space[4],
              paddingVertical: tokens.space[3],
              borderRadius: radius.sm,
              backgroundColor: colors.surface,
            }}
          >
            <Text variant="caption">{t('media.uploadingPercent', { percent: progress })}</Text>
            <ProgressBar value={progress} accessibilityLabel={t('media.uploadingPercent', { percent: progress })} />
          </View>
        )}
      </View>
      <ListGroup surface="surface">
        <Controller
          control={form.control}
          name="pseudonym"
          render={({ field }) => (
            <FieldRow
              label={t('settings.pseudonym')}
              value={field.value}
              maxLength={MAX_PSEUDONYM}
              counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_PSEUDONYM })}
              hint={check.state === 'unchanged' ? t('settings.pseudonymHint') : pseudonymHint(check)}
              error={pseudonymError(check)}
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={field.onChange}
            />
          )}
        />
        <Controller
          control={form.control}
          name="bio"
          render={({ field }) => (
            <FieldRow
              label={t('settings.bio')}
              placeholder={t('settings.bioPlaceholder')}
              multiline
              value={field.value}
              maxLength={MAX_BIO}
              counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_BIO })}
              onChangeText={field.onChange}
            />
          )}
        />
        <ListRow
          label={t('settings.country')}
          value={draft.country ? `${countryFlag(draft.country)} ${countryName(draft.country, currentLanguage())}` : t('country.hidden')}
          control="chevron"
          onPress={() => setCountryOpen(true)}
          last
        />
      </ListGroup>
    </FormScreen>
  )
}
