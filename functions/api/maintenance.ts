import { fail, reply, sweep, type Context } from '../_shared/backend.js'

export async function onRequestPost({request,env}: Context) {
  if (!env.MAINTENANCE_SECRET || request.headers.get('Authorization') !== 'Bearer '+env.MAINTENANCE_SECRET)
    return reply({code:'forbidden'},403)
  try { await sweep(env); return reply({ok:true}) } catch (error) { return fail(error) }
}
