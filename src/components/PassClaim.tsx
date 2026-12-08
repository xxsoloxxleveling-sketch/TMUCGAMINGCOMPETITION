import {useCallback,useState,type FormEvent} from 'react'
import Turnstile from './registration/Turnstile'
import qrcode from '../vendor/qrcode.mjs'
import '../styles/passes.css'
type Pass={serial:string;token:string;slot:number;count:number;game:string;slug:string;holder:string;team:string|null;checked_in_at:string|null;competition_code?:string|null}
// Code 39 encodes the actual serial (not the private gate token).
// The QR code remains the authoritative gate-verification credential.
const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%'
const code39=[0x034,0x121,0x061,0x160,0x031,0x130,0x070,0x025,0x124,0x064,0x109,0x049,0x148,0x019,0x118,0x058,0x00d,0x10c,0x04c,0x01c,0x103,0x043,0x142,0x013,0x112,0x052,0x007,0x106,0x046,0x016,0x181,0x0c1,0x1c0,0x091,0x190,0x0d0,0x085,0x184,0x0c4,0x0a8,0x0a2,0x08a,0x02a]
function Barcode({serial}:{serial:string}){
  let x=10
  const bars:{x:number;width:number}[]=[]
  for(const ch of '*'+serial+'*'){
    const pattern=ch==='*'?0x094:code39[alphabet.indexOf(ch)]
    if(pattern===undefined)return null
    for(let i=0;i<9;i++){
      const width=pattern&(1<<(8-i))?3:1
      if(i%2===0)bars.push({x,width})
      x+=width
    }
    x+=1
  }
  return <svg className="ep-barcode" viewBox={'0 0 '+(x+10)+' 45'} preserveAspectRatio="none" role="img" aria-label={'Barcode for '+serial} shapeRendering="crispEdges"><rect width={x+10} height="45" fill="#fff"/>{bars.map(b=><rect key={b.x} x={b.x} y="3" width={b.width} height="39" fill="#05050b"/>)}</svg>
}
const tournamentGames=[{slug:'call-of-duty-pc',name:'COD PC',icon:'◎'},{slug:'fc-27',name:'FC 27',icon:'⚽'},{slug:'tekken-8',name:'Tekken 8',icon:'✊'},{slug:'pubg-mobile',name:'PUBG Mobile',icon:'🎮'}]
function Ticket({pass:p,mobile}:{pass:Pass;mobile:string}){
  const qr=qrcode(0,'M');qr.addData(location.origin+'/admin#pass='+p.token);qr.make()
  const details=[['Ticket type',p.count===4?'Team entry · Admit one':'Individual entry · Admit one'],['Game',p.game],['Player',p.holder],...(p.team?[['Squad',p.team],['Player slot',p.slot+' of '+p.count]]:[]),['Date','9th Dec (Wednesday)'],['Venue','TMUC Abbottabad']]
  return <article className={'ep-ticket ep-'+p.slug} aria-label={'Official E-pass '+p.serial}>
    <header className="ep-art">
      <img src="/epass/hero.webp" width="360" height="133" alt="TMUC Abbottabad E-sports Tournament"/>
      <img src="/epass/partner.webp" width="360" height="102" alt="Official E-pass — TMUC Abbottabad in partnership with Pixel Vault Gaming Studio"/>
    </header>
    <div className="ep-panel">
      <div className="ep-serial"><span>Ticket Serial No:</span><b>{p.serial}</b></div>
      {p.competition_code&&<div className="ep-serial"><span>Competition No:</span><b>{p.competition_code}</b></div>}
      <div className="ep-claim-strip"><span>🎟 OFFICIAL PLAYER ACCESS</span><span>☎ Mobile: <b>{mobile}</b></span></div>
      <div className="ep-main">
        <dl className="ep-details">{details.map(([label,value])=><div key={label} className={'ep-detail ep-detail-'+label.toLowerCase().replaceAll(' ','-')}><dt>{label}:</dt><dd>{value}</dd></div>)}</dl>
        <div className="ep-qr">
          <div className="ep-scan-title">Scan at gate</div>
          <div className="ep-qr-frame"><img src={qr.createDataURL(6,24)} alt="Gate verification QR code"/></div>
          <p>Official QR verification<br/>Bring your identification</p>
          <div className={'ep-status '+(p.checked_in_at?'ep-used':'ep-valid')}><small>Status</small><b>{p.checked_in_at?'CHECKED IN':'✓ VALID'}</b></div>
        </div>
      </div>
      <div className="ep-game-strip"><h3>🎮 TOURNAMENT GAMES</h3><div>{tournamentGames.map(g=><span key={g.slug} className={'ep-chip ep-chip-'+g.slug+(g.slug===p.slug?' ep-selected':'')} aria-current={g.slug===p.slug?'true':undefined}><i aria-hidden="true">{g.icon}</i>{g.name}</span>)}</div></div>
      <div className="ep-barcode-wrap"><Barcode serial={p.serial}/><p>UNIQUE SERIAL-NUMBERED PASS</p></div>
      <div className="ep-bottom-line">☎ Claimed through registered mobile number</div>
    </div>
    <img className="ep-arena" src="/epass/arena.webp" width="360" height="47" alt="" />
  </article>
}
export default function PassClaim({siteKey}:{siteKey:string|null}){
  const [challenge,setChallenge]=useState(''),[reset,setReset]=useState(0),[passes,setPasses]=useState<Pass[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [mobile,setMobile]=useState('')
  const fail=useCallback(()=>setError('Verification unavailable. Refresh and try again.'),[])
  async function claim(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy||!challenge)return;const form=new FormData(e.currentTarget);setBusy(true);setError('');setPasses([])
    try{const r=await fetch('/api/passes',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({phone:form.get('phone'),challenge})});const data=await r.json();if(!r.ok)throw Error(data.message||'Could not claim passes.');setMobile('•••• '+String(form.get('phone')||'').replace(/\D/g,'').slice(-4));setPasses(data.passes)}
    catch(e){setError(e instanceof Error?e.message:'Claim unavailable.')}finally{setBusy(false);setChallenge('');setReset(n=>n+1)}
  }
  return <section id="passes" className="ep-section cet-wrap"><p className="cet-kicker">PLAYER ACCESS / 09 DEC</p><h2>Claim your E-pass</h2><p>Enter the mobile number used for registration to claim all your approved E-passes. No reference number or payment ID is required. PUBG squads receive four individual passes.</p>
  <form className="ep-form" onSubmit={claim}><label>Registered mobile number<input name="phone" type="tel" autoComplete="tel" required maxLength={24} placeholder="03XX XXXXXXX" inputMode="tel"/></label><p>Only use your own registered number. Bring your original identification for venue entry verification.</p>{siteKey?<Turnstile key={reset} siteKey={siteKey} onToken={setChallenge} onFailure={fail}/>:<p>Verification is currently unavailable.</p>}<button type="submit" className="cet-button" disabled={busy||!challenge}>{busy?'Finding passes…':'Claim my passes'}</button></form>
  {error&&<p role="alert">{error}</p>}{passes.length>0&&<><div className="ep-actions"><strong role="status">{passes.length} pass{passes.length===1?'':'es'} issued</strong><button className="cet-button" onClick={()=>window.print()}>Print / save as PDF</button><button type="button" onClick={()=>setPasses([])}>Clear passes</button></div><div className="ep-tickets">{passes.map(p=><Ticket key={p.serial} pass={p} mobile={mobile}/>)}</div></>}
  </section>
}
