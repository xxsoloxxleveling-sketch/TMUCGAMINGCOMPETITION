import { ApiError, service } from './backend.js'

const bucket = 'cet-registration-demo'
const bucketPath = `/storage/v1/bucket/${bucket}`
const slots = [1, 2] as const

type Env = Parameters<typeof service>[0]
type Slot = typeof slots[number]
type DemoRegistration = { game_id: string; created_at: string }
type DemoDecision = { status: 'confirmed' | 'rejected'; reviewed_at: string }
type ObjectName = `player-${Slot}.json` | `decision-${Slot}.json`
export type DemoAction =
  | { action: 'register'; slot: Slot; gameId: string }
  | { action: 'approve' | 'reject'; slot: Slot }

const storageUnavailable = () => new ApiError(502, 'demo_storage', 'Demo storage is unavailable. Please try again.')

async function expectedStatus(response: Response, status: 404 | 409) {
  if (response.status === status) return true
  // Storage's legacy API reports some application errors inside an HTTP 400 response.
  if (response.status !== 400) return false
  const error = await response.json().catch(() => null) as { statusCode?: string | number; code?: string } | null
  return Number(error?.statusCode) === status || (status === 404
    ? error?.code === 'NoSuchBucket' || error?.code === 'NoSuchKey'
    : error?.code === 'BucketAlreadyExists' || error?.code === 'KeyAlreadyExists')
}

async function privateBucketExists(env: Env) {
  const response = await service(env, bucketPath, { cache: 'no-store' })
  if (await expectedStatus(response, 404)) return false
  if (!response.ok) throw storageUnavailable()
  const details = await response.json() as { public?: boolean }
  if (details.public !== false) throw storageUnavailable()
  return true
}

async function ensurePrivateBucket(env: Env) {
  if (await privateBucketExists(env)) return
  const response = await service(env, '/storage/v1/bucket', {
    method: 'POST', body: JSON.stringify({ id: bucket, name: bucket, public: false,
      allowed_mime_types: ['application/json'], file_size_limit: 2048 }),
  })
  if (!response.ok && !(await expectedStatus(response, 409) && await privateBucketExists(env))) throw storageUnavailable()
}

async function readObject<T>(env: Env, name: ObjectName): Promise<T | null> {
  const response = await service(env, `/storage/v1/object/authenticated/${bucket}/${name}`, { cache: 'no-store' })
  if (await expectedStatus(response, 404)) return null
  if (!response.ok) throw storageUnavailable()
  return await response.json() as T
}

async function writeNewObject(env: Env, name: ObjectName, value: DemoRegistration | DemoDecision) {
  const response = await service(env, `/storage/v1/object/${bucket}/${name}`, {
    method: 'POST', body: JSON.stringify(value),
    headers: { 'Content-Type': 'application/json', 'x-upsert': 'false', 'Cache-Control': 'max-age=0' },
  })
  if (response.ok) return true
  if (await expectedStatus(response, 409)) return false
  throw storageUnavailable()
}

export async function runDemo(env: Env, change?: DemoAction) {
  if (change?.action === 'register') {
    await ensurePrivateBucket(env)
    await writeNewObject(env, `player-${change.slot}.json`, { game_id: change.gameId, created_at: new Date().toISOString() })
  } else {
    if (!await privateBucketExists(env)) {
      if (change) throw new ApiError(409, 'demo_missing', 'Register this demo player first.')
      return []
    }
    if (change) {
      const entry = await readObject<DemoRegistration>(env, `player-${change.slot}.json`)
      if (!entry) throw new ApiError(409, 'demo_missing', 'Register this demo player first.')
      // One immutable decision per slot keeps concurrent reviews from overwriting each other.
      const saved = await writeNewObject(env, `decision-${change.slot}.json`, {
        status: change.action === 'approve' ? 'confirmed' : 'rejected', reviewed_at: new Date().toISOString(),
      })
      if (!saved) throw new ApiError(409, 'demo_reviewed', 'This demo player was already reviewed. Refresh the demo results.')
    }
  }

  const rows = await Promise.all(slots.map(async slot => {
    const entry = await readObject<DemoRegistration>(env, `player-${slot}.json`)
    if (!entry) return null
    const decision = await readObject<DemoDecision>(env, `decision-${slot}.json`)
    return { slot, game_id: entry.game_id, status: decision?.status ?? 'pending' }
  }))
  return rows.filter(row => row !== null)
}
