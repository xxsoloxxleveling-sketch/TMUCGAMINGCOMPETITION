import {useCallback,useState,type FormEvent} from 'react'
import Turnstile from './registration/Turnstile'
import qrcode from '../vendor/qrcode.mjs'
import '../styles/passes.css'
type Pass={serial:string;token:string;slot:number;count:number;game:string;slug:string;holder:string;team:string|null;checked_in_at:string|null}
function Ticket({pass:p}:{pass:Pass}){
  const qr=qrcode(0,'M');qr.addData(location.origin+'/admin#pass='+p.token);qr.make()
  return <article className={'ep-ticket ep-'+p.slug}>
    <header className="ep-ticket-header"><small>TMUC ABBOTTABAD PRESENTS</small><strong>🏆 E-SPORTS<br/>TOURNAMENT</strong><div>IN PARTNERSHIP WITH <b>PIXEL VAULT</b> GAMING STUDIO</div></header>
    <div className="ep-title">OFFICIAL <em>E-PASS</em></div>
    <div className="ep-serial"><small>TICKET SERIAL NO.</small><b>{p.serial}</b></div>
    <div className="ep-game">{p.game}</div>
    <div className="ep-info"><span>ADMIT ONE</span><strong>{p.holder}</strong>{p.team&&<><small>TEAM</small><strong>{p.team}</strong><span>PLAYER {p.slot} OF {p.count}</span></>}</div>
    <div className="ep-date"><div><small>DATE</small><b>09 DEC 2026</b></div><div><small>VENUE</small><b>TMUC ABBOTTABAD</b></div></div>
    <div className="ep-qr"><img src={qr.createDataURL(6,24)} alt="Gate verification QR code"/><div><small>SCAN AT GATE</small><b className={p.checked_in_at?'ep-used':'ep-valid'}>{p.checked_in_at?'CHECKED IN':'ISSUED'}</b><span>Show this pass to an authorised organiser.</span></div></div>
    <footer>COMPETE • WIN • BE REWARDED</footer>
  </article>
}
export default function PassClaim({siteKey}:{siteKey:string|null}){
  const [challenge,setChallenge]=useState(''),[reset,setReset]=useState(0),[passes,setPasses]=useState<Pass[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const fail=useCallback(()=>setError('Verification unavailable. Refresh and try again.'),[])
  async function claim(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy||!challenge)return;const form=new FormData(e.currentTarget);setBusy(true);setError('');setPasses([])
    try{const r=await fetch('/api/passes',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({phone:form.get('phone'),proof:form.get('proof'),challenge})});const data=await r.json();if(!r.ok)throw Error(data.message||'Could not claim passes.');setPasses(data.passes)}
    catch(e){setError(e instanceof Error?e.message:'Claim unavailable.')}finally{setBusy(false);setChallenge('');setReset(n=>n+1)}
  }
  return <section id="passes" className="ep-section cet-wrap"><p className="cet-kicker">PLAYER ACCESS / 09 DEC</p><h2>Claim your E-pass</h2><p>Approved players can retrieve their official entry passes, even after registrations close. PUBG squads receive four individual passes.</p>
  <form className="ep-form" onSubmit={claim}><label>Registered mobile number<input name="phone" type="tel" autoComplete="tel" required maxLength={24} placeholder="03XX XXXXXXX"/></label><label>Registration reference or Easypaisa transaction ID<input name="proof" required maxLength={80} autoComplete="off" placeholder="Your receipt reference or transaction ID"/></label>{siteKey?<Turnstile key={reset} siteKey={siteKey} onToken={setChallenge} onFailure={fail}/>:<p>Verification is currently unavailable.</p>}<button type="submit" className="cet-button" disabled={busy||!challenge}>{busy?'Finding passes…':'Claim my passes'}</button></form>
  {error&&<p role="alert">{error}</p>}{passes.length>0&&<><div className="ep-actions"><strong role="status">{passes.length} pass{passes.length===1?'':'es'} issued</strong><button className="cet-button" onClick={()=>window.print()}>Print / save as PDF</button><button type="button" onClick={()=>setPasses([])}>Clear passes</button></div><div className="ep-tickets">{passes.map(p=><Ticket key={p.serial} pass={p}/>)}</div></>}
  </section>
}
