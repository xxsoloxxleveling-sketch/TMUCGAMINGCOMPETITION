import {formatFor,emptyState,randomDraw,makeBracket,validScore,validRound,type Draw,type Score,type PUBGScore} from '../../../shared/tournament.js';
import { ApiError } from "../../_shared/backend.js";
import { runDemo, type DemoAction } from "../../_shared/demo.js";
import { decryptCnicPhoto } from "../../_shared/identification.js";

type AdminEnv = {
  SUPABASE_URL:string;
  IDENTIFICATION_KEY?:string;
  SUPABASE_SECRET_KEY?:string;
  SUPABASE_SERVICE_ROLE_KEY?:string;
  SUPABASE_PUBLISHABLE_KEY?:string;
  SUPABASE_ANON_KEY?:string;
};
type Row = Record<string, unknown>;
type AdminContext = {request:Request;env:AdminEnv;params:Record<string,string|string[]>};
class Failure extends Error { constructor(readonly status:number,message:string){super(message)} }
const json = (data:unknown,status=200) => Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
const privateImage = (body:BodyInit,type:string) => new Response(body,{headers:{
  "Content-Type":type,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",
  "Referrer-Policy":"no-referrer","Cross-Origin-Resource-Policy":"same-origin",
}});
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const listColumns = "id,reference,full_name,email,game_id,university_affiliation,payment_amount,payment_status,status,created_at";
const eventColumns = "event_name,event_date,venue,registration_deadline,easypaisa_number,account_holder,contact_number,rules,privacy_notice,registration_open,id_mode,identification_approved,privacy_approved,retention_days,tmuc_referral_fee_pkr";
const gameColumns = "id,name,slug,platform,fee_pkr,format,capacity,registration_open,team_size";
function requireValue(condition: unknown,message:string):asserts condition {if(!condition) throw new Failure(400,message)}
function checkedSettings(body:Row) {
  const entry:Row={};
  for(const key of eventColumns.split(",")){
    const v=body[key];
    if(v===undefined) continue;
    if(["registration_open","identification_approved","privacy_approved"].includes(key)) requireValue(typeof v==="boolean","Invalid approval setting.");
    else if(key==="retention_days") requireValue(v===null || Number.isInteger(v) && Number(v)>0 && Number(v)<=3650,"Enter a retention period from 1 to 3650 days.");
    else if(key==="tmuc_referral_fee_pkr") requireValue(v===null || Number.isInteger(v) && Number(v)>0 && Number(v)<=1000000,"Enter a valid TMUC referral fee.");
    else if(key==="id_mode") requireValue(["student_id","partial_cnic","full_cnic"].includes(String(v)),"Invalid identification mode.");
    else requireValue((typeof v==="string" && v.length<=12000) || v===null,"Invalid event setting.");
    entry[key]=v;
  }
  return entry;
}
export function csvCell(input:unknown) {
  let s=String(input??"");
  if(/^\s*[=+@\-]/.test(s)||/^[\t\r\n]/.test(s)) s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export async function onRequest({request,env,params}:AdminContext):Promise<Response>{
  try{
    const serviceKey=env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
    const publishableKey=env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
    if(!env.SUPABASE_URL || !serviceKey || !publishableKey) throw new Failure(503,"Administrator services are unavailable.");
    const origin=new URL(request.url);
    if(request.method!=="GET" && request.headers.get("origin") && request.headers.get("origin")!==origin.origin) throw new Failure(403,"Request denied.");
    const route=Array.isArray(params.path)?params.path.join("/"):params.path;
    const base=env.SUPABASE_URL.replace(/\/$/,"");
    const rest=async(path:string,method="GET",body?:unknown,extra?:Record<string,string>)=>{
      const headers:Record<string,string>={apikey:serviceKey,"Content-Type":"application/json",...extra};
      if(!env.SUPABASE_SECRET_KEY) headers.Authorization="Bearer "+serviceKey;
      const res=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
      if(!res.ok) throw new Failure(res.status>=500?502:400,"The operation could not be completed. Check the settings and try again.");
      return res;
    };
    let token=request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    const login=route==="login" && request.method==="POST";
    const readBody=async():Promise<Row>=>{
      requireValue(request.headers.get("content-type")?.includes("application/json"),"Expected JSON.");
      const raw=await request.text();
      requireValue(raw.length<=32000,"Request too large.");
      let data;try{data=JSON.parse(raw)}catch{throw new Failure(400,"Invalid input.")}
      requireValue(data && typeof data==="object" && !Array.isArray(data),"Invalid input.");
      return data;
    };
    if(login){
      const body=await readBody();
      requireValue(typeof body.email==="string" && typeof body.password==="string","Enter an email and password.");
      const auth=await fetch(base+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:publishableKey,"Content-Type":"application/json"},body:JSON.stringify({email:body.email,password:body.password})});
      if(!auth.ok) throw new Failure(401,"Sign-in failed.");
      token=(await auth.json() as {access_token:string}).access_token;
    }
    if(!token) throw new Failure(401,"Sign in to continue.");
    const auth=await fetch(base+"/auth/v1/user",{headers:{apikey:publishableKey,Authorization:"Bearer "+token}});
    if(!auth.ok) throw new Failure(401,"Your session has expired.");
    const {id}=await auth.json() as {id:string};
    if(!uuid.test(id)) throw new Failure(403,"Access denied.");
    const read=async(path:string)=>(await (await rest("/rest/v1/"+path)).json()) as Row[];
    if(!(await read("admin_users?select=user_id&user_id=eq."+id)).length) throw new Failure(403,"Administrator access required.");
    if(login) return json({token});
    if(route==="tournament" && ["GET","POST"].includes(request.method)){
      const draws=await read("tournament_state?select=slug,revision,state&order=slug") as unknown as Draw[];
      const games=await read("games?select=id,slug");
      const registrations=await read("registrations?select=id,game_id,full_name,team_name,reference&status=eq.confirmed&payment_status=eq.verified&delete_after=gt."+encodeURIComponent(new Date().toISOString())+"&limit=1000");
      const checked=await read("event_passes?select=registration_id&checked_in_at=not.is.null&limit=1000");
      const roster=registrations.map(r=>({id:String(r.id),slug:String(games.find(g=>g.id===r.game_id)?.slug??""),name:String(r.team_name||r.full_name),reference:String(r.reference),checkedIn:checked.filter(p=>p.registration_id===r.id).length})).filter(r=>formatFor(r.slug));
      if(request.method==="GET")return json({draws,roster});
      const body=await readBody();
      const game=formatFor(String(body.slug));requireValue(game,"Choose a tournament game.");
      const draw=draws.find(d=>d.slug===game.slug);requireValue(draw,"Tournament state is unavailable.");
      if(body.revision!==draw.revision)throw new Failure(409,"Another organiser updated this game. Refresh and retry.");
      const state=draw.state,codes=state.entrants.map(e=>e.code),action=body.action;
      if(action==="draw"){
        requireValue(!state.entrants.length,"A draw already exists. Clear it before drawing again.");
        const selected=body.selected;
        requireValue(Array.isArray(selected)&&selected.length>=2&&selected.length<=game.max&&new Set(selected).size===selected.length&&selected.every(v=>typeof v==="string"&&roster.some(r=>r.id===v&&r.slug===game.slug)),"Select between 2 and "+game.max+" approved entrants for this game.");
        state.entrants=randomDraw(game.slug,selected as string[]);
      }else if(action==="clear"){
        requireValue(!state.results.length&&!state.rounds.length,"A draw with recorded results cannot be cleared. Undo results first.");
        Object.assign(state,emptyState());
      }else if(action==="score"){
        requireValue(game.slug!=="pubg-mobile","Use PUBG round scoring.");
        const m=makeBracket(game.slug,codes,state.results).matches.find(m=>m.id===body.match);
        requireValue(m?.status==="ready","This match is not ready or has already been scored.");
        requireValue(validScore(m.bo,body.a,body.b),"Enter a valid best-of-"+m.bo+" series score.");
        state.results.push({match:m.id,a:Number(body.a),b:Number(body.b)} satisfies Score);
      }else if(action==="pubg_round"){
        requireValue(game.slug==="pubg-mobile"&&state.rounds.length<3,"All three rounds have already been recorded.");
        requireValue(validRound(codes,body.round),"Enter one unique placement and valid elimination count for every squad.");
        state.rounds.push(body.round as PUBGScore[]);
      }else if(action==="undo"){
        if(game.slug==="pubg-mobile"){requireValue(state.rounds.length,"No round to undo.");state.rounds.pop()}
        else{requireValue(state.results.length,"No result to undo.");state.results.pop()}
      }else if(action==="station"){
        requireValue(game.slug!=="pubg-mobile"&&typeof body.match==="string"&&makeBracket(game.slug,codes,state.results).matches.some(m=>m.id===body.match&&m.status==="ready"),"Choose a ready match.");
        requireValue(typeof body.station==="string"&&body.station.length<=40&&/^[a-zA-Z0-9 -]*$/.test(body.station),"Enter a station label up to 40 characters.");
        state.stations[body.match]=body.station.trim();
      }else throw new Failure(400,"Unknown tournament action.");
      const saved=await (await rest("/rest/v1/tournament_state?slug=eq."+game.slug+"&revision=eq."+draw.revision,"PATCH",{state,revision:draw.revision+1,updated_by:id,updated_at:new Date().toISOString()},{Prefer:"return=representation"})).json() as Draw[];
      if(!saved.length)throw new Failure(409,"Another organiser updated this game. Refresh and retry.");
      return json({draw:saved[0]});
    }
    if(route==="gate"&&request.method==="POST"){
      const body=await readBody();
      requireValue(typeof body.token==="string"&&uuid.test(body.token)&&typeof body.checkin==="boolean","Invalid gate pass.");
      const result=await (await rest("/rest/v1/rpc/gate_event_pass","POST",{p_token:body.token,p_admin:id,p_checkin:body.checkin})).json();
      return json(result);
    }
    if(route==="logout" && request.method==="POST"){
      await fetch(base+"/auth/v1/logout?scope=local",{method:"POST",headers:{apikey:publishableKey,Authorization:"Bearer "+token}});return json({ok:true});
    }
    if (route === "demo" && ["GET", "POST"].includes(request.method)) {
      let change: DemoAction | undefined;
      if (request.method === "POST") {
        const { action, slot, game_id } = await readBody();
        requireValue(slot === 1 || slot === 2, "Choose demo player 1 or 2.");
        if (action === "register") {
          requireValue(typeof game_id === "string" && uuid.test(game_id), "Select a game for this demo player.");
          requireValue((await read("games?select=id&id=eq." + game_id)).length === 1, "Select a game for this demo player.");
          change = { action, slot, gameId: game_id };
        } else {
          requireValue(action === "approve" || action === "reject", "Choose Approve or Reject.");
          change = { action, slot };
        }
      }
      return json({ rows: await runDemo(env, change) });
    }
    if(route==="overview" && request.method==="GET"){
      const [games,settings]=await Promise.all([read("games?select="+gameColumns+"&order=created_at,name"),read("event_settings?id=eq.1&select="+eventColumns)]);
      const totals=await (await rest("/rest/v1/rpc/league_overview","POST",{})).json() as {
        total:number;confirmed:number;pending:number;rejected:number;per_game:Record<string,number>
      };
      return json({...totals,games:games.map(g=>({...g,registrations:totals.per_game[String(g.id)]??0})),settings:settings[0]});    }
    if((route==="list"||route==="csv") && request.method==="GET"){
      const q=origin.searchParams;
      const filters=new URLSearchParams({select:listColumns,order:"created_at.desc,id.desc"});
      for(const name of ["game_id","university_affiliation","payment_status","status"]){
        const v=q.get(name);if(v){requireValue(/^[a-zA-Z0-9_-]{1,64}$/.test(v),"Invalid filter.");
          if(name==="status")requireValue(["pending","confirmed","rejected"].includes(v),"Invalid review status.");
          if(name==="payment_status")requireValue(["pending","verified","rejected"].includes(v),"Invalid payment status.");
          filters.set(name,"eq."+v)}
      }
      const needle=(q.get("q")??"").replace(/[^\p{L}\p{N} @.-]/gu,"").slice(0,120);
      if(needle) filters.set("or","("+["reference","full_name","email"].map(c=>c+'.ilike."*'+needle+'*"').join(",")+")");
      if(route==="list"){
        const page=Number(q.get("page")||1);requireValue(Number.isSafeInteger(page)&&page>0&&page<=100000,"Invalid page.");
        filters.set("limit","25");filters.set("offset",String((page-1)*25));
        const res=await rest("/rest/v1/registrations?"+filters,"GET",undefined,{Prefer:"count=exact"});
        return json({rows:await res.json(),total:Number(res.headers.get("content-range")?.split("/")[1]??0)});
      }
      const fields=["reference","full_name","game_id","university_affiliation","payment_amount","payment_status","status","created_at"];
      const games=await read("games?select=id,name");
      const csv=[["Reference","Player","Game","Affiliation","Amount (PKR)","Payment","Entry status","Submitted"].map(csvCell).join(",")];
      filters.set("select",fields.join(",")); filters.set("limit","500");
      for(let offset=0;;offset+=500){
        filters.set("offset",String(offset));
        const rows=await read("registrations?"+filters);
        for(const r of rows) csv.push(fields.map(k=>csvCell(k==="game_id"?games.find(g=>g.id===r[k])?.name:r[k])).join(","));
        if(rows.length<500)break;
      }
      return new Response("\uFEFF"+csv.join("\r\n"),{headers:{"Content-Type":"text/csv;charset=utf-8","Content-Disposition":"attachment; filename=cet-registrations.csv","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
    }
    if(route==="settings" && request.method==="PATCH"){
      const data=checkedSettings(await readBody());
      await rest("/rest/v1/event_settings?id=eq.1","PATCH",data);return json({ok:true});
    }
    const [kind,rowId,action]=route.split("/");
    requireValue(uuid.test(rowId??""),"Invalid record.");
    if(kind==="games" && request.method==="PATCH"){
      const body=await readBody();const data:Row={};
      for(const key of ["fee_pkr","capacity","team_size"]) if(key in body){const v=body[key];requireValue(v===null || Number.isInteger(v)&&Number(v)>=1 && Number(v)<=1000000,"Invalid game configuration.");data[key]=v}
      for(const key of ["platform","format"]) if(key in body){requireValue(body[key]===null||typeof body[key]==="string"&&String(body[key]).length<=200,"Invalid game detail.");data[key]=body[key]}
      if("registration_open" in body){requireValue(typeof body.registration_open==="boolean","Invalid registration setting.");data.registration_open=body.registration_open}
      await rest("/rest/v1/games?id=eq."+rowId,"PATCH",data);return json({ok:true});
    }
    if(kind==="entry"){
      if(action==="review" && request.method==="POST"){
        const b=await readBody();
        requireValue(["verified","rejected"].includes(String(b.payment)) && typeof b.notes==="string" && b.notes.length<=4000,"Invalid review.");
        if(b.payment==="verified")requireValue(b.checked===true,"Verify the transaction against the Easypaisa account.");
        const review:Row={p_admin:id,p_registration:rowId,p_payment:b.payment,p_notes:b.notes};
        const verifyReference = b.payment === "verified" && b.referralChecked === true;
        if (verifyReference) review.p_referral_checked = true;
        await rest("/rest/v1/rpc/" + (verifyReference ? "review_payment_with_referral" : "review_payment"),"POST",review);
        return json({ok:true});
      }
      if(action==="notes" && request.method==="PATCH"){
        const {notes}=await readBody();requireValue(typeof notes==="string" && notes.length<=4000,"Notes are too long.");
        await rest("/rest/v1/registrations?id=eq."+rowId,"PATCH",{notes});return json({ok:true});
      }
      const unexpiredEntry="registrations?id=eq."+rowId+"&delete_after=gt."+encodeURIComponent(new Date().toISOString());
      if(request.method==="GET" && action==="cnic-photo"){
        const [entry]=await read(unexpiredEntry+"&select=cnic_photo_cipher");
        if(typeof entry?.cnic_photo_cipher!=="string") throw new Failure(404,"CNIC photo was not provided or is unavailable.");
        if(!env.IDENTIFICATION_KEY) throw new Failure(503,"CNIC photo is unavailable.");
        const photo=await decryptCnicPhoto(env.IDENTIFICATION_KEY,entry.cnic_photo_cipher);
        await rest("/rest/v1/audit_log","POST",{administrator_id:id,registration_id:rowId,action:"view_cnic_photo"});
        return privateImage(photo,photo.type);
      }
      if(request.method==="GET" && (action==="receipt" || action==="receipt-image")){
        const [entry]=await read(unexpiredEntry+"&select=receipt_path");
        if(typeof entry?.receipt_path!=="string") throw new Failure(404,"Payment screenshot is unavailable.");
        const path=entry.receipt_path.split("/").map(encodeURIComponent).join("/");
        if(action==="receipt-image"){
          const image=await rest("/storage/v1/object/authenticated/receipts/"+path);
          const type=image.headers.get("Content-Type")?.split(";")[0];
          if(!image.body || (type!=="image/jpeg" && type!=="image/png")) throw new Failure(415,"Payment screenshot format is unavailable.");
          await rest("/rest/v1/audit_log","POST",{administrator_id:id,registration_id:rowId,action:"view_payment_screenshot"});
          return privateImage(image.body,type);
        }
        const res=await rest("/storage/v1/object/sign/receipts/"+path,"POST",{expiresIn:60});
        const {signedURL}=await res.json() as {signedURL:string};
        return json({url:base+"/storage/v1"+signedURL});
      }
      if(request.method==="GET" && !action){
        const columns=listColumns+",phone,id_mode,identification_mask,university_name,team_name,team_members,transaction_id,notes,consent_at,referral,tmuc_referral_discount";
        const [entry]=await read("registrations?id=eq."+rowId+"&select="+columns);
        if(!entry)throw new Failure(404,"Registration not found.");
        return json(entry);
      }
    }
    return json({error:"Route unavailable."},404);
  }catch(e){
    if (e instanceof Failure || e instanceof ApiError) return json({error:e.message},e.status);
    return json({error:"Administrator service unavailable."},503);
  }
}

