const encoder = new TextEncoder()

function base64(data: Uint8Array) {
  let binary = ''
  for (let start = 0; start < data.length; start += 8192)
    binary += String.fromCharCode(...data.subarray(start, start + 8192))
  return btoa(binary)
}

const fromBase64 = (text: string) => Uint8Array.from(atob(text), char => char.charCodeAt(0))

async function identificationKey(secret: string, usage: KeyUsage) {
  const raw = fromBase64(secret)
  if (raw.byteLength !== 32) throw new Error('Invalid encryption key')
  return crypto.subtle.importKey('raw', raw, {name:'AES-GCM'}, false, [usage])
}

async function seal(secret: string, bytes: BufferSource, label?: string) {
  const key = await identificationKey(secret, 'encrypt')
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const options = {name:'AES-GCM', iv, additionalData: label ? encoder.encode(label) : undefined}
  const cipher = await crypto.subtle.encrypt(options, key, bytes)
  return base64(iv) + '.' + base64(new Uint8Array(cipher))
}

export async function encryptId(secret: string, value: string) {
  return 'v1.' + await seal(secret, encoder.encode(value))
}

export async function encryptCnicPhoto(secret: string, photo: Blob) {
  const format = photo.type === 'image/png' ? 'png' : 'jpg'
  return 'v1.' + format + '.' + await seal(secret, await photo.arrayBuffer(), 'cnic-photo:' + format)
}

export async function decryptCnicPhoto(secret: string, value: string) {
  const [version, format, nonce, cipher] = value.split('.')
  if (version !== 'v1' || !['jpg','png'].includes(format) || !nonce || !cipher) throw new Error('Invalid photo')
  const key = await identificationKey(secret, 'decrypt')
  const options = {name:'AES-GCM', iv:fromBase64(nonce), additionalData:encoder.encode('cnic-photo:' + format)}
  const bytes = await crypto.subtle.decrypt(options, key, fromBase64(cipher))
  return new Blob([bytes], {type: format === 'png' ? 'image/png' : 'image/jpeg'})
}
