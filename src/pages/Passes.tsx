import {useEffect,useState} from 'react'
import PassClaim from '../components/PassClaim'
import '../styles/public.css'
export default function Passes(){
  const [siteKey,setSiteKey]=useState<string|null>(null),[loaded,setLoaded]=useState(false),[failed,setFailed]=useState(false)
  useEffect(()=>{const c=new AbortController()
    fetch('/api/config',{signal:c.signal,cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const data=await r.json();if(!c.signal.aborted){setSiteKey(data.settings?.turnstile_site_key||null);setLoaded(true)}}).catch(()=>{if(!c.signal.aborted){setFailed(true);setLoaded(true)}})
    return()=>c.abort()
  },[])
  return <div className="cet"><header className="cet-wrap" style={{paddingBlock:'1.5rem',display:'flex',justifyContent:'space-between',gap:16,alignItems:'center'}}><a href="/" className="cet-text-link">← CET Gaming League</a><a href="/admin" className="cet-text-link">Organiser login</a></header><main>{!loaded?<section className="cet-wrap" role="status">Loading E-pass claim…</section>:failed?<section className="cet-wrap" role="alert"><h1>Could not load E-pass services</h1><button className="cet-button" onClick={()=>location.reload()}>Retry</button></section>:<PassClaim siteKey={siteKey}/>}</main></div>
}
