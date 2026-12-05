import test from 'node:test'
import assert from 'node:assert/strict'
import { env,localBackend } from './fixtures/localBackend'
import { onRequestPost } from '../functions/api/register'
import { validateReceipt } from '../functions/_shared/receipt'
import jpeg from 'jpeg-js'

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4wSUCAAKEAOcA1FO6AAAAAElFTkSuQmCC','base64')
const jpg=jpeg.encode({data:Buffer.from([255,150,40,255]),width:1,height:1},85).data
test('receipt decoding checks image integrity and produces private image content', async()=>{
  const asFile=(bytes:Uint8Array)=>new File([Uint8Array.from(bytes)],'anything.txt',{type:'text/plain'})
  assert.equal((await validateReceipt(asFile(jpg))).ext,'jpg')
  assert.equal((await validateReceipt(asFile(png))).ext,'png')
  const malformed=Buffer.from(png); malformed[45]^=1
  await assert.rejects(validateReceipt(asFile(malformed)))
  await assert.rejects(validateReceipt(asFile(Buffer.from('hello'))))
  await assert.rejects(validateReceipt(asFile(jpg.subarray(0,30))))
  await assert.rejects(validateReceipt(asFile(new Uint8Array(2*1024*1024+1))))
})

test('registration, capacity, reconciliation and retention through PostgreSQL',async(t)=>{
  const {pg,games,storage,controls,transport}=await localBackend()
  t.after(()=>pg.close())
  t.mock.method(globalThis,'fetch',transport)
  const tasks:Promise<unknown>[]=[]
  let ip=1
  function entry(game=games[0]){
    const form=new FormData(), uid=crypto.randomUUID()
    const fields={idempotency_key:uid,game_id:game.id,full_name:'Sample Player',email:uid+'@example.invalid',
      identification:'TEST-77',id_mode:'student_id',university_affiliation:'tmuc',transaction_id:uid.slice(0,8),phone:'03000000000',
      fee_pkr:'500',consent:'true',turnstile_token:'valid-fixture',privacy_notice:'Test policy',easypaisa_number:'03000000000',account_holder:'Test fixture'}
    for(const [name,value] of Object.entries(fields))form.set(name,value)
    form.set('receipt',new Blob([Uint8Array.from(jpg)],{type:'image/jpeg'}),'sample.jpg')
    return form
  }
  async function submit(form:FormData){
    const response=await onRequestPost({env,request:new Request('https://league.invalid/api/register',{
      method:'POST',headers:{'CF-Connecting-IP':'192.0.2.'+(ip++)},body:form}),waitUntil:p=>tasks.push(p)})
    await Promise.all(tasks.splice(0))
    return {status:response.status,...await response.json() as Record<string,unknown>}
  }
  assert.equal((await submit(entry())).code,'closed')
  const {getConfig}=await import('../functions/_shared/backend')
  await pg.exec("update event_settings set easypaisa_number='03000000000',account_holder='Private fixture'")
  assert.equal((await getConfig(env)).settings.easypaisa_number,null)
  assert.equal((await getConfig(env)).settings.account_holder,null)
  await assert.rejects(pg.exec('update event_settings set registration_open=true'))
  await pg.exec(`update event_settings set rules='Test rules',privacy_notice='Test policy',identification_approved=true,
    privacy_approved=true,retention_days=7,easypaisa_number='03000000000',account_holder='Test fixture',registration_open=true;
    update games set fee_pkr=500,registration_open=true`)
  const first=entry()
  const success=await submit(first)
  assert.equal(success.status,201);assert.match(success.reference as string,/^CET-[A-F0-9]+$/)
  assert.equal((await submit(first)).reference,success.reference)
  for(const game of games.slice(1)) assert.equal((await submit(entry(game))).game,game.name)
  assert.equal(storage.size,4)
  const masked=(await pg.query<{identification_mask:string,identification_cipher:string}>('select * from registrations limit 1')).rows[0]
  assert.equal(masked.identification_mask,'••••77');assert.ok(!masked.identification_cipher.includes('TEST'))

  for(const [key,value] of [['email','bad'],['identification','!'],['university_affiliation','other'],['transaction_id','?'],['consent','false']]){
    const f=entry(); f.set(key,value); assert.equal((await submit(f)).status,422,key)
  }
  const missing=entry();missing.delete('receipt');assert.equal((await submit(missing)).status,422)
  const noPhone=entry();noPhone.delete('phone');assert.equal((await submit(noPhone)).status,422)
  const wrongFee=entry();wrongFee.set('fee_pkr','450');assert.equal((await submit(wrongFee)).code,'changed')
  const badType=entry();badType.set('receipt',new Blob(['hello'],{type:'image/png'}),'a.png')
  assert.equal((await submit(badType)).code,'receipt')
  const duplicate=entry();duplicate.set('transaction_id',first.get('transaction_id') as string);assert.equal((await submit(duplicate)).code,'duplicate')
  const emailAgain=entry();emailAgain.set('email',first.get('email') as string);assert.equal((await submit(emailAgain)).code,'duplicate')
  controls.allowChallenge=false;assert.equal((await submit(entry())).status,422);controls.allowChallenge=true
  controls.brokenStorage=true;const retry=entry();assert.equal((await submit(retry)).status,503);controls.brokenStorage=false
  assert.equal((await submit(retry)).status,201)
  await pg.query('update games set capacity=2 where id=$1',[games[0].id])
  assert.equal((await getConfig(env)).games.find(g=>g.id===games[0].id)?.registration_open,false)
  assert.equal((await submit(entry())).code,'capacity')
  const id=(await pg.query<{id:string}>('select id from registrations where reference=$1',[success.reference])).rows[0].id
  const admin=crypto.randomUUID()
  await assert.rejects(pg.query("select review_payment($1,$2,'verified','test')",[admin,id]),/CET_FORBIDDEN/)
  await pg.query('insert into auth.users values ($1)',[admin]); await pg.query('insert into admin_users values ($1)',[admin])
  for(const pay of ['verified','rejected']) await pg.query('select review_payment($1,$2,$3,$4)',[admin,id,pay,'Test verification'])
  assert.equal((await pg.query("select * from audit_log")).rows.length,2)
  assert.equal((await pg.query("select status from registrations where id=$1",[id])).rows[0].status,'rejected')
  await pg.exec('set role anon')
  await assert.rejects(pg.exec('select * from registrations'),/permission denied/)
  await assert.rejects(pg.exec('select * from submit_registration(\'{}\')'),/permission denied/)
  await pg.exec('reset role')
  assert.equal((await pg.query('select public from storage.buckets')).rows[0].public,false)
  await pg.query("update registrations set delete_after=now()-interval '1 hour' where id=$1",[id])
  const {sweep}=await import('../functions/_shared/backend')
  await pg.exec("update receipt_jobs set expires_at=now()-interval '1 hour'")
  await sweep(env)
  assert.equal((await pg.query('select id from registrations where id=$1',[id])).rows.length,0)
  assert.equal((await pg.query('select path from receipt_jobs')).rows.length,0)
  assert.equal(storage.size,4)

  // Two different players may register without email, CNIC number or CNIC photo.
  await pg.exec("update event_settings set id_mode='full_cnic'; update games set capacity=null")
  const references: string[]=[]
  for(let i=0;i<2;i++){
    const form=entry()
    form.set('id_mode','full_cnic')
    form.delete('email')
    form.delete('identification')
    const result=await submit(form)
    assert.equal(result.status,201)
    references.push(result.reference as string)
  }
  assert.notEqual(references[0],references[1])
  const rows=(await pg.query<{email:string|null;identification_mask:string|null;identification_cipher:string|null;cnic_photo_cipher:string|null}>(
    'select email, identification_mask, identification_cipher, cnic_photo_cipher from registrations where reference=any($1::text[])',[references])).rows
  assert.equal(rows.length,2)
  for(const row of rows) assert.deepEqual(row,{email:null,identification_mask:null,identification_cipher:null,cnic_photo_cipher:null})
  const invalidCnic=entry();invalidCnic.set('id_mode','full_cnic');invalidCnic.set('identification','bad')
  assert.equal((await submit(invalidCnic)).status,422)
  const invalidEmail=entry();invalidEmail.set('id_mode','full_cnic');invalidEmail.delete('identification');invalidEmail.set('email','bad')
  assert.equal((await submit(invalidEmail)).status,422)
  const partial=entry();partial.set('id_mode','partial_cnic');partial.delete('identification')
  await pg.exec("update event_settings set id_mode='partial_cnic'")
  assert.equal((await submit(partial)).status,201)
  const requiredStudentId=entry();requiredStudentId.delete('identification')
  await pg.exec("update event_settings set id_mode='student_id'")
  assert.equal((await submit(requiredStudentId)).status,422)
})
