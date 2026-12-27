import { Image } from 'expo-image'
import FacebookMark from '../../../assets/brand/provider/facebook.svg'
import { tokens } from '../tokens.generated'
import { Button, type ButtonIcon, type ButtonProps } from './button'
import { t } from '@/lib/i18n'

/** Logos officiels en couleurs (`npm run assets:sync`) : ni recolorés ni redessinés. */
const GoogleMark: ButtonIcon = ({ size }) => (
  <Image source={require('../../../assets/brand/provider/google.png')} contentFit="contain" style={{ width: size, height: size }} />
)
const FacebookProviderMark: ButtonIcon = ({ size }) => <FacebookMark width={size} height={size} />

const PROVIDERS = () => ({
  google: { icon: GoogleMark, label: t('ds.google') },
  facebook: { icon: FacebookProviderMark, label: t('ds.facebook') },
})

export interface SocialButtonProps extends Pick<ButtonProps, 'onPress' | 'disabled' | 'loading' | 'style'> {
  provider: keyof ReturnType<typeof PROVIDERS>
}

/** Connexion par fournisseur (`formulaires.md` § SocialButton) : `Button` gray neutral pleine largeur, logo officiel. */
export function SocialButton({ provider, ...props }: SocialButtonProps) {
  const { icon, label } = PROVIDERS()[provider]
  return (
    <Button variant="gray" tone="neutral" full icon={icon} iconGap={tokens.space[3] + tokens.space[1]} {...props}>
      {label}
    </Button>
  )
}
