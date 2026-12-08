import { createClient } from '@/lib/supabase/client'
import { createVault, setActiveVault, unlockVault, type VaultKeyEnvelope } from '@/lib/e2ee'

const settingsColumns = 'e2ee_enabled,e2ee_salt,e2ee_passphrase_iv,e2ee_passphrase_wrapped_key'

type VaultSettings = {
  e2ee_enabled: boolean | null
  e2ee_salt: string | null
  e2ee_passphrase_iv: string | null
  e2ee_passphrase_wrapped_key: string | null
}

function envelopeFrom(settings: VaultSettings): VaultKeyEnvelope {
  return {
    salt: settings.e2ee_salt ?? '',
    passphrase_iv: settings.e2ee_passphrase_iv ?? '',
    passphrase_wrapped_key: settings.e2ee_passphrase_wrapped_key ?? '',
  }
}

export async function unlockAccountVault(userId: string, password: string) {
  const sb = createClient()
  let { data: settings, error } = await sb
    .from('user_settings')
    .select(settingsColumns)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error(`Could not load diary encryption settings. Apply the current E2EE SQL migration. ${error.message}`)
  if (!settings) {
    const result = await sb.from('user_settings').insert({ user_id: userId }).select(settingsColumns).single()
    if (result.error) throw new Error(`Could not create diary encryption settings. ${result.error.message}`)
    settings = result.data
  }

  const vaultSettings = settings as VaultSettings
  if (vaultSettings.e2ee_enabled) {
    if (!vaultSettings.e2ee_salt || !vaultSettings.e2ee_passphrase_iv || !vaultSettings.e2ee_passphrase_wrapped_key) {
      throw new Error('Diary encryption settings are incomplete. The vault cannot be safely unlocked.')
    }
    let key: CryptoKey
    try {
      key = await unlockVault(password, envelopeFrom(vaultSettings))
    } catch {
      throw new Error('This password did not unlock the saved diary. Check it carefully. If the account password was changed or reset after encryption, the old diary cannot be recovered.')
    }
    setActiveVault(userId, key)
    return key
  }

  if (vaultSettings.e2ee_salt || vaultSettings.e2ee_passphrase_iv || vaultSettings.e2ee_passphrase_wrapped_key) {
    throw new Error('A previous encryption setup is incomplete. Refusing to replace its key and risk losing encrypted data.')
  }

  const vault = await createVault(password)
  const { error: saveError } = await sb.from('user_settings').update({
    e2ee_enabled: true,
    e2ee_salt: vault.salt,
    e2ee_passphrase_iv: vault.passwordIv,
    e2ee_passphrase_wrapped_key: vault.passwordWrappedKey,
  }).eq('user_id', userId)
  if (saveError) throw new Error(`Could not save diary encryption settings. ${saveError.message}`)
  setActiveVault(userId, vault.key)
  return vault.key
}
