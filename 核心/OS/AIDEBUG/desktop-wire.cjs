'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const cfg = require('../Client/Desktop/src/config.cjs');
const pool = require('../Client/Desktop/src/model-pool.cjs');
const paths = require('../Client/Desktop/src/paths.cjs');
const { draftProfile } = require('../Client/Desktop/host/connection.cjs');

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function bounded(label, read, ms = 30000) {
  let timer;
  try {
    return await Promise.race([read(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Timed out: '+label)),ms);
    })]);
  } finally {clearTimeout(timer);}
}

async function waitFor(label, read, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  do {
    const value = await read();
    if (value) return value;
    await delay(150);
  } while (Date.now() < deadline);
  throw Error('Timed out waiting for ' + label);
}

function evaluate(contents, fn, arg) {
  return contents.executeJavaScript('(' + fn.toString() + ')(' + JSON.stringify(arg ?? null) + ')');
}

function receivedTail(body) {
  const messages = body.messages;
  const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
  const sections = messages.map((message,index) => {
    const content = Array.isArray(message.content) ? message.content.map(part=>part.text || '').join('\n') : message.content;
    const match = typeof content === 'string' && /^\[Aieyra runtime context\]\nsection: ([\w]+)\n([\s\S]*)$/.exec(content);
    return match ? {index,name:match[1],content:match[2]} : null;
  }).filter(Boolean);
  const dynamic = sections.findLast(section=>section.name === 'aieyra_dynamic_prompt');
  const situation = sections.findLast(section=>section.name === 'aieyra_situation');
  const center = situation && JSON.parse(situation.content).center;
  const dynamicValue = dynamic && JSON.parse(dynamic.content);
  const firstNonSystem = messages.findIndex(message=>message.role !== 'system');
  return {messageCount:messages.length, dynamicIndex:dynamic?.index, situationIndex:situation?.index,
    dynamicVersion:dynamicValue?.version, situationVersion:situation && JSON.parse(situation.content).version,
    centerAvailable:center?.available, centerState:center?.state, centerSource:center?.source,
    centerObservedAt:center?.observed_at, modelVersion:center?.model_version,
    fixedPrefixDigest:digest(firstNonSystem < 0 ? messages : messages.slice(0,firstNonSystem)),
    schemaDigest:digest(body.tools || [])};
}

function configureModel(config, port, {stream=false,models=['wire-fixture']}={}) {
  const loaded = cfg.load(config);
  const settings = pool.migrate(loaded.settings);
  const connection = { id: 'wire-fixture', name: 'AIDEBUG wire', provider: 'custom',
    base_url: 'http://127.0.0.1:' + port + '/v1', api_key: 'aidebug', request_timeout_seconds: 15 };
  const profiles = models.map(model => {
    const profile = draftProfile({ ...connection, connection_id: connection.id, model, api_protocol: 'chat_completions' });
    profile.parameters.stream = stream;
    return profile;
  });
  settings.provider_connections = [connection];
  settings.api_profiles = profiles;
  settings.active_profile = settings.matrix_profile = profiles[0].id;
  cfg.save(config, pool.synchronize(settings), loaded.version);
}

