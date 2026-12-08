import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeBracket,validScore,validRound,standings,randomDraw,publicDraw,emptyState,type Score,type Slug} from '../shared/tournament.js'
function simulate(slug:Slug,count:number,reset=false){
 const codes=Array.from({length:count},(_,i)=>'P-'+(i+1)),results:Score[]=[]
 for(let i=0;i<200;i++){
  const b=makeBracket(slug,codes,results)
  if(b.champion)return {b,results,codes}
  const m=b.matches.find(m=>m.status==='ready')
  assert.ok(m,'bracket stalled: '+slug+' '+count)
  const target=Math.floor(m.bo/2)+1
  results.push({match:m.id,a:reset&&m.id==='GF-1'?0:target,b:reset&&m.id==='GF-1'?target:0})
 }
 throw Error('bracket did not finish')
}
test('single elimination handles every roster size with exactly N-1 contested matches',()=>{
 for(let n=2;n<=64;n++){const {results}=simulate('fc-27',n);assert.equal(results.length,n-1)}
 assert.equal(simulate('call-of-duty-pc',8).results.length,7)
})
test('double elimination requires two losses and resets only when lower finalist wins',()=>{
 for(let n=2;n<=32;n++)for(const reset of [false,true]){
  const {b,results,codes}=simulate('tekken-8',n,reset)
  assert.equal(results.length,2*n-2+(reset?1:0),'contested matches '+n)
  const losses=new Map<string,number>()
  for(const m of b.matches)if(m.status==='done'&&m.loser)losses.set(m.loser,(losses.get(m.loser)??0)+1)
  for(const code of codes)assert.equal(losses.get(code)??0,code===b.champion?(reset?1:0):2)
  assert.equal(b.matches.find(m=>m.id==='GF-2')?.status,reset?'done':'skipped')
 }
})
test('PUBG points, validation and tie-breaks',()=>{
 const codes=['PUBG-01','PUBG-02','PUBG-03']
 const round=[{code:codes[0],place:1,kills:0},{code:codes[1],place:2,kills:4},{code:codes[2],place:3,kills:2}]
 assert.ok(validRound(codes,round));assert.equal(validRound(codes,[round[0],{...round[1],place:1},round[2]]),false)
 assert.equal(standings(codes,[round])[0].code,codes[0])
 assert.equal(standings(codes,[round])[0].total,10)
 assert.equal(validScore(3,2,1),true);assert.equal(validScore(3,2,2),false);assert.equal(validScore(1,0,1),true)
})
test('number assignment remains private in public response',()=>{
 const state=emptyState();state.entrants=randomDraw('pubg-mobile',['private-id-a','private-id-b'])
 const d=publicDraw({slug:'pubg-mobile',revision:1,state});assert.deepEqual(d.codes,['PUBG-01','PUBG-02']);assert.ok(!JSON.stringify(d).includes('private-id'))
})
