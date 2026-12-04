import {useEffect,useRef,useState} from 'react';
import {animate} from './engine/clock';
import {drawFrame,worlds,type World} from './scenes';

export default function ArcadeScene({scene,className,paused=false}:{scene:World;className?:string;paused?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null);
 const [failed,setFailed]=useState(false);
 const world=worlds[scene];
 useEffect(()=>{
  const canvas=ref.current;
  if(!canvas)return;
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx){setFailed(true);return}
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  ctx.imageSmoothingEnabled=false;
  let time=world.startTime ?? world.posterTime,visible=!('IntersectionObserver' in window),stop:(()=>void)|undefined;
  const draw=()=>drawFrame(ctx,scene,time);
  const sync=()=>{
    stop?.();stop=undefined;
    if(paused||motion.matches){drawFrame(ctx,scene,world.posterTime);return}
    if(visible)stop=animate(dt=>{time+=dt;draw()});
  };
  drawFrame(ctx,scene,world.posterTime);
  const observer=typeof IntersectionObserver==='undefined'?undefined:new IntersectionObserver(entries=>{
   visible=entries[0]?.isIntersecting??false;sync();
  });
  observer?.observe(canvas);motion.addEventListener('change',sync);sync();
  return ()=>{stop?.();observer?.disconnect();motion.removeEventListener('change',sync)};
 },[scene,world,paused]);
 const style={display:'block',width:'100%',height:'auto',imageRendering:'pixelated' as const};
 const poster='/arcade/'+scene+'.png';
 if(failed)return <img className={className} width={world.width} height={world.height} style={style} src={poster} alt={world.description}/>;
 return <canvas ref={ref} className={className} width={world.width} height={world.height} style={style} role="img" aria-label={world.description}><img src={poster} alt={world.description}/></canvas>;
}
