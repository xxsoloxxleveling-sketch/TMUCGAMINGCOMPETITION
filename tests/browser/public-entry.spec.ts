import {expect,test,type Page} from '@playwright/test'
import {closedConfig,lineUp,type EventConfig} from '../../src/lib/publicEvent'

// Local fixtures exercise the browser protocol without an external payment or challenge.
const fixture:EventConfig = {
  settings:{...closedConfig.settings, registration_open:true, privacy_notice:'Browser test notice',
    rules:'Browser test rules',easypaisa_number:'LOCAL-TEST',account_holder:'Local fixture',turnstile_site_key:'test'},
  games:closedConfig.games.map(g => ({...g, id:'test-'+g.slug, registration_open:true,fee_pkr:100})),
}
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQZkAAAAASUVORK5CYII=','base64')
async function openSite(page:Page,config=fixture) {
  await page.route('**/api/config',r => r.fulfill({json:config}))
  await page.route('https://challenges.cloudflare.com/**',r => r.fulfill({contentType:'text/javascript',
    body:'window.turnstile={render:(box,opts)=>{box.textContent="Test verification";opts.callback("local-test-token");return "widget"},remove:()=>{}}'}))
  await page.goto('/')
}
async function fillEntry(page:Page) {
  await page.getByLabel('Full name',{exact:true}).fill('Local Test Player')
  await page.getByLabel('Email address').fill('player@example.test')
  await page.getByLabel('Mobile number').fill('03000000000')
  await page.locator('[name="identification"]').fill('ST-001')
  await page.getByLabel('University affiliation').selectOption('other')
  await page.getByLabel('Institution name').fill('Test college')
  await page.getByLabel('Easypaisa transaction ID').fill('LOCAL123456')
  await page.getByLabel('Payment screenshot').setInputFiles({name:'receipt.png',mimeType:'image/png',buffer:png})
  await page.getByRole('checkbox').check()
  await expect(page.getByText('Test verification')).toBeVisible()
}
for (const game of lineUp) {
  test('select and submit '+game.name,async({page}) => {
    await openSite(page)
    const bodies:FormData[]=[]
    await page.route('**/api/register', async route => {
      const req=route.request()
      const body=new Response(new Uint8Array(req.postDataBuffer()!),{headers:{'content-type':req.headers()['content-type']}})
      bodies.push(await body.formData())
      await route.fulfill({status:201,json:{reference:'CET-LOCAL',game:game.name,payment_status:'pending'}})
    })
    await page.getByRole('button',{name:'Select game: '+game.name+' for registration',exact:true}).click()
    await expect(page.getByLabel('Game selection')).toHaveValue(game.slug)
    await fillEntry(page)
    await page.getByRole('button',{name:'Submit registration'}).click()
    await expect(page.getByRole('heading',{name:'Registration received'})).toBeVisible()
    await expect(page.getByText('CET-LOCAL',{exact:true})).toBeVisible()
    await expect(page.getByText('Pending verification',{exact:true})).toBeVisible()
    expect(bodies).toHaveLength(1)
    const form=bodies[0]
    expect(form.get('game_id')).toBe('test-'+game.slug)
    expect(form.get('university_name')).toBe('Test college')
    expect(form.get('fee_pkr')).toBe('100')
    expect(form.get('consent')).toBe('true')
    expect(form.get('privacy_notice')).toBe(fixture.settings.privacy_notice)
    expect(form.get('turnstile_token')).toBe('local-test-token')
    expect(form.get('idempotency_key')).toMatch(/^[a-f0-9-]{36}$/)
    expect((form.get('receipt') as File).size).toBe(png.length)
  })
}
test('interrupted submission keeps its retry key and exposes duplicate feedback',async({page}) => {
  await openSite(page)
  const keys:string[]=[]
  await page.route('**/api/register',async route=>{
    const req=route.request()
    const body=await new Response(new Uint8Array(req.postDataBuffer()!),{headers:{'content-type':req.headers()['content-type']}}).formData()
    keys.push(String(body.get('idempotency_key')))
    if(keys.length===1) await route.abort('connectionreset')
    else await route.fulfill({status:409,json:{code:'duplicate',message:'This transaction has already been submitted.'}})
  })
  await page.getByLabel('Game selection').selectOption('fc-27')
  await fillEntry(page)
  const submit=page.getByRole('button',{name:'Submit registration'})
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('connection was interrupted')
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('already been submitted')
  expect(keys).toHaveLength(2)
  expect(keys[1]).toBe(keys[0])
})
test('conditional ID, institution, team and native field validation',async({page}) => {
  await openSite(page,{settings:{...fixture.settings,id_mode:'partial_cnic'},games:fixture.games.map(g=>({...g,team_size:2}))})
  await page.getByLabel('Game selection').selectOption('pubg-mobile')
  await expect(page.getByLabel('Team name')).toBeVisible()
  await expect(page.getByLabel('Teammate 1 full name')).toBeVisible()
  const id=page.getByLabel('Last four digits of CNIC')
  expect(await id.evaluate(el=>(el as HTMLInputElement).validity.valid)).toBe(true)
  await id.fill('abc1')
  expect(await id.evaluate(el=>(el as HTMLInputElement).validity.patternMismatch)).toBe(true)
  await id.fill('1234')
  expect(await id.evaluate(el=>(el as HTMLInputElement).validity.valid)).toBe(true)
  const affiliation=page.getByLabel('University affiliation')
  await affiliation.selectOption('other')
  expect(await page.getByLabel('Institution name').evaluate(el=>(el as HTMLInputElement).validity.valueMissing)).toBe(true)
  await affiliation.selectOption('none')
  await expect(page.getByLabel('Institution name')).toHaveCount(0)
  const email=page.getByLabel('Email address')
  expect(await email.evaluate(el=>(el as HTMLInputElement).validity.valid)).toBe(true)
  await email.fill('invalid')
  expect(await email.evaluate(el=>(el as HTMLInputElement).validity.typeMismatch)).toBe(true)
  const tx=page.getByLabel('Easypaisa transaction ID')
  await tx.fill('a!b?cd')
  expect(await tx.evaluate(el=>(el as HTMLInputElement).validity.patternMismatch)).toBe(true)
  expect(await page.getByLabel('Payment screenshot').evaluate(el=>(el as HTMLInputElement).validity.valueMissing)).toBe(true)
})
test('closed registration keeps payment details and personal data entry unavailable',async({page}) => {
  await openSite(page,closedConfig)
  await expect(page.getByRole('heading',{name:'Thank you for playing!',exact:true})).toBeVisible()
  await expect(page.locator('#registration')).toContainText('TMUC PLAY')
  await expect(page.locator('#registration form')).toHaveCount(0)
  await expect(page.getByLabel('Game selection')).toHaveCount(0)
  await expect(page.getByLabel('Full name',{exact:true})).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Submit registration'})).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Copy number'})).toHaveCount(0)
  await expect(page.getByText('Pay with Easypaisa',{exact:true})).toHaveCount(0)
  await expect(page.getByRole('link',{name:'Register now',exact:true})).toHaveCount(0)
  await expect(page.locator('.game-meta').filter({hasText:'Registration closed'})).toHaveCount(4)
})

