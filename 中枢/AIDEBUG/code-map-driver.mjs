// AI-CHAIN: code.canvas -> hub.agent-bridge | Exercise the real Code pair with an external provider on an isolated copy | partners | partners.navigation
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';
import {openProgramDriver} from '../Agent/program-driver.mjs';
import {dailyReference} from './daily-probe.mjs';

// No arbitrary directory or prompt is accepted. The program driver creates
// both the profile and Project. Only the copied module is ever edited.
const program=fileURLToPath(new URL('../../核心/OS/Program/',import.meta.url));
const output=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-code-proof-'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const sample='Workspace/address.mjs';
const driver=await openProgramDriver({timeoutSeconds:240,visible:process.argv.includes('--watch')});
console.log('Evidence',output);
try{
  const root=path.join(driver.profileDir,'Project');
  const parent=path.relative(fs.realpathSync(driver.scratch),fs.realpathSync(root));
  assert(parent&&!parent.startsWith('..')&&!path.isAbsolute(parent)&&fs.lstatSync(root).isDirectory());
  const copy=path.join(root,'Workspace');
  fs.mkdirSync(copy);
  for(const file of fs.readdirSync(path.join(program,'workspace'),{withFileTypes:true})){
    if(file.isFile()&&/\.(mjs|css)$/.test(file.name))
      fs.copyFileSync(path.join(program,'workspace',file.name),path.join(copy,file.name),fs.constants.COPYFILE_EXCL);
  }
  fs.copyFileSync(path.join(program,'AGENTS.md'),path.join(copy,'AGENTS.md'),fs.constants.COPYFILE_EXCL);
  const originalFile=path.join(program,'workspace','address.mjs'),file=path.join(root,sample);
  const original=fs.readFileSync(file,'utf8');
  const from='width:640,height:480',to='width:672,height:480';
  assert.equal(original.split(from).length,2);
  const expected=original.replace(from,to);
  const open=async role=>{
    await driver.open(role);
    const dom=await driver.desktop.uiAct({action:'read_dom'});
    assert.equal(dom.embedded,'code');assert(dom.projectId);
    return dom.projectId;
  };
  const project_id=await open('executor');
  const board=async()=>driver.core.call('workspace.project_navigation',{action:'board',project_id});
  const capture=async name=>{
    await wait(4050);
    const png=await driver.capture();
    assert(png.length>3000);
    fs.writeFileSync(path.join(output,name+'.png'),png,{flag:'wx'});
  };
  const tool=async(name,args)=>{
    const r=await driver.use(name,args);
    if(r.data?.error)throw Error(name+' '+String(r.data.error).slice(0,180));
    console.log(name,args.action??'edit',r.ms+'ms',r.bytes+'B');
    return r.data;
  };
  const first=await board();
  assert(first.docs?.includes('Workspace/AGENTS.md')&&first.links>0);
  await capture('01-project');
  const editor=await driver.begin('只调整隔离样本中的画布单元宽度，从 640 改到 672。保留高度并核对项目地图。');
  assert(editor.tools.includes('edit_file')&&editor.tools.includes('project_map'));
  const edited=await tool('edit_file',{path:file,old_string:from,new_string:to});
  assert(edited.ok);
  assert.equal(hash(fs.readFileSync(file)),hash(expected));
  const read=await tool('project_map',{action:'board',operation:'read'});
  assert.equal(read.steps?.[0]?.after,hash(expected));
  assert((await driver.finish('已调整隔离样本，画布单元为 672 × 480。')).sameSession);
  await capture('02-edit');
  assert.equal(await open('workspace'),project_id);
  const observer=await driver.begin('复核刚才的坐标变更，标记实际文件，记录换算和图片定位的核对依据。');
  assert(observer.tools.includes('project_map')&&!observer.tools.includes('edit_file'));
  const check=await tool('project_map',{action:'verify',path:sample,sha256:hash(expected)});
  assert(check.verified);
  await tool('project_map',{action:'board',operation:'focus',path:sample});
  await tool('project_map',{action:'note',path:sample,sha256:hash(expected),conclusion:'画布单元为 672 × 480。宽度变化会影响坐标换算，需一并核对图片定位。'});
  assert((await driver.finish('已核对修改后的版本，并标记了受影响的坐标换算。')).sameSession);
  const after=await board();
  assert.equal(after.focus,sample);
  assert(after.notes?.some(n=>n.path===sample&&n.author==='workspace'));
  assert(after.steps.some(s=>s.action==='edit_file'&&s.role==='executor'&&s.before===hash(original)&&s.after===hash(expected)));
  assert(after.steps.some(s=>s.action==='note'&&s.role==='workspace'));
  assert.equal(hash(fs.readFileSync(originalFile)),hash(original));
  await capture('03-observe');
  const build=(await driver.desktop.identity().catch(()=>null))?.build;
  const summary={files:after.files,links:after.links,docs:after.docs,focus:after.focus,notes:after.notes,
    daily:dailyReference({buildId:build?.build_id,runtime:build?.runtime_digest,nodes:['code.canvas'],scene:'agent-test.code'}),
    steps:after.steps,unchangedSource:true,model:'isolated external driver',calls:driver.records.map(({program,name,ms,bytes})=>({program,name,ms,bytes}))};
  fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(summary,null,2),{flag:'wx'});
  console.log('Verified',summary.files,summary.links,summary.steps.map(s=>s.action));
}finally{
  await driver.close();
}
