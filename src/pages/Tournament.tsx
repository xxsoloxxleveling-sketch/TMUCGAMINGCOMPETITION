import {useEffect,useState} from 'react'
import {GameTabs,TournamentBoard} from '../components/TournamentBoard'
import {formats,type Slug,type PublicDraw} from '../../shared/tournament'
import '../styles/public.css'
export default function Tournament(){
 const [slug,setSlug]=useState<Slug>('pubg-mobile'),[draws,setDraws]=useState<PublicDraw[]>([]),[counts,setCounts]=useState<Partial<Record<Slug,number>>>({}),[error,setError]=useState(''),[loaded,setLoaded]=useState(false),[stamp,setStamp]=useState('')
 useEffect(()=>{
  let alive=true,busy=false
  async function refresh(){if(busy)return;busy=true;try{const r=await fetch('/api/tournament',{cache:'no-store'});if(!r.ok)throw Error('Live tournament data is unavailable.');const d=await r.json();if(alive){setDraws(d.draws);setCounts(d.counts);setStamp(new Date().toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Asia/Karachi'}));setError('');setLoaded(true)}}catch(e){if(alive)setError(e instanceof Error?e.message:'Could not load scores.')}finally{busy=false}}
  void refresh();const timer=window.setInterval(refresh,10000);return()=>{alive=false;clearInterval(timer)}
 },[])
 const active=draws.find(d=>d.slug===slug)
 return <div className="cet tour-page"><header className="tour-nav cet-wrap"><a href="/" className="cet-text-link">← CET GAMING LEAGUE</a><div><a href="/passes" className="cet-button">Claim E-pass</a><a href="/admin" className="cet-text-link">Organiser</a></div></header><main className="cet-wrap tour-main"><section className="tour-hero"><div><span className="tour-pixel">TMUC ABBOTTABAD // 09 DEC 2026</span><h1>LIVE<br/><em>TOURNAMENT</em></h1><p>Follow your squad, track your match and see who advances.</p><span className="tour-live"><i/> {loaded?'LIVE SCOREBOARD':'CONNECTING'} {stamp&&'· '+stamp+' PKT'}</span></div><img src="/arcade/hero.png" alt="" /></section>
 {error&&<p role="alert" className="tour-error">{error} Scores may be stale; retrying automatically.</p>}
 <GameTabs slug={slug} onChange={setSlug} counts={Object.fromEntries(formats.map(g=>[g.slug,draws.find(d=>d.slug===g.slug)?.codes.length||counts[g.slug]||0]))}/>
 {loaded?<TournamentBoard slug={slug} draw={active}/>:<div className="tour-empty" role="status">Loading tournament data…</div>}
 </main><footer className="tour-footer cet-wrap"><span>TMUC ABBOTTABAD × PIXEL VAULT</span><a href="/passes">Your E-pass</a></footer></div>
}
