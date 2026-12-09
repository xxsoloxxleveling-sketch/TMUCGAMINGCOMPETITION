import { useCallback, useEffect, useRef, useState } from 'react'
import ArcadeScene from '../animations/ArcadeScene'
import Hero from '../components/Hero'
import Team from '../components/Team'
import { referralFee } from '../../shared/referralPricing'
import PlayerEntry from '../components/registration/PlayerEntry'
import { available, closedConfig, eventNotices, formatDate, formatFee, lineUp, type EventConfig } from '../lib/publicEvent'
import '../styles/public.css'
import '../styles/hero.css'
import '../styles/tournament.css'

function Mark() {
  return <svg className="cet-mark" width="46" height="40" viewBox="0 0 46 40" aria-hidden="true">
    <path fill="currentColor" d="M13 3h28l-4 8H15l-3 6h20l-4 8H8l-3 6h23l-4 8H0v-9L13 3Z"/>
    <path fill="currentColor" d="M39 15h7l-4 8h-7zm-7 13h7l-4 8h-7z"/>
  </svg>
}
function Brand() {
  return <a className="cet-brand" href="#top" aria-label="CET Gaming League home"><Mark/><span>CET GAMING<br/>LEAGUE</span></a>
}
const links = [['Results', '/results'], ['Games', 'games'], ['Event info', 'event-info'], ['Thank you', 'registration'], ['E-pass', '/passes'], ['Team', 'team'], ['Rules', 'rules']]
function Header({registrationOpen}:{registrationOpen:boolean}) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  return <header className="cet-nav"><div className="cet-wrap cet-nav-inner">
    <Brand/>
    <nav aria-label="Main navigation" id="cet-navigation" className={open ? 'is-open' : ''} onKeyDown={e => {
      if (e.key === 'Escape') { setOpen(false); toggle.current?.focus() }
    }}>{links.map(([label,id]) => <a key={id} href={id.startsWith('/') ? id : '#' + id} onClick={() => setOpen(false)}>{id==='registration'&&registrationOpen?'Registration':label}</a>)}</nav>
    <a href="/passes" className="cet-button nav-cta" onClick={() => setOpen(false)}>Claim E-pass</a>
    <button type="button" ref={toggle} className="cet-menu" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-controls="cet-navigation" aria-expanded={open}
      onClick={() => setOpen(!open)}><span/><span/></button>
  </div></header>
}
export default function Public() {
  const [config, setConfig] = useState<EventConfig>(closedConfig)
  const [loadError,setLoadError] = useState(false)
  const [loaded,setLoaded] = useState(false)
  const [retry,setRetry] = useState(0)
  const [gameSlug,setGameSlug] = useState('')
  const [motionPaused,setMotionPaused] = useState(false)
  const select = useRef<HTMLSelectElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/config', {signal: controller.signal, cache: 'no-store'}).then(async r => {
      if (!r.ok) throw Error()
      const data: EventConfig = await r.json()
      if (!data.settings || !Array.isArray(data.games)) throw Error()
      setConfig(data)
      setLoadError(false)
      setLoaded(true)
    }).catch(() => {if (!controller.signal.aborted) {setConfig(closedConfig); setLoadError(true); setLoaded(true)}})
    return () => controller.abort()
  },[retry])
  const choose = useCallback((slug: string) => {
    setGameSlug(slug)
    // Navigate only after React commits the selected game. Moving focus while the
    // pointer is being released can otherwise move the narrow mobile viewport.
    requestAnimationFrame(() => {
      document.getElementById('registration')?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
      select.current?.focus({preventScroll: true})
    })
  },[])
  const {settings,games} = config
  const accepting = games.some(g=>available(settings,g))
  const closed = loaded && !loadError && !accepting
  const contact = settings.contact_number || (accepting ? eventNotices.contact : '')
  return <div className="cet" id="top">
    <a className="cet-skip" href="#main">Skip to content</a>
    <Header registrationOpen={accepting}/>
    <main id="main">
      <Hero motionPaused={motionPaused} onToggleMotion={() => setMotionPaused(value => !value)} registrationOpen={accepting} registrationClosed={closed}/>
      <aside className="event-strip" aria-label="Tournament at a glance"><div className="cet-wrap strip-inner">
        <span><b>Organiser</b> TMUC Abbottabad</span><i aria-hidden="true"/>
        <span><b>Lineup</b> Four games</span><i aria-hidden="true"/>
        <span><b>Event date</b> {formatDate(settings.event_date)}</span>
      </div></aside>
      <div className="cet-wrap"><section className="tour-home-link"><div><h2>Final results</h2><p>See the champions and final placements for all four games.</p></div><a href="/results" className="cet-button">View all results</a></section></div>
      <section id="games" className="cet-games cet-wrap" aria-labelledby="games-title">
        <p className="cet-kicker"><span className="mini-steps" aria-hidden="true"/>01–04 / The games</p>
        <h2 id="games-title">{closed?"The battlegrounds":"Choose your battleground"}</h2>
        <div className="game-grid">{lineUp.map((item,i) => {
          const game = games.find(g => g.slug === item.slug)
          const isOpen = available(settings,game)
          const discount = referralFee(game?.fee_pkr ?? null, settings.tmuc_referral_fee_pkr)
          return <article key={item.slug} className={'game-card game-' + item.scene}>
            <div className="game-art"><ArcadeScene scene={item.scene} paused={motionPaused}/></div>
            <div className="game-card-inner">
              <div className="game-head"><div><p className="game-type">Game 0{i+1} <span>/</span> {item.genre}</p><h3>{item.name}</h3></div>
              {isOpen
                ? <button type="button" className="game-select" aria-label={'Select game: ' + item.name + ' for registration'} onClick={() => choose(item.slug)}>Select game</button>
                : <a href={'/results/' + item.slug} className="cet-text-link" aria-label={'View ' + item.name + ' results'}>Results →</a>}</div>
              <div className="game-meta"><span><i className={isOpen ? 'open-light' : ''}/>{isOpen ? 'Registration open' : loaded&&!loadError?'Registration closed':'Registration unavailable'}</span>{game?.platform && <span>{game.platform}</span>}
              {isOpen && game?.fee_pkr != null && <span>{formatFee(game)}{discount !== null ? ' standard' : ''}</span>}
              {isOpen && discount !== null && <span>PKR {discount.toLocaleString('en-PK')} with a TMUC student reference</span>}{game?.format && <span>{game.format}</span>}</div>
            </div>
          </article>
        })}</div>
      </section>
      <section className="cet-info" id="event-info" aria-labelledby="info-title"><div className="cet-wrap info-grid">
        <div><p className="cet-kicker"><span className="mini-steps" aria-hidden="true"/>Tournament guide</p><h2 id="info-title">Event info</h2></div>
        <dl className="event-facts">
          <div><dt>Event date</dt><dd>{formatDate(settings.event_date)}</dd></div>
          <div><dt>Venue</dt><dd>{settings.venue || 'To be announced'}</dd></div>
          {accepting?<div><dt>Entry deadline</dt><dd>{formatDate(settings.registration_deadline,true)}</dd></div>:<div><dt>Registration</dt><dd>{closed?'Closed':'Unavailable'}</dd></div>}
          {contact&&<div><dt>Organiser contact</dt><dd><a href={'tel:' + contact.replace(/[^\d+]/g, '')}>{contact}</a></dd></div>}
        </dl>
      </div></section>
      {accepting?<PlayerEntry config={config} slug={gameSlug} onGame={setGameSlug} selectRef={select} loadError={loadError} reload={() => setRetry(v => v+1)}/>:<section id="registration" className="cet-wrap cet-finale" aria-labelledby="finale-title"><div className="cet-finale-inner"><div className="finale-emblem" aria-hidden="true"><svg viewBox="0 0 32 32" shapeRendering="crispEdges"><path fill="#17141f" d="M6 2h20v3h5v12h-6v5h-5v4h6v5H6v-5h6v-4H7v-5H1V5h5z"/><path fill="#ffab32" d="M8 4h16v13h-4v4h-3v6h7v2H8v-2h7v-6h-3v-4H8zM3 7h3v8H3zM26 7h3v8h-3z"/><path fill="#fff0a6" d="M10 6h3v10h-3zM13 6h9v2h-9z"/><path fill="#d97620" d="M20 10h2v6h-2zM18 16h4v3h-4z"/></svg></div><div><p className="cet-kicker finale-kicker"><span className="mini-steps" aria-hidden="true"/>{closed?"GG / EVENT COMPLETE":"REGISTRATION STATUS"}</p><h2 id="finale-title">{closed?"Thank you for playing!":loadError?"Registration unavailable":"Checking registration status…"}</h2><p>{closed?"Thank you to all participants for playing at TMUC PLAY! Your energy, skill and sportsmanship made the CET Gaming League a memorable event.":loadError?"We could not confirm the current registration status.":"Please wait while we load the event details."}</p>{closed?<><span className="finale-closed">REGISTRATIONS CLOSED</span><p>All four games are closed for new entries. Final results and existing E-passes are available.</p><div className="finale-actions"><a className="cet-button" href="/results">View tournament results</a><a className="cet-text-link" href="/passes">Your E-pass</a></div></>:loadError?<button className="cet-button" onClick={()=>setRetry(v=>v+1)}>Refresh status</button>:null}</div></div></section>}
      <section id="passes" className="cet-wrap" style={{paddingBlock:"2rem"}} aria-labelledby="epass-home"><p className="cet-kicker">Official player access</p><h2 id="epass-home">Your tournament E-pass</h2><p>Approved players and PUBG squads can claim their individual gate passes.</p><a className="cet-button" href="/passes">Get your E-pass</a></section>
      <Team/>
      <section id="rules" className="cet-rules cet-wrap" aria-labelledby="rules-title"><div><p className="cet-kicker"><span className="mini-steps" aria-hidden="true"/>Player handbook</p><h2 id="rules-title">Rules &amp; privacy</h2></div>
        <div className="rule-list"><details><summary>Tournament rules</summary><p>{settings.rules || eventNotices.rules}</p></details>
        <details><summary>Privacy and venue entry</summary>
          {settings.privacy_notice && <p>{settings.privacy_notice}</p>}
          {!settings.privacy_notice?.includes(eventNotices.venueEntry) && <p>{eventNotices.venueEntry}</p>}
        </details></div>
      </section>
    </main>
    <footer className="cet-footer"><div className="cet-wrap"><Brand/><span>TMUC Abbottabad</span><a href="/admin">Organiser login</a></div></footer>
  </div>
}


