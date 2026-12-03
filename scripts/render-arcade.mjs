import sharp from 'sharp';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as Arcade from '../src/animations/scenes/index.ts';

// Rasterize native-resolution poster frames without launching a browser.
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
function makeContext(width,height){
  const data=new Uint8Array(width*height*4),stack=[];
  let color='#000000',m=[1,0,0,1,0,0];
  const ctx={
    set fillStyle(value){color=value},
    get fillStyle(){return color},
    save(){stack.push({m:[...m],color})},
    restore(){const s=stack.pop();if(s){m=s.m;color=s.color}},
    translate(x,y){m=[m[0],m[1],m[2],m[3],m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]},
    scale(x,y){m=[m[0]*x,m[1]*x,m[2]*y,m[3]*y,m[4],m[5]]},
    transform(a,b,c,d,e,f){m=[m[0]*a+m[2]*b,m[1]*a+m[3]*b,m[0]*c+m[2]*d,m[1]*c+m[3]*d,m[0]*e+m[2]*f+m[4],m[1]*e+m[3]*f+m[5]]},
    rotate(a){const c=Math.cos(a),s=Math.sin(a);m=[m[0]*c+m[2]*s,m[1]*c+m[3]*s,m[2]*c-m[0]*s,m[3]*c-m[1]*s,m[4],m[5]]},
    fillRect(x,y,w,h){
      const pts=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([px,py])=>[m[0]*px+m[2]*py+m[4],m[1]*px+m[3]*py+m[5]]);
      const x0=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[0])))),x1=Math.min(width,Math.ceil(Math.max(...pts.map(p=>p[0]))));
      const y0=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[1])))),y1=Math.min(height,Math.ceil(Math.max(...pts.map(p=>p[1]))));
      const hex=color.slice(1),rgb=hex.length===3?[...hex].map(v=>parseInt(v+v,16)):[parseInt(hex.slice(0,2),16),parseInt(hex.slice(2,4),16),parseInt(hex.slice(4,6),16)];
      for(let py=y0;py<y1;py++)for(let px=x0;px<x1;px++){const i=(py*width+px)*4;data[i]=rgb[0];data[i+1]=rgb[1];data[i+2]=rgb[2];data[i+3]=255}
    }
  };
  return {ctx,data};
}

await mkdir(resolve(root,'public/arcade'),{recursive:true});
for(const [name,world] of Object.entries(Arcade.worlds)){
  const {ctx,data}=makeContext(world.width,world.height);
  Arcade.drawFrame(ctx,name,world.posterTime);
  const posterData=Buffer.from(data);
  const samples=[],frames=new Set();
  for(let i=0;i<60;i++){
    const start=performance.now();Arcade.drawFrame(ctx,name,i/4+.2);samples.push(performance.now()-start);
    frames.add(await sharp(Buffer.from(data),{raw:{width:world.width,height:world.height,channels:4}}).png().toBuffer().then(b=>b.toString('base64')));
  }
  if(frames.size<25)throw new Error(name+' has too few distinct samples');
  if(world.period){
    Arcade.drawFrame(ctx,name,.5);const first=Buffer.from(data);
    Arcade.drawFrame(ctx,name,.5+world.period);
    let differing=0;for(let i=0;i<data.length;i++)if(first[i]!==data[i])differing++;
    if(differing>data.length*.005)throw new Error(name+' does not repeat at its declared loop period ('+differing+' differing channels)');
  }
  samples.sort((a,b)=>a-b);
  const output=resolve(root,'public/arcade/'+name+'.png');
  await sharp(posterData,{raw:{width:world.width,height:world.height,channels:4}}).png().toFile(output);
  const metadata=await sharp(output).metadata();
  if(metadata.width!==world.width||metadata.height!==world.height)throw new Error(name+' poster has the wrong intrinsic dimensions');
  console.log(name,metadata.width+'x'+metadata.height,frames.size+'/60 distinct samples',world.period?'loop matches':'static scene','p95 raster draw '+samples[56].toFixed(2)+'ms');
}