async function captureReceipt(contents,file){
  await evaluate(contents,()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  // The Windows compositor can still hold the old surface after the DOM has painted.
  await new Promise(resolve=>setTimeout(resolve,600));
  fs.writeFileSync(file,(await contents.capturePage(undefined,{stayAwake:true})).toPNG());
}

async function run({ win, home, extensions, moduleRuntime, config, core, quit, stopCenterWorker }) {
  if (config !== process.env.AIEYRA_FOREGROUND_DEMO) throw Error('Isolated AIDEBUG profile required');
  if(process.env.AIEYRA_LIVE_TOOL_ALIGNMENT==='1')
    return require('./live-tool-alignment.cjs')({win,home,extensions,moduleRuntime,config,core,quit});
  const root = path.dirname(config);
  const token = randomUUID().slice(0, 8);
  const evidence = { schema: 'aieyra.desktop-wire-verification/1', profile:root, started:new Date().toISOString(), passed:false, turns:[] };
  let current;
  const save = () => fs.writeFileSync(path.join(root, 'desktop-wire.json'), JSON.stringify(evidence, null, 2));
  const step = (label, read) => {evidence.phase=label;save();return bounded(label,read);};
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method !== 'POST' || req.url !== '/v1/chat/completions') { res.writeHead(404).end(); return; }
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const text = JSON.stringify(body.messages);
      const row = { includesInput:!!current && text.includes(current.input), includesWork:!!current && text.split(current.marker).length===2, includesModelVersion:!!evidence.center?.modelVersion && text.includes(evidence.center.modelVersion), tools:body.tools?.length || 0, stream:body.stream === true };
      if (row.includesInput) {
        const fixed=body.messages.slice(0,body.messages.findIndex(message=>message.role!=='system'));
        current.request={...row,includesAgreement:JSON.stringify(fixed).includes('WIRE_AGREEMENT_'+token),
          includesPrevious:current.state==='online'||body.messages.some(message=>message.role==='assistant'&&JSON.stringify(message.content).includes(evidence.turns[0].reply)),tail:receivedTail(body)};
      }
      const output = row.includesInput ? current.reply : '就绪';
      if (row.stream) {
        res.writeHead(200, {'Content-Type':'text/event-stream'});
        for (const choice of [{ index:0, delta:{role:'assistant',content:output}, finish_reason:null }, {index:0,delta:{},finish_reason:'stop'}]) {
          res.write('data: ' + JSON.stringify({id:'fixture',model:'wire-fixture',object:'chat.completion.chunk',choices:[choice]}) + '\n\n');
        }
        res.end('data: [DONE]\n\n');
      } else {
        res.writeHead(200, {'Content-Type':'application/json'});
        res.end(JSON.stringify({ id:'fixture', model:'wire-fixture', object:'chat.completion', choices:[{index:0,message:{role:'assistant',content:output},finish_reason:'stop'}], usage:{prompt_tokens:256,completion_tokens:12,total_tokens:268} }));
      }
    } catch (error) { res.writeHead(400).end(); evidence.fixtureError = error.message; }
  });
  const settings = async () => {
    await step('open settings',()=>moduleRuntime.action({module:'settings',action:'open'}));
    await waitFor('settings contents', () => extensions.contents('settings'));
    await step('settings ready',()=>extensions.ready('settings'));
    return extensions.contents('settings');
  };
  const section = contents => evaluate(contents, async()=> (await window.aieyra.builtinRole({action:'read',builtin:'eyra'})).prompts.find(row=>row.id==='work'));
  async function inbox(expected) {
    await moduleRuntime.action({module:'home',action:'open'});
    await waitFor('home controls',()=>evaluate(home,()=>!!document.getElementById('dock-home')?.onclick));
    await evaluate(home,()=>{if(document.body.dataset.chatExpanded==='true')document.getElementById('dock-home').click();});
    const result=await waitFor('Eyra inbox row',()=>evaluate(home,value=>{
      const n=document.querySelector('#home-inbox:not([hidden]) [data-key="eyra"]');
      if(!n?.checkVisibility())return false;
      const preview=n.querySelector('.sd-last').textContent;
      const time=n.querySelector('time')?.textContent||'';
      if(value&&(!preview.includes(value)||!time))return false;
      return {preview,time,phase:n.querySelector('.role-ring')?.dataset.state};
    },expected));
    await evaluate(home,()=>document.querySelector('#home-inbox [data-key="eyra"]').click());
    await waitFor('same home conversation',()=>evaluate(home,()=>document.body.dataset.chatExpanded==='true'));
    return result;
  }
  async function openEditor(pane) {
    await waitFor('three section controls', () => evaluate(pane, () => {
      const tab = document.getElementById('prompts-tab');
      if (tab?.checkVisibility() && tab.getAttribute('aria-selected') !== 'true') tab.click();
      return document.querySelector('#task-tab')?.checkVisibility();
    }));
    await evaluate(pane, () => {
      document.getElementById('task-tab').click();
    });
    await waitFor('editable work section',()=>evaluate(pane,()=>{
      const field=document.getElementById('task-prompt-editor');
      return field?.checkVisibility()&&!field.disabled&&!field.readOnly;
    }));
  }
  async function verifyTurn(state, pane, initial) {
    const input = '桌面回环验收 ' + token + ' ' + state;
    const marker = 'WIRE_WORK_' + token + '_' + state;
    const reply = '桌面回环回复 ' + token + ' ' + state;
    current = {input, marker, reply, state};
    evidence.turns.push(current);
    await openEditor(pane);
    await evaluate(pane, value => {
      const text = document.getElementById('task-prompt-editor');
      text.value = value;
      text.dispatchEvent(new Event('input', {bubbles:true}));
      const save = document.getElementById('save-task-prompt');
      if (save.disabled) throw Error('Cannot save work section');
      save.click();
    }, marker);
    const updated = await waitFor('saved setting', async () => {
      const result = await section(pane);
      return result.version !== initial.version && result.text === marker && result;
    });
    current.controls = await waitFor('saved work section',()=>evaluate(pane,expected=>{
      const field=document.getElementById('task-prompt-editor'),save=document.getElementById('save-task-prompt');
      return field.value===expected&&save.disabled&&{text:field.value,saved:true};
    },marker));
    current.settingsScreenshot = 'desktop-wire-settings-' + state + '.png';
    fs.writeFileSync(path.join(root,current.settingsScreenshot), (await pane.capturePage(undefined, {stayAwake:true})).toPNG());
    current.workVersion = updated.version;
    current.startedChat = new Date().toISOString();
    save();
    await moduleRuntime.action({module:'home',action:'open'});
    await evaluate(home, () => { const row = document.querySelector('#home-inbox [data-key="eyra"]'); if (row?.checkVisibility()) row.click(); });
    await waitFor('home composer', () => evaluate(home, () => document.querySelector('#message')?.checkVisibility() && !document.querySelector('#message').disabled));
    if (state === 'online' && process.env.AIEYRA_CHECK_PICKER === '1') {
      const name = 'composer-check.txt';
      const contents = Buffer.from('Formal desktop attachment ' + token + '\n');
      fs.writeFileSync(path.join(root, name), contents, {flag:'wx'});
      const sha256 = createHash('sha256').update(contents).digest('hex');
      await evaluate(home, () => document.getElementById('add-attachment').click());
      await waitFor('file menu', () => evaluate(home, () =>
        document.querySelector('#composer-menu[data-state="open"] [data-action="file"]')?.checkVisibility()));
      await evaluate(home, () => document.querySelector('#composer-menu [data-action="file"]').click());
      await waitFor('selected file in composer', () => evaluate(home, expected => {
        const card = document.querySelector('#composer-attachments .composer-attachment');
        return card?.checkVisibility() && card.dataset.sha === expected.sha256 &&
          card.querySelector('.attachment-name')?.textContent === expected.name;
      }, {name, sha256}));
      current.attachment = {name, bytes:contents.length, sha256, draftScreenshot:'desktop-wire-attachment.png'};
      fs.writeFileSync(path.join(root,current.attachment.draftScreenshot), (await home.capturePage(undefined,{stayAwake:true})).toPNG());
    }
    await evaluate(home, value => {
      const field = document.querySelector('#message');
      field.value = value;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      const button = document.querySelector('#send');
      if (button.disabled) throw Error('Send disabled');
      button.click();
    }, input);
    const snapshot = await waitFor('user delivery and model reply', async () => {
      const rejected = await evaluate(home, () => document.querySelector('.send-recovery:not([hidden]) .ui-feedback-diagnostic')?.textContent);
      if (rejected) throw Error('Home send: ' + rejected);
      const s = await core('workspace.snapshot', {});
      const sent = s.messages?.find(m => m.from === 'user' && m.text === input);
      if (sent) current.requestID = sent.id;
      if (sent && current.attachment) {
        const [file] = sent.attachments || [];
        if (sent.attachments?.length !== 1 || file.name !== current.attachment.name ||
            file.bytes !== current.attachment.bytes || file.sha256 !== current.attachment.sha256) {
          throw Error('Delivered attachment differs from selected file');
        }
        current.attachment.coreMessageID = sent.id;
      }
      const answer = s.messages?.find(m => m.from === 'matrix' && m.state === 'completed' && m.text === reply && m.turn_id === sent?.id);
      return sent && answer && { session:s.session_id, replyID:answer.id, agentID:answer.agent_id };
    });
    current.replyID = snapshot.replyID;
    await waitFor('rendered reply', () => evaluate(home, text => document.body.innerText.includes(text), reply));
    current.renderedReply = reply;
    if (current.attachment) {
      current.attachment.card = await waitFor('attachment on sent message', () => evaluate(home, expected => {
        const row = [...document.querySelectorAll('.chat-entry.user')].find(node => node.dataset.id === expected.id);
        const card = row?.querySelector('.attachment-card-name');
        return card?.checkVisibility() && card.textContent === expected.name &&
          !document.querySelector('#composer-attachments .composer-attachment') && card.textContent;
      }, {id:current.requestID, name:current.attachment.name}));
    }
    await evaluate(home, text => {
      const reply = [...document.querySelectorAll('.chat-entry')].findLast(node=>node.innerText.includes(text));
      if (reply) reply.scrollIntoView({block:'nearest'});
    }, reply);
    const screenshot = await home.capturePage(undefined, {stayAwake:true});
    current.screenshot = 'desktop-wire-' + state + '.png';
    fs.writeFileSync(path.join(root,current.screenshot), screenshot.toPNG());
    const file = path.join(paths.privatePath(config,'tasks'),'os-tasks',snapshot.session,'wire-summaries.jsonl');
    const rows = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/).map(line => JSON.parse(line));
    current.summary = rows.find(row => row.kind === 'model' && row.request_id === current.requestID && row.agent_id === snapshot.agentID && row.dynamic_prompt_version == null);
    if (current.summary?.situation_state !== state || !current.request?.includesWork) throw Error('Wire and renderer receipts do not match');
    const tail = current.request.tail;
    if (tail.dynamicVersion !== undefined || tail.situationVersion !== current.summary.situation_version ||
        tail.situationIndex !== tail.messageCount-1 || tail.dynamicIndex !== undefined ||
        tail.centerAvailable !== (state === 'online') ||
        (state === 'online' ? tail.modelVersion !== evidence.center.modelVersion : tail.modelVersion !== undefined)) {
      throw Error('Receiver current-turn tail mismatch: ' + JSON.stringify(tail));
    }
    const receipt=(await core('workspace.snapshot',{})).eyra_situation;
    if(receipt?.delivery!=='included'||receipt.center?.state!==tail.centerState||
       receipt.center.source!==tail.centerSource||receipt.center.observed_at!==tail.centerObservedAt||
       receipt.center.model_version!==tail.modelVersion)throw Error('Core receipt differs from HTTP request: '+JSON.stringify(receipt));
    current.eyraSituation=receipt;
    current.homeSituationRemoved=await evaluate(home,()=>!document.getElementById('eyra-situation'));
    if(!current.homeSituationRemoved||!current.request.includesAgreement||!current.request.includesPrevious||!current.request.tools)throw Error('首页或模型请求的协约、历史、工具验证失败');
    await captureReceipt(home,path.join(root,'home-'+state+'.png'));
    current.inbox=await inbox(reply);
    await moduleRuntime.action({module:'center',action:'open'});
    await extensions.ready('center');
    const centerPage=extensions.contents('center');
    current.centerReceipt=await waitFor('center situation fields',()=>evaluate(centerPage,expected=>{
      const n=document.querySelector('#eyra-receipt-fields'),status=document.querySelector('#eyra-delivery');
      return n?.checkVisibility()&&status?.textContent.includes('已收到')&&n.innerText.includes('aieyra.central')&&n.innerText.includes(expected)&&n.innerText;
    },tail.modelVersion||'缺少采样'));
    await captureReceipt(centerPage,path.join(root,'center-receipt-'+state+'.png'));
    save();
    return updated;
  }
  try {
    save();
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0,'127.0.0.1',resolve); });
    configureModel(config, server.address().port);
    evidence.initialInbox=await inbox('');
    const pane = await settings();
    await waitFor('fixed prompt loaded',()=>evaluate(pane,()=>{
      const tab=document.getElementById('prompts-tab');
      if(tab?.checkVisibility()&&tab.getAttribute('aria-selected')!=='true')tab.click();
      const editor=document.getElementById('prompt-editor');
      return editor?.checkVisibility()&&!editor.disabled&&editor.value.length>0;
    }));
    const fixedProfile=await evaluate(pane,()=>window.aieyra.builtinRole({action:'read',builtin:'eyra'}));
    const relative=path.relative(root,fixedProfile.prompt_directory);
    if(!relative||relative.startsWith('..')||path.isAbsolute(relative))throw Error('协约编辑器目录超出独立资料');
    evidence.agreementDirectory=relative;
    await evaluate(pane,marker=>{
      const field=document.getElementById('prompt-editor');field.value=marker;field.dispatchEvent(new Event('input'));
      document.getElementById('save-prompt').click();
    },'WIRE_AGREEMENT_'+token);
    await waitFor('agreement saved',()=>evaluate(pane,()=>document.getElementById('prompt-status').textContent.includes('已保存')));
    const initial = await step('read work section',()=>section(pane));
    const center = path.join(root, 'center');
    fs.mkdirSync(center, {recursive:true});
    const advisory = path.join(center, 'advisory.json');
    evidence.center = await waitFor('trained Center worker', () => {
      try {
        const sample = JSON.parse(fs.readFileSync(advisory, 'utf8'));
        if (sample.available && sample.modelVersion && Date.now()/1000-sample.observedAt < 90) return sample;
      } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }, 110000);
    let updated = await verifyTurn('online', pane, initial);
    if (!evidence.turns[0].request?.includesModelVersion) throw Error('HTTP request omitted the live center model version');
    await stopCenterWorker();
    fs.unlinkSync(advisory);
    updated = await verifyTurn('degraded', await settings(), updated);
    const [first, second] = evidence.turns;
    if (first.request.tail.fixedPrefixDigest === second.request.tail.fixedPrefixDigest ||
        first.request.tail.schemaDigest !== second.request.tail.schemaDigest) throw Error('Work edit missed the prefix or changed the schema');
    if (first.summary.fixed_prefix_digest === second.summary.fixed_prefix_digest || first.summary.schema_digest !== second.summary.schema_digest || first.requestID === second.requestID) throw Error('Changed prefix, schema or turn ID mismatch');
    const restorePane = await settings();
    await openEditor(restorePane);
    const restoreReceipt=await evaluate(restorePane,async({version,text})=>{
      const a=window.aieyra,profile=await a.builtinRole({action:'read',builtin:'eyra'});
      return a.builtinRole({action:'save',builtin:'eyra',prompt_directory:profile.prompt_directory,prompts:[{id:'work',version,text}]});
    },{version:updated.version,text:initial.text});
    if(!restoreReceipt.ok)throw Error(restoreReceipt.error||'Work restore failed');
    const restored=await section(restorePane);
    if(restored.version===updated.version||restored.text!==initial.text)throw Error('Work restore not observed');
    evidence.restoredVersion=restored.version;
    evidence.passed = true;
  } catch (error) {
    evidence.error = error.message;
    save();
    try {
      evidence.renderer = await bounded('diagnostic home',()=>evaluate(home, () => ({ page:document.body.dataset.programPage, composer:document.querySelector('#message')?.checkVisibility(), status:document.querySelector('[role=status]')?.innerText, visible:document.body.innerText.slice(-1000) })),3000);
      const pane = extensions.contents('settings');
      if (pane) evidence.settings = await bounded('diagnostic settings',()=>evaluate(pane, () => ({ bridge:typeof window.aieyra?.builtinRole,
        visible:document.body.innerText.slice(-900), controls:['prompts-tab','prompt-settings','task-prompts','task-prompt-editor','task-prompt-status'].map(id => {
          const node = document.getElementById(id);
          return {id, exists:!!node, hidden:node?.hidden, visible:node?.checkVisibility(), selected:node?.getAttribute('aria-selected')};
        }) })),3000);
    } catch {}
  } finally {
    evidence.finished = new Date().toISOString();
    save();
    server.close();
    await quit();
  }
}

module.exports = { run, configureModel, evaluate, waitFor, bounded, receivedTail };
