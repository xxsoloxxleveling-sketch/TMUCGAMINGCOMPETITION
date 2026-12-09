import { useEffect, useRef } from 'react'
import { animate } from '../animations/engine/clock'
import type { SceneName } from '../lib/publicEvent'

const sprites: Record<SceneName, { colors: [string, string]; shape: string[] }> = {
  pubg: {
    colors: ['#ffa041', '#fff2b4'],
    shape: [
      '...#####...', '.##+++++##.', '#+++++++++#',
      '###########', '#***###***#', '#***#+#***#',
      '#***#+#***#', '#***#+#***#', '#***###***#',
      '###########',
    ],
  },
  cod: {
    colors: ['#7fd6ea', '#e5fff9'],
    shape: [
      '.....#.....', '...#####...', '..#++#++#..',
      '.#++...++#.', '.#+..*..+#.', '###+***+###',
      '.#+..*..+#.', '.#++...++#.', '..#++#++#..',
      '...#####...', '.....#.....',
    ],
  },
  fc: {
    colors: ['#bce83b', '#f4ffcb'],
    shape: [
      '.#########.', '##+++++++##', '#.#+***+#.#',
      '#.#+***+#.#', '.##+++++##.', '...#+*+#...',
      '....#+#....', '....#+#....', '...##+##...',
      '..#*****#..', '..#######..',
    ],
  },
  tekken: {
    colors: ['#ff609d', '#ffe2fb'],
    shape: [
      '...##.##...', '..#*##**#..', '.##*#**#*#.',
      '#**#***#*#.', '#*###++#*#.', '#*++++++#..',
      '.#++++++#..', '..#++++#...', '...#+++#...',
      '...#+++#...', '...#####...',
    ],
  },
}

function drawAura(context: CanvasRenderingContext2D, scene: SceneName, seconds: number) {
  const { colors: [accent, light], shape } = sprites[scene]
  const { width, height } = context.canvas
  context.clearRect(0, 0, width, height)
  const x = width / 2
  const y = height / 2
  const step = Math.floor(seconds * 8)

  // Overlay concentric pixel rings and sparks on the game scene.
  for (let ring = 0; ring < 3; ring++) {
    const phase = (step + ring * 6) % 18
    const radius = 20 + phase
    context.fillStyle = ring === 0 ? light : accent
    context.globalAlpha = .18 + (18 - phase) / 36
    for (let point = 0; point < 48; point++) {
      const angle = point / 48 * Math.PI * 2
      const block = point % 4 === 0 ? 3 : 2
      context.fillRect(Math.round(x + Math.cos(angle) * radius * 1.21),
        Math.round(y + Math.sin(angle) * radius * .8), block, block)
    }
  }

  for (let spark = 0; spark < 28; spark++) {
    const phase = (step + spark * 13) % 23
    const angle = spark * 2.39996
    const distance = 17 + phase
    const px = Math.round(x + Math.cos(angle) * distance * 1.45)
    const py = Math.round(y + Math.sin(angle) * distance * .88)
    context.fillStyle = spark % 5 === 0 ? light : accent
    context.globalAlpha = .25 + (23 - phase) / 38
    context.fillRect(px, py, spark % 5 === 0 ? 3 : 2, 2)
    if (spark % 5 === 0) context.fillRect(px + 1, py - 1, 1, 4)
  }

  context.fillStyle = accent
  context.globalAlpha = .58
  for (let dot = 0; dot < 14; dot++) {
    const drift = (step + dot * 3) % 16
    switch (scene) {
      case 'pubg': {
        // Flare embers rise past the supply crate.
        const spread = (dot * 17) % 70 - 35
        context.fillRect(x + spread, y + 39 - drift * 4, 2, drift < 10 ? 3 : 1)
        break
      }
      case 'cod': {
        // A single radar sweep turns through the reticle.
        const heading = step * Math.PI / 24
        context.fillRect(Math.round(x + Math.cos(heading) * (26 + dot * 2)),
          Math.round(y + Math.sin(heading) * (26 + dot * 2) * .62), 2, 2)
        break
      }
      case 'fc':
        // Stadium celebration sparks fan out and fall to the pitch.
        context.fillRect(x + (dot % 2 ? 1 : -1) * (18 + drift * 2),
          y - 35 + Math.round(drift * drift / 8) + (dot % 4) * 3, 2, 2)
        break
      case 'tekken':
        // Diagonal sparks split into short stepped bolts.
        context.fillRect(x + (dot % 2 ? 1 : -1) * (24 + drift * 2),
          y - 25 + drift * 3 + (dot % 3) * 8, 3, 2)
        break
    }
  }

  context.globalAlpha = 1
  const lift = Math.round(Math.sin(seconds * 3) * 2)
  const palette: Record<string, string> = { '#': '#151520', '+': accent, '*': light }
  const size = 4
  shape.forEach((row, rowIndex) => {
    Array.from(row).forEach((pixel, column) => {
      if (pixel === '.') return
      context.fillStyle = palette[pixel]
      context.fillRect(x - 22 + column * size, y - 22 + rowIndex * size + lift, size, size)
    })
  })
}

export default function ChampionAura({ scene, paused }: { scene: SceneName; paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const seconds = useRef(.65)
  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let stop: (() => void) | undefined
    const renderFrame = () => drawAura(context, scene, seconds.current)
    function sync() {
      stop?.()
      stop = undefined
      if (!paused && !motion.matches) stop = animate(delta => {
        seconds.current += delta
        renderFrame()
      })
    }
    renderFrame()
    sync()
    motion.addEventListener('change', sync)
    return () => {
      stop?.()
      motion.removeEventListener('change', sync)
    }
  }, [scene, paused])

  return <canvas ref={canvas} className="champion-aura" width={144} height={96} aria-hidden="true"/>
}
