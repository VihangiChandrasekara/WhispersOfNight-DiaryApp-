// App-lock helpers. This is a privacy layer on top of RLS, not a replacement for it.
const enc = new TextEncoder()
const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = new Uint8Array(buf as ArrayBuffer)
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s)
}
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export async function hashPin(pin: string, saltB64?: string) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256)
  return { hash: b64(bits), salt: b64(salt) }
}

export const isUnlocked = () => typeof window !== 'undefined' && sessionStorage.getItem('dd_unlocked') === '1'
export const getLastActivity = () => {
  if (typeof window === 'undefined') return null
  const value = Number(sessionStorage.getItem('dd_last_activity'))
  return Number.isFinite(value) && value > 0 ? value : null
}
export const recordLockActivity = () => {
  if (typeof window !== 'undefined') sessionStorage.setItem('dd_last_activity', String(Date.now()))
}
export const autoLockDelay = (value?: string | null) => {
  switch (value) {
    case '1m': return 60_000
    case '5m': return 5 * 60_000
    case '15m': return 15 * 60_000
    default: return 0
  }
}
export const setUnlocked = (v: boolean) => {
  if (typeof window === 'undefined') return
  if (v) {
    sessionStorage.setItem('dd_unlocked', '1')
    recordLockActivity()
  } else {
    sessionStorage.removeItem('dd_unlocked')
    sessionStorage.removeItem('dd_last_activity')
  }
}

export const biometricSupported = async () =>
  typeof window !== 'undefined' && !!window.PublicKeyCredential &&
  (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false))

export async function registerBiometric(userId: string, name: string) {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Whispers of Night' },
      user: { id: enc.encode(userId), name, displayName: name },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null
  return cred ? b64(cred.rawId) : null
}

export async function verifyBiometric(credentialId: string) {
  try {
    const res = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: unb64(credentialId) }],
        userVerification: 'required',
        timeout: 60000,
      },
    })
    return !!res
  } catch {
    return false
  }
}
