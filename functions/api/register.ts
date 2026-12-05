import { ApiError, db, fail, getConfig, post, reply, service, sweep, type Context, type Env } from '../_shared/backend.js'
import { MAX_RECEIPT, validateReceipt } from '../_shared/receipt.js'
import { encryptCnicPhoto, encryptId } from '../_shared/identification.js'
import { referralFee, validStudentReference } from '../../shared/referralPricing.js'

const encoder = new TextEncoder()
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const invalid = (message: string) => new ApiError(422,'validation',message)
const hex = (data: ArrayBuffer) => Array.from(new Uint8Array(data),b=>b.toString(16).padStart(2,'0')).join('')
const normalizeNewlines = (text: string) => text.replace(/\r\n?/g, '\n')

async function readForm(request: Request) {
  const limit = 2 * MAX_RECEIPT + 65536
  const type=request.headers.get('Content-Type') || ''
  if (!/^multipart\/form-data;/i.test(type) || !request.body) throw invalid('Use the registration form to submit your entry.')
  if (Number(request.headers.get('Content-Length'))>limit) throw invalid('The attachments exceed the upload limit.')
  const reader=request.body.getReader(), chunks: ArrayBuffer[]=[]
  let size=0
  while(true){
    const {value,done}=await reader.read()
    if(done) break
    size+=value.byteLength
    if(size>limit){await reader.cancel(); throw invalid('The attachments exceed the upload limit.')}
    chunks.push(Uint8Array.from(value).buffer)
  }
  try { return await new Response(new Blob(chunks),{headers:{'Content-Type':type}}).formData() }
  catch { throw invalid('The submitted form is incomplete.') }
}

export function parseEntry(form: FormData) {
  function field(name:string,max:number,required=true,trim=true) {
    const values=form.getAll(name), raw=values[0] ?? ''
    if(typeof raw!=='string'||values.length>1) throw invalid('A form field is invalid.')
    const value=trim?raw.trim():raw
    if(value.length>max||required&&!value||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))
      throw invalid('Check the '+name.replaceAll('_',' ')+' field.')
    return value
  }
  const idempotency_key=field('idempotency_key',36), game_id=field('game_id',36)
  if(!uuid.test(idempotency_key)||!uuid.test(game_id)) throw invalid('Select a valid game and submit the form again.')
  const full_name=field('full_name',100), email=field('email',254,false).toLowerCase()
  if(full_name.length<2||/[\r\n]/.test(full_name)) throw invalid('Enter your full name.')
  if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid('Enter a valid email address.')
  const id_mode=field('id_mode',15)
  if(!['full_cnic','partial_cnic','student_id'].includes(id_mode)) throw invalid('Check your identification mode.')
  let identification=field('identification',40,id_mode==='student_id')
  if(identification){
    if(id_mode==='full_cnic'&&/^(\d{13}|\d{5}-\d{7}-\d)$/.test(identification)) identification=identification.replaceAll('-','')
    else if(!(id_mode==='partial_cnic'&&/^\d{4}$/.test(identification)
        ||id_mode==='student_id'&&/^[\p{L}\p{N}][\p{L}\p{N} ./-]{1,39}$/u.test(identification)))
      throw invalid('Check your identification number.')
  }
  const university_affiliation=field('university_affiliation',10)
  if(!['none','other','tmuc'].includes(university_affiliation)) throw invalid('Select a university affiliation.')
  const university_name=university_affiliation==='other'?field('university_name',160):null
  const phone=field('phone',24)
  const phoneDigits=phone.replace(/\D/g,'').length
  if(!/^\+?[\d ()-]+$/.test(phone)||phoneDigits<10||phoneDigits>15) throw invalid('Enter a valid mobile number.')
  const transaction_id=field('transaction_id',32).toUpperCase()
  if(!/^[A-Z0-9][A-Z0-9-]{5,31}$/.test(transaction_id)) throw invalid('Enter the Easypaisa transaction ID.')
  const fee_pkr=Number(field('fee_pkr',9))
  if(!Number.isSafeInteger(fee_pkr)||fee_pkr<=0) throw invalid('Check the fee for the selected game.')
  const referral = field('referral',100,false) || null
  if (referral && !validStudentReference(referral)) throw invalid('Enter the name of the TMUC student referring you.')
  if(field('consent',5)!=='true') throw invalid('Consent is required to register.')
  const receipt=form.get('receipt')
  if(!receipt||typeof receipt==='string'||form.getAll('receipt').length!==1||!receipt.size||receipt.size>MAX_RECEIPT)
    throw invalid('Attach a payment screenshot of up to 2 MB.')
  const rawPhoto=form.get('cnic_photo')
  if(form.getAll('cnic_photo').length>1 || typeof rawPhoto==='string') throw invalid('Check the CNIC photo field.')
  const cnicPhoto=rawPhoto && (rawPhoto.size || rawPhoto.name) ? rawPhoto : null
  if(cnicPhoto && (id_mode!=='full_cnic' || !cnicPhoto.size || cnicPhoto.size>MAX_RECEIPT))
    throw invalid('If provided, attach a clear photo of the front of your CNIC, up to 2 MB.')
  let team_members:unknown
  try { team_members=JSON.parse(field('team_members',5000,false)||'[]') } catch {throw invalid('Check your team member names.')}
  if(!Array.isArray(team_members)||team_members.length>31||team_members.some(n=>typeof n!=='string'||!n.trim()||n.length>100))
    throw invalid('Enter a name for each team member.')
  return {
    receipt,cnicPhoto:cnicPhoto && typeof cnicPhoto!=='string' ? cnicPhoto : null,token:field('turnstile_token',2048),
    values:{idempotency_key,game_id,full_name,email,id_mode,identification,university_affiliation,university_name,
      phone,transaction_id,fee_pkr,team_name:field('team_name',100,false)||null,team_members:team_members.map(n=>n.trim()),
      referral,consent_notice:normalizeNewlines(field('privacy_notice',20000,true,false)),
      easypaisa_number:field('easypaisa_number',32),account_holder:field('account_holder',160)},
  }
}

