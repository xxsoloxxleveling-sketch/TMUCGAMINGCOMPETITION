import { expect,test } from '@playwright/test'
import { env,localBackend } from '../fixtures/localBackend'
import { onRequestGet } from '../../functions/api/config'
import { onRequestPost } from '../../functions/api/register'

test('browser entry persists through the Pages functions and PostgreSQL migration',async({page,baseURL})=>{
  const {pg,storage,transport}=await localBackend(new URL(baseURL!).hostname)
  const original=globalThis.fetch
  const tasks:Promise<unknown>[]=[]
  try {
    globalThis.fetch=transport as typeof fetch
    await pg.exec(`update event_settings set rules='Local fixture rules',privacy_notice='Local fixture notice',
      identification_approved=true,privacy_approved=true,retention_days=30,easypaisa_number='03000000000',
      account_holder='Local fixture',registration_open=true;
      update games set fee_pkr=500,registration_open=true,capacity=1 where slug='tekken-8'`)
    await page.route('**/api/{config,register}',async route=>{
      const browserRequest=route.request(), writing=browserRequest.method()==='POST'
      const request=new Request(browserRequest.url(),{method:browserRequest.method(),headers:browserRequest.headers(),
        body:writing?new Uint8Array(browserRequest.postDataBuffer()!):undefined})
      const context={env,request,waitUntil:(p:Promise<unknown>)=>tasks.push(p)}
      const response=writing?await onRequestPost(context):await onRequestGet(context)
      await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()})
    })
    await page.route('https://challenges.cloudflare.com/**',r=>r.fulfill({contentType:'text/javascript',
      body:'window.turnstile={render:(_,o)=>{o.callback("fixture-token");return "widget"},remove:()=>{}}'}))
    await page.goto('/')
    await page.getByRole('button',{name:'Select game: Tekken 8 for registration'}).click()
    await page.getByLabel('Full name',{exact:true}).fill('Local Fixture')
    await page.getByLabel('Email address').fill('local@example.invalid')
    await page.getByLabel('Student ID').fill('TEST-77')
    await page.getByLabel('University affiliation').selectOption('other')
    await page.getByLabel('Institution name').fill('Test college')
    await page.getByLabel('Easypaisa transaction ID').fill('FIXTURE1234')
    await page.getByLabel('Payment screenshot').setInputFiles({name:'test.png',mimeType:'image/png',
      buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4wSUCAAKEAOcA1FO6AAAAAElFTkSuQmCC','base64')})
    await page.getByRole('checkbox').check()
    await page.getByRole('button',{name:'Submit registration'}).click()
    await expect(page.getByRole('heading',{name:'Registration received'})).toBeVisible()
    const {rows}=await pg.query<{reference:string;receipt_path:string;payment_status:string}>('select * from registrations')
    expect(rows).toHaveLength(1)
    await expect(page.getByText(rows[0].reference,{exact:true})).toBeVisible()
    expect(rows[0].payment_status).toBe('pending')
    expect(storage.get(rows[0].receipt_path)?.type).toBe('image/png')
    await page.reload()
    await page.getByLabel('Game selection').selectOption('tekken-8')
    await expect(page.getByRole('button',{name:'Submit registration'})).toBeDisabled()
    await expect(page.getByRole('button',{name:'Copy number'})).toHaveCount(0)
  } finally {
    await Promise.all(tasks)
    globalThis.fetch=original
    await pg.close()
  }
})

