// AI-CHAIN: contacts.session -> eyra.chat-column | 行内工具与工作面板按调用和版本读取预览 | eyra | eyra.tools,eyra.workflow
import {activityData} from '../../../Tool/presentation/receipt.mjs';
import {activeOperation} from '../../../Tool/presentation/state.mjs';

const delays=[180,540,1400];

// Own only a display supplement. The snapshot still owns status, title,
// identity and input. Never replace an explicit paginated receipt reader.
export function createReceiptPreview({readReceipt,visible,onChange,requireVersion=true}){
 let request=null;
 function reset(){
  if(request?.timer)clearTimeout(request.timer);
  request=null;
 }
 const current=own=>request===own&&visible();
 function retry(own){
  if(current(own)&&own.attempt<delays.length){
   own.timer=setTimeout(()=>{own.timer=0;void read(own);},delays[own.attempt++]);
  }
 }
 async function read(own){
  if(!current(own))return;
  let result;
  try{result=await readReceipt(own.args);}
  catch{retry(own);return;}
  if(!current(own)||!result||result.changed||result.ok===false)return;
  if(result.pending){retry(own);return;}
  if(own.args.receipt_version&&result.receipt_version!==own.args.receipt_version)return;
  if(result.next_output||typeof result.output!=='string'||!result.output)return;
  if(own.kind==='patch'||own.kind==='image'){
   const data=activityData({preview:result.output});
   if(own.kind==='patch'?!Array.isArray(data.files):!data.image_id)return;
  }
  own.extra={preview:result.output,preview_truncated:false};
  if(!result.next_input&&result.input)own.extra.input_preview=result.input;
  onChange();
 }
 function resolve(item,kind){
  if(!readReceipt||!visible()||kind==='terminal'||activeOperation(item.state)||
    (!item.preview_truncated&&item.preview!=null&&item.preview!=='')||requireVersion&&!item.receipt_version){
   if(request)reset();
   return item;
  }
  const call=item.call_id||item.id;
  const key=JSON.stringify([item.member,item.agent,call,item.generation,kind,item.receipt_version||item.revision]);
  if(request?.key!==key){
   reset();
   const args={role:item.member,agent:item.agent,call_id:call,generation:item.generation,input_offset:0,output_offset:0};
   if(item.receipt_version)args.receipt_version=item.receipt_version;
   request={key,kind,args,attempt:0};
   void read(request);
  }
  return request.extra?{...item,...request.extra}:item;
 }
 return {resolve,reset};
}
