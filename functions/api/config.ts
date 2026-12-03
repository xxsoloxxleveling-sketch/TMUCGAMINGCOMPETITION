import { getConfig, fail, reply, type Context } from '../_shared/backend.js'

export async function onRequestGet({env}: Context) {
  try { return reply(await getConfig(env)) } catch (error) { return fail(error) }
}
