export type SceneName = 'tekken' | 'fc' | 'cod' | 'pubg'
export type Game = {
  id: string
  slug: string
  name: string
  platform: string | null
  fee_pkr: number | null
  format: string | null
  capacity: number | null
  registration_open: boolean
  team_size: number | null
}
export type Settings = {
  event_name: string
  event_date: string | null
  venue: string | null
  registration_deadline: string | null
  easypaisa_number: string | null
  account_holder: string | null
  contact_number: string | null
  rules: string | null
  privacy_notice: string | null
  tmuc_referral_fee_pkr?: number | null
  registration_open: boolean
  id_mode: 'student_id' | 'partial_cnic' | 'full_cnic'
  turnstile_site_key: string | null
}
export type EventConfig = { settings: Settings; games: Game[] }
export const eventNotices = {
  contact: '+92 330 2188949',
  rules: 'Tournament rules will be decided at the venue by a majority vote of registered participants.',
  venueEntry: 'Bring your original CNIC for entry verification. Only registered participants may enter the venue. Please do not bring guests or unregistered players.',
}
export const lineUp: {slug: string; name: string; scene: SceneName; genre: string; platform: string | null}[] = [
  { slug: 'tekken-8', name: 'Tekken 8', scene: 'tekken', genre: 'Fighting', platform: null },
  { slug: 'fc-27', name: 'FC 27', scene: 'fc', genre: 'Football', platform: null },
  { slug: 'call-of-duty-pc', name: 'Call of Duty PC', scene: 'cod', genre: 'Tactical shooter', platform: 'PC' },
  { slug: 'pubg-mobile', name: 'PUBG Mobile', scene: 'pubg', genre: 'Battle royale', platform: 'Mobile' },
]
export const closedConfig: EventConfig = {
  settings: { event_name: 'CET Gaming League', event_date: '2026-12-09', venue: null, registration_deadline: null,
    easypaisa_number: null, account_holder: null, contact_number: null, rules: null, privacy_notice: null,
    registration_open: false, id_mode: 'student_id', turnstile_site_key: null },
  games: lineUp.map(g => ({ id: g.slug, name: g.name, slug: g.slug, platform: g.platform, format: null,
    fee_pkr: null, capacity: null, team_size: null, registration_open: false })),
}
export function available(settings: Settings, game?: Game) {
  return Boolean(settings.registration_open && settings.privacy_notice && settings.easypaisa_number &&
    settings.account_holder && settings.turnstile_site_key && game?.registration_open && game.fee_pkr != null &&
    (!settings.registration_deadline || Date.parse(settings.registration_deadline) > Date.now()))
}
export function formatDate(value: string | null, includeTime = false) {
  if (!value || Number.isNaN(Date.parse(value))) return 'To be announced'
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Karachi',
    ...(includeTime && value.includes('T') ? {hour: '2-digit', minute: '2-digit', timeZoneName: 'short'} : {}) }).format(new Date(value))
}
export function formatFee(game?: Game) {
  return game?.fee_pkr == null ? 'To be announced' : 'PKR ' + Number(game.fee_pkr).toLocaleString('en-PK')
}
