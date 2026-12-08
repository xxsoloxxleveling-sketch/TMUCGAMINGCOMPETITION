import {expect,test} from '@playwright/test'
import {closedConfig} from '../../src/lib/publicEvent'
test('live tournament shows mobile-friendly scoring and real bracket data',async({page})=>{
 await page.route('**/api/config',r=>r.fulfill({json:closedConfig}))
 await page.route('**/api/tournament',r=>r.fulfill({json:{counts:{'pubg-mobile':14,'fc-27':21,'tekken-8':10,'call-of-duty-pc':8},draws:[{slug:'pubg-mobile',revision:1,codes:['PUBG-01','PUBG-02'],results:[],rounds:[[{code:'PUBG-01',place:1,kills:3},{code:'PUBG-02',place:2,kills:2}]],stations:{}},{slug:'tekken-8',revision:1,codes:Array.from({length:10},(_,i)=>'TK-'+String(i+1).padStart(2,'0')),results:[],rounds:[],stations:{}}]}}))
 await page.goto('/');await page.getByRole('link',{name:'View live tournament'}).click();await expect(page).toHaveURL(/\/tournament$/)
 await expect(page.getByRole('heading',{name:'Squad leaderboard'})).toBeVisible()
 await expect(page.locator('.tour-table tbody tr').first()).toContainText('PUBG-01')
 await expect(page.locator('.tour-table tbody tr').first()).toContainText('13')
 await page.getByRole('button',{name:/Tekken 8/}).click()
 await expect(page.getByRole('heading',{name:'Winners bracket / 0 losses'})).toBeVisible()
 await expect(page.getByRole('heading',{name:'Losers bracket / 1 loss'})).toBeVisible()
 await page.setViewportSize({width:375,height:812})
 await expect(page.getByRole('heading',{name:'Tekken 8',exact:true})).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(376)
 await page.getByRole('button',{name:/FC 27/}).click()
 await expect(page.getByRole('heading',{name:'Waiting for official draw'})).toBeVisible()
})
