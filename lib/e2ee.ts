const encoder = new TextEncoder()
const decoder = new TextDecoder()
const PBKDF2_ITERATIONS = 600_000
const VAULT_KEY_BYTES = 32
const ENTRY_SENTINEL_DATE = '1970-01-01'

let activeUserId: string | null = null
let activeVaultKey: CryptoKey | null = null

export function setActiveVault(userId: string, key: CryptoKey) {
  activeUserId = userId
  activeVaultKey = key
}

export function clearActiveVault(userId?: string) {
  if (userId && activeUserId !== userId) return
  activeUserId = null
  activeVaultKey = null
}

export function getActiveVault(userId: string) {
  if (activeUserId !== userId || !activeVaultKey) throw new Error('Unlock your encrypted diary to continue.')
  return activeVaultKey
}

export const isVaultUnlocked = (userId: string) => activeUserId === userId && activeVaultKey !== null

export type EncryptedEnvelope = {
  version: 1
  iv: string
  ciphertext: string
}

export type NewVault = {
  key: CryptoKey
  salt: string
  passphraseIv: string
  passphraseWrappedKey: string
  recoveryIv: string
  recoveryWrappedKey: string
  recoveryKey: string
}

function toBase64(bytes: Uint8Array) {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    const chunk = bytes.subarray(offset, offset + 0x8000)
    for (let i = 0; i < chunk.length; i++) binary += String.fromCharCode(chunk[i])
  }
  return btoa(binary)
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length)
  copy.set(bytes)
  return copy.buffer
}

function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0))
}

function toBase64Url(bytes: Uint8Array) {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  return fromBase64(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
}

async function passphraseKey(passphrase: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey('raw', toArrayBuffer(encoder.encode(passphrase)), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: toArrayBuffer(salt), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function importVaultKey(raw: Uint8Array) {
  return crypto.subtle.importKey('raw', toArrayBuffer(raw), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

function additionalData(value: string) {
  return toArrayBuffer(encoder.encode(value))
}

export async function createVault(passphrase: string): Promise<NewVault> {
  if (passphrase.length < 12) throw new Error('Use an encryption passphrase with at least 12 characters.')
  const rawVaultKey = crypto.getRandomValues(new Uint8Array(VAULT_KEY_BYTES))
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const passphraseIv = crypto.getRandomValues(new Uint8Array(12))
  const recoveryRaw = crypto.getRandomValues(new Uint8Array(VAULT_KEY_BYTES))
  const recoveryIv = crypto.getRandomValues(new Uint8Array(12))
  const recoveryKey = toBase64Url(recoveryRaw)
  const derivedKey = await passphraseKey(passphrase, salt)
  const recoveryWrappingKey = await importVaultKey(recoveryRaw)
  const [passphraseWrapped, recoveryWrapped, key] = await Promise.all([
    crypto.subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(passphraseIv), additionalData: additionalData('whispers-vault-key-v1') }, derivedKey, toArrayBuffer(rawVaultKey)),
    crypto.subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(recoveryIv), additionalData: additionalData('whispers-vault-key-v1') }, recoveryWrappingKey, toArrayBuffer(rawVaultKey)),
    importVaultKey(rawVaultKey),
  ])
  rawVaultKey.fill(0)
  recoveryRaw.fill(0)
  return {
    key,
    salt: toBase64(salt),
    passphraseIv: toBase64(passphraseIv),
    passphraseWrappedKey: toBase64(new Uint8Array(passphraseWrapped)),
    recoveryIv: toBase64(recoveryIv),
    recoveryWrappedKey: toBase64(new Uint8Array(recoveryWrapped)),
    recoveryKey,
  }
}

export type VaultKeyEnvelope = {
  salt: string
  passphrase_iv: string
  passphrase_wrapped_key: string
  recovery_iv: string
  recovery_wrapped_key: string
}

export async function unlockVault(passphrase: string, envelope: VaultKeyEnvelope) {
  const key = await passphraseKey(passphrase, fromBase64(envelope.salt))
  const raw = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(fromBase64(envelope.passphrase_iv)), additionalData: additionalData('whispers-vault-key-v1') },
    key,
    toArrayBuffer(fromBase64(envelope.passphrase_wrapped_key)),
  )
  const rawBytes = new Uint8Array(raw)
  try {
    return await importVaultKey(rawBytes)
  } finally {
    rawBytes.fill(0)
  }
}

