import { expect,test } from '@playwright/test'
import { env,localBackend } from '../fixtures/localBackend'
import { onRequestGet } from '../../functions/api/config'
import { onRequestPost } from '../../functions/api/register'
import { decryptCnicPhoto } from '../../functions/_shared/identification'

for (const provideOptional of [true,false]) test('browser entry persists with optional details '+(provideOptional?'provided':'omitted'),async({page,baseURL})=>{
  const {pg,storage,transport}=await localBackend(new URL(baseURL!).hostname)
  const original=globalThis.fetch
  const tasks:Promise<unknown>[]=[]
  try {
    globalThis.fetch=transport as typeof fetch
    await pg.exec(`update event_settings set rules='Local fixture rules',privacy_notice='Local fixture notice',
      identification_approved=true,privacy_approved=true,retention_days=30,easypaisa_number='03000000000',
      account_holder='Local fixture',id_mode='full_cnic',registration_open=true;
      update games set fee_pkr=600,registration_open=true,capacity=1 where slug='tekken-8'`)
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
    const email=page.getByLabel('Email address')
    const cnic=page.getByLabel('Full CNIC number')
    await expect(email).not.toHaveAttribute('required','')
    await expect(cnic).not.toHaveAttribute('required','')
    if(provideOptional){
      await email.fill('local@example.invalid')
      await cnic.fill('00000-0000000-0')
    }
    const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4wSUCAAKEAOcA1FO6AAAAAElFTkSuQmCC','base64')
    const photo=page.getByLabel('CNIC photo')
    const mobile=page.getByLabel('Mobile number')
    await expect(photo).not.toHaveAttribute('required', '')
    await expect(mobile).toHaveAttribute('required', '')
    expect(await mobile.evaluate(el=>(el as HTMLInputElement).validity.valueMissing)).toBe(true)
    if(provideOptional) await photo.setInputFiles({name:'synthetic-id.png',mimeType:'image/png',buffer:image})
    await mobile.fill('03000000000')
    await page.getByLabel('University affiliation').selectOption('other')
    await page.getByLabel('Institution name').fill('Test college')
    await page.getByLabel('Easypaisa transaction ID').fill('FIXTURE1234')
    await page.getByLabel('Payment screenshot').setInputFiles({name:'test.png',mimeType:'image/png',
      buffer:image})
    await page.getByRole('checkbox').check()
    await page.getByRole('button',{name:'Submit registration'}).click()
    await expect(page.getByRole('heading',{name:'Registration received'})).toBeVisible()
    const {rows}=await pg.query<{reference:string;receipt_path:string;payment_status:string;payment_amount:number;email:string|null;identification_mask:string|null;cnic_photo_cipher:string|null}>('select * from registrations')
    expect(rows).toHaveLength(1)
    await expect(page.getByText(rows[0].reference,{exact:true})).toBeVisible()
    expect(rows[0].payment_status).toBe('pending')
    expect(rows[0].payment_amount).toBe(600)
    if(provideOptional){
      expect(rows[0].email).toBe('local@example.invalid')
      expect(rows[0].cnic_photo_cipher).toMatch(/^v1\.png\./)
      expect(rows[0].cnic_photo_cipher).not.toContain(image.toString('base64'))
      const decoded=await decryptCnicPhoto(env.IDENTIFICATION_KEY,rows[0].cnic_photo_cipher!)
      expect(Buffer.from(await decoded.arrayBuffer())).toEqual(image)
    } else {
      expect(rows[0].email).toBeNull()
      expect(rows[0].identification_mask).toBeNull()
      expect(rows[0].cnic_photo_cipher).toBeNull()
    }
    expect(storage.get(rows[0].receipt_path)?.type).toBe('image/png')
    await page.reload()
    await expect(page.getByRole('heading',{name:'Thank you for playing!',exact:true})).toBeVisible()
    await expect(page.getByLabel('Game selection')).toHaveCount(0)
    await expect(page.getByRole('button',{name:'Submit registration'})).toHaveCount(0)
    await expect(page.getByRole('button',{name:'Copy number'})).toHaveCount(0)
  } finally {
    await Promise.all(tasks)
    globalThis.fetch=original
    await pg.close()
  }
})

