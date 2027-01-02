import { guestReasonOf } from '@joutio/client/account'
import { useLocalSearchParams } from 'expo-router'
import { LoginScreen } from '@/features/auth'

export default function Account() {
  const { reason } = useLocalSearchParams<{ reason?: string }>()
  return <LoginScreen reason={guestReasonOf(reason)} />
}
