import { useEffect, useState } from 'react'
import ChampionAura from '../components/ChampionAura'
import { resultsGames } from '../lib/results'
import '../styles/results.css'

const placeLabels = ['1st place', '2nd place', '3rd place']

export default function Results() {
  const [, , slug, extra] = location.pathname.replace(/\/+$/, '').split('/')
  const game = extra ? undefined : resultsGames.find(entry => entry.slug === slug)
  const [paused, setPaused] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    document.title = game ? `${game.name} Results | CET Gaming League` : 'Final Results | CET Gaming League'
  }, [game])
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const update = (event: MediaQueryListEvent) => setReducedMotion(event.matches)
    motion.addEventListener('change', update)
    return () => motion.removeEventListener('change', update)
  }, [])

  return <div className="results-page">
    <a href="#results-content" className="results-skip">Skip to results</a>
    <header className="results-header results-width">
      <a className="results-brand" href="/">CET <span>Gaming League</span></a>
      <a className="results-home" href={slug ? '/results' : '/'}>{slug ? '← All results' : '← Event home'}</a>
    </header>
    <main id="results-content" className="results-width">
      {game ? <>
        <section className={`result-winner result-theme-${game.scene}`} aria-labelledby="result-title">
          <div className="winner-copy">
            <h1 id="result-title">{game.name} results</h1>
            <p className="pixel-label winner-label">1st place · Champion</p>
            <p className="winner-name">{game.placements[0]}</p>
          </div>
          <div className="winner-visual">
            <img src={`/arcade/${game.scene}.png`} alt="" width={320} height={180} />
            <ChampionAura scene={game.scene} paused={paused || reducedMotion}/>
          </div>
          {!reducedMotion && <button type="button" className="motion-toggle" onClick={() => setPaused(value => !value)}>
            {paused ? 'Play aura' : 'Pause aura'}
          </button>}
        </section>
        <section className="result-podium result-theme-block" aria-labelledby="placements-title">
          <h2 id="placements-title">Final placements</h2>
          <ol>{game.placements.map((name, index) => <li key={name} className={`placement-${index + 1}`}>
            <span className="pixel-label">{placeLabels[index]}</span><strong>{name}</strong>
          </li>)}</ol>
        </section>
        <nav className="results-switch" aria-label="Game results">
          {resultsGames.map(entry => <a key={entry.slug} aria-current={entry.slug === game.slug ? 'page' : undefined}
            className={`result-theme-${entry.scene}`} href={`/results/${entry.slug}`}>{entry.name}</a>)}
        </nav>
      </> : slug ? <section className="results-intro">
        <h1>Game result unavailable</h1><a className="results-home" href="/results">View all results →</a>
      </section> : <>
        <section className="results-intro" aria-labelledby="results-title">
          <p className="pixel-label">TMUC Abbottabad · 9 Dec 2026</p>
          <h1 id="results-title">Final results</h1>
        </section>
        <div className="result-grid">{resultsGames.map(entry => <a key={entry.slug} href={`/results/${entry.slug}`}
          className={`result-card result-theme-${entry.scene}`}>
          <div className="result-card-art"><img src={`/arcade/${entry.scene}.png`} alt="" width={320} height={180}/></div>
          <div className="result-card-body">
            <div><h2>{entry.name}</h2><p><span className="pixel-label">1st</span> {entry.placements[0]}</p></div>
            <span className="result-card-arrow" aria-hidden="true">↗</span>
          </div>
        </a>)}</div>
      </>}
    </main>
  </div>
}
