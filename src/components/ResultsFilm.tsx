import { useEffect, useRef, useState } from 'react'
import { animate } from '../animations/engine/clock'
import { championDuration, drawResultsFilm, films, matchDuration, revealDuration } from '../animations/resultsFilm'
import type { SceneName } from '../lib/publicEvent'

export const placeLabels = ['1st place', '2nd place', '3rd place']

function shotAt(time: number, positions: number, climax: number) {
  if (time < 2.1) return 0
  if (time < climax) return 1
  if (time < matchDuration) return 2
  return 3 + Math.min(positions - 1, Math.floor((time - matchDuration) / revealDuration))
}

export default function ResultsFilm({scene, names, reducedMotion, onComplete}: {
  scene: SceneName
  names: readonly string[]
  reducedMotion: boolean
  onComplete: (complete: boolean) => void
}) {
  const duration = matchDuration + (names.length - 1) * revealDuration + championDuration
  const canvas = useRef<HTMLCanvasElement>(null)
  const progress = useRef<HTMLProgressElement>(null)
  const elapsed = useRef(0)
  const [shot, setShot] = useState(0)
  const [mode, setMode] = useState<'playing' | 'paused' | 'finished'>('playing')
  const rank = reducedMotion ? 1 : shot >= 3 ? names.length - (shot - 3) : null

  useEffect(() => {
    const frame = canvas.current?.getContext('2d', {alpha:false})
    if (!frame) {
      setMode('finished')
      onComplete(true)
      return
    }
    const context = frame
    function render() {
      const time = reducedMotion ? duration : elapsed.current
      const next = shotAt(time, names.length, films[scene].climax)
      const rank = next >= 3 ? names.length - next + 3 : null
      drawResultsFilm(context, scene, time, rank)
      setShot(next)
      if (progress.current) progress.current.value = time
    }
    render()
    if (reducedMotion || mode !== 'playing') return
    return animate(delta => {
      elapsed.current = Math.min(elapsed.current + delta, duration)
      render()
      if (elapsed.current === duration) {
        setMode('finished')
        onComplete(true)
      }
    })
  }, [duration, mode, names.length, onComplete, reducedMotion, scene])

  function replay() {
    elapsed.current = 0
    setShot(0)
    onComplete(false)
    setMode('playing')
  }

  function skip() {
    elapsed.current = duration
    setMode('finished')
    onComplete(true)
    requestAnimationFrame(() => document.getElementById('placements-title')?.focus())
  }

  return <>
    <div className="match-screen" data-paused={mode === 'paused'} data-rank={rank ?? undefined} data-static={reducedMotion || undefined}>
      <canvas className="match-canvas" ref={canvas} width={320} height={180} aria-hidden="true"/>
      {rank === null && <p key={shot} className="match-caption pixel-label">{films[scene].chapters[shot]}</p>}
      <div className="match-reveal" aria-live="polite" aria-atomic="true">
        {rank !== null && <div key={rank} className="reveal-plate">
            <p className="pixel-label">{placeLabels[rank - 1]}{rank === 1 && ' · Champion'}</p>
            <p className="reveal-name">{names[rank - 1]}</p>
        </div>}
      </div>
    </div>
    {!reducedMotion && <>
      <progress className="match-progress" ref={progress} max={duration} value={0} aria-label="Replay progress"/>
      <div className="match-controls">
        {mode === 'finished' ? <button type="button" onClick={replay}>Replay cinematic</button> :
          <button type="button" onClick={() => setMode(mode === 'playing' ? 'paused' : 'playing')}>
            {mode === 'playing' ? 'Pause' : 'Resume'}
          </button>}
        {mode !== 'finished' && <button type="button" onClick={skip}>Show standings</button>}
      </div>
    </>}
  </>
}
