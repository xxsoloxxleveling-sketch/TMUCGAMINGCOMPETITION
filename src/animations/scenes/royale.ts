import {banner,box,keys,label,line,oval,poly,seed,type Ctx,type Scene} from '../engine/pixels';
import {actor} from '../sprites/actors';
function pine(c:Ctx,x:number,y:number,h:number,front=false){
 box(c,x-1,y-h*.35,3,h*.35,'#635841');
 for(let i=0;i<3;i++){const w=h*(.28-i*.055),cy=y-h*.2-i*h*.21;
  poly(c,[[x-w,cy],[x,cy-h*.38],[x+w,cy],[x+3,cy-1],[x,cy+1]],front?'#375e4e':'#5c8070');
  poly(c,[[x-w,cy],[x,cy-h*.38],[x-1,cy-3]],front?'#5f855b':'#7e9c7e');
 }
}
function chute(c:Ctx,x:number,y:number,s:number){
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(s,s);
 poly(c,[[-17,0],[-15,-6],[-9,-11],[-4,-13],[5,-13],[13,-8],[17,0],[10,-2],[5,0],[0,-2],[-5,0],[-11,-2]],'#c3653f');
 poly(c,[[-12,-2],[-10,-8],[-4,-12],[1,-13],[-4,-8],[-6,-1]],'#efab66');
 poly(c,[[3,-12],[7,-10],[12,-4],[13,-2],[9,-2]],'#f4bd7c');
 for(const a of [-16,-6,6,16])line(c,a,0,a<0?-2:2,13,'#616c59');c.restore();
}
export function royaleLandscape(c:Ctx,t:number) {
 ['#79b1c7','#89bdc9','#9bc9ce','#b8d3c9'].forEach((v,i)=>box(c,0,24*i,320,25,v));
 for(let i=0;i<8;i++){const x=(i*49+t*.6)%370-30,y=19+(i%3)*13;box(c,x,y,24,3,'#d1e0d0');box(c,x+5,y-3,12,3,'#d1e0d0')}
 for(let j=0;j<2;j++){const p:[number,number][]=[[0,118]];for(let i=0;i<20;i++)p.push([i*18,79+j*13-seed(i+54*j)*22]);p.push([330,118]);poly(c,p,j?'#7d9e88':'#93ada1')}
 box(c,0,103,320,77,'#8ba469');poly(c,[[0,108],[60,96],[129,102],[203,91],[263,96],[320,86],[320,115],[0,124]],'#76946a');
 for(let i=0;i<23;i++)pine(c,i*15+3,101+seed(i+17)*10,12+Math.floor(seed(i+21)*8));
 poly(c,[[0,135],[67,123],[114,126],[176,116],[202,119],[124,132],[52,133],[0,144]],'#c0b181');
 for(const [x,y] of [[37,120],[68,114],[242,118]]){
  box(c,x,y-11,23,12,'#e1c394');poly(c,[[x-3,y-11],[x+4,y-18],[x+20,y-18],[x+27,y-11]],'#94684e');box(c,x+14,y-8,5,9,'#786f55');box(c,x+3,y-8,6,4,'#667b72');
 }
 for(let i=0;i<116;i++){const x=seed(i+41)*320,y=126+seed(i+422)*52;box(c,x,y,2,1,'#708e59');if(i%4===0)box(c,x+2,y-2,1,2,'#708e59')}
 pine(c,14,147,37,true);pine(c,282,145,42,true);pine(c,304,147,27,true);
}
export const royale:Scene=(c,time)=>{
 const t=time%15;
 royaleLandscape(c,t);
 if(t<3.5){
  const x=keys(t,[[0,-33],[3.5,344]]),y=36-t*2;
  poly(c,[[x-16,y],[x-11,y+1],[x-18,y-9],[x-14,y-9],[x-4,y-2],[x+6,y-2],[x+16,y-1],[x+20,y+2],[x+16,y+4],[x+2,y+5],[x-9,y+4]],'#455d64');
  poly(c,[[x-4,y+2],[x-13,y+12],[x-9,y+12],[x+5,y+4]],'#536b6f');poly(c,[[x-4,y-2],[x-10,y-12],[x-6,y-12],[x+6,y-1]],'#6c8688');box(c,x+11,y,5,2,'#d7e1c7');
 }
 if(t>1.4&&t<5.2){const z=(t-1.4)/3.8;chute(c,78+z*13,33+z*53,.5);box(c,78+z*13,39+z*53,3,5,'#4c665d')}
 const x=keys(t,[[0,105],[2,105],[6,134],[7,148],[8,171],[9,171],[11.9,225],[15,225]]),feet=keys(t,[[0,0],[2,45],[6,146]]);
 if(t>=2){
  if(t<6.4)chute(c,x,feet-32-(t<6?11:11*(6.4-t)/.4),t<6?1:Math.max(.05,(6.4-t)/.4));
  oval(c,x,147,t<6?4:9,2,'#6e885b');
  actor(c,'pilot',x,feet,t,t<6?'cheer':t<8?'run':t<9?'guard':t<12?'run':'cheer');
 }
 box(c,181,131,19,15,'#814d35');box(c,182,133,17,11,'#bf7044');box(c,180,130,21,4,'#585a50');
 box(c,184,130,2,15,'#515448');box(c,194,130,2,15,'#515448');line(c,181,145,199,145,'#674c39');if(t>=8.5)line(c,180,129,200,125,'#414c46',3);
 if(t>9){const bx=keys(t,[[9,-8],[12,179],[15,181]]);poly(c,[[0,58],[bx-13,58],[bx+4,178],[0,178]],'rgba(72,130,181,.30)');for(let i=0;i<9;i++){const yy=64+i*14,xx=bx-11+i*2;line(c,xx,yy,xx+2,yy+8,'#b7e7e9');line(c,xx+2,yy+8,xx,yy+13,'#7ac6dc')}}
 box(c,270,8,42,36,'#334f4a');box(c,272,10,38,32,'#a4b98e');poly(c,[[272,34],[281,23],[294,30],[309,15],[309,22],[295,35],[282,27],[272,39]],'#7ea7aa');line(c,272,17,308,39,'#dbcc9d');box(c,273+x/10,21,3,3,'#c46038');
 box(c,8,8,77,15,'#354f4a');label(c,t<8.5?'SUPPLY 0':'SUPPLY 1',13,12,'#f2e6bb');
 if(t>12)banner(c,'WINNER!',60,'#ffd27c');
};
