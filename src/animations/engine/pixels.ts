export type Ctx = CanvasRenderingContext2D;
export type Point = [number, number];
export type Scene = (ctx: Ctx, time: number) => void;
export function box(c: Ctx, x:number,y:number,w:number,h:number,color:string) {
  c.fillStyle=color;
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
export function line(c:Ctx,x:number,y:number,u:number,v:number,color:string,width=1){
  x=Math.round(x); y=Math.round(y); u=Math.round(u); v=Math.round(v);
  const dx=Math.abs(u-x),dy=-Math.abs(v-y),sx=x<u?1:-1,sy=y<v?1:-1;
  let err=dx+dy;
  for(;;){
    box(c,x,y,width,width,color);
    if(x===u&&y===v)break;
    const twice=err*2;
    if(twice>=dy){err+=dy;x+=sx}
    if(twice<=dx){err+=dx;y+=sy}
  }
}
// Scan-convert each silhouette onto the same integer grid as the indexed sprites.
export function poly(c:Ctx,p:Point[],color:string){
  const ys=p.map(q=>q[1]);
  for(let y=Math.ceil(Math.min(...ys));y<Math.max(...ys);y++){
    const hits:number[]=[];
    let a=p[p.length-1];
    for(const b of p){
      if((a[1]>y+.5)!==(b[1]>y+.5))hits.push(a[0]+(y+.5-a[1])*(b[0]-a[0])/(b[1]-a[1]));
      a=b;
    }
    hits.sort((a,b)=>a-b);
    for(let i=0;i+1<hits.length;i+=2)box(c,Math.round(hits[i]),y,Math.round(hits[i+1])-Math.round(hits[i]),1,color);
  }
}
export function oval(c:Ctx,x:number,y:number,rx:number,ry:number,color:string){
  for(let row=-ry;row<=ry;row++){const half=Math.floor(rx*Math.sqrt(1-(row/ry)**2));box(c,x-half,y+row,2*half+1,1,color)}
}
const font:Record<string,string>={
  A:'01110100011000111111100011000110001',B:'11110100011000111110100011000111110',C:'01111100001000010000100001000001111',D:'11110100011000110001100011000111110',E:'11111100001000011110100001000011111',F:'11111100001000011110100001000010000',G:'01111100001000010111100011000101111',H:'10001100011000111111100011000110001',I:'11111001000010000100001000010011111',J:'00111000100001000010000101001001100',K:'10001100101010011000101001001010001',L:'10000100001000010000100001000011111',M:'10001110111010110101100011000110001',N:'10001110011010110101100111000110001',O:'01110100011000110001100011000101110',P:'11110100011000111110100001000010000',Q:'01110100011000110001101011001001101',R:'11110100011000111110101001001010001',S:'01111100001000001110000010000111110',T:'11111001000010000100001000010000100',U:'10001100011000110001100011000101110',V:'10001100011000110001100010101000100',W:'10001100011000110101101011010101010',X:'10001100010101000100010101000110001',Y:'10001100010101000100001000010000100',Z:'11111000010001000100010001000011111',
  '0':'01110100011001110101110011000101110','1':'00100011000010000100001000010001110','2':'01110100010000100010001000100011111','3':'11110000010000101110000010000111110','4':'00010001100101010010111110001000010','5':'11111100001000011110000010000111110','6':'01110100001000011110100011000101110','7':'11111000010001000100010000100001000','8':'01110100011000101110100011000101110','9':'01110100011000101111000010000101110','!':'00100001000010000100001000000000100',':':'00000001000010000000001000010000000','-':'00000000000000011111000000000000000'
};
export function label(c:Ctx,s:string,x:number,y:number,color:string,size=1){
  for(const ch of s.toUpperCase()){
    const glyph=font[ch]||'';
    for(let i=0;i<glyph.length;i++)if(glyph[i]==='1')box(c,x+(i%5)*size,y+Math.floor(i/5)*size,size,size,color);
    x+=6*size;
  }
}
export function sprite(c:Ctx,rows:string[],palette:Record<string,string>,x:number,y:number){
  rows.forEach((row,j)=>{for(let i=0;i<row.length;i++){const color=palette[row[i]];if(color)box(c,x+i,y+j,1,1,color)}});
}
export function seed(i:number){const v=Math.sin(i*12.9898+78.233)*43758.5453;return v-Math.floor(v)}
export function mix(a:number,b:number,t:number){return a+(b-a)*Math.max(0,Math.min(t,1))}
export function keys(t:number,points:Point[]){
  for(let i=1;i<points.length;i++){const [from,a]=points[i-1],[to,b]=points[i];if(t<=to)return mix(a,b,(t-from)/(to-from))}
  return points[points.length-1][1];
}
export function stamp(c:Ctx,x:number,y:number,scale:number,flip:boolean,draw:()=>void){
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(flip?-scale:scale,scale);draw();c.restore();
}
export function banner(c:Ctx,s:string,y:number,accent:string){
  const width=s.length*6+18,x=(320-width)/2;box(c,x+2,y+2,width,15,'#171923');box(c,x,y,width,15,accent);label(c,s,x+9,y+4,'#161923');
}
