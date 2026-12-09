import { expect, test } from '@playwright/test'

const results = [
  ['pubg-mobile', 'PUBG Mobile', 'RzEsports', 'TalFac', 'ZeroMercy'],
  ['call-of-duty-pc', 'Call of Duty PC', 'Ibrar Akhtar', 'Musabbar Khan Swati', 'Muhammad Mustafa'],
  ['fc-27', 'FC 27', 'Nabeel', 'Sarib Javad'],
  ['tekken-8', 'Tekken 8', 'Abdullah Khan Swati', 'Faizan Shah', 'Muhammad Hassan'],
]

test('public results link to each podium and replace the old tournament URL', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  await page.getByRole('link', {name:'View all results'}).click()
  await expect(page).toHaveURL(/\/results$/)

  for (const [slug, game, ...placements] of results) {
    await page.getByRole('link', {name:new RegExp(game)}).click()
    await expect(page).toHaveURL(new RegExp('/results/' + slug + '$'))
    await expect(page.getByRole('heading', {name:game + ' results'})).toBeVisible()
    const podium = page.getByRole('region', {name:'Final placements'})
    await expect(podium.getByRole('listitem')).toHaveCount(placements.length)
    for (const [index, player] of placements.entries()) {
      await expect(podium.getByRole('listitem').nth(index)).toContainText(player)
    }
    await expect(page.getByRole('button', {name:'Pause aura'})).toHaveCount(0)
    await page.getByRole('link', {name:'All results'}).click()
  }
  for (const oldPath of ['/tournament', '/tournamnet']) {
    await page.goto(oldPath)
    await expect(page).toHaveURL(/\/results$/)
    await expect(page.getByRole('heading', {name:'Final results'})).toBeVisible()
  }
})

test('the champion aura animates and can be paused on mobile', async ({page}) => {
  await page.setViewportSize({width:390,height:844})
  await page.goto('/results/tekken-8')
  await expect(page.getByText('Abdullah Khan Swati', {exact:true}).first()).toBeVisible()
  const canvas = page.locator('canvas.champion-aura')
  const frame = () => canvas.evaluate(node => (node as HTMLCanvasElement).toDataURL())
  const firstFrame = await frame()
  await expect.poll(frame).not.toBe(firstFrame)
  await page.getByRole('button', {name:'Pause aura'}).click()
  await expect(page.getByRole('button', {name:'Play aura'})).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
