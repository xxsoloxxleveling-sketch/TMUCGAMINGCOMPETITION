import {expect,test} from '@playwright/test'
import {closedConfig} from '../../src/lib/publicEvent'
test('E-pass is accessible from homepage with registration closed and returns four distinct squad tickets',async({page})=>{
  await page.route('**/api/config',r=>r.fulfill({json:{...closedConfig,settings:{...closedConfig.settings,turnstile_site_key:'test'}}}))
  await page.route('https://challenges.cloudflare.com/**',r=>r.fulfill({contentType:'text/javascript',body:'window.turnstile={render:(box,o)=>{box.textContent="Human verification ready";o.callback("test-token");return "widget"},remove:()=>{}}'}))
  await page.route('**/api/passes',async r=>{
    expect(r.request().postDataJSON()).toEqual({phone:'03000000000',challenge:'test-token'})
    await r.fulfill({json:{passes:[1,2,3,4].map(slot=>({serial:'CET-2026-0000'+slot,token:'00000000-0000-4000-8000-00000000000'+slot,slot,count:4,game:'PUBG Mobile',slug:'pubg-mobile',holder:'Squad player '+slot,team:'Test squad',checked_in_at:null}))}})
  })
  await page.goto('/')
  await page.locator('.hero-actions').getByRole('link',{name:'Claim E-pass'}).click()
  await expect(page).toHaveURL(/\/passes$/)
  await page.getByLabel('Registered mobile number').fill('03000000000')
  await expect(page.locator('.ep-form input[name="proof"]')).toHaveCount(0)
  await expect(page.locator('.ep-form input[type="tel"]')).toHaveCount(1)
  await page.getByRole('button',{name:'Claim my passes'}).click()
  await expect(page.getByText('4 passes issued')).toBeVisible()
  await expect(page.locator('.ep-ticket')).toHaveCount(4)
  await expect(page.getByAltText('Gate verification QR code')).toHaveCount(4)
  const qr=await page.getByAltText('Gate verification QR code').evaluateAll(imgs=>imgs.map(i=>i.getAttribute('src')))
  expect(new Set(qr).size).toBe(4)
  expect(qr.every(s=>s?.startsWith('data:image/gif;base64,'))).toBe(true)
  await expect(page.getByText('CET-2026-00004')).toBeVisible()
})
