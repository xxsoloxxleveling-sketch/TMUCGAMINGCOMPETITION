import {box, label, line, oval, poly, seed, type Scene,type Ctx} from '../engine/pixels';
import {actor} from '../sprites/actors';
const ink='#201e2c',outline='#110f1e',apricot='#ffc16c',orange='#fa6130';
function skyline(c:Ctx,t:number){
 const sky=['#242235','#30283b','#433042','#593644','#75434b','#a4554c','#cb7052','#e18a60'];
 sky.forEach((v,i)=>box(c,0,i*19,384,20,v));
 for(let i=0;i<70;i++)box(c,seed(i+6)*384,seed(i+112)*102,i%9===0?2:1,1,i%4?'#7b6875':'#c59c97');
 // The striped setting sun lights the whole room in copper and gold.
 oval(c,263,80,48,47,'#ffad62');for(let i=0;i<9;i++)box(c,211,77+i*5,103,Math.max(1,i/2),sky[Math.min(7,Math.floor((77+i*5)/19))]);
 for(let i=0;i<14;i++){
  const x=(seed(i+45)*500+t*(i%2===0?0.55:0.3))%500-75,y=14+seed(i+23)*78;
  box(c,x,y,19+seed(i+821)*35,2,'#79505b');box(c,x+5,y-2,13,2,'#79505b');
 }
 for(let layer=0;layer<2;layer++)for(let i=0;i<25;i++){
  const x=i*17-12+layer*5,h=11+Math.floor(seed(i+133*layer)*34),y=145-h+layer*6,w=13+Math.floor(seed(i+422)*8),col=layer?'#463242':'#79505a';
  box(c,x,y,w,h,col);box(c,x+3,y-3,w-7,3,col);
  if(i%3===0)line(c,x+5,y-3,x+5,y-10,col);
  for(let a=2;a<w-2;a+=5)for(let b=4;b<h-1;b+=6)if(seed(i*a+b)>.58)box(c,x+a,y+b,2,1,layer?'#ac6d5e':'#b47a70');
 }
}
function street(c:Ctx){
 box(c,0,150,384,90,'#332735');
 for(let i=-5;i<15;i++)line(c,184+(i-4)*6,150,(i-5)*67,240,'#68404a',1);
 for(const y of [152,158,166,178,196,223]){box(c,0,y,384,1,'#68414a');box(c,0,y+1,384,1,'#412c3b')}
 for(let i=0;i<90;i++)box(c,seed(i+913)*384,153+seed(i+234)*85,2+seed(i+45)*5,1,'#533845');
 // Framing architecture: ducts, balcony rails and stepped shopfronts.
 poly(c,[[0,20],[31,20],[31,25],[48,25],[48,153],[0,173]],'#302332');
 box(c,0,22,46,4,'#79505a');box(c,0,29,45,2,'#4a3442');box(c,6,36,30,47,ink);
 for(let i=0;i<8;i++)box(c,9,39+i*5,23,2,'#5e414d');
 box(c,38,47,5,93,'#9b625a');box(c,38,56,6,2,'#45313b');box(c,38,119,6,2,'#45313b');
 box(c,3,91,30,36,'#211f2b');box(c,6,94,24,28,'#65414a');
 for(let i=0;i<4;i++)box(c,8,97+i*6,19,1,'#a15f57');
 box(c,47,76,8,2,ink);box(c,47,104,8,2,ink);
 box(c,53,70,13,41,ink);box(c,54,71,10,37,'#b65848');box(c,56,74,6,30,'#eb915a');
 for(let i=0;i<3;i++){box(c,57,76+i*9,4,1,ink);box(c,58,78+i*9,1,4,ink);box(c,60,79+i*9,1,3,ink)}
 poly(c,[[384,39],[364,39],[364,58],[347,58],[347,147],[384,164]],'#302431');
 box(c,349,59,35,3,'#986157');box(c,351,69,22,28,'#1e1e2c');box(c,354,72,16,21,'#59414b');
 for(let i=0;i<3;i++)box(c,354,75+i*6,16,2,'#bf795f');
 for(let i=0;i<7;i++)box(c,69+i*40,140,2,11,'#392b36');box(c,65,140,283,2,'#45323d');
}
function cabinet(c:Ctx,t:number){
 // Three-quarter cabinet: smoked acrylic, illuminated marquee, recessed CRT,
 // control deck, coin return and a screen-printed lightning bolt on the side.
 poly(c,[[119,216],[157,205],[285,201],[322,208],[243,225],[139,224]],'#251f2c');
 poly(c,[[131,38],[212,27],[253,43],[252,58],[244,67],[249,113],[268,132],[267,151],[259,155],[257,201],[243,211],[156,220],[143,211],[141,157],[128,150],[127,137],[143,120],[147,76],[134,67]],outline);
 poly(c,[[212,30],[250,45],[249,57],[239,66],[246,115],[264,134],[264,147],[255,152],[254,199],[240,207],[230,208],[231,150],[220,141],[214,73],[220,62]],'#87382e');
 poly(c,[[217,34],[246,46],[245,56],[235,64],[242,117],[260,136],[259,145],[250,150],[249,198],[236,203],[237,144],[222,126],[219,66],[226,59]],orange);
 poly(c,[[226,69],[233,65],[239,113],[254,133],[247,130],[231,108]],'#ff9e4b');
 poly(c,[[241,135],[255,141],[244,158],[249,156],[237,182],[240,163],[236,165]],'#ffcf77');
 for(let k=0;k<3;k++)line(c,238,192+k*3,247,185+k*3,'#832f32',1);
 poly(c,[[134,40],[211,30],[219,59],[142,70]],'#e56435');
 poly(c,[[138,43],[209,34],[214,56],[142,65]],'#352531');
 poly(c,[[141,45],[207,37],[210,53],[144,61]],'#ffd181');
 // Slanted marquee lettering follows the receding front edge.
 c.save();c.transform(1,-.12,.12,1,147,45);label(c,'CET',0,0,'#382937',2);label(c,'ARCADE',39,4,'#7e372f');c.restore();
 poly(c,[[144,70],[218,60],[225,117],[141,129],[149,116],[152,77]],'#4e3440');
 poly(c,[[149,73],[216,65],[220,115],[146,124],[154,112],[157,78]],'#1c202d');
 c.save();c.transform(1,-.12,-.08,1,159,78);
 box(c,-2,-2,58,41,'#0f1822');box(c,0,0,54,36,'#25454e');box(c,1,2,52,28,'#387b79');
 for(let i=0;i<9;i++)box(c,i*7,21-seed(i)*11,6,13,'#2f6066');
 oval(c,41,9,7,7,'#ffd678');
 poly(c,[[0,26],[10,18],[20,25],[29,13],[42,26],[50,17],[54,21],[54,35],[0,35]],'#29404e');
 poly(c,[[0,31],[18,26],[26,31],[42,25],[54,32],[54,36],[0,36]],'#172c3b');
 label(c,'CET',10,8,'#192d38',2);label(c,'CET',9,7,'#ffe4a1',2);
 if(t%2<1.45)label(c,'START',12,25,'#ffd496');
 const scan = (t + .4) % 4.8;
 if (scan < .6) box(c, 1, 2 + Math.floor(scan * 48), 52, 1, '#83ba9a');
 c.restore();
 poly(c,[[143,127],[225,115],[240,132],[234,140],[131,150],[130,137]],'#a84631');
 poly(c,[[145,128],[224,118],[235,131],[133,144]],'#fd9750');
 line(c,135,143,233,131,'#ffcf81',2);line(c,133,147,235,134,'#452b36',2);
 oval(c,162,133,7,2,'#934738');box(c,161,124,2,9,'#372c39');oval(c,161,123,4,4,'#a22f31');box(c,159,120,3,2,'#ff9e63');
 for(let i=0;i<4;i++){const x=190+i*7,y=129-(i%2)*4;oval(c,x,y,3,2,'#6f3937');box(c,x-2,y-2,4,2,i%2?'#f6c962':'#e44934')}
 poly(c,[[143,150],[233,140],[231,208],[154,217],[147,208]],'#51303a');
 poly(c,[[150,154],[226,145],[224,203],[158,212],[154,205]],'#282732');
 poly(c,[[155,158],[222,150],[221,168],[156,177]],'#332b35');
 for(let i=0;i<10;i++)line(c,160+i*6,161-i*.75,160+i*6,168-i*.75,'#171d28',2);
 box(c,180,176,19,24,'#181d28');box(c,182,177,15,17,'#59424a');box(c,184,179,11,4,'#dc784c');box(c,186,180,7,1,'#5b3638');box(c,185,187,9,4,'#22202c');
 line(c,157,212,226,204,'#dc6039',2);box(c,157,215,7,4,outline);box(c,221,207,8,4,outline);
}
export const hero:Scene=(c,t)=>{
 skyline(c,t);street(c);
 actor(c,'fan',96,180,t,'idle',false,1);actor(c,'blue',306,170,t+2,'idle',true,1);
 cabinet(c,t);
 const coin = ((t + 1.4) % 5.4) / .74;
 if (coin < 1) {
  const x = 121 + coin * 66;
  const y = 175 + coin * 5 - Math.sin(coin * Math.PI) * 19;
  const width = [7,5,3,5][Math.floor(coin * 15) % 4];
  box(c,x-width/2,y-3,width,7,'#985532');
  box(c,x-width/2+1,y-2,width-2,5,'#ffc16c');
  box(c,x-1,y-2,1,3,'#fff0ad');
 }
 for(let i=0;i<10;i++){const x=(seed(i+313)*380+t*1.5)%380,y=18+(seed(i+993)*168+t*(i%2+1))%168;box(c,x,y,1,1,'#f6a56a')}
};
