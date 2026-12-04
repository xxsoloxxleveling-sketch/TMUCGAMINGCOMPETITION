import {hero} from './hero';
import {tekken} from './tekken';
import {football} from './football';
import {objective} from './objective';
import {royale} from './royale';
import {box,type Scene} from '../engine/pixels';
export const worlds: Record<'hero'|'tekken'|'fc'|'cod'|'pubg',{
 draw:Scene; width:number; height:number; posterTime:number; startTime?:number; period:number; description:string;
}>={
 hero:{draw:hero,width:384,height:240,posterTime:2.2,period:0,description:'An orange CET arcade cabinet lights up against a pixel-art city at sunset.'},
 tekken:{draw:tekken,width:320,height:180,startTime:8.05,posterTime:9.48,period:12,description:'Kazuya lands an electric rising uppercut on Jin on a lantern-lit dojo rooftop.'},
 fc:{draw:football,width:320,height:180,posterTime:4.5,period:15,description:'Orange and blue football teams chase the ball across a striped stadium pitch.'},
 cod:{draw:objective,width:320,height:180,posterTime:7.8,period:12,description:'A helmeted squad crosses a dusty industrial district to capture an orange objective.'},
 pubg:{draw:royale,width:320,height:180,posterTime:4.7,period:15,description:'A parachutist descends over pine trees and rooftops towards a supply crate.'}
};
export type World=keyof typeof worlds;
export function drawFrame(c:CanvasRenderingContext2D,scene:World,time:number){
 const world=worlds[scene];world.draw(c,time);
 if(!world.period)return;
 // Arcade shutters cover the cut from the winning frame back to the next round.
 const phase=time%world.period,edge=Math.min(phase,world.period-phase);
 if(edge<.45){
   const width=Math.round((1-edge/.45)*world.width);
   for(let y=0;y<world.height;y+=8)box(c,(y/8)%2?world.width-width:0,y,width,8,'#252530');
 }
}

