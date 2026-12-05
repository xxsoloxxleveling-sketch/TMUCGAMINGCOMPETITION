import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export const env={SUPABASE_URL:'https://database.invalid',SUPABASE_SERVICE_ROLE_KEY:'test-service',
  TURNSTILE_SECRET_KEY:'test',TURNSTILE_SITE_KEY:'test',IDENTIFICATION_KEY:Buffer.alloc(32,18).toString('base64'),
  RATE_LIMIT_SECRET:'development-only-hmac'}

export async function localBackend(hostname='league.invalid') {
  const pg = new PGlite()
  await pg.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid,bucket_id text); alter table storage.objects enable row level security;
  `)
  for (const migration of ['202612030001_league.sql','202612040002_tmuc_referral_pricing.sql','202612040003_required_cnic_photo.sql','202612050001_optional_contact_and_cnic.sql']) {
    await pg.exec(await readFile(new URL('../../supabase/migrations/'+migration,import.meta.url),'utf8'))
  }
  const games=(await pg.query<{id:string,name:string}>('select * from games order by slug')).rows
  const storage=new Map<string,Blob>()
  const controls={brokenStorage:false, allowChallenge:true}
  async function transport(input:RequestInfo | URL,init?:RequestInit){
    const url=String(input)
    if(url.startsWith('https://challenges.')) return Response.json({success:controls.allowChallenge,hostname})
    const path=new URL(url), res=(rows:unknown)=>Response.json(rows)
    const action=path.pathname.replace('/rest/v1/','')
    const body=typeof init?.body==='string'?JSON.parse(init.body):{}
    try{
      if(action.startsWith('/storage/v1/object/receipts/')){
        if(controls.brokenStorage) throw Error('transport interrupted')
        storage.set(action.split('/').at(-1)!,init!.body as Blob)
        return res({})
      }
      if(action==='/storage/v1/object/receipts'){
        for(const p of body.prefixes) storage.delete(p)
        return res({})
      }
      if(action==='rpc/submit_registration')return res((await pg.query('select * from submit_registration($1::jsonb)',[JSON.stringify(body.p)])).rows)
      if(action==='rpc/admit_request')return res((await pg.query<{ok:boolean}>('select admit_request($1) ok',[body.p_hash])).rows[0].ok)
      if(action==='rpc/expire_registrations'){await pg.exec('select expire_registrations()');return res(null)}
      if(action==='rpc/claim_expired_receipts')return res((await pg.query('select * from claim_expired_receipts()')).rows)
      if(action==='receipt_jobs'&&init?.method==='DELETE'){
        await pg.query("delete from receipt_jobs where expires_at='-infinity'")
        return res(null)
      }
      if(action==='receipt_jobs'){await pg.query('insert into receipt_jobs(path) values($1)',[body.path]);return res(null)}
      if(action==='rpc/game_availability')return res((await pg.query('select * from game_availability()')).rows)
      if(action==='games'||action==='event_settings')return res((await pg.query('select * from '+action)).rows)
      if(action==='registrations'){
        const key=path.searchParams.get('idempotency_key')?.slice(3)
        return res((await pg.query('select r.fingerprint,r.reference,r.payment_status,jsonb_build_object(\'name\',g.name) games from registrations r join games g on g.id=r.game_id where idempotency_key=$1',[key])).rows)
      }
      throw Error('unhandled test request '+url)
    }catch(error){
      return Response.json({code:(error as any).code,message:(error as Error).message},{status:409})
    }
  }
  return {pg,games,storage,controls,transport}
}
