'use strict';

// workspace.conversation multiplexes several programs. Both journals and the
// reader accept only these operation names, never a request or its contents.
const steps=new Map();
for(const [scope,actions] of Object.entries({
 directory:['contacts','contact_avatar'],
 editor:['contact','contact_create','contact_update','contact_delete'],
 session:['session_create'],
 groups:['groups','group','group_avatar','group_create','group_post','group_update','group_stop','group_delete','group_member_retry','group_receipt','group_terminal_read'],
 usage:['session_usage'],
 shared:['program','programs','program_open','status','snapshot','chat_page','send','receipt','draft_load','draft_save','draft_shared_load','draft_shared_save'],
})){
 for(const action of actions)steps.set(action,Object.freeze({scope,action}));
}

// Keep cancellation markers and existing method:code records intact.
function conversationStep(method,code,action){
 if(method==='conversation'&&code==='Error')return steps.get(action);
}
// A legacy error code can itself contain a colon. Only an independent
// field on the exact diagnostic is evidence of which operation was called.
function recordedConversationStep(phase,detail,action){
 if(phase==='ipc-error'&&detail==='conversation:Error')return steps.get(action);
}
module.exports={conversationStep,recordedConversationStep};
