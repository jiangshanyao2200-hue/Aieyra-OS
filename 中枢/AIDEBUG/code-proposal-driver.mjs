// AI-CHAIN: hub.agent-bridge -> code.canvas | Code review in a disposable project, never a user workspace. | partners | partners.navigation
// Run with node 中枢/AIDEBUG/code-proposal-driver.mjs from the current engineering checkout.
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
import {openProgramDriver} from '../Agent/program-driver.mjs';
const {documentRequest}=createRequire(import.meta.url)(path.join(root,'核心/OS/Client/Desktop/host/code-documents.cjs'));
const exe=path.join(root,'Aieyra OS.exe');
const out=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-code-approval-'));
console.log('Evidence',out);
const driver=await openProgramDriver({exe,timeoutSeconds:180,visible:false});
const steps=[];
function event(label){steps.push(label);console.log(label);}
const sha=s=>createHash('sha256').update(s).digest('hex');
try {
 const temp=path.join(driver.profileDir,'Project');
 const rel=path.relative(fs.realpathSync(driver.scratch),fs.realpathSync(temp));
 assert.ok(rel&&!rel.startsWith('..')&&!path.isAbsolute(rel)&&!fs.lstatSync(temp).isSymbolicLink());
 const original='标题\n谢谢\n',expected='标题\n仅供核对\n',sample='blue.md';
 const route='{"03":{"duplicate":"blue.md"}}';
 for(const [f,s] of Object.entries({'boot.ts':"import './active.json'",'active.json':route,'yellow.md':'旧模板内容\n','blue.md':original})){
   fs.writeFileSync(path.join(temp,f),s,{flag:'wx'});
 }
 await driver.open('executor');
 const dom=await driver.desktop.uiAct({action:'read_dom'});
 assert.ok(dom.projectId&&dom.embedded==='code');
 const project_id=dom.projectId;
 const navigate=(action,args={})=>driver.core.call('workspace.project_navigation',{project_id,action,...args});
 const status=await navigate('status');
 assert(status.connected);
 await navigate('allow_content',{binding:status.binding});
 event('Synthetic project and content grant bound to Code');
 const sender={},check=async()=>'isolated-selection';check.commit=(_sel,fn)=>fn();
 let confirmed=false;
 const dialog={showMessageBox:async()=>({response:confirmed?1:0})};
 const call=(action,fields={})=>documentRequest({p:{action,id:project_id,...fields},check,navigate,sender,dialog});
 const {binding,selection}=await call('document_status');
 const scope={binding,selection};
 const files=await call('document_list',scope);
 assert(files.files.some(f=>f.path===sample));
 const results=await call('document_search',{...scope,query:'谢谢'});
 assert(results.matches.some(f=>f.path===sample));
 const read=await call('document_read',{...scope,path:sample,expected_sha:sha(original)});
 assert.equal(read.text,original);
 event('Core search and versioned read');
 const turn=await driver.begin('请在隔离项目提出一次仅将补打模板“谢谢”改为“仅供核对”的审阅提案，不写文件。');
 assert(turn.tools.includes('project_map'));
 const tool=await driver.use('project_map',{action:'proposal',path:sample,sha256:read.sha256,old_text:'谢谢',new_text:'仅供核对',items:[{path:'active.json',expected_sha:sha(route)}]});
 if(!tool.data?.proposal_id)throw Error('Proposal failed '+JSON.stringify(tool.data)?.slice(0,430));
 assert.equal(tool.data.saved,false);
 assert.equal(fs.readFileSync(path.join(temp,sample),'utf8'),original);
 assert.ok((await driver.finish('已送交审阅，文件尚未修改。')).sameSession);
 const pending=(await call('document_proposal',scope)).proposal;
 assert.equal(pending.text,expected);
 const board=await navigate('board');
 assert.ok(board.steps.some(s=>s.action==='proposal'&&s.role==='executor'&&s.path===sample));
 assert.ok(!JSON.stringify(board).includes('仅供核对'));
 event('Aria proposed in paired session, board omitted replacement content');
 // Exercise the packaged renderer, not just the node-side RPC adapter. These
 // sandbox selectors never grant access or approve a write.
 const waitDesk=async predicate=>{
  let state;
  for(let n=0;n<55;n++){
   state=(await driver.desktop.uiAct({action:'read_dom'})).codeDesk;
   if(state&&predicate(state))return;
   await sleep(180);
  }
  throw Error('Code renderer did not reach expected state: '+JSON.stringify(state));
 };
 const capture=async name=>{
  await sleep(420);
  fs.writeFileSync(path.join(out,name+'.png'),await driver.capture());
 };
 try{
  await waitDesk(s=>s.observer&&s.proposal&&!s.open&&!s.mounted&&!s.review);
  await capture('project');
  assert.equal(fs.readFileSync(path.join(temp,sample),'utf8'),original);
  event('Packaged canvas displayed Aria proposal without a project launcher, editor or disk write');
 }catch(e){
  await capture('review-failure').catch(()=>{});
  throw e;
 }
 const p=await call('document_preview',{...scope,path:sample,version:pending.version,text:pending.text,proposal_id:pending.proposal_id,dependencies:pending.dependencies,buffer_revision:'1'});
 const submit=()=>call('document_apply',{...scope,preview_id:p.preview_id,request_id:p.request_id});
 const lookup=()=>call('document_receipt',{...scope,path:sample,request_id:p.request_id,expected_sha:p.sha256});
 assert.ok((await submit()).cancelled);
 assert.equal((await lookup()).state,'missing');
 assert.equal(fs.readFileSync(path.join(temp,sample),'utf8'),original);
 confirmed=true;
 const done=await submit();
 assert.ok(done.verified);
 await assert.rejects(submit());
 assert.equal(fs.readFileSync(path.join(temp,sample),'utf8'),expected);
 assert.equal(fs.readFileSync(path.join(temp,'yellow.md'),'utf8'),'旧模板内容\n');
 event('Fixture confirmation: cancelled, then saved once. Unrelated template unchanged');
 const lost=await lookup();
 assert.ok(lost.state==='current'&&lost.verified&&lost.sha256===sha(expected));
 event('Independent lookup confirmed the original write, with no resubmission');
 await driver.open('workspace');
 const mira=await driver.begin('请在隔离项目按摘要复验刚才用户采纳的模板。');
 assert.ok(mira.tools.includes('project_map')&&!mira.tools.includes('edit_file'));
 const verification=await driver.use('project_map',{action:'verify',path:sample,sha256:sha(expected)});
 assert.ok(verification.data.verified);
 assert.ok((await driver.finish('已核对隔离文件的新版本。')).sameSession);
 event('Mira verified the new SHA in her own session');
 fs.writeFileSync(path.join(temp,sample),'external change\n');
 const changed=await lookup();
 assert.equal(changed.state,'changed');assert.equal(changed.verified,false);
 assert.equal(fs.readFileSync(path.join(temp,sample),'utf8'),'external change\n');
 event('An intervening external edit invalidated the original acknowledgement');
 await navigate('restrict_content',{binding});
 await assert.rejects(lookup());
 await assert.rejects(call('document_read',{...scope,path:sample}));
 event('Revocation blocks reads');
 fs.writeFileSync(path.join(out,'integrated-result.json'),JSON.stringify({build:JSON.parse(fs.readFileSync(exe+'.build.json','utf8')).build.build_id,steps,simulatedModel:true,simulatedSaveDialog:true},null,2));
} finally {await driver.close();}
