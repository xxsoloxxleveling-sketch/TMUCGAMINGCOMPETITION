import { useCallback, useEffect, useState, type FormEvent } from "react";
import DemoRegistrations, { type AdminCall as Call } from "../components/admin/DemoRegistrations";
import "../styles/admin.css";

type Game={id:string;name:string;platform:string|null;format:string|null;capacity:number|null;fee_pkr:number|null;team_size:number|null;registration_open:boolean;registrations:number};
type Settings=Record<string,string|number|boolean|null>;
type Overview={total:number;pending:number;confirmed:number;rejected:number;games:Game[];settings:Settings};
type Entry={id:string;reference:string;game_id:string;full_name:string;email:string;university_affiliation:string;payment_status:string;status:string;created_at:string;payment_amount:number;id_mode?:string;identification_mask?:string;phone?:string;university_name?:string;transaction_id?:string;notes?:string;team_name?:string;team_members?:string[];consent_at?:string;referral?:string;tmuc_referral_discount?:boolean};
const affiliation:Record<string,string>={tmuc:"TMUC Abbottabad",other:"Another university or college",none:"No university affiliation"};
const money=(v:number|null)=>v===null?"To be announced":new Intl.NumberFormat("en-PK",{style:"currency",currency:"PKR",maximumFractionDigits:0}).format(v);
const registrationStatus=(value:string)=>({pending:"Awaiting review",confirmed:"Approved",rejected:"Rejected"}[value]??value);
const paymentStatus=(value:string)=>({pending:"Payment pending",verified:"Verified",rejected:"Rejected"}[value]??value);
const dateTime=(value?:string)=>value?new Date(value).toLocaleString("en-PK",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Karachi"}):"Not recorded";
const errorText=(e:unknown)=>e instanceof Error?e.message:"Service unavailable. Please retry.";

function SettingsForm({overview,call,refresh}:{overview:Overview;call:Call;refresh:()=>void}){
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function save(e:FormEvent<HTMLFormElement>,path:string) {
    e.preventDefault();const f=new FormData(e.currentTarget);const b:Settings={};
    for(const [k,v] of f){const value=String(v).trim();b[k]=["fee_pkr","team_size","capacity","retention_days","tmuc_referral_fee_pkr"].includes(k)?(value?Number(value):null):value||null}
    for(const field of e.currentTarget.querySelectorAll<HTMLInputElement>('[type="checkbox"]'))b[field.name]=field.checked;
    setBusy(true);setMessage("");
    try{await call(path,"PATCH",b);setMessage("Changes saved.");refresh()}catch(err){setMessage(errorText(err))}finally{setBusy(false)}
  }
  const event=overview.settings;
  const field=(key:string,label:string,data:Settings,type="text")=><label key={key}>{label}<input name={key} type={type} min={type==="number"?1:undefined} defaultValue={String(data[key]??"")}/></label>;
  const check=(key:string,label:string,initial:boolean)=><label className="tick"><input name={key} type="checkbox" defaultChecked={initial}/>{label}</label>;
  return <section><h2>Event settings</h2><p role="status">{message}</p><form onSubmit={e=>save(e,"settings")} className="panel settings-grid">
    {field("event_name","Event name",event)}{field("venue","Venue",event)}{field("event_date","Event date",event,"date")}{field("registration_deadline","Registration deadline (include timezone, e.g. +05:00)",event)}
    {field("easypaisa_number","Easypaisa account number",event)}{field("account_holder","Account holder",event)}{field("contact_number","Organiser contact",event)}
    <label>Identification mode<select name="id_mode" defaultValue={String(event.id_mode)}><option value="student_id">Student ID</option><option value="partial_cnic">Last four CNIC digits</option><option value="full_cnic">Full CNIC</option></select></label>
    {field("retention_days","Approved retention period in days",event,"number")}
    {field("tmuc_referral_fee_pkr","TMUC student referral fee in PKR",event,"number")}
    {["rules","privacy_notice"].map(k=><label key={k}>{k==="rules"?"Tournament rules":"Privacy notice"}<textarea name={k} defaultValue={String(event[k]??"")} rows={5}/></label>)}
    {check("identification_approved","Identification requirement approved",!!event.identification_approved)}{check("privacy_approved","Privacy and retention policy approved",!!event.privacy_approved)}{check("registration_open","Open event registration",!!event.registration_open)}
    <button disabled={busy}>Save event settings</button></form>
    <h2>Game settings</h2>{overview.games.map(g=><details className="panel" key={g.id}><summary>{g.name}</summary><form className="settings-grid" onSubmit={e=>save(e,"games/"+g.id)}>
      {field("fee_pkr","Registration fee in PKR",g as unknown as Settings,"number")}{field("capacity","Registration capacity",g as unknown as Settings,"number")}{field("team_size","Players per team",g as unknown as Settings,"number")}{field("platform","Platform",g as unknown as Settings)}{field("format","Tournament format",g as unknown as Settings)}
      {check("registration_open","Open game registration",g.registration_open)}<button disabled={busy}>Save {g.name}</button></form></details>)}</section>
}
function Detail({entry,call,close,refresh}:{entry:Entry;call:Call;close:()=>void;refresh:()=>void}){
  const [notes,setNotes]=useState(entry.notes??"");const [checked,setChecked]=useState(false);
  const [referralChecked,setReferralChecked]=useState(false);
  const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
  const [photo,setPhoto]=useState<Blob|null>(null);const [photoUrl,setPhotoUrl]=useState("");
  useEffect(()=>{
    if(!photo){setPhotoUrl("");return}
    const url=URL.createObjectURL(photo);setPhotoUrl(url);
    return ()=>URL.revokeObjectURL(url);
  },[photo]);
  async function act(action:string){
    setBusy(true);setMessage("");
    try{
      const base="entry/"+entry.id+"/";
      if(action==="receipt"){
        const {url}=await (await call(base+"receipt")).json();setReceipt(url);
      }else if(action==="cnic-photo"){
        setPhoto(await (await call(base+"cnic-photo")).blob());
      }else if(action==="notes"){await call(base+"notes","PATCH",{notes});setMessage("Notes saved.")}
      else {
        if(action==="rejected"&&!window.confirm(`Reject ${entry.full_name}'s registration? This releases the reserved game capacity.`))return;
        await call(base+"review","POST",{payment:action,notes,checked,referralChecked});refresh();close();
      }
    }catch(e){setMessage(errorText(e))}finally{setBusy(false)}
  }
  const [receipt,setReceipt]=useState("");
  return <section className="panel detail" aria-label="Registration details"><button className="secondary" onClick={close}>Back to entries</button><h2>{entry.full_name}</h2>
    <dl>{Object.entries({"Reference":entry.reference,"Registration status":registrationStatus(entry.status),"Payment status":paymentStatus(entry.payment_status),"Submitted":dateTime(entry.created_at),"Consent recorded":dateTime(entry.consent_at),"Email":entry.email,"Phone":entry.phone,"Identification":entry.identification_mask,"Affiliation":affiliation[entry.university_affiliation]??entry.university_affiliation,"Institution":entry.university_name,"TMUC student reference":entry.referral,"Team":entry.team_name,"Members":entry.team_members?.join(", "),"Transaction ID":entry.transaction_id,"Expected amount":money(entry.payment_amount)}).filter(([,v])=>v).map(([key,v])=><div key={key}><dt>{key}</dt><dd>{v}</dd></div>)}</dl>
    <button disabled={busy} className="secondary" onClick={()=>act("receipt")}>Request receipt link</button>{receipt&&<p><a href={receipt} target="_blank" rel="noreferrer">Open private receipt (valid for 60 seconds)</a></p>}
    {entry.id_mode==="full_cnic" && <div><button disabled={busy} className="secondary" onClick={()=>photo?setPhoto(null):void act("cnic-photo")}>{photo?"Hide CNIC photo":"View CNIC photo"}</button>{photoUrl&&photo&&<p><img src={photoUrl} alt="Player’s CNIC photo" style={{maxWidth:"100%",maxHeight:"28rem"}}/></p>}</div>}
    <label>Internal notes<textarea value={notes} onChange={e=>setNotes(e.target.value)} maxLength={4000} placeholder="Add a reason or follow-up for the organiser team."/></label><button disabled={busy} className="secondary" onClick={()=>act("notes")}>Save notes</button>
    <p className="review-guidance">Approving verifies the payment and confirms the registration. Rejection releases the reserved game capacity.</p>
    <label className="tick"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>I verified the transaction ID and amount against the Easypaisa account records.</label>
    {entry.tmuc_referral_discount && <label className="tick"><input type="checkbox" checked={referralChecked} onChange={e=>setReferralChecked(e.target.checked)}/>I verified that the reference is a TMUC student and that they referred this player.</label>}
    <div className="row"><button disabled={!checked||busy||(entry.tmuc_referral_discount&&!referralChecked)} onClick={()=>act("verified")}>Approve registration</button><button disabled={busy} className="secondary" onClick={()=>act("rejected")}>Reject registration</button></div><p role="status">{message}</p></section>
}
export default function Admin(){
  const [token,setToken]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);
  const [overview,setOverview]=useState<Overview|null>(null);const [tab,setTab]=useState("entries");const [version,setVersion]=useState(0);
  const [rows,setRows]=useState<Entry[]>([]);const [total,setTotal]=useState(0);const [page,setPage]=useState(1);
  const [filters,setFilters]=useState<Record<string,string>>({});const [entry,setEntry]=useState<Entry|null>(null);
  const signOut=useCallback(()=>{setToken("");setOverview(null);setRows([]);setEntry(null);setTab("entries")},[]);
  const call:Call=useCallback(async(path,method="GET",data)=>{
    const res=await fetch("/api/admin/"+path,{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:data===undefined?undefined:JSON.stringify(data)});
    if(!res.ok){if(res.status===401||res.status===403)signOut();throw Error((await res.json().catch(()=>({}))).error||"Administrator service unavailable.")}
    return res;
  },[token,signOut]);
  useEffect(()=>{if(!token)return;let active=true;call("overview").then(r=>r.json()).then(o=>{if(active)setOverview(o)}).catch(e=>{if(active)setError(errorText(e))});return()=>{active=false}},[token,version]);
  const query=new URLSearchParams({...filters,page:String(page)}).toString();
  useEffect(()=>{if(!token)return;let active=true;call("list?"+query).then(r=>r.json()).then(o=>{if(active){setRows(o.rows);setTotal(o.total)}}).catch(e=>{if(active)setError(errorText(e))});return()=>{active=false}},[token,version,query]);
  async function login(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setError("");
    try{const res=await call("login","POST",{email:f.get("email"),password:f.get("password")});setToken((await res.json()).token)}catch(e){setError(errorText(e))}finally{setBusy(false)}}
  const filter=(key:string,value:string)=>{setFilters(f=>({...f,[key]:value}));setPage(1)};
  async function show(id:string){try{setEntry(await (await call("entry/"+id)).json());setError("")}catch(e){setError(errorText(e))}}
  async function download(){try{const blob=await (await call("csv?"+query)).blob();const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="cet-registrations.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}catch(e){setError(errorText(e))}}
  return <div className="admin-app"><header><a href="/">CET <span>GAMING LEAGUE</span></a>{token&&<button className="secondary" onClick={()=>{void call("logout","POST").catch(()=>undefined);signOut()}}>Sign out</button>}</header><main>
    {error&&<p role="alert">{error}</p>}
    {!token?<section className="signin panel"><p className="eyebrow">TMUC ABBOTTABAD</p><h1>Organiser sign-in</h1><form onSubmit={login}><label>Email address<input autoComplete="username" type="email" name="email" required/></label><label>Password<input autoComplete="current-password" type="password" name="password" required/></label><button disabled={busy}>{busy?"Signing in…":"Sign in"}</button></form></section>:
    <><p className="eyebrow">TOURNAMENT ADMINISTRATION</p><h1>League control</h1><nav>{Object.entries({entries:"Registrations",demo:"Demo test",settings:"Settings"}).map(([t,label])=><button key={t} aria-pressed={t===tab} className={t===tab?"":"secondary"} onClick={()=>{setTab(t);setEntry(null)}}>{label}</button>)}</nav>
    {overview?<>{tab==="settings"?<SettingsForm overview={overview} call={call} refresh={()=>setVersion(v=>v+1)}/>:tab==="demo"?<DemoRegistrations call={call} games={overview.games}/>:entry?<Detail key={entry.id} entry={entry} call={call} close={()=>setEntry(null)} refresh={()=>setVersion(v=>v+1)}/>:<>
    <div className="metrics">{[["Total registrations",overview.total],["Confirmed participants",overview.confirmed],["Pending payments",overview.pending],["Rejected registrations",overview.rejected]].map(([k,v])=><div key={k}><strong>{v}</strong><span>{k}</span></div>)}</div>
    <h2>Game capacity</h2><ul className="capacities">{overview.games.map(g=><li key={g.id}><b>{g.name}</b> {g.registrations} / {g.capacity??"uncapped"}</li>)}</ul>
    <div className="row between"><h2>Player entries</h2><button className="secondary" onClick={download}>Export CSV</button></div>
    <div className="filters"><label>Search<input type="search" placeholder="Player, email or reference" onChange={e=>filter("q",e.target.value)}/></label>
    <label>Game<select onChange={e=>filter("game_id",e.target.value)}><option value="">All games</option>{overview.games.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
    <label>University<select onChange={e=>filter("university_affiliation",e.target.value)}><option value="">All affiliations</option>{Object.entries(affiliation).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>Registration<select onChange={e=>filter("status",e.target.value)}><option value="">All registrations</option><option value="pending">Awaiting review</option><option value="confirmed">Approved</option><option value="rejected">Rejected</option></select></label>
    <label>Payment<select onChange={e=>filter("payment_status",e.target.value)}><option value="">All payments</option><option value="pending">Payment pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select></label></div>
    <div className="table-scroll"><table><thead><tr>{["Reference","Player","Game","Payment","Registration","Submitted","Details"].map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.reference}</td><td>{r.full_name}</td><td>{overview.games.find(g=>g.id===r.game_id)?.name}</td><td><span className={`status-pill status-${r.payment_status}`}>{paymentStatus(r.payment_status)}</span></td><td><span className={`status-pill status-${r.status}`}>{registrationStatus(r.status)}</span></td><td>{dateTime(r.created_at)}</td><td><button className="secondary" onClick={()=>show(r.id)}>Review</button></td></tr>)}</tbody></table></div>{!rows.length&&<p>No registrations match these filters.</p>}
    <div className="row"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page} of {Math.max(1,Math.ceil(total/25))}</span><button disabled={page*25>=total} onClick={()=>setPage(p=>p+1)}>Next</button></div></>}</>:<p role="status">Loading event records…</p>}</>}
  </main></div>
}

