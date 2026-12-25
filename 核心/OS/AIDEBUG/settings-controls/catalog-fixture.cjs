'use strict';
// The desktop's settings service runs in a separate Node process.
const path=require('node:path'),fs=require('node:fs');
if(path.basename(process.argv[1]||'')==='terminal-server.cjs'&&process.env.AIEYRA_FOREGROUND_DEMO&&process.argv.includes(process.env.AIEYRA_FOREGROUND_DEMO)){
 const log=path.join(process.env.TEMP,'catalog-requests.log');
 fs.appendFileSync(log,'ready\n');
 const fetch=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{
  if(!['https://models.dev/api.json','https://openrouter.ai/api/v1/models'].includes(url))return fetch(url,options);
  fs.appendFileSync(log,new URL(url).host+'\n');
  await new Promise(resolve=>setTimeout(resolve,300));
  if(url.includes('models.dev'))return Response.json({openai:{models:{'gpt-4o-mini':{cost:{input:2,output:6},limit:{context:128000,output:16384}}}}});
  return Response.json({data:[{id:'openai/gpt-4o-mini',pricing:{prompt:'0.000002',completion:'0.000006'}}]});
 };
}
