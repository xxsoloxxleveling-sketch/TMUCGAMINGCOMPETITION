import {banner,box,keys,label,line,oval,poly,seed,stamp,type Scene} from '../engine/pixels';
import {actor} from '../sprites/actors';
export const football:Scene=(c,time)=>{
 const t=time%15,goal=t>10.6;
 box(c,0,0,320,180,'#98c9ce');box(c,0,15,320,32,'#526c74');
 const crowd=['#e6b56d','#ce7353','#d9dcca','#658ca4','#424d60','#f2ca9a'];
 for(let row=0;row<4;row++){
  box(c,0,17+row*6,320,1,'#374d59');
  for(let i=0;i<65;i++){const x=i*5+(row%2)*2,y=17+row*6-(goal&&Math.sin(t*8+i*.7)>0?1:0),color=crowd[Math.floor(seed(i+row*71)*6)];box(c,x+1,y,2,2,color);box(c,x,y+2,4,2,color)}
 }
 for(const x of [20,64,228,282]){
  line(c,x,4,x,17,'#4a6370');poly(c,[[x+1,4],[x+12,5+Math.sin(t*4+x)],[x+12,10],[x+1,9]],x%3?'#e9874c':'#ede2bb');
 }
 box(c,0,41,320,9,'#ede2ba');for(let i=0;i<9;i++){box(c,i*36+2,42,31,6,i%2?'#5d859b':'#e89b57');line(c,i*36+9,46,i*36+13,43,'#f6e2b8',2)}
 box(c,0,50,320,130,'#508b57');
 for(let i=-1;i<10;i++)poly(c,[[i*39,50],[i*39+20,50],[i*54+12,180],[i*54-16,180]],'#5e995e');
 for(let i=0;i<148;i++)box(c,seed(i+440)*320,53+seed(i+135)*125,2,1,i%2?'#649f60':'#498953');
 line(c,0,58,320,58,'#c9d7a0',2);line(c,56,58,21,179,'#c9d7a0',2);
 for(let a=0;a<65;a++){const theta=a*Math.PI/32;box(c,45+Math.cos(theta)*32,106+Math.sin(theta)*19,2,2,'#c9d7a0')}
 line(c,250,72,219,147,'#d4dca9',2);line(c,250,72,319,72,'#d4dca9',2);line(c,219,147,319,147,'#d4dca9',2);
 const ripple=t>10.55&&t<11.55?Math.sin((t-10.55)*9)*(11.55-t)*4:0;
 poly(c,[[278,76],[296,70],[311,99],[302+ripple,128],[279,123]],'#839f8d');
 for(let i=0;i<6;i++){line(c,279+i*3,76-i,281+i*4+ripple,123+i,'#bdceac');line(c,278,78+i*8,298+ripple,73+i*10,'#c4d3b0')}
 line(c,278,76,296,70,'#eff1cd',2);line(c,296,70,310,100,'#eff1cd',2);line(c,278,76,278,123,'#fff2d3',3);line(c,278,76,302,82,'#fff2d3',3);line(c,302,82,302,129,'#fff2d3',3);
 const ax=keys(t,[[0,38],[3,99],[6,118],[11,140],[14,140],[15,38]]),bx=keys(t,[[0,129],[3,142],[6,169],[9,223],[11,229],[14,229],[15,129]]);
 for(const [x,y] of [[91,88],[202,91],[91+t%4,153]]){oval(c,x,y,6,2,'#437b4e');actor(c,'blue',x,y,t+x,'idle',true,.8)}
 const defender=keys(t,[[0,242],[3,218],[6,200],[9,210],[14,217],[15,242]]);
 oval(c,defender,124,8,2,'#437b4e');actor(c,'blue',defender,123,t,'run',true);
 const dive=keys(t,[[0,0],[9.45,0],[10.55,1],[11.7,1],[12.5,0]]);
 stamp(c,269,113+dive*5,1,false,()=>{c.rotate(-dive*.9);actor(c,'keeper',0,0,t,dive?'cheer':'guard',true,.8)});
 oval(c,ax,134,9,2,'#437b4e');oval(c,bx,112,9,2,'#437b4e');
 actor(c,'orange',ax,133,t,t<2.9?'run':t<3.4?'kick':goal?'cheer':'run');
 actor(c,'orange',bx,111,t+.2,t>8.7&&t<9.5?'kick':goal?'cheer':'run');
 const x=keys(t,[[0,48],[3,110],[6,180],[8.9,234],[10.6,292],[11.1,291],[14.4,291],[15,48]]);
 const y=keys(t,[[0,132],[3,132],[4.5,108],[6,110],[8.9,110],[9.8,91],[10.6,95],[11.2,118],[14.4,118],[15,132]])-(t<3||t>6&&t<8.9?Math.abs(Math.sin(t*9))*2:0);
 oval(c,x,y,3,3,'#f6e9c3');box(c,x-1,y-1,2,2,'#344a4c');box(c,x+1,y+1,2,1,'#344a4c');
 box(c,8,5,96,14,'#233b45');box(c,10,7,3,10,'#fc9953');label(c,'ORG '+(goal?'1':'0')+'-0 BLU',17,9,'#f7edcd');
 if(goal&&t<14.5)banner(c,'GOAL!',55,'#ffbf66');
};
