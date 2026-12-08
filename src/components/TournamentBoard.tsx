import {formats,formatFor,makeBracket,placementPoints,standings,type Slug,type PublicDraw,type Match} from '../../shared/tournament'
import '../styles/tournament.css'
export function GameTabs({slug,onChange,counts}:{slug:Slug;onChange:(s:Slug)=>void;counts:Partial<Record<Slug,number>>}){
 return <div className="tour-tabs" aria-label="Tournament games">{formats.map(g=><button key={g.slug} type="button" className={'tour-tab tour-'+g.art} aria-pressed={slug===g.slug} onClick={()=>onChange(g.slug)}>
 <span className="tour-art"><img src={'/arcade/'+g.art+'.png'} alt=""/></span><span className="tour-tab-label"><strong>{g.name}</strong><small>{g.format}</small><b>{counts[g.slug]??0} {g.slug==='pubg-mobile'?'squads':'players'}</b></span></button>)}</div>
}
export function PointsRules(){
 return <div className="tour-points"><h3>Placement points</h3><div className="tour-points-grid">{[1,2,3,4,5,6,7,9].map(n=><div key={n}><span>{n===7?'7th–8th':n===9?'9th–16th':n===1?'1st':n===2?'2nd':n===3?'3rd':n+'th'}</span><strong>{placementPoints(n)}</strong></div>)}</div><p><strong>+1</strong> point per elimination · 3 matches · total points rank</p><small>Tie-break: chicken dinners, total eliminations, then latest placement. Any unresolved tie requires an organiser ruling.</small></div>
}
function MatchCard({m,station}:{m:Match;station?:string}){
 return <article className={'tour-match tour-match-'+m.status}><header><span>{m.id}</span><span>BO{m.bo} · {m.status==='done'?'FINAL':m.status==='ready'?'READY':m.status==='bye'?'BYE':'TBD'}</span></header>{[m.playerA,m.playerB].map((p,i)=><div key={i} className={'tour-competitor '+(p&&p===m.winner?'tour-winner':'')}><span>{p??(m.status==='bye'?'BYE':'TBD')}</span><b>{m.score?(i===0?m.score.a:m.score.b):'–'}</b></div>)}{station&&<footer>{station}</footer>}</article>
}
export function TournamentBoard({slug,draw}:{slug:Slug;draw?:PublicDraw}){
 const game=formatFor(slug)!;const codes=draw?.codes??[],scores=draw?.results??[],rounds=draw?.rounds??[]
 const b=makeBracket(slug,codes,scores)
 const sections=[...new Set(b.matches.map(m=>m.group))]
 const waiting=!codes.length
 return <section className="tour-board" aria-label={game.name+' tournament'}><div className="tour-board-head"><div><span className="tour-pixel">MATCH CENTER / {game.prefix}</span><h2>{game.name}</h2><p>{game.format}</p></div><span className={'tour-state '+(waiting?'':'tour-state-live')}>{waiting?'AWAITING DRAW':slug==='pubg-mobile'&&rounds.length===3||b.champion?'COMPLETE':'DRAW LOCKED'}</span></div>
 {slug==='pubg-mobile'&&<PointsRules/>}
 {waiting?<div className="tour-empty"><span aria-hidden="true">✦</span><h3>Waiting for official draw</h3><p>Competition numbers and matchups will appear here when organisers lock the checked-in roster. No sample or invented results are shown.</p>{slug!=='pubg-mobile'&&<p>{slug==='tekken-8'?'Two losses eliminate a player. A lower-bracket finalist must win both grand-final sets to take the title.':'One loss eliminates a player. Best of one until the semi-finals; semi-finals and final are best of three.'}</p>}</div>:slug==='pubg-mobile'?<>
 <div className="tour-score-head"><h3>Squad leaderboard</h3><b>ROUND {rounds.length} / 3</b></div><div className="tour-table-scroll"><table className="tour-table"><thead><tr><th>Rank</th><th>Squad</th><th>Played</th><th>Placement</th><th>Elims</th><th>WWCD</th><th>Total</th></tr></thead><tbody>{standings(codes,rounds).map((r,i)=><tr key={r.code} className={i<3?'tour-top':''}><td>{rounds.length?r.rank:'—'}</td><td><strong>{r.code}</strong></td><td>{r.played}</td><td>{r.points}</td><td>{r.kills}</td><td>{r.wins}</td><td><b>{r.total}</b></td></tr>)}</tbody></table></div>
 {rounds.map((round,i)=><details className="tour-round" key={i}><summary>Round {i+1} results</summary><div className="tour-table-scroll"><table className="tour-table"><thead><tr><th>Squad</th><th>Place</th><th>Elims</th><th>Points</th></tr></thead><tbody>{[...round].sort((a,b)=>a.place-b.place).map(r=><tr key={r.code}><td>{r.code}</td><td>{r.place}</td><td>{r.kills}</td><td>{placementPoints(r.place)+r.kills}</td></tr>)}</tbody></table></div></details>)}
 </>:<>
 {b.champion&&<div className="tour-champion"><span>★ CHAMPION ★</span><strong>{b.champion}</strong><span>RUNNER-UP {b.runnerUp}</span></div>}
 <div className="tour-score-head"><h3>Match queue</h3><b>{b.matches.filter(m=>m.status==='done').length} COMPLETED</b></div>
 {b.matches.some(m=>m.status==='ready')?<div className="tour-queue">{b.matches.filter(m=>m.status==='ready').map(m=><MatchCard key={m.id} m={m} station={draw?.stations[m.id]}/>)}</div>:<p className="tour-muted">{b.champion?'Tournament complete.':'No matches are ready at the moment.'}</p>}
 {sections.map(group=><section key={group} className="tour-bracket-section"><h3>{group==='Winners'?'Winners bracket / 0 losses':group==='Losers'?'Losers bracket / 1 loss':group==='Finals'?'Grand finals': 'Knockout bracket'}</h3><div className="tour-bracket">{[...new Set(b.matches.filter(m=>m.group===group&&m.status!=='void'&&m.status!=='skipped').map(m=>m.stage))].map(stage=><div className="tour-column" key={stage}><h4>{stage}</h4>{b.matches.filter(m=>m.group===group&&m.stage===stage&&m.status!=='void'&&m.status!=='skipped').map(m=><MatchCard key={m.id} m={m} station={draw?.stations[m.id]}/>)}</div>)}</div></section>)}
 </>}
 {!!codes.length&&<details className="tour-round"><summary>Competition numbers ({codes.length})</summary><div className="tour-numbers">{codes.map(c=><span key={c}>{c}</span>)}</div><p className="tour-muted">Your competition number appears on your E-pass after the draw.</p></details>}
 </section>
}
