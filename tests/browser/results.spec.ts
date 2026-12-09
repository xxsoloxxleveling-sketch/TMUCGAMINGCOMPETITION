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
    await expect(page.getByRole('button', {name:'Pause', exact:true})).toHaveCount(0)
    await page.getByRole('link', {name:'All results'}).click()
  }
  for (const oldPath of ['/tournament', '/tournamnet']) {
    await page.goto(oldPath)
    await expect(page).toHaveURL(/\/results$/)
    await expect(page.getByRole('heading', {name:'Final results'})).toBeVisible()
  }
})

test('the cinematic animates, pauses, skips and replays on mobile', async ({page}) => {
  await page.setViewportSize({width:390,height:844})
  await page.goto('/results/tekken-8')
  await expect(page.getByText('Final round', {exact:true})).toBeVisible()
  const canvas = page.locator('canvas.match-canvas')
  const frame = () => canvas.evaluate(node => (node as HTMLCanvasElement).toDataURL())
  const firstFrame = await frame()
  await expect.poll(frame).not.toBe(firstFrame)
  await page.getByRole('button', {name:'Pause', exact:true}).click()
  await expect(page.getByRole('button', {name:'Resume', exact:true})).toBeVisible()
  await page.getByRole('button', {name:'Show standings'}).click()
  await expect(page.getByRole('heading', {name:'Final placements'})).toBeVisible()
  await expect(page.locator('.reveal-name')).toHaveText('Abdullah Khan Swati')
  await page.getByRole('button', {name:'Replay cinematic'}).click()
  await expect(page.getByText('Final round', {exact:true})).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('PUBG reveals bronze, silver and the champion after the duel', async ({page}) => {
  await page.goto('/results/pubg-mobile')
  await expect(page.getByText('The last two', {exact:true})).toBeVisible()
  const reveal = page.locator('.reveal-name')
  await expect(reveal).toHaveText('ZeroMercy', {timeout:12000})
  await expect(reveal).toHaveText('TalFac')
  await expect(reveal).toHaveText('RzEsports')
  await expect(page.getByRole('heading', {name:'Final placements'})).toBeVisible()
})
