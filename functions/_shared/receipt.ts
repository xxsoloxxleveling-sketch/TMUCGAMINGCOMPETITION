import jpeg from 'jpeg-js'
import { ApiError } from './backend.js'

export const MAX_RECEIPT = 2 * 1024 * 1024
const maxPixels = 4_000_000
const invalid = () => new ApiError(422, 'receipt', 'Upload a valid JPG or PNG screenshot under 2 MB and 4 megapixels.')
const crcTable = Uint32Array.from({length:256},(_,i)=>{
  let v=i
  for(let n=0;n<8;n++) v=v&1 ? 0xedb88320^(v>>>1) : v>>>1
  return v>>>0
})
function crc32(data: Uint8Array) {
  let crc=0xffffffff
  for (const b of data) crc=crcTable[(crc^b)&255]^(crc>>>8)
  return (crc^0xffffffff)>>>0
}

// Check chunk CRCs, exact decompressed row layout (including Adam7 passes), row filters
// and palette indices. Only image data, palette and transparency survive the upload.
async function cleanPng(bytes: Uint8Array<ArrayBuffer>) {
  const view = new DataView(bytes.buffer)
  const kept: BlobPart[] = [bytes.subarray(0,8)]
  const compressed: BlobPart[] = []
  let width=0,height=0,bits=0,color=0,interlace=0,palette=0,alpha=false,ended=false,finishedData=false
  for (let pos=8,chunks=0;pos<bytes.length;) {
    if (++chunks>8192 || pos+12>bytes.length) throw invalid()
    const size=view.getUint32(pos), start=pos+8, end=start+size
    if (end+4>bytes.length) throw invalid()
    const type=String.fromCharCode(...bytes.subarray(pos+4,start))
    if (!/^[A-Za-z]{4}$/.test(type) || crc32(bytes.subarray(pos+4,end))!==view.getUint32(end)) throw invalid()
    if (type!=='IHDR' && !width) throw invalid()
    if (compressed.length && type!=='IDAT') finishedData=true
    if(type==='IHDR'){
      if(pos!==8 || size!==13) throw invalid()
      width=view.getUint32(start); height=view.getUint32(start+4)
      bits=bytes[start+8]; color=bytes[start+9]; interlace=bytes[start+12]
      const depths:Record<number,number[]>={0:[1,2,4,8,16],2:[8,16],3:[1,2,4,8],4:[8,16],6:[8,16]}
      if(!width||!height||width*height>maxPixels||width>8192||height>8192||!depths[color]?.includes(bits)
        ||bytes[start+10]||bytes[start+11]||interlace>1) throw invalid()
    }else if(type==='PLTE'){
      if(palette||alpha||compressed.length||[0,4].includes(color)||!size||size%3||size>768) throw invalid()
      palette=size/3
      if(color===3&&palette>2**bits) throw invalid()
    }else if(type==='tRNS'){
      if(alpha||compressed.length||!(color===0&&size===2||color===2&&size===6||color===3&&size>0&&size<=palette)) throw invalid()
      alpha=true
    }else if(type==='IDAT'){
      if(finishedData||color===3&&!palette) throw invalid()
      compressed.push(bytes.subarray(start,end))
    }else if(type==='IEND'){
      if(size||end+4!==bytes.length||!compressed.length) throw invalid()
      ended=true
    }else if(type[0]===type[0].toUpperCase() || ['acTL','fcTL','fdAT'].includes(type)) throw invalid()
    if(['IHDR','PLTE','tRNS','IDAT','IEND'].includes(type)) kept.push(bytes.subarray(pos,end+4))
    pos=end+4
  }
  if(!ended) throw invalid()
  const channels=({0:1,2:3,3:1,4:2,6:4} as Record<number,number>)[color]
  const geometry=interlace?[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]]:[[0,0,1,1]]
  const passes=geometry.map(([x,y,dx,dy])=>{
    const columns=Math.max(0,Math.ceil((width-x)/dx))
    return {columns,rows:Math.max(0,Math.ceil((height-y)/dy)),stride:Math.ceil(columns*channels*bits/8)}
  }).filter(p=>p.columns&&p.rows)
  const expected=passes.reduce((n,p)=>n+(p.stride+1)*p.rows,0)
  const data=new Uint8Array(expected)
  const reader=new Blob(compressed).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
  let offset=0
  while(true){
    const chunk=await reader.read()
    if(chunk.done) break
    if(offset+chunk.value.length>expected){ await reader.cancel(); throw invalid() }
    data.set(chunk.value,offset); offset+=chunk.value.length
  }
  if(offset!==expected) throw invalid()
  offset=0
  for(const {rows,stride,columns} of passes){
    for(let row=0;row<rows;row++){
      const filter=data[offset++]
      if(filter>4) throw invalid()
      if(color===3 && palette<2**bits){
        for(let j=0;j<stride;j++){
          const i=offset+j, a=j?data[i-1]:0,b=row?data[i-stride-1]:0,c=row&&j?data[i-stride-2]:0
          const p=a+b-c, pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c)
          const paeth=pa<=pb&&pa<=pc?a:pb<=pc?b:c
          data[i]+=[0,a,b,(a+b)>>1,paeth][filter]
        }
        for(let x=0;x<columns;x++)
          if(((data[offset+((x*bits)>>3)]>>(8-bits-(x*bits%8)))&((1<<bits)-1))>=palette) throw invalid()
      }
      offset+=stride
    }
  }
  return new Blob(kept,{type:'image/png'})
}

export async function validateReceipt(file: File) {
  if(!file.size || file.size>MAX_RECEIPT) throw invalid()
  const bytes=new Uint8Array(await file.arrayBuffer())
  try {
    if([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))
      return {blob:await cleanPng(bytes),ext:'png'}
    if(bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217) throw invalid()
    const pixels=jpeg.decode(bytes,{useTArray:true,tolerantDecoding:false,maxResolutionInMP:maxPixels/1_000_000,maxMemoryUsageInMB:55})
    // jpeg-js can carry the source EXIF when passed the entire decoded image.
    const clean=jpeg.encode({data:pixels.data,width:pixels.width,height:pixels.height},78)
    if(clean.data.length>MAX_RECEIPT) throw invalid()
    return {blob:new Blob([Uint8Array.from(clean.data)],{type:'image/jpeg'}),ext:'jpg'}
  } catch { throw invalid() }
}
