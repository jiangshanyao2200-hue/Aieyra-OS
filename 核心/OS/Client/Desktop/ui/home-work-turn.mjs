import {turnInputs} from './turn-scope.mjs';

// A generation can include steering inputs. Older activities are attributable only
// when the generation has a single delivered input.
export function homeTurnOperations(items,turn,role,messages){
 const inputs=turnInputs(messages,role);
 const onlyInput=inputs.length===1&&inputs[0].id===turn;
 return items.filter(item=>item.generation===role.generation&&(item.turn_id?item.turn_id===turn:onlyInput));
}

export function createHomeExecutionGate(){
 let scope='',settled=-1,settledAttempt=0,expected='';
 return {
  submitted(id){expected=id;},
  rejected(id){if(expected===id)expected='';},
  current(session,flow,role){
   if(session!==scope){scope=session;settled=-1;settledAttempt=0;expected='';}
   const generation=role?.generation;
   if(!Number.isInteger(generation))return false;
   const attempt=role.chat_retry_attempt||0;
   const retired=generation<settled||generation===settled&&attempt<=settledAttempt;
   if(!flow.active){
    if(!retired){settled=generation;settledAttempt=attempt;}
    return false;
   }
   if(retired||!flow.turnID||expected&&flow.turnID!==expected)return false;
   expected='';
   return true;
  },
 };
}

export function homeThinkingSeconds(live,now){
 const finished=(live?.reasoning_history||[]).reduce((total,pass)=>{
  return total+Math.max(0,pass.finished_at-pass.started_at);
 },0);
 const started=live?.reasoning_started_at;
 const elapsed=finished+(started?Math.max(0,now-started):0);
 return elapsed>0?Math.max(1,Math.floor(elapsed/1000)):0;
}
