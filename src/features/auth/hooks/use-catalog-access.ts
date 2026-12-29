import { useSessionScreen } from '@joutio/client/account'
import { config } from '@/lib/config'

/** Catalogue des composants : staff, si la build l'embarque. À lire sous session seulement. */
export function useCatalogAccess() {
  const staff = useSessionScreen().data?.staff ?? false
  return staff && config.catalogEnabled
}
