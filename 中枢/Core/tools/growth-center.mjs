// 仅在受信任的中枢审核进程中加载。私钥由宿主注入，不通过模型、命令行参数或页面 IPC。
import {sign,randomUUID} from 'node:crypto';
export function assessPlan(draft,dependencies=[]){
 const impact=[];
 for(const task of draft.tasks)for(const file of task.paths){
  const region=path=>path.split('/').slice(0,-1).slice(-2).join('/')||'根目录';
  impact.push({from:file,path:file,region:region(file),reason:task.title});
  for(const edge of dependencies.filter(e=>e.from===file&&e.path!==file)){
   impact.push({from:file,path:edge.path,region:region(edge.path),reason:edge.reason});
  }
 }
 return impact;
}
export function approvePlan(binding,draft,review,key,issued=Date.now()){
 const {account,device,seat}=binding;
 if(review?.approve!==true||!review.assessment?.trim()||!review.impact?.length||!account||!device||!seat)throw Error('尚未通过中枢核验');
 const intent={action:'plan',seat,request:randomUUID(),title:draft.title,summary:draft.summary,acceptance:draft.acceptance,
  tasks:draft.tasks,feedback:draft.feedback||[],adoptNote:draft.adoptNote||'',assessment:review.assessment,impact:review.impact};
 const data=Buffer.from(JSON.stringify(['growth-center-v1',account,device,issued,intent]));
 return {...intent,approval:{account,device,issued,signature:sign(null,data,key).toString('base64url')}};
}
export async function propose(client,draft,reviewer){
 const identity=await client.growth({action:'binding'});
 if(!identity.ok)throw Error('需要已连接的工位');
 const approved=await reviewer(identity,draft);
 return client.growth(approved);
}
