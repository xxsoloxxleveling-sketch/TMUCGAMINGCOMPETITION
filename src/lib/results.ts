import { lineUp, type SceneName } from './publicEvent'

const standings: Record<SceneName, readonly [string, string, string?]> = {
  pubg: ['RzEsports', 'TalFac', 'ZeroMercy'],
  cod: ['Ibrar Akhtar', 'Musabbar Khan Swati', 'Muhammad Mustafa'],
  fc: ['Nabeel', 'Sarib Javad'],
  tekken: ['Abdullah Khan Swati', 'Faizan Shah', 'Muhammad Hassan'],
}

export const resultsGames = [...lineUp].reverse().map(game => ({
  ...game,
  placements: standings[game.scene].filter(name => name !== undefined),
}))