export async function recoverVault(recoveryKey: string, envelope: VaultKeyEnvelope) {
  const key = await importVaultKey(fromBase64Url(recoveryKey.trim()))
  const raw = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(fromBase64(envelope.recovery_iv)), additionalData: additionalData('whispers-vault-key-v1') },
    key,
    toArrayBuffer(fromBase64(envelope.recovery_wrapped_key)),
  )
  const rawBytes = new Uint8Array(raw)
  try {
    return await importVaultKey(rawBytes)
  } finally {
    rawBytes.fill(0)
  }
}

export async function rewrapVaultPassphrase(recoveryKey: string, passphrase: string, envelope: VaultKeyEnvelope) {
  if (passphrase.length < 12) throw new Error('Use an encryption passphrase with at least 12 characters.')
  const recoveryWrappingKey = await importVaultKey(fromBase64Url(recoveryKey.trim()))
  const rawVaultKey = new Uint8Array(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(fromBase64(envelope.recovery_iv)), additionalData: additionalData('whispers-vault-key-v1') },
    recoveryWrappingKey,
    toArrayBuffer(fromBase64(envelope.recovery_wrapped_key)),
  ))
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const wrappingKey = await passphraseKey(passphrase, salt)
  const wrapped = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: additionalData('whispers-vault-key-v1') },
    wrappingKey,
    toArrayBuffer(rawVaultKey),
  )
  const key = await importVaultKey(rawVaultKey)
  rawVaultKey.fill(0)
  return {
    key,
    salt: toBase64(salt),
    passphraseIv: toBase64(iv),
    passphraseWrappedKey: toBase64(new Uint8Array(wrapped)),
  }
}

export async function encryptJson(key: CryptoKey, value: unknown, context: string): Promise<EncryptedEnvelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plaintext = encoder.encode(JSON.stringify(value))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: additionalData(context) },
    key,
    toArrayBuffer(plaintext),
  )
  plaintext.fill(0)
  return { version: 1, iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) }
}

export async function decryptJson<T>(key: CryptoKey, envelope: EncryptedEnvelope, context: string): Promise<T> {
  if (envelope.version !== 1) throw new Error('Unsupported encrypted data version.')
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(fromBase64(envelope.iv)), additionalData: additionalData(context) },
    key,
    toArrayBuffer(fromBase64(envelope.ciphertext)),
  )
  const bytes = new Uint8Array(plaintext)
  try {
    return JSON.parse(decoder.decode(bytes)) as T
  } finally {
    bytes.fill(0)
  }
}

export async function encryptBytes(key: CryptoKey, plaintext: ArrayBuffer, context: string): Promise<EncryptedEnvelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: additionalData(context) },
    key,
    plaintext,
  )
  return { version: 1, iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) }
}

export async function decryptBytes(key: CryptoKey, envelope: EncryptedEnvelope, context: string): Promise<Uint8Array> {
  if (envelope.version !== 1) throw new Error('Unsupported encrypted data version.')
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(fromBase64(envelope.iv)), additionalData: additionalData(context) },
    key,
    toArrayBuffer(fromBase64(envelope.ciphertext)),
  )
  return new Uint8Array(plaintext)
}

const encodeEnvelope = (envelope: EncryptedEnvelope) => JSON.stringify(envelope)
const decodeEnvelope = (value: string): EncryptedEnvelope => {
  const envelope = JSON.parse(value) as EncryptedEnvelope
  if (envelope.version !== 1 || typeof envelope.iv !== 'string' || typeof envelope.ciphertext !== 'string') {
    throw new Error('Encrypted data is invalid or unsupported.')
  }
  return envelope
}

