'use strict';
const {waitForPage}=require('./dock-surfaces.cjs');

function readBoard(options){
 const stage=document.querySelector('#hub-view .hub-stage');
 if(!stage?.aieyraCity?.diagnose||!stage.getBoundingClientRect().width||stage.closest('[hidden]'))return null;
 return stage.aieyraCity.diagnose(options);
}
async function readCenterSurface(contents,{action='inspect',nodeId,neuron,query,includeText=false}={}){
 const id=nodeId??neuron;
 if(!['inspect','focus','trace','reset','search'].includes(action))throw Error('action 可选 inspect / focus / trace / reset / search');
 if(['focus','trace'].includes(action)&&!(typeof id==='string'&&id.length&&id.length<=200))throw Error('请提供 nodeId，可先用 search 查询');
 if(action==='search'&&!(typeof query==='string'&&query.trim()&&query.length<=160))throw Error('请提供 1 至 160 字的 query');
 const input={action,includeText,...['focus','trace'].includes(action)&&{id},...action==='search'&&{query:query.trim()}};
 const code='(async()=>{try{return {value:await ('+readBoard.toString()+')('+JSON.stringify(input)+')}}catch(e){return {error:e.message}}})()';
 return waitForPage(async()=>{
  const result=await contents.executeJavaScript(code);
  if(result.error)throw Error(action+' · '+result.error);
  return result.value;
 },'中枢主板尚未就绪');
}
module.exports={readCenterSurface};
