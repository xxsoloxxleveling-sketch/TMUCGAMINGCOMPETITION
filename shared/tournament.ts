export const formats = [
 {slug:'pubg-mobile',name:'PUBG Mobile',prefix:'PUBG',art:'pubg',format:'3 rounds · points',max:16},
 {slug:'fc-27',name:'FC 27',prefix:'FC',art:'fc',format:'Single elimination',max:64},
 {slug:'tekken-8',name:'Tekken 8',prefix:'TK',art:'tekken',format:'Double elimination',max:64},
 {slug:'call-of-duty-pc',name:'Call of Duty PC',prefix:'COD',art:'cod',format:'1v1 · single elimination',max:64},
] as const
export type Slug=typeof formats[number]['slug']
export const formatFor=(slug:string)=>formats.find(g=>g.slug===slug)
export type Entrant={id:string;code:string}
export type Score={match:string;a:number;b:number}
export type PUBGScore={code:string;place:number;kills:number}
export type TournamentState={entrants:Entrant[];results:Score[];rounds:PUBGScore[][];stations:Record<string,string>}
export type Draw={slug:Slug;revision:number;state:TournamentState}
export type PublicDraw={slug:Slug;revision:number;codes:string[];results:Score[];rounds:PUBGScore[][];stations:Record<string,string>}
export const emptyState=():TournamentState=>({entrants:[],results:[],rounds:[],stations:{}})
export function publicDraw(d:Draw):PublicDraw{
 return {slug:d.slug,revision:d.revision,codes:d.state.entrants.map(e=>e.code),results:d.state.results,rounds:d.state.rounds,stations:d.state.stations}
}
type Slot=string|null|{match:string;loser?:true}
type Spec={id:string;group:string;stage:string;bo:number;a:Slot;b:Slot}
export type Match=Spec & {playerA:string|null;playerB:string|null;status:'waiting'|'ready'|'bye'|'void'|'done'|'skipped';winner:string|null;loser:string|null;score?:Score}
const winner=(match:string):Slot=>({match})
const loser=(match:string):Slot=>({match,loser:true})
export function makeBracket(slug:Slug,codes:string[],results:Score[]=[]):{matches:Match[];champion:string|null;runnerUp:string|null}{
 if(slug==='pubg-mobile'||codes.length<2)return {matches:[],champion:null,runnerUp:null}
 const n=2**Math.ceil(Math.log2(codes.length)),levels=Math.log2(n)
 let order=[1,2];while(order.length<n){const k=order.length*2+1;order=order.flatMap(x=>[x,k-x])}
 const specs:Spec[]=[];const upper:string[][]=[]
 const double=slug==='tekken-8'
 const stageName=(size:number)=>size===2?'Final':size===4?'Semi-finals':size===8?'Quarter-finals':size===16?'Round of 16':size===n&&codes.length<n?'Preliminary':'Round of '+size
 let slots:Slot[]=order.map(i=>codes[i-1]??null)
 for(let r=0;r<levels;r++){
  const ids:string[]=[];const size=n/2**r
  for(let i=0;i<slots.length;i+=2){
   const id='W'+(r+1)+'-'+(i/2+1);ids.push(id)
   specs.push({id,group:double?'Winners':'Knockout',stage:double?'Winners round '+(r+1):stageName(size),bo:double?(size===2?5:3):size<=4?3:1,a:slots[i],b:slots[i+1]})
  }
  upper.push(ids);slots=ids.map(winner)
 }
 const upperFinal=upper.at(-1)![0]
 if(double){
  let lower:Slot[]=upper[0].map(loser)
  let lr=1
  const pair=(a:Slot,b:Slot,i:number,stage:string,bo=3)=>{const id='L'+lr+'-'+(i+1);specs.push({id,group:'Losers',stage,bo,a,b});return winner(id)}
  if(levels>1){
   lower=Array.from({length:lower.length/2},(_,i)=>pair(lower[2*i],lower[2*i+1],i,'Losers round '+lr));lr++
   for(let r=1;r<levels;r++){
    const incoming=upper[r].map(loser).reverse()
    lower=lower.map((s,i)=>pair(s,incoming[i],i,r===levels-1?'Losers final':'Losers round '+lr,r===levels-1?5:3));lr++
    if(r<levels-1){
     lower=Array.from({length:lower.length/2},(_,i)=>pair(lower[2*i],lower[2*i+1],i,'Losers round '+lr));lr++
    }
   }
  }
  specs.push({id:'GF-1',group:'Finals',stage:'Grand final',bo:5,a:winner(upperFinal),b:lower[0]})
  specs.push({id:'GF-2',group:'Finals',stage:'Bracket reset (if needed)',bo:5,a:winner('GF-1'),b:loser('GF-1')})
 }
 const done=new Map<string,Match>(),byId=new Map(results.map(s=>[s.match,s]))
 const resolve=(s:Slot):string|null|undefined=>{
  if(s===null||typeof s==='string')return s
  const m=done.get(s.match)
  if(!m||m.status==='waiting'||m.status==='ready')return undefined
  return s.loser?m.loser:m.winner
 }
 for(const s of specs){
  const a=resolve(s.a),b=resolve(s.b),score=byId.get(s.id)
  const m:Match={...s,playerA:a??null,playerB:b??null,status:'waiting',winner:null,loser:null}
  const gf=done.get('GF-1')
  if(s.id==='GF-2'&&gf?.status==='done'&&gf.winner===gf.playerA)m.status='skipped'
  else if(a!==undefined&&b!==undefined){
   if(!a&&!b)m.status='void'
   else if(!a||!b){m.status='bye';m.winner=a||b||null}
   else if(score&&validScore(s.bo,score.a,score.b)){m.status='done';m.score=score;m.winner=score.a>score.b?a:b;m.loser=score.a>score.b?b:a}
   else m.status='ready'
  }
  done.set(s.id,m)
 }
 const m=double?(done.get('GF-2')?.status==='skipped'?done.get('GF-1'):done.get('GF-2')):done.get(upperFinal)
 return {matches:[...done.values()],champion:m?.status==='done'?m.winner:null,runnerUp:m?.status==='done'?m.loser:null}
}
export function validScore(bo:number,a:unknown,b:unknown):a is number{
 const target=Math.floor(bo/2)+1
 return typeof a==='number'&&typeof b==='number'&&Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&Math.max(a,b)===target&&Math.min(a,b)<target
}
export const placementPoints=(p:number)=>[10,6,5,4,3,2,1,1][p-1]??0
export function validRound(codes:string[],round:unknown):round is PUBGScore[]{
 if(!Array.isArray(round)||round.length!==codes.length||codes.length<2)return false
 const seen=new Set<string>(),places=new Set<number>()
 for(const s of round){if(!s||!codes.includes(s.code)||seen.has(s.code)||!Number.isInteger(s.place)||s.place<1||s.place>codes.length||places.has(s.place)||!Number.isInteger(s.kills)||s.kills<0||s.kills>100)return false;seen.add(s.code);places.add(s.place)}
 return true
}
export function standings(codes:string[],rounds:PUBGScore[][]){
 const rows=codes.map(code=>{
  const played=rounds.flatMap(r=>r.filter(s=>s.code===code))
  const points=played.reduce((n,s)=>n+placementPoints(s.place),0),kills=played.reduce((n,s)=>n+s.kills,0)
  return {code,played:played.length,points,kills,total:points+kills,wins:played.filter(s=>s.place===1).length,last:played.at(-1)?.place??99}
 })
 const compare=(a:typeof rows[number],b:typeof rows[number])=>b.total-a.total||b.wins-a.wins||b.kills-a.kills||a.last-b.last
 rows.sort((a,b)=>compare(a,b)||a.code.localeCompare(b.code))
 let rank=1;return rows.map((r,i)=>{if(i&&compare(rows[i-1],r)!==0)rank=i+1;return {...r,rank}})
}
export function randomDraw(slug:Slug,ids:string[]):Entrant[]{
 const g=formatFor(slug)!;const a=[...ids]
 for(let i=a.length-1;i>0;i--){const range=i+1,limit=Math.floor(2**32/range)*range;let x:number;do{x=crypto.getRandomValues(new Uint32Array(1))[0]}while(x>=limit);const j=x%range;[a[i],a[j]]=[a[j],a[i]]}
 return a.map((id,i)=>({id,code:g.prefix+'-'+String(i+1).padStart(2,'0')}))
}
