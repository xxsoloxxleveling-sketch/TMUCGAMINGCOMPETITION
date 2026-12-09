import {banner,box,keys,label,line,oval,poly,seed,type Ctx,type Scene} from '../engine/pixels';
import {actor,type Pose} from '../sprites/actors';

const windup = 8.15;
const uppercut = 9.24;
const impact = 9.38;
const recovery = 9.65;
const landing = 10.37;

function uppercutEffects(c: Ctx, t: number, kx: number, feet: number) {
  const tick = Math.floor(t * 14);
  if (t >= windup && t < uppercut) {
    for (let i = 0; i < 5; i++) {
      const x = kx - 14 + seed(i + tick) * 21;
      const y = feet - 11 - seed(i + tick * 7) * 15;
      box(c, x, y, i % 2 + 1, 2, '#cab2ff');
    }
  }
  if (t >= uppercut && t < recovery) {
    const fistX = kx - 22;
    const fistY = feet - 65;
    const jitter = Math.round(seed(tick) * 5);
    line(c, fistX - 4, fistY - 13, fistX + 3, fistY - 3, '#9267fa', 3);
    line(c, fistX + 3, fistY - 3, fistX - 9, fistY + 8, '#f0ddff', 2);
    line(c, fistX - 9, fistY + 8, fistX + 2, fistY + 12, '#b58bff', 2);
    line(c, fistX + 2, fistY + 12, fistX - 6, fistY + 24 + jitter, '#7951db', 2);
    line(c, fistX - 9, fistY + 8, fistX - 17 - jitter, fistY + 13, '#d5baff');
  }
  const age = t - impact;
  if (age >= 0 && age < .44) {
    for (let i = 0; i < 11; i++) {
      const angle = i * Math.PI * 2 / 11;
      const reach = 5 + age * (40 + seed(i) * 32);
      const x = 148 + Math.cos(angle) * reach;
      const y = 88 + Math.sin(angle) * reach;
      line(c, x, y, x + Math.cos(angle) * 4, y + Math.sin(angle) * 4,
        i % 3 ? '#c6a5ff' : '#ffdc96', age < .19 ? 2 : 1);
    }
  }
}

