'use strict';

const {BlockList,isIP}=require('node:net');

function normalizeExitIP(raw){
 if(typeof raw!=='string')return {ip:'',version:0};
 const trimmed=raw.trim();
 const v=isIP(trimmed);
 if(v===4)return {ip:trimmed,version:4};
 if(v===6){
  const lower=trimmed.toLowerCase();
  const dotted=/^(?:0*:){0,5}ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(lower);
  if(dotted&&isIP(dotted[1])===4)return {ip:dotted[1],version:4};
  const hex=/^(?:0*:){0,5}ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(lower);
  if(hex){
   const hi=parseInt(hex[1],16),lo=parseInt(hex[2],16);
   return {ip:`${hi>>8}.${hi&255}.${lo>>8}.${lo&255}`,version:4};
  }
  return {ip:trimmed,version:6};
 }
 return {ip:'',version:0};
}

function dropListURL(ip){
 const {version}=normalizeExitIP(ip);
 if(!version)throw Error('Invalid proxy exit IP');
 return 'https://www.spamhaus.org/drop/drop_v'+version+'.json';
}

const MAX_DROP_LIST_BYTES=4*1024*1024;
const MAX_DROP_LIST_RECORDS=200000;

function readDropList(body,version){
 if(version!==4&&version!==6)throw Error('Invalid proxy exit IP version');
 if(typeof body!=='string'||Buffer.byteLength(body,'utf8')>MAX_DROP_LIST_BYTES)throw Error('Route list exceeds size limit');
 const family=version===4?'ipv4':'ipv6',maxPrefix=version===4?32:128,list=new BlockList();
 let count=0,metadata=null;
 for(const line of body.split(/\r?\n/)){
  if(!line.trim())continue;
  let record;
  try{record=JSON.parse(line);}catch{throw Error('Invalid list item');}
  if(!record||typeof record!=='object'||Array.isArray(record))throw Error('Invalid list item');
  if(metadata)throw Error('Unexpected records after list metadata');
  if(record.type==='metadata'){metadata=record;continue;}
  if(typeof record.cidr!=='string')throw Error('Invalid list item');
  const [address,rawPrefix,...suffix]=record.cidr.split('/');
  if(isIP(address)!==version||!/^\d{1,3}$/.test(rawPrefix||'')||suffix.length)throw Error('Invalid list network');
  const prefix=Number(rawPrefix);
  if(prefix<1||prefix>maxPrefix)throw Error('Invalid list network');
  if(count>=MAX_DROP_LIST_RECORDS)throw Error('Route list exceeds record limit');
  list.addSubnet(address,prefix,family);
  count++;
 }
 const now=Math.floor(Date.now()/1000);
 if(!metadata||metadata.records!==count||!count||!Number.isSafeInteger(metadata.timestamp)||
    metadata.timestamp>now+3600||metadata.timestamp<now-7*86400)throw Error('Incomplete or outdated route list');
 return {publishedAt:new Date(metadata.timestamp*1000).toISOString(),has:ip=>{const n=normalizeExitIP(ip);return n.version===version&&list.check(n.ip,family);}};
}

module.exports={dropListURL,readDropList};
