import { box, keys, line, oval, seed, type Ctx } from './engine/pixels'
import { actor, type Pose } from './sprites/actors'
import { royaleLandscape } from './scenes/royale'
import { dojoRooftop } from './scenes/tekken'
import { football } from './scenes/football'
import { objective } from './scenes/objective'
import type { SceneName } from '../lib/publicEvent'

export const matchDuration = 7.8
export const revealDuration = 2.15
export const championDuration = 3.3

export const films: Record<SceneName, { chapters: readonly [string, string, string]; climax: number; tint: string; spark: string }> = {
  pubg: { chapters: ['The last two', 'The circle closes', 'Last player standing'], climax: 6.1, tint: '#bd5534', spark: '#ffbb6b' },
  cod: { chapters: ['Approaching the objective', 'The final push', 'Objective secured'], climax: 6.3, tint: '#2b7787', spark: '#aeffeb' },
  fc: { chapters: ['The last attack', 'One chance at goal', 'The winning goal'], climax: 5.5, tint: '#487941', spark: '#dcff82' },
  tekken: { chapters: ['Final round', 'Trading blows', 'Electric finish'], climax: 5.3, tint: '#773464', spark: '#ffc2ed' },
}

function burst(c: Ctx, x: number, y: number, age: number, color: string) {
  if (age < 0 || age >= .65) return
  for (let index = 0; index < 16; index++) {
    const angle = index * Math.PI / 8
    const radius = 3 + age * (28 + seed(index + 18) * 57)
    const px = x + Math.cos(angle) * radius
    const py = y + Math.sin(angle) * radius * .72
    line(c, px, py, px + Math.cos(angle) * 7, py + Math.sin(angle) * 5, index % 3 ? color : '#fff3c7', age < .175 ? 3 : 1)
  }
}

function finalCircle(c: Ctx, t: number) {
  royaleLandscape(c, t)
  const left = keys(t, [[0,52],[2.2,110],[3.3,126],[4.1,115],[5.35,129],[7.8,158]])
  const right = keys(t, [[0,267],[2.2,209],[3.6,194],[4.55,211],[5.35,193],[6.1,227],[7.8,227]])
  const finish = 5.35
  const firstShot = t > 2.6 && t < 3.02
  const returnShot = t > 3.72 && t < 4.15
  const lastShot = t >= finish && t < finish + .37
  const fired = firstShot || lastShot
  const edge = keys(t, [[0,-25],[5,60],[7.8,95]])
  box(c, 0, 18, edge, 144, '#5f9cff33')
  box(c, 320-edge, 18, edge, 144, '#5f9cff33')
  for (const x of [edge, 320-edge]) {
    for (let y = 25; y < 160; y += 12) line(c, x + Math.sin(y+t*12)*3, y, x-2, y+6, '#acd3ff', 2)
  }
  const crate = (x: number, y: number) => {
    box(c,x,y,25,17,'#43392f');box(c,x+2,y+2,21,12,'#98724d')
    box(c,x+3,y+2,20,3,'#d4a46b');line(c,x+6,y+10,x+20,y+5,'#5b4b37',2)
  }
  oval(c,left,143,14,3,'#577751');oval(c,right,143,14,3,'#577751')
  const leftPose: Pose = t < 2.4 ? 'run' : fired ? 'punch' : t > 6.35 ? 'cheer' : returnShot ? 'hit' : 'guard'
  const rightPose: Pose = t < 2.4 ? 'run' : returnShot ? 'punch' : t > finish ? 'launched' : firstShot ? 'hit' : 'guard'
  actor(c,'ranger',left,141,t,leftPose,false,1.35)
  if (t > finish + .7) {
    c.save()
    c.translate(right,141)
    c.rotate(-Math.PI / 2)
    actor(c,'pilot',0,0,0,'idle',true,1.35)
    c.restore()
  } else {
    actor(c,'pilot',right,141,t,rightPose,true,1.35)
  }
  if (fired) line(c,left+22,109,right-16,113,'#ffdd89',2)
  if (returnShot) line(c,right-18,105,left+16,112,'#ffecaa',2)
  burst(c,right-13,109,t-2.64,'#ffd385')
  burst(c,left+9,109,t-3.75,'#ffd385')
  burst(c,right-12,108,t-finish,'#ffba5d')
  crate(85,133);crate(235,133)
}