function pagoda(c:Ctx,x:number,y:number,w:number){
 for(let j=0;j<3;j++){
  const span=w-j*6,base=y-j*10;
  box(c,x-span/2+4,base-7,span-8,9,'#494052');
  poly(c,[[x-span,base-2],[x-span+2,base],[x-span*.5,base-3],[x-2,base-12],[x+span*.45,base-4],[x+span,base-1],[x+span-2,base+2],[x-span+3,base+2]],'#342f46');
  line(c,x-span+3,base+2,x+span-2,base+2,'#ae776d');box(c,x-2,base-6,3,3,'#d2936b');
 }
 line(c,x,y-32,x,y-39,'#3d344a');
}
export function dojoRooftop(c:Ctx,t:number) {
 ['#48445d','#5d4d67','#836071','#ac7379','#ce8980','#e6a87e'].forEach((v,i)=>box(c,0,i*17,320,18,v));
 oval(c,234,51,20,20,'#f8c692');
 for(let i=0;i<7;i++){const x=(i*63+t*0.8)%391-45,y=32+i%3*13;box(c,x,y,29,2,'#bf8e95');box(c,x+9,y-2,12,2,'#bf8e95')}
 for(let j=0;j<3;j++){
  const base=90+j*15,points:[number,number][]=[[0,base+16]];
  for(let i=0;i<20;i++)points.push([i*18-4,base-8-seed(i+j*91)*25]);points.push([328,base+17]);poly(c,points,['#977782','#7f6276','#66576d'][j]);
 }
 pagoda(c,45,109,24);pagoda(c,264,97,21);
 box(c,0,119,320,61,'#65505a');
 for(let i=0;i<7;i++){box(c,i*52+4,105,4,17,'#693f45');box(c,i*52+3,104,6,2,'#d8936c')}
 box(c,0,108,320,3,'#874a49');box(c,0,109,320,1,'#c57f65');box(c,0,116,320,2,'#422f42');
 for(let i=0;i<8;i++)line(c,32+i*38,119,-44+i*58,180,'#433c4d');
 for(const y of [121,127,136,149,168]){box(c,0,y,320,2,'#463d4d');box(c,0,y+2,320,1,'#a38076')}
 for(let i=0;i<47;i++)box(c,seed(i+12)*318,124+seed(i+253)*51,2+seed(i+412)*6,1,'#80626a');
 for(const x of [13,297]){
  box(c,x,27,5,93,'#4e3441');box(c,x+1,29,1,88,'#ab6d5e');line(c,x<20?0:318,32,x+2,27,'#332c3a',2);
  const lx=x<20?29:285;line(c,x+2,32,lx,36,'#3d3041');line(c,lx,36,lx,43,'#54394a');
  oval(c,lx,51,6,8,'#983f40');box(c,lx-4,45,8,11,'#eb875c');box(c,lx-1,45,2,11,'#ffc075');box(c,lx-4,43,8,2,'#53404b');box(c,lx-4,58,8,2,'#53404b');box(c,lx,60,1,4,'#ed995d');
 }
}
export const tekken:Scene=(c,time)=>{
 const t=time%12;
 dojoRooftop(c,t);
 const jx=keys(t,[[0,44],[1.4,104],[2,104],[2.8,131],[4.1,131],[4.8,122],[5.5,107],[6.5,132],[8.2,131],[9.02,143],[impact,140],[9.66,117],[landing,97],[11.25,104],[12,44]]);
 const kx=keys(t,[[0,272],[1.4,203],[2.8,191],[3.6,188],[4.5,177],[5.6,189],[6.6,187],[7.8,201],[8.8,192],[uppercut,185],[impact,172],[recovery,171],[10.1,183],[11.25,203],[12,272]]);
 const jinFeet = keys(t, [[0,142],[impact,142],[9.61,114],[9.84,107],[10.05,115],[landing,142],[12,142]]);
 const kazuyaFeet = keys(t, [[0,142],[uppercut,142],[impact,138],[recovery,141],[10,142],[12,142]]);
 let jp:Pose='idle',kp:Pose='idle';
 if(t<1.4||t>11.25){jp='run';kp='run'}
 else if(t>2&&t<4){jp=t<2.8?'run':Math.floor(t*6)%2?'punch':'guard';kp='guard'}
 else if(t>=4&&t<5.5){kp='punch';jp='hit'}
 else if(t>=6&&t<8){jp=t<6.6?'run':Math.floor(t*5)%2?'kick':'guard';kp='hit'}
 else if (t >= 8 && t < landing + .2) {
  kp = t < windup ? 'guard' : t < uppercut ? 'charge' : t < recovery ? 'uppercut' : 'guard';
  jp = t < impact ? 'guard' : t < landing ? 'launched' : 'hit';
 }
 oval(c,jx,143,jinFeet < 130 ? 13 : 19,3,'#4f424d');oval(c,kx,143,19,3,'#4f424d');
 actor(c,'jin',jx,jinFeet,t,jp,false,1.6);actor(c,'kazuya',kx,kazuyaFeet,t+.3,kp,true,1.6);
 if((jp==='punch'||jp==='kick'||(kp==='punch'&&t<5.4))&&t%0.34<0.14){
  const x=jp==='kick'?jx+24:Math.round((jx+kx)/2);for(let i=0;i<7;i++){const a=i*.94;line(c,x+Math.cos(a)*3,120+Math.sin(a)*3,x+Math.cos(a)*8,120+Math.sin(a)*8,'#ffda82',2)}
 }
 uppercutEffects(c,t,kx,kazuyaFeet);
 label(c,'JIN',12,9,'#fff1cb');label(c,'KAZUYA',273,9,'#fff1cb');
 for(const x of [12,180])box(c,x,19,128,7,'#302b3d');
 const damageJ=(t>4.5?17:0)+(t>=impact?37:0),damageK=(t>3.2?11:0)+(t>6.95?27:0);
 box(c,14+damageJ,21,124-damageJ,3,'#ffb558');box(c,182,21,124-damageK,3,'#cc98c8');
 box(c,145,8,30,20,'#42364b');label(c,String(60-Math.floor(t)),149,11,'#fff1cb',2);
 if(t<1.2)banner(c,'ROUND 1',51,'#ffd889');
 else if(t<1.85)banner(c,'FIGHT!',51,'#ff976b');
 else if(t>=impact&&t<landing+.2)banner(c,'ELECTRIC UPPERCUT',34,'#e0ccff');
 else if(t>=landing+.2)banner(c,'NEXT ROUND',51,'#ffd889');
};