export async function encryptStoredValue(key: CryptoKey, value: unknown, context: string) {
  return encodeEnvelope(await encryptJson(key, value, context))
}

export async function decryptStoredValue<T>(key: CryptoKey, value: string, context: string): Promise<T> {
  return decryptJson<T>(key, decodeEnvelope(value), context)
}

export type DiaryEntryPrivate = {
  title: string
  content: string
  mood: string | null
  entry_date: string
  is_favourite: boolean
  is_draft: boolean
  stickers: string[] | null
  audio_path: string | null
  background: string | null
  font: string | null
  tags: string[]
}

export type StoredEntry = Record<string, unknown> & {
  id: string
  user_id: string
  encrypted_payload?: string | null
  entry_images?: { id: string; image_path: string }[]
}

export async function sealDiaryEntry(key: CryptoKey, row: DiaryEntryPrivate & { id: string; user_id: string }) {
  const context = `diary-entry:${row.user_id}:${row.id}`
  return {
    title: 'Encrypted diary entry',
    content: '',
    mood: null,
    entry_date: ENTRY_SENTINEL_DATE,
    is_favourite: false,
    is_draft: false,
    stickers: [],
    audio_path: null,
    font: 'lora',
    background: 'night',
    encrypted_payload: await encryptStoredValue(key, {
      title: row.title,
      content: row.content,
      mood: row.mood,
      entry_date: row.entry_date,
      is_favourite: row.is_favourite,
      is_draft: row.is_draft,
      stickers: row.stickers,
      audio_path: row.audio_path,
      background: row.background,
      font: row.font,
      tags: row.tags,
    }, context),
    e2ee_version: 1,
  }
}

export async function openDiaryEntry<T extends StoredEntry>(
  key: CryptoKey,
  row: T,
): Promise<T & DiaryEntryPrivate & { entry_tags: { tags: { id: string; name: string } }[] }> {
  if (!row.encrypted_payload) throw new Error('An unencrypted diary entry remains; encryption migration is required.')
  const payload = await decryptStoredValue<DiaryEntryPrivate>(key, row.encrypted_payload, `diary-entry:${row.user_id}:${row.id}`)
  return {
    ...row,
    ...payload,
    entry_tags: payload.tags.map((name) => ({ tags: { id: name, name } })),
  } as T & DiaryEntryPrivate & { entry_tags: { tags: { id: string; name: string } }[] }
}

export async function sealFileBlob(key: CryptoKey, file: Blob, context: string) {
  const mime = encoder.encode(file.type || 'application/octet-stream')
  const content = new Uint8Array(await file.arrayBuffer())
  const packed = new Uint8Array(4 + mime.length + content.length)
  new DataView(packed.buffer).setUint32(0, mime.length)
  packed.set(mime, 4)
  packed.set(content, 4 + mime.length)
  const envelope = await encryptBytes(key, toArrayBuffer(packed), context)
  content.fill(0)
  packed.fill(0)
  return new Blob([encodeEnvelope(envelope)], { type: 'application/octet-stream' })
}

export async function openFileBlob(key: CryptoKey, blob: Blob, context: string) {
  const envelope = decodeEnvelope(await blob.text())
  const packed = await decryptBytes(key, envelope, context)
  if (packed.length < 4) throw new Error('Encrypted attachment is damaged.')
  const mimeLength = new DataView(toArrayBuffer(packed)).getUint32(0)
  if (mimeLength > packed.length - 4) throw new Error('Encrypted attachment is damaged.')
  const mime = decoder.decode(packed.slice(4, 4 + mimeLength))
  const content = packed.slice(4 + mimeLength)
  packed.fill(0)
  const file = new Blob([toArrayBuffer(content)], { type: mime })
  content.fill(0)
  return file
}

export const encryptedFileSourcePath = (path: string) => path.endsWith('.enc') ? path.slice(0, -4) : path