function finalRound(c: Ctx, t: number) {
  dojoRooftop(c,t)
  const hit = 5.24
  const left = keys(t, [[0,57],[1.8,115],[2.75,142],[3.5,121],[4.7,124],[hit,152],[7.8,152]])
  const right = keys(t, [[0,263],[1.8,210],[2.75,176],[3.5,156],[4.7,184],[hit,184],[5.8,231],[7.8,237]])
  const airborne = keys(t, [[0,0],[hit,0],[5.6,-40],[6.25,0],[7.8,0]])
  const leftPose: Pose = t < 1.8 ? 'run' : t < 3 ? 'punch' : t < 3.7 ? 'hit' : t < hit ? 'charge' : t < 5.75 ? 'uppercut' : 'guard'
  const rightPose: Pose = t < 1.8 ? 'run' : t < 3 ? 'guard' : t < 3.7 ? 'kick' : t < hit ? 'guard' : t < 6.2 ? 'launched' : 'hit'
  oval(c,left,141,14,3,'#50404b');oval(c,right,141,14,3,'#50404b')
  actor(c,'orange',left,139,t,leftPose,false,1.62)
  actor(c,'blue',right,139+airborne,t,rightPose,true,1.62)
  burst(c,163,109,t-2.71,'#f2cb8a')
  burst(c,140,106,t-3.33,'#ffb57e')
  burst(c,174,97,t-hit,'#eaa4ff')
  if (t > 4.4 && t < 5.8) {
    const x = left + 13
    const flicker = Math.floor(t*13)%7
    line(c,x-8,101,x+3,86,'#ffa2ee',2)
    line(c,x+3,86,x-5,81+flicker,'#f0ceff',2)
    line(c,x-5,81+flicker,x+9,62,'#df87ec',2)
  }
}

const scenes = {
  pubg: finalCircle,
  cod: (c: Ctx,t: number) => objective(c,1.3+t*1.25),
  fc: (c: Ctx,t: number) => football(c,3+t*1.39),
  tekken: finalRound,
}

export function drawResultsFilm(c: Ctx, scene: SceneName, seconds: number, rank: number | null) {
  const time = Math.min(matchDuration, seconds)
  const { tint, spark } = films[scene]
  const cut = time < 2.1 ? 0 : time < 5.1 ? 2.1 : 5.1
  const zoom = cut === 2.1 ? 1.09 : cut === 5.1 ? 1.23 : 1
  c.save()
  c.translate(160,103)
  c.scale(zoom,zoom)
  c.translate(-160,-103)
  scenes[scene](c,time)
  c.restore()
  c.globalAlpha = rank ? .19 : .13
  box(c,0,0,320,180,tint)
  c.globalAlpha = 1
  box(c,0,0,320,12,'#0b0c15')
  box(c,0,165,320,15,'#0b0c15')

  if (rank === null) {
    const transition = seconds-cut
    if (transition < .24) {
      for (let row=0;row<9;row++) {
        const width = 320 * (1-transition/.24)
        box(c,row%2?0:320-width,row*20,width,20,'#11111b')
      }
    }
    return
  }
  c.globalAlpha = rank === 1 ? .48 : .69
  box(c,0,0,320,180,'#0a0a16')
  c.globalAlpha = .86
  const elapsed = seconds - matchDuration
  const medal = rank === 1 ? spark : rank === 2 ? '#dce9ff' : '#f4b18e'
  for (let index=0;index<(rank===1?60:24);index++) {
    const age = (elapsed*(rank===1?30:14)+seed(index+46)*126)%126
    const angle = seed(index+110)*Math.PI*2
    const radius = 24+age
    const x = 160+Math.cos(angle)*radius*1.58
    const y = 90+Math.sin(angle)*radius*.8
    box(c,x,y,index%4===0?4:2,2+index%2,medal)
  }
  c.globalAlpha = 1
}
