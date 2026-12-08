import { ApiError,db,fail,post,reply,type Context } from '../_shared/backend.js'
async function hash(secret:string,value:string) {
  const enc=new TextEncoder()
  const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(value))),b=>b.toString(16).padStart(2,'0')).join('')
}
export async function onRequestPost({request,env,clientIp}:Context) {
  try {
    const origin=new URL(request.url)
    if(request.headers.get('origin')&&request.headers.get('origin')!==origin.origin) throw new ApiError(403,'origin','Request denied.')
    if(!env.RATE_LIMIT_SECRET||!env.TURNSTILE_SECRET_KEY) throw new Error('Configuration missing')
    if(!request.headers.get('content-type')?.includes('application/json')) throw new ApiError(400,'input','Use the claim form.')
    const raw=await request.text()
    if(raw.length>5000) throw new ApiError(400,'input','Invalid request.')
    let body;try{body=JSON.parse(raw)}catch{throw new ApiError(400,'input','Invalid request.')}
    const {phone,challenge}=body||{}
    if(typeof phone!=='string'||!/^\+?[0-9 ()-]{10,24}$/.test(phone)||typeof challenge!=='string'||!challenge||challenge.length>2048) throw new ApiError(400,'input','Enter the registered Pakistani mobile number.')
    const ip=clientIp||request.headers.get('CF-Connecting-IP')||'local'
    const normalized=phone.replace(/\D/g,'').replace(/^(0092|92|0)(?=3\d{9}$)/,'')
    if(!/^3\d{9}$/.test(normalized)) throw new ApiError(400,'input','Enter a valid Pakistani mobile number.')
    for(const key of ['pass-ip:'+ip,'pass-phone:'+normalized]) {
      if(!await db<boolean>(env,'rpc/admit_request',post({p_hash:await hash(env.RATE_LIMIT_SECRET,key)}))) throw new ApiError(429,'rate_limit','Too many attempts. Try again later.')
    }
    const res=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:challenge,remoteip:ip})})
    const check=await res.json() as {success:boolean;hostname?:string}
    if(!res.ok||!check.success||check.hostname!==origin.hostname) throw new ApiError(400,'challenge','Complete human verification again.')
    const passes=await db<Record<string,unknown>[]>(env,'rpc/claim_event_passes_by_phone',post({p_phone:normalized}))
    if(!passes.length) throw new ApiError(404,'not_found','No approved passes found. Check your details or contact the organiser.')
    const codes=await db<Record<string,string>>(env,'rpc/tournament_pass_codes',post({p_phone:normalized}))
    return reply({passes:passes.map(p=>({...p,competition_code:codes[String(p.serial)]??null}))})
  }catch(e){return fail(e)}
}
