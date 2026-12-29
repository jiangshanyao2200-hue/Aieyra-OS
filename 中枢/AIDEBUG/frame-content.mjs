// AI-CHAIN: hub.engine -> hub.agent-bridge | 交互与自动联测共用首帧检查
import {inflateSync} from 'node:zlib';

// Electron can return a valid, entirely transparent PNG before the first paint.
// Compare the scanlines to a solid image in the PNG's own filter format.
// The first pixel of row zero is unfiltered for all five predictors.
export function frameHasContent(png){
 const invalid=()=>{throw Error('画面不完整');};
 if(!Buffer.isBuffer(png)||png.length<45||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||
    png.toString('ascii',12,16)!=='IHDR'||png.readUInt32BE(8)!==13||png[24]!==8||png[28]!==0)invalid();
 const w=png.readUInt32BE(16),h=png.readUInt32BE(20),bpp=({2:3,6:4})[png[25]];
 if(!w||!h||!bpp||w*h>16777216)invalid();
 const stride=w*bpp,blocks=[];
 let end=false;
 for(let i=33;i+12<=png.length;){
  const n=png.readUInt32BE(i),tag=png.toString('ascii',i+4,i+8);
  if(i+n+12>png.length)invalid();
  if(tag==='IDAT')blocks.push(png.subarray(i+8,i+8+n));
  if(tag==='IEND'){end=true;break;}
  i+=n+12;
 }
 if(!end||!blocks.length)invalid();
 const size=h*(stride+1);
 const raw=inflateSync(Buffer.concat(blocks),{maxOutputLength:size});
 if(raw.length!==size)invalid();
 const pixel=raw.subarray(1,bpp+1),half=pixel.map(n=>Math.ceil(n/2));
 const solid=Buffer.alloc(stride,pixel),zero=Buffer.alloc(stride);
 const sub=Buffer.alloc(stride),average=Buffer.alloc(stride,half),left=Buffer.alloc(stride);
 pixel.copy(sub);pixel.copy(average);half.copy(left);
 const first=[solid,sub,solid,average,sub],rest=[solid,sub,zero,left,zero];
 let varied=false;
 for(let i=0;i<size;i+=stride+1){
  const expected=(i?rest:first)[raw[i]];
  if(!expected)invalid();
  if(!varied&&!raw.subarray(i+1,i+1+stride).equals(expected))varied=true;
 }
 return varied;
}
