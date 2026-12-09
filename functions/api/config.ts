import { getConfig, fail, reply, type Context } from '../_shared/backend.js'

export async function onRequestGet({env}: Context) {
  try {
    const config=await getConfig(env)
    return reply({settings:{...config.settings,tmuc_referral_fee_pkr:config.settings.registration_open?config.settings.tmuc_referral_fee_pkr:null},games:config.games.map(g=>g.registration_open?g:{...g,fee_pkr:null})})
  } catch (error) { return fail(error) }
}
