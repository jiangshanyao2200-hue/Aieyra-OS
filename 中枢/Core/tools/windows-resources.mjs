// Emit only the two resources owned by the desktop build. No RC expressions
// or user-supplied scripts are evaluated. cvtres writes the final COFF object.
// https://learn.microsoft.com/windows/win32/menurc/resource-file-formats
// https://learn.microsoft.com/windows/win32/menurc/vs-versioninfo
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const u16=(...items)=>{
 const b=Buffer.alloc(items.length*2);
 items.forEach((n,i)=>b.writeUInt16LE(n,i*2));return b;
};
const u32=(...items)=>{
 const b=Buffer.alloc(items.length*4);
 items.forEach((n,i)=>b.writeUInt32LE(n,i*4));return b;
};
const align=b=>b.length%4?Buffer.concat([b,Buffer.alloc(4-b.length%4)]):b;
const wide=s=>Buffer.from(s+'\0','utf16le');

function block(key,value,type,children=[]){
 const data=Buffer.isBuffer(value)?value:wide(value);
 const parts=[align(Buffer.concat([u16(0,type?data.length/2:data.length,type),wide(key)])),data];
 for(const child of children)parts.push(Buffer.alloc((4-parts.reduce((sum,b)=>sum+b.length,0)%4)%4),child);
 const b=Buffer.concat(parts);b.writeUInt16LE(b.length);return b;
}
function record(kind,id,data,flags=0x1030){
 return Buffer.concat([u32(data.length,32),u16(0xffff,kind,0xffff,id),u32(0),u16(flags,kind?0x409:0),u32(0,0),align(data)]);
}
export function makeResources(icon,name,exe,version){
 const nums=version.split('.').map(Number);
 if(!/^\d+\.\d+\.\d+$/.test(version)||nums.some(n=>n>65535)||!name||!exe||/[\0\r\n"]/.test(name+exe))throw Error('Invalid version metadata');
 if(icon.length<22||icon.readUInt32LE(0)!==65536)throw Error('Invalid ICO header');
 const count=icon.readUInt16LE(4);
 if(!count||count>128||6+16*count>icon.length)throw Error('Invalid ICO directory');
 const entries=[icon.subarray(0,6)],chunks=[record(0,0,Buffer.alloc(0),0)];
 for(let i=0;i<count;i++){
  const at=6+i*16,length=icon.readUInt32LE(at+8),start=icon.readUInt32LE(at+12);
  if(!length||start<6+count*16||start+length>icon.length)throw Error('Invalid icon range');
  entries.push(icon.subarray(at,at+12),u16(i+1));
  chunks.push(record(3,i+1,icon.subarray(start,start+length),0x1010));
 }
 chunks.push(record(14,1,Buffer.concat(entries)));
 const [major,minor,patch]=nums,ms=major*65536+minor,ls=patch*65536;
 const fixed=u32(0xfeef04bd,0x10000,ms,ls,ms,ls,0x3f,0,0x40004,1,0,0,0);
 const info={FileDescription:name,FileVersion:version,ProductName:name,ProductVersion:version,OriginalFilename:exe};
 const strings=block('040904b0',Buffer.alloc(0),1,Object.entries(info).map(([k,v])=>block(k,v,1)));
 chunks.push(record(16,1,block('VS_VERSION_INFO',fixed,0,[
  block('StringFileInfo',Buffer.alloc(0),1,[strings]),
  block('VarFileInfo',Buffer.alloc(0),1,[block('Translation',u16(0x409,1200),0)]),
 ]),0x30));
 return Buffer.concat(chunks);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [input,output,name,exe,version]=process.argv.slice(2);
 writeFileSync(output,makeResources(readFileSync(input),name,exe,version));
}
