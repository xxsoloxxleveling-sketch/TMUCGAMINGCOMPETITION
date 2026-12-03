import {banner,box,keys,label,line,oval,poly,seed,type Ctx,type Scene} from '../engine/pixels';
import {actor} from '../sprites/actors';
function warehouse(c:Ctx,x:number,y:number,w:number,wall:string){
 box(c,x,y,w,113-y,wall);box(c,x-2,y-3,w+4,4,'#596157');box(c,x-1,y-3,w+2,1,'#c4b78b');
 for(let j=0;j<2;j++)for(let i=0;i<Math.floor(w/12);i++){const wx=x+3+i*12,wy=y+5+j*15;box(c,wx,wy,8,9,'#515c57');box(c,wx+1,wy+1,5,6,'#7e8980');box(c,wx+3,wy+1,1,7,'#5e6c62');box(c,wx-1,wy+9,10,1,'#c2b994')}
 box(c,x+w-6,y+6,2,105-y,'#76806f');
}
function crate(c:Ctx,x:number,y:number,w:number){
 box(c,x,y,w,w-3,'#454638');box(c,x+2,y+2,w-4,w-7,'#a98e60');
 for(let i=4;i<w-3;i+=5)box(c,x+i,y+3,1,w-9,'#83754f');
 line(c,x+3,y+3,x+w-6,y+w-9,'#635e46',3);line(c,x+3,y+3,x+w-6,y+w-9,'#d2b27a',1);
 box(c,x+1,y+1,w-2,2,'#dbc28c');box(c,x+1,y+w-7,w-2,2,'#bfa274');
}
export const objective:Scene=(c,time)=>{
 const t=time%12,pan=keys(t,[[0,0],[3,12],[9,15],[12,0]]);
 box(c,0,0,320,180,'#a8b3a1');box(c,0,46,320,50,'#c9c3a1');oval(c,207,38,19,19,'#dfd1a5');
 for(let i=0;i<12;i++){const x=i*31-pan*.2-7,y=40+seed(i+52)*27;box(c,x,y,25,70,'#899889');box(c,x+3,y-4,13,5,'#899889');for(let j=0;j<4;j++)box(c,x+4+j*5,y+5,2,14,'#a0ab96')}
 for(let i=0;i<5;i++){const x=140+(t*2+i*7)%54,y=47-(i*4+t)%17;oval(c,x,y,8,3,'#b4b9a3')}
 warehouse(c,-11-pan,64,71,'#a89f7c');warehouse(c,66-pan,79,48,'#bab08a');warehouse(c,177-pan,68,54,'#a29876');warehouse(c,259-pan,54,79,'#b7a983');
 line(c,58-pan,71,92-pan,79,'#707667');line(c,92-pan,79,146-pan,62,'#707667');line(c,146-pan,62,180-pan,68,'#707667');
 box(c,0,111,320,69,'#8a866b');box(c,0,112,320,3,'#bcb28d');box(c,0,123,320,1,'#6c705d');
 for(let i=0;i<83;i++)box(c,(seed(i+32)*337-pan+337)%337,116+seed(i+303)*63,i%3+1,1,'#aca080');
 for(let i=0;i<6;i++){const x=58+i*16-pan;line(c,x,113,x+13,94,'#8b8c72');line(c,x,94,x+13,113,'#8b8c72')}
 box(c,56-pan,94,99,2,'#6d735e');box(c,56-pan,94,3,22,'#717760');box(c,153-pan,94,3,22,'#717760');
 crate(c,15-pan,100,21);crate(c,36-pan,105,16);crate(c,78-pan,110,22);
 const target=235-pan,progress=Math.max(0,Math.min(1,(t-7)/2));
 box(c,target-6,113,17,23,'#414c46');box(c,target-4,115,12,9,'#b5b99a');box(c,target-2,117,8,4,progress===1?'#72b893':'#fcb161');
 line(c,target+2,113,target+2,96,'#555e50');poly(c,[[target+3,95],[target+18,98],[target+3,104]],'#df8146');
 const x=keys(t,[[0,-16],[2.8,107],[4,110],[5.9,144],[7,217],[9.8,217],[12,348]]);
 const wing=keys(t,[[0,-49],[3,60],[5,94],[7,127],[9.3,181],[12,339]]);
 for(const [px,py,kind] of [[wing,133,'ranger'],[x,146,'scout']] as const){
  oval(c,px,py,9,2,'#6e715b');actor(c,kind,px,py,t+(kind==='scout'?0:.4),t>7&&t<9.6?'guard':'run');
 }
 if(t>3&&t<5.8&&t%0.7<.16){const u=x+17+(t%0.7)*120;line(c,u,126,u+6,125,'#ffe099');box(c,u+7,125,1,1,'#8f7352')}
 crate(c,111-pan,127,19);crate(c,279-pan,126,22);crate(c,298-pan,131,17);
 for(const xx of [44,155]){
  const x=xx-pan;poly(c,[[x,158],[x+5,147],[x+29,147],[x+33,158]],'#a49a78');box(c,x+1,157,31,2,'#646858');line(c,x+5,148,x+28,148,'#c7bb91');
  line(c,x+9,150,x+5,155,'#6a6b57',2);line(c,x+19,150,x+15,155,'#6a6b57',2);
 }
 box(c,9,8,91,16,'#35443e');box(c,12,11,8,9,'#ffb360');label(c,'A',13,12,'#34413b');label(c,'CAPTURE',25,12,'#efe4bd');
 box(c,194,11,116,7,'#414b40');box(c,196,13,112*progress,3,'#ffc373');
 if(t>9.15&&t<11.4)banner(c,'OBJECTIVE COMPLETE',46,'#f6bc70');
};
