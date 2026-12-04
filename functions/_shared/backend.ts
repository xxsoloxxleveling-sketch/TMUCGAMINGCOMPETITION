export interface Env {
  SUPABASE_URL: string
  SUPABASE_SECRET_KEY?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  TURNSTILE_SECRET_KEY: string
  TURNSTILE_SITE_KEY: string
  IDENTIFICATION_KEY: string
  RATE_LIMIT_SECRET: string
  MAINTENANCE_SECRET?: string
}

export interface Context {
  request: Request
  env: Env
  waitUntil(promise: Promise<unknown>): void
  clientIp?: string
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message) }
}

export function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
}

export function fail(error: unknown) {
  return error instanceof ApiError
    ? reply({ code: error.code, message: error.message }, error.status)
    : reply({ code: 'unavailable', message: 'The registration service is temporarily unavailable. Please try again.' }, 503)
}

type ServiceEnv = Pick<Env, 'SUPABASE_URL' | 'SUPABASE_SECRET_KEY' | 'SUPABASE_SERVICE_ROLE_KEY'>

export async function service(env: ServiceEnv, path: string, init: RequestInit = {}) {
  const apiKey = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY
  if (!env.SUPABASE_URL || !apiKey) throw new Error('Missing configuration')
  const headers = new Headers(init.headers)
  headers.set('apikey', apiKey)
  if (env.SUPABASE_SECRET_KEY) headers.delete('Authorization')
  else headers.set('Authorization', 'Bearer ' + apiKey)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  return fetch(env.SUPABASE_URL.replace(/\/$/, '') + path, { ...init, headers })
}

export async function db<T>(env: Env, path: string, init?: RequestInit): Promise<T> {
  const res = await service(env, '/rest/v1/' + path, init)
  if (!res.ok) {
    const error = await res.json().catch(() => ({})) as {code?: string; message?: string}
    const mapped: Record<string, [number,string,string]> = {
      CET_DUPLICATE: [409,'duplicate','This entry has already been submitted.'],
      CET_CLOSED: [409,'closed','Registration for this game is closed.'],
      CET_CAPACITY: [409,'capacity','This game has reached capacity.'],
      CET_CHANGED: [409,'changed','The organiser updated the entry requirements. Refresh and review the details.'],
      CET_UPLOAD_EXPIRED: [409,'expired','This upload expired. Please submit again.'],
    }
    const known = error.code === '23505' ? mapped.CET_DUPLICATE : mapped[error.message || '']
    if (known) throw new ApiError(...known)
    throw new Error('Database operation unavailable')
  }
  const response = await res.text()
  return (response ? JSON.parse(response) : null) as T
}

export interface Settings {
  event_name: string; event_date: string|null; venue: string|null; registration_deadline: string|null
  easypaisa_number: string|null; account_holder: string|null; contact_number: string|null
  rules: string|null; privacy_notice: string|null; registration_open: boolean
  tmuc_referral_fee_pkr: number|null
  id_mode: 'student_id'|'partial_cnic'|'full_cnic'
}
export interface Game {
  id: string; slug: string; name: string; platform: string|null; fee_pkr: number|null; format: string|null
  capacity: number|null; registration_open: boolean; team_size: number|null; at_capacity: boolean
}
export async function getConfig(env: Env) {
  const [rows, games] = await Promise.all([
    db<Settings[]>(env, 'event_settings?id=eq.1&select=event_name,event_date,venue,registration_deadline,easypaisa_number,account_holder,contact_number,rules,privacy_notice,registration_open,id_mode,tmuc_referral_fee_pkr'),
    db<Game[]>(env, 'rpc/game_availability',post({})),
  ])
  const row = rows[0]
  if (!row) throw new Error('Settings unavailable')
  const open = !!(row.registration_open && (!row.registration_deadline || Date.parse(row.registration_deadline)>Date.now())
    && env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY && env.IDENTIFICATION_KEY && env.RATE_LIMIT_SECRET)
  const publicGames = games.map(g => ({ ...g, registration_open: !!(open && g.registration_open && g.fee_pkr && !g.at_capacity) }))
  const accepting = publicGames.some(g => g.registration_open)
  return {
    settings: {...row, registration_open: accepting, easypaisa_number: accepting ? row.easypaisa_number : null,
      account_holder: accepting ? row.account_holder : null, turnstile_site_key: env.TURNSTILE_SITE_KEY || null},
    games: publicGames,
  }
}

export const post = (body: unknown): RequestInit => ({method:'POST',body:JSON.stringify(body)})
export async function sweep(env: Env) {
  await db(env,'rpc/expire_registrations',post({}))
  const expired = await db<{path:string}[]>(env,'rpc/claim_expired_receipts',post({}))
  if (!expired.length) return
  const paths = expired.map(x=>x.path)
  const res = await service(env,'/storage/v1/object/receipts',{method:'DELETE',body:JSON.stringify({prefixes:paths})})
  if (!res.ok) throw new Error('Receipt cleanup unavailable')
  // Paths are server-generated UUIDs with known image extensions.
  await db(env,'receipt_jobs?path=in.('+paths.map(encodeURIComponent).join(',')+')&expires_at=eq.-infinity',{method:'DELETE'})
}
