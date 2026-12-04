import {box,line,poly,sprite,stamp,type Ctx,type Point} from '../engine/pixels';
export type Actor='jin'|'kazuya'|'orange'|'blue'|'keeper'|'scout'|'ranger'|'pilot'|'fan';
export type Pose='idle'|'run'|'guard'|'hit'|'punch'|'kick'|'charge'|'uppercut'|'launched'|'cheer'|'fall';
const faces={
  jin:['.....k.....k....','...k.kk..kkk....','..kkkhkkkhkkk...','.kkhkhhkhhhkk...','kkkhhhhhhhhkkk..','.kkdhhhkkhsskk..','..kddskssksfk...','..kdwskssewfk...','...dwsfssewsk...','...dsssslsss....','....dsssssfd....','.....ddssdd.....'],
  kazuya:['k...............','kkk....kk.......','..kkkkkhkk......','.kkkhhkhhkkk....','..kkhhhhhhhk....','..kdkkhhkkksk...','..kddssksssssk..','..kdwsksskwfk...','...dwsfssswsk...','...dsssslsss....','....dssddsfd....','.....ddssdd.....'],
  hair:['....kkkkkkk.....','..kkhhhhhkkk....','..khhkkkhhhkk...','..kkdhhhhhkkk...','..kdsssksffsk...','..kddssskswwk...','...dssffffssk...','...dsssslsssk...','....dsssffsd....','.....ddssdd.....'],
  helmet:['.....kkkkkk.....','...kkhhhhhhkk...','..khhfffhhhhd...','.khffhhhhhhhhk..','.khhhhhddhhhhhk.','kkddddddddddhhkk','.kkkkkkkkkkkkkk.','..kdhwwfffwfkk..','..kdkkkkkkkkdk..','...dssddsssd....','....dssssdd.....','.....kdddk......']
};
const kits:Record<Actor,[string,string,string,string]>={
  jin:['#e04835','#931e33','#2c2934','#534652'],kazuya:['#7666a3','#49395f','#403750','#68537a'],
  orange:['#ff7134','#a6412d','#243449','#485779'],blue:['#4686c8','#294975','#f0dfb8','#baab91'],keeper:['#e7c743','#99882e','#343d38','#616950'],
  scout:['#828365','#525640','#43483d','#72735b'],ranger:['#c59962','#846b4c','#4c5241','#727958'],pilot:['#e2e0c4','#a3a287','#354956','#617181'],fan:['#e45a2c','#90351f','#294454','#527080']
};
export function actor(c:Ctx,kind:Actor,x:number,feet:number,t:number,pose:Pose='idle',flip=false,scale=1){
 const combat=kind==='jin'||kind==='kazuya',helmet=['scout','ranger','pilot'].includes(kind);
 const [coat,shade,pants,seam]=kits[kind],ink='#25232d',skin=kind==='blue'?'#b87353':'#e0a176',light='#ffcb94',shadow='#a56350';
 const frame=Math.floor(t*10)%8, stride=[0,2,4,3,0,-2,-4,-3][frame],run=pose==='run',bounce=run?Math.abs(stride)>2?1:0:frame>4?1:0;
 stamp(c,x,feet,scale,flip,()=>{
  function limb(points:Point[],color:string,width:number){
    for(let i=1;i<points.length;i++)line(c,...points[i-1],...points[i],ink,width+2);
    for(let i=1;i<points.length;i++)line(c,points[i-1][0]+1,points[i-1][1]+1,points[i][0]+1,points[i][1]+1,color,width);
  }
  const windingUp = pose === 'charge';
  const uppercut = pose === 'uppercut';
  const launched = pose === 'launched';
  const lean = launched ? -6 : pose === 'hit' ? -3 : uppercut ? 4 : pose === 'punch' ? 3 : 0;
  const stance = windingUp ? 4 : uppercut ? -2 : bounce;
  const hip = -13 + stance;
  const back=run?-stride*2:-5,front=run?stride*2:5;
  const backFoot: Point = launched ? [-9,-7] : [back,-4];
  limb([[-3,hip],[-5,hip+4],backFoot],pants,3);
  box(c,backFoot[0],backFoot[1]+2,7,3,ink);box(c,backFoot[0]+1,backFoot[1]+2,4,1,seam);
  const kicking=pose==='kick';
  const knee: Point = kicking ? [8,-16] : launched ? [7,-17] : uppercut ? [8,hip+4] : [3,hip+5];
  const foot: Point = kicking ? [15,-23] : launched ? [12,-10] : uppercut ? [10,-4] : [front,-4];
  limb([[1,hip],knee,foot],pants,4);line(c,3,hip+1,knee[0]+2,knee[1]+1,seam,2);
  box(c,foot[0],foot[1]+1,8,3,ink);box(c,foot[0]+1,foot[1]+1,5,1,combat?coat:'#eee0b6');
  const shoulder=-23+stance;
  const rear:Point=launched?[-14,-24]:pose==='cheer'?[-9,-32]:pose==='run'?[-6-stride,-15]:[-8,-16];
  limb([[-4,shoulder],[-9,shoulder+4],rear],shade,3);
  box(c,rear[0],rear[1],4,4,combat?coat:skin);
  poly(c,[[-6+lean,shoulder-1],[2+lean,shoulder-2],[6+lean,shoulder+1],[5,hip+1],[2,hip+3],[-5,hip+2],[-7,hip-2]],ink);
  poly(c,[[-5+lean,shoulder],[2+lean,shoulder-1],[4+lean,shoulder+1],[3,hip],[-4,hip+1],[-5,hip-3]],coat);
  poly(c,[[-5+lean,shoulder],[-2+lean,shoulder+1],[-2,hip-2],[2,hip],[-4,hip+1]],shade);
  box(c,-4,hip,8,2,ink);
  if(combat){poly(c,[[-2+lean,shoulder],[3+lean,shoulder],[1+lean,shoulder+5]],skin);box(c,-3,hip+2,2,4,coat)}
  else if(helmet){box(c,-5+lean,shoulder+4,9,5,pants);box(c,-4,shoulder+5,2,3,seam);box(c,0,shoulder+5,2,3,seam)}
  else{box(c,1+lean,shoulder+2,2,2,'#f4e5ba');box(c,-4+lean,shoulder,2,1,'#f4e5ba')}
  const hand:Point=uppercut?[14,-41]:windingUp?[9,-15]:launched?[3,-18]:pose==='punch'?[16,-24]:pose==='guard'?[6,-29]:pose==='cheer'?[8,-34]:combat?[8,-24]:run?[5+stride,-18-stride]:[6,-15];
  const elbow: Point = uppercut ? [11,-30] : [7+lean,pose==='punch'?-24:shoulder+5];
  limb([[3+lean,shoulder+1],elbow,hand],skin,3);
  box(c,hand[0],hand[1],5,4,combat?shade:skin);box(c,hand[0]+1,hand[1],3,2,combat?coat:light);
  const face=kind==='jin'?faces.jin:kind==='kazuya'?faces.kazuya:helmet?faces.helmet:faces.hair;
  sprite(c,face,{k:ink,h:helmet?seam:'#47404b',s:skin,d:shadow,f:helmet?'#b2af90':light,w:'#f9e9c9',e:'#403342',l:shadow},-6+lean,shoulder-face.length+2);
 });
}
