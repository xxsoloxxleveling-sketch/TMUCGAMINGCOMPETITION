type Listener=(deltaSeconds:number)=>void;
const listeners=new Set<Listener>();
let request=0,previous:number|undefined;
function tick(now:number){
  request=0;
  if(document.hidden||listeners.size===0)return;
  if(previous===undefined)previous=now;
  const elapsed=now-previous;
  if(elapsed>=1000/12){previous=now;for(const draw of listeners)draw(Math.min(.15,elapsed/1000))}
  request=requestAnimationFrame(tick);
}
function visibility(){
  if(request)cancelAnimationFrame(request);
  request=0;previous=undefined;
  if(!document.hidden&&listeners.size)request=requestAnimationFrame(tick);
}
export function animate(draw:Listener){
  listeners.add(draw);
  if(listeners.size===1){document.addEventListener('visibilitychange',visibility);visibility()}
  return ()=>{
    listeners.delete(draw);
    if(!listeners.size){document.removeEventListener('visibilitychange',visibility);visibility()}
  };
}
