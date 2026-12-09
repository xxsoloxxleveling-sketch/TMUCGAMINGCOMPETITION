import { useEffect, useState } from 'react'
import ArcadeScene from '../animations/ArcadeScene'

const startupKey = 'cet-arcade-startup-v3'
const startupDuration = 880
const reducedMotion = '(prefers-reduced-motion: reduce)'

function shouldPlayStartup() {
  if (window.matchMedia(reducedMotion).matches) return false
  if (window.location.hash && window.location.hash !== '#top') return false
  try {
    return sessionStorage.getItem(startupKey) !== 'seen'
  } catch {
    return true
  }
}

export default function Hero({ motionPaused, onToggleMotion, registrationOpen, registrationClosed }: {
  motionPaused: boolean
  onToggleMotion: () => void
  registrationOpen: boolean
  registrationClosed: boolean
}) {
  const [starting, setStarting] = useState(shouldPlayStartup)

  useEffect(() => {
    if (!starting) return
    try {
      sessionStorage.setItem(startupKey, 'seen')
    } catch {
      // The startup still plays when storage is unavailable.
    }
    const finish = () => setStarting(false)
    const motion = window.matchMedia(reducedMotion)
    const finishForReducedMotion = (event: MediaQueryListEvent) => {
      if (event.matches) finish()
    }
    const timer = window.setTimeout(finish, startupDuration)
    window.addEventListener('hashchange', finish)
    motion.addEventListener('change', finishForReducedMotion)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('hashchange', finish)
      motion.removeEventListener('change', finishForReducedMotion)
    }
  }, [starting])

  return <section className="cet-hero cet-wrap" aria-labelledby="hero-title" data-starting={starting || undefined}>
    <div className="hero-copy">
      <p className="cet-kicker hero-kicker"><span className="mini-steps" aria-hidden="true"/><span><strong>TMUC Abbottabad</strong> presents</span></p>
      <h1 id="hero-title" className="hero-title">
        <span className="hero-title-name">CET GAMING</span>{' '}<br/>
        <span className="hero-title-league">LEAGUE</span>
        <span className="hero-title-pixels" aria-hidden="true"/>
      </h1>
      <p className="hero-tag">{registrationClosed?"GG. Thanks for playing.":"Insert skill. Win glory."}</p>
      <p className="hero-intro">{registrationClosed?"Thank you to every participant who played at TMUC PLAY. Registrations are officially closed.":"Four games. One arena. Your next challenge."}</p>
      <div className="hero-actions">
        <a href="/passes" className="cet-button">Claim E-pass</a>
        {registrationOpen?<a href="#registration" className="cet-text-link">Register now</a>:<a href="/tournament" className="cet-text-link">Tournament results</a>}
        <a href="#games" className="cet-text-link">Explore the games</a>
      </div>
    </div>
    <figure className="hero-art">
      <div className="hero-screen">
        <ArcadeScene scene="hero" paused={starting || motionPaused}/>
        <span className="hero-screen-corners" aria-hidden="true"/>
        <span className="hero-marquee" aria-hidden="true"/>
      </div>
      <figcaption>
        <span><i className="hero-power" aria-hidden="true"/> CET ARCADE</span>
        <button type="button" onClick={() => { setStarting(false); onToggleMotion() }}
          aria-label={motionPaused ? 'Play all arcade animations' : 'Pause all arcade animations'}>
          <b className={motionPaused ? 'play-icon' : 'pause-icon'} aria-hidden="true"/>{motionPaused ? 'Play' : 'Pause'}
        </button>
      </figcaption>
    </figure>
  </section>
}
