import AsyncStorage from '@react-native-async-storage/async-storage'

export const FLAG_ONBOARDING_DISMISSED = 'onboarding.dismissed'

/** Чей кэш react-query лежит на диске (id пользователя Supabase). Читает и пишет owner-cache. */
export const CACHE_OWNER_KEY = 'vivie.cache-owner'

const PREFIX = 'vivie.flag.'

/** Локальные булевы флаги устройства (не синхронизируются с аккаунтом). */
export async function getFlag(key: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(PREFIX + key)) === '1'
  } catch {
    return false
  }
}

export async function setFlag(key: string, value: boolean): Promise<void> {
  try {
    if (value) await AsyncStorage.setItem(PREFIX + key, '1')
    else await AsyncStorage.removeItem(PREFIX + key)
  } catch {
    // Флаг — удобство, не данные: тихий отказ допустим.
  }
}
