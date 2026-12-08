import {test} from 'node:test'
import assert from 'node:assert/strict'
import {onRequestPost} from '../functions/api/passes.js'
import {env} from './fixtures/localBackend.js'
test('phone-only pass claim normalizes Pakistani numbers and uses verified challenge', async()=>{
 const original=globalThis.fetch
 let claims=0
 globalThis.fetch=async (input,init)=>{
  const url=String(input)
  if(url.includes('/rpc/admit_request')) return Response.json(true)
  if(url.startsWith('https://challenges.cloudflare.com/')) return Response.json({success:true,hostname:'league.invalid'})
  if(url.includes('/rpc/tournament_pass_codes')) return Response.json({'CET-2026-00001':'FC-01'})
  if(url.includes('/rpc/claim_event_passes_by_phone')){
   claims++
   assert.deepEqual(JSON.parse(String(init?.body)),{p_phone:'3000000000'})
   return Response.json([{serial:'CET-2026-00001'}])
  }
  throw Error('Unexpected request')
 }
 try{
  for(const phone of ['03000000000','+923000000000','00923000000000']){
   const r=await onRequestPost({request:new Request('https://league.invalid/api/passes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone,challenge:'test-token'})}),env,clientIp:'192.0.2.1',waitUntil:()=>{}})
   assert.equal(r.status,200)
   assert.equal((await r.json()).passes.length,1)
  }
  const bad=await onRequestPost({request:new Request('https://league.invalid/api/passes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone:'1234567890',challenge:'test-token'})}),env,clientIp:'192.0.2.1',waitUntil:()=>{}})
  assert.equal(bad.status,400)
  assert.equal(claims,3)
 }finally{globalThis.fetch=original}
})