async function sign(env:Env,value:string) {
  if(!env.RATE_LIMIT_SECRET) throw new Error('Secret missing')
  const key=await crypto.subtle.importKey('raw',encoder.encode(env.RATE_LIMIT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return hex(await crypto.subtle.sign('HMAC',key,encoder.encode(value)))
}
interface Result {reference:string;game:string;payment_status:string}

export async function onRequestPost(context: Context) {
  const {request,env}=context
  try {
    const origin=request.headers.get('origin'), host=new URL(request.url)
    if(origin && origin!==host.origin) throw new ApiError(403,'origin','Submit using the event website.')
    // Hosting adapters supply a verified client IP; Cloudflare Pages uses its platform header.
    const ip=context.clientIp || request.headers.get('CF-Connecting-IP') || 'local'
    if(!await db<boolean>(env,'rpc/admit_request',post({p_hash:await sign(env,'ip:'+ip)})))
      throw new ApiError(429,'rate_limit','Too many requests. Please try again later.')
    const {values,token,receipt,cnicPhoto}=parseEntry(await readForm(request))
    const digest=hex(await crypto.subtle.digest('SHA-256',await receipt.arrayBuffer()))
    const photoDigest=cnicPhoto ? ':' + hex(await crypto.subtle.digest('SHA-256',await cnicPhoto.arrayBuffer())) : ''
    const fingerprint=await sign(env,'entry:'+JSON.stringify(values)+':'+digest+photoDigest)
    const prior=await db<{fingerprint:string;reference:string;payment_status:string;games:{name:string}}[]>(
      env,'registrations?idempotency_key=eq.'+values.idempotency_key+'&select=fingerprint,reference,payment_status,games(name)')
    if(prior[0]){
      if(prior[0].fingerprint!==fingerprint) throw new ApiError(409,'duplicate','This entry has already been submitted.')
      return reply({reference:prior[0].reference,payment_status:prior[0].payment_status,game:prior[0].games.name})
    }
    const {settings,games}=await getConfig(env), game=games.find(g=>g.id===values.game_id)
    if(game?.at_capacity) throw new ApiError(409,'capacity','This game has reached capacity.')
    if(!game?.registration_open) throw new ApiError(409,'closed','Registration for this game is closed.')
    const expectedFee = (values.referral ? referralFee(game.fee_pkr, settings.tmuc_referral_fee_pkr) : null) ?? game.fee_pkr
    if(expectedFee!==values.fee_pkr||settings.id_mode!==values.id_mode||normalizeNewlines(settings.privacy_notice ?? '')!==values.consent_notice
      ||settings.easypaisa_number!==values.easypaisa_number||settings.account_holder!==values.account_holder)
      throw new ApiError(409,'changed','The organiser updated the entry requirements. Refresh and review the details.')
    if(values.team_members.length!==(game.team_size||1)-1 || (game.team_size||1)>1&&!values.team_name)
      throw invalid('Check your team name and roster.')
    const challenge=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token,remoteip:ip}),
    })
    if(!challenge.ok) throw new Error('Verification unavailable')
    const verdict=await challenge.json() as {success:boolean;hostname?:string}
    if(!verdict.success || verdict.hostname!==host.hostname) throw invalid('Complete the verification check again.')
    const {blob,ext}=await validateReceipt(receipt)
    const photo=cnicPhoto ? await validateReceipt(cnicPhoto).catch(() => {
      throw invalid('Upload a valid JPG or PNG CNIC photo under 2 MB and 4 megapixels.')
    }) : null
    const {identification,...data}=values
    const [identification_cipher,cnic_photo_cipher]=await Promise.all([
      identification ? encryptId(env.IDENTIFICATION_KEY,identification) : null,
      photo ? encryptCnicPhoto(env.IDENTIFICATION_KEY,photo.blob) : null,
    ])
    const receipt_path=crypto.randomUUID()+'.'+ext
    // This durable intent covers uploads that succeed just before a network failure or worker restart.
    await db(env,'receipt_jobs',post({path:receipt_path}))
    const saved=await service(env,'/storage/v1/object/receipts/'+receipt_path,{method:'POST',body:blob,headers:{'Content-Type':blob.type}})
    if(!saved.ok) throw new Error('Receipt storage unavailable')
    const [result]=await db<Result[]>(env,'rpc/submit_registration',post({p:{...data,fingerprint,receipt_path,
      identification_cipher,cnic_photo_cipher,identification_mask:identification ? '••••'+identification.slice(-2) : null}}))
    context.waitUntil(sweep(env).catch(()=>undefined))
    return reply(result,201)
  }catch(error){return fail(error)}
}
