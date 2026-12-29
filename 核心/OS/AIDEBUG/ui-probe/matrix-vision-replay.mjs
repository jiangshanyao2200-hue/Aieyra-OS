// Run from the OS root with a new evidence directory outside the project.
// Usage: node matrix-vision-replay.mjs <output> [chat_completions|responses] [home|code] [recovery|mixed|paired|switch|cross|params] [--candidate=tag]
// Optional tag selects the official build output "Aieyra OS.<tag>.exe" beside the live desktop.
// Switch changes models through the actual session menu between two loopback endpoints.
// Cross changes protocol as well, returns to the original route and reads v1.
// Params also edits the other profile and returns via Follow Eyra.
// Paired checks both successful versions in both orders and ends with a text-only turn.
// Mixed reads v2 and unavailable v1 in one tool batch, then reverses the order.
// Add recovery after code to verify a missing and a replaced v1 file before restoring it.
// Exercises the installed binary, private desktop, real composer and worker.
// Only the OpenAI-compatible HTTP endpoint is a fixture. Requires Python Pillow.
import assert from 'node:assert/strict';
import {alternate,switchScenario,selectSessionModel,checkDefaults,hasDialogue,usageStamp,readUsage,checkUsage} from './matrix-vision-switch.mjs';
import {profileParameters,checkProfileEdit,requestParameters,checkEffort,
  editSessionParams,followEyra} from './matrix-vision-params.mjs';
import {imageParts,verifyImageBatch} from './matrix-vision-wire.mjs';
import {execFileSync, spawn} from 'node:child_process';
import {createHash, randomUUID} from 'node:crypto';
import {once} from 'node:events';
import fs from 'node:fs';
import {createServer} from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {createInterface} from 'node:readline';
import {coordinatedReplay} from '../../../../中枢/AIDEBUG/link-queue.mjs';
import {dailyReference} from '../../../../中枢/AIDEBUG/daily-probe.mjs';
import {sourceIdentity} from '../../../../中枢/AIDEBUG/project-sources.mjs';
import cfg from '../../Client/Desktop/src/config.cjs';
import pool from '../../Client/Desktop/src/model-pool.cjs';
import connection from '../../Client/Desktop/host/connection.cjs';

const root = path.resolve(import.meta.dirname, '../../../..');
// Test a separate local build when the installed desktop belongs to an
// earlier source revision. Both paths require a matching build receipt.
const args = process.argv.slice(2);
const candidate = args.at(-1)?.startsWith('--candidate=') ? args.pop().slice('--candidate='.length) : null;
assert(candidate===null || /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(candidate),'Expected a build tag');
const exe = path.join(root,candidate ? 'Aieyra OS.'+candidate+'.exe' : 'Aieyra OS.exe');
const hash = data => createHash('sha256').update(data).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const model = 'gpt-6.3-astra';
const protocol = args[1] ?? 'chat_completions';
const program = args[2] ?? 'home';
const recovery = args[3] === 'recovery';
const mixed = args[3] === 'mixed';
const paired = args[3] === 'paired';
const batch = mixed || paired;
const params = args[3] === 'params';
const cross = params || args[3] === 'cross';
const switching = cross || args[3] === 'switch';
const scenario = switching ? switchScenario(model,protocol,cross) : null;
const routes = scenario?.routes ?? [{model,protocol}];
const textTurn = scenario?.turns.length ?? (recovery ? 5 : 3);
const readsImage = turn => switching ? !!scenario.turns[turn-1]?.version : turn>0 && turn<textTurn;
const currentVersion = turn => switching ? scenario.turns[turn-1].version==='v2' : batch || turn===1;
const faults = recovery ? new Map([
  [2,{code:'canvas_original_missing',label:'未找到原图',reply:'这次没有读到指定版本的原图。'}],
  [3,{code:'canvas_original_changed',label:'原图已变化',reply:'原图与记录不符，这次没有使用替代图片。'}]
]) : new Map();
function replyText(turn) {
  if (turn<textTurn && paired) return turn===1 ? '已按顺序读取 v2 和 v1。' : '已按顺序读取 v1 和 v2。';
  if (turn<textTurn && mixed) return turn===1 ? '已读取 v2，未找到 v1 的原图。' : '未找到 v1 的原图，已读取 v2。';
  return faults.get(turn)?.reply ?? 'MATRIX_RECEIVED_'+turn;
}

function identity() {
  if (candidate) {
    for (const file of [exe,exe+'.build.json']) {
      assert.equal(path.dirname(fs.realpathSync(file)),fs.realpathSync(root));
      assert(fs.lstatSync(file).isFile(),'Expected a regular candidate and receipt');
    }
  }
  const receipt = read(exe + '.build.json');
  const binarySHA = hash(fs.readFileSync(exe)), {runtime, scenario} = sourceIdentity({});
  assert.equal(binarySHA, receipt.binarySHA, 'OS executable differs from the build receipt');
  assert.equal(runtime, receipt.runtime, 'Runtime sources changed since the last build');
  return {executable:path.basename(exe),binarySHA, runtime, scenario, build:receipt.build.build_id};
}

// Decode the random probe from the actual wire bytes. Never grant vision by
// name or read a private image from the user's profile.
function sampleTiles(url) {
  assert.match(url, /^data:image\/jpeg;base64,/);
  const script = [
    'from PIL import Image',
    'import io,sys',
    'im=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB")',
    'assert im.size==(384,192)',
    'colors=[(240,0,0),(0,180,0),(0,0,240),(255,230,0)]',
    'def tile(x,y):',
    ' p=im.getpixel((x,y))',
    ' return "RGBY"[min(range(4),key=lambda i:sum((a-b)**2 for a,b in zip(colors[i],p)))]',
    'print("".join(tile(x,y) for y in (48,144) for x in (48,144,240,336)))'
  ].join('\n');
  return execFileSync('python', ['-B','-c',script], {
    input:Buffer.from(url.split(',')[1], 'base64'), windowsHide:true, encoding:'utf8', timeout:8000
  }).trim();
}

function configure(config, servers) {
  const loaded = cfg.load(config), settings = pool.migrate(loaded.settings);
  settings.provider_connections = servers.map((server,i)=>({
    id:'matrix-fixture'+(i?'-b':''),name:i?'AIDEBUG B':'AIDEBUG',provider:'custom',api_key:'aidebug',
    base_url:'http://127.0.0.1:'+server.address().port+'/v1',request_timeout_seconds:15
  }));
  settings.api_profiles = settings.provider_connections.map((conn,i)=>{
    const profile = connection.draftProfile({...conn,connection_id:conn.id,model:routes[i].model,api_protocol:routes[i].protocol});
    profile.parameters.stream = false;
    profile.tool_calls = profile.enabled = true;
    return profile;
  });
  settings.image_profiles = [];
  settings.image_generation_enabled = false;
  settings.matrix_profile = settings.active_profile = settings.api_profiles[0].id;
  cfg.save(config, pool.synchronize(settings), loaded.version);
  return {...routes[0],id:settings.api_profiles[0].id};
}

function responseBody(id, text, call, model, responses) {
  const calls = Array.isArray(call) ? call : call ? [call] : [];
  if (responses) {
    const output = calls.length
      ? calls.map((item,i)=>({type:'function_call',id:'fc_'+id+'_'+i,call_id:item.id,...item.function}))
      : [{type:'message',id:'msg_'+id,role:'assistant',status:'completed',content:[{type:'output_text',text}]}];
    return {id,model,object:'response',status:'completed',output};
  }
  const message = {role:'assistant',content:text};
  if (calls.length) message.tool_calls = calls;
  return {id,model,object:'chat.completion',choices:[{index:0,message,finish_reason:call?'tool_calls':'stop'}]};
}

async function seedProject(dir,pin) {
  const {createWorkspaceProgram} = await import('../../Program/workspace/desktop.cjs');
  const {createScene,addImage,domainId,reference,acceptResult} = await import('../../Program/workspace/scene.mjs');
  const {cardAddress} = await import('../../Program/workspace/address.mjs');
  const dataRoot = path.join(dir,'Programs','workspace');
  assert(!fs.existsSync(path.join(dataRoot,'projects.json')));
  const desk = createWorkspaceProgram({dataRoot,generatedRoot:dataRoot,
    decodeImage:data=>({data,width:data.readUInt32BE(16),height:data.readUInt32BE(20)})});
  try {
    const {current:projectId} = await desk.invoke('open');
    const scene = createScene(projectId);
    const asset = await desk.invoke('import',{projectId,bytes:fs.readFileSync(pin),name:'test-icon.png'});
    const card = addImage(scene,asset,{x:680,y:200},domainId);
    // Two visibly different revisions of one card catch fallback to the
    // current image when the user explicitly requests an earlier version.
    const revised = fs.readFileSync(path.join(root,'核心/OS/Client/Desktop/assets/os.png'));
    const output = await desk.invoke('import',{projectId,bytes:revised,name:'revised.png'});
    const ref = reference(scene,card);
    assert.equal(acceptResult(scene,{projectId,id:'probe-revision',reference:ref,output,
      artifactId:card.artifactId,placementId:card.placementId}),card);
    assert.equal(card.activeVersionId,'v2');
    assert.notEqual(hash(revised),hash(fs.readFileSync(pin)));
    scene.selected = [];
    await desk.invoke('save',{projectId,revision:0,scene});
    const address = cardAddress(scene,card);
    assert.equal(address,'A-001');
    const project = {projectId,card,address,revised:hash(revised)};
    if (recovery || mixed) {
      // Scope fault injection to the disposable profile we just seeded.
      // The path is never taken from an HTTP request or a tool response.
      assert.equal(asset.file,hash(fs.readFileSync(pin))+'.png');
      assert.match(projectId,/^[\w-]+$/);
      const src = path.join(dataRoot,'projects',projectId,'assets',asset.file);
      assert.equal(fs.realpathSync(src),path.join(fs.realpathSync(dir),path.relative(dir,src)));
      assert(fs.lstatSync(src).isFile() && !fs.lstatSync(src).isSymbolicLink());
      const held = path.join(dir,'withheld-'+randomUUID()+'.png');
      let withheld = false, replaced = false;
      project.withhold = fault => {
        assert(!withheld && !fs.existsSync(held));
        assert.equal(hash(fs.readFileSync(src)),asset.sha256);
        fs.renameSync(src,held);
        withheld = true;
        assert(!fs.existsSync(src));
        if (fault.code==='canvas_original_changed') {
          fs.writeFileSync(src,revised,{flag:'wx'});
          replaced = true;
        }
      };
      project.restore = () => {
        if (!withheld) return;
        if (replaced) {
          assert.equal(hash(fs.readFileSync(src)),project.revised);
          fs.renameSync(src,path.join(dir,'substitute-'+randomUUID()+'.png'));
          replaced = false;
        }
        assert(!fs.existsSync(src));
        fs.renameSync(held,src);
        withheld = false;
        assert.equal(hash(fs.readFileSync(src)),asset.sha256);
      };
    }
    return project;
  } finally {
    await desk.close();
  }
}

function readReceipt(items, id, responses) {
  const receipt = items.find(i=>responses ? i.type==='function_call_output' && i.call_id===id
    : i.role==='tool' && i.tool_call_id===id);
  assert(receipt,'Missing '+id+' receipt');
  const output = responses ? receipt.output : receipt.content;
  const text = Array.isArray(output) ? output.find(x=>typeof x.text==='string')?.text : output;
  return JSON.parse(text);
}

function readResult(items, id, responses) {
  const value = readReceipt(items,id,responses);
  assert(value.ok, 'Tool failed: '+id);
  return value.data;
}

function fixture(tag, pin, calls, observed, project, route) {
  const routeModel = route.model, responses = route.protocol==='responses';
  let reference;
  const original = hash(fs.readFileSync(pin)), issued = new Set();
  return createServer(async (req,res) => {
    try {
      assert.equal(req.method, 'POST');
      assert.equal(req.url, responses ? '/v1/responses' : '/v1/chat/completions');
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks));
      const items = responses ? body.input : body.messages;
      const raw = JSON.stringify(items);
      assert.equal(body.model,routeModel,'Request used the wrong endpoint for this model');
      assert(!body.stream);
      const images = imageParts(items);
      const check = raw.includes('2 rows of 4 solid color squares');
      let turn = textTurn;
      while (turn && !raw.includes(tag+'-'+turn)) turn--;
      const row = {turn,check,images:images.length,model:routeModel,protocol:route.protocol,path:req.url};
      calls.push(row);
      if (params) row.effort = requestParameters(body,route.protocol);
      const sequence = calls.length;
      if (switching && turn) {
        assert.equal(route,scenario.turns[turn-1].route,'Wrong connection after menu selection');
        if (turn>1) {
          row.history = hasDialogue(items,tag,Array.from({length:turn-1},(_,i)=>replyText(i+1)));
          assert(row.history,'Switch lost the previous user message or answer');
        }
      }
      let text = '就绪', call;
      if (check) {
        assert.equal(turn, 0);
        assert.equal(images.length, 1);
        text = sampleTiles(images[0]);
      } else if (readsImage(turn) && !issued.has(turn)) {
        assert.equal(images.length, 0);
        const names = body.tools?.map(t=>responses ? t.name : t.function?.name) || [];
        const invoke = (id,name,args)=>({type:'function',id,function:{name,arguments:JSON.stringify(args)}});
        text = null;
        if (project) {
          // The observer has no direct local path grant. Resolve all three
          // identifiers from the project's own tool response.
          assert(names.includes('toolbox') && !names.includes('view_image'));
          // A new turn retains the transcript, but the previous tool
          // session has ended. Reopen and resolve the current project again.
          if (!calls.some(r=>r.turn===turn && r.action==='open')) {
            row.action = 'open';
            call = invoke('open_canvas_'+turn,'toolbox',{action:'open',name:'canvas'});
          } else if (!calls.some(r=>r.turn===turn && r.action==='list')) {
            assert.equal(readResult(items,'open_canvas_'+turn,responses).name,'canvas');
            row.action = 'list';
            call = invoke('list_canvas_'+turn,'toolbox',{action:'call',name:'canvas',arguments:{action:'list',coord:project.address+(!currentVersion(turn)?'·v1':'')}});
          } else {
            const data = readResult(items,'list_canvas_'+turn,responses);
            assert.equal(data.project_id,project.projectId);
            assert.equal(data.rows.length,1);
            assert.equal(data.rows[0].address,project.address);
            const {artifact_id,placement_id,version_id} = data.rows[0];
            assert.equal(artifact_id,project.card.artifactId);
            assert.equal(placement_id,project.card.placementId);
            assert.equal(version_id,currentVersion(turn) ? project.card.activeVersionId : 'v1');
            reference = {artifact_id,placement_id,version_id};
            if (faults.has(turn)) project.withhold(faults.get(turn));
            row.action = 'view';
            const view = (id,version_id)=>invoke(id+'_'+turn,'toolbox',
              {action:'call',name:'canvas',arguments:{action:'view',...reference,version_id}});
            call = view('call_image',version_id);
            if (batch) {
              assert(data.rows[0].versions.includes('v1'));
              if (mixed) project.withhold({code:'canvas_original_missing'});
              const prior = view(mixed?'call_missing':'call_prior','v1');
              call = turn===1 ? [call,prior] : [prior,call];
              row.batch = call.map(c=>c.id);
            }
          }
        } else {
          assert(names.includes('view_image'));
          call = invoke('call_image_'+turn,'view_image',{path:pin});
        }
        if (!project || row.action==='view') {
          issued.add(turn);
          row.tool = true;
        }
      } else if (turn) {
        if (faults.has(turn)) {
          assert.equal(images.length,0,'A failed view must not send stale pixels');
          const failure = readReceipt(items,'call_image_'+turn,responses);
          assert.equal(failure.ok,false);
          assert.equal(failure.state,'failed');
          assert.match(failure.error.message,/原图/);
          assert.equal(failure.error.code,faults.get(turn).code);
          assert(!JSON.stringify(failure).includes(original));
          assert(!failure.data?.image_mode && !failure.data?.sha256);
          row.failedView = true;
          row.errorCode = failure.error.code;
          await observed[turn-1].promise;
        } else if (readsImage(turn)) {
          const currentId = 'call_image_'+turn;
          const oldId = (mixed?'call_missing_':'call_prior_')+turn;
          const currentSHA = project && currentVersion(turn) ? project.revised : original;
          const expected = [{id:currentId,sha:currentSHA}];
          if (batch) {
            expected.push({id:oldId,sha:mixed ? null : original});
            if (turn===2) expected.reverse();
            assert.deepEqual(calls.find(c=>c.turn===turn && c.batch).batch,expected.map(r=>r.id));
          }
          const actual = verifyImageBatch(route.protocol,items,expected);
          if (project) {
            for (const receipt of actual) {
              if (receipt.sha===null) {
                const result = readReceipt(items,receipt.id,responses);
                assert.equal(result.ok,false);
                assert.equal(result.state,'failed');
                assert.equal(result.error.code,'canvas_original_missing');
                assert(!result.data?.image_mode && !result.data?.sha256);
                row.failedCall = receipt.id;
                row.errorCode = result.error.code;
                continue;
              }
              const facts = readResult(items,receipt.id,responses);
              assert.equal(facts.image_mode,'native_vision');
              assert.equal(facts.readFromCoord,project.card.coordRef);
              assert.equal(facts.address,project.address);
              assert.equal(facts.version_id,receipt.id===currentId ? reference.version_id : 'v1');
              assert.equal(facts.artifact_id,reference.artifact_id);
              assert.equal(facts.placement_id,reference.placement_id);
              assert.equal(facts.sha256,receipt.sha);
              receipt.version = facts.version_id;
              receipt.address = facts.address;
            }
            if (batch) row.receipts = actual;
            if (!paired) {
              row.version = reference.version_id;
              row.address = project.address;
            }
          }
          row.matchedReceipt = true;
          if (!paired) {
            row.imageCall = currentId;
            row.imageSHA = actual.find(r=>r.id===currentId).sha;
          }
          // Keep the reply in flight until the corresponding native tool
          // row has been observed. Completed home rows are transient.
          await observed[turn-1]?.promise;
          assert(!raw.includes('does not support image tools'));
          // A switch can retain the dialogue without keeping the old tool
          // result. The new receipt, its call ID and all pixels were checked above.
          if (turn>1) {
            row.priorImageOmitted = raw.includes('omitted_image_inputs_in_this_message');
            if (!switching) assert(row.priorImageOmitted);
          }
        } else assert.equal(images.length, 0);
        row.reply = true;
        text = replyText(turn);
      }
      const reply = responseBody('fixture-'+sequence,text,call,routeModel,responses);
      if (switching) {
        const stamp = usageStamp(sequence,routeModel,responses,check);
        reply.usage = stamp.usage;
        row.expectedUsage = stamp.expected;
      }
      res.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify(reply));
    } catch (err) {
      calls.push({error:err.message.slice(0,200)});
      res.writeHead(400).end();
    }
  });
}

async function observeBatch(interact,turn) {
  const selector = '.aieyra-t-row[data-kind="batch"]';
  const check = async (part,name) => {
    const r = await interact({op:'wait',selector:selector+' '+part,name,expect:{inView:true},ms:6500});
    assert(r.inView && r.text===name);
  };
  await check('.aieyra-t-meta',paired?'已读取 2/2':'已读取 1/2');
  await check('.aieyra-t-brief-text','查看画布图片 · 2 项');
  const summary = (await interact({op:'capture'})).images[0].file;
  await interact({op:'click',selector:selector+' .aieyra-t-brief-line[aria-expanded="false"]',ms:350});
  const rows = [
    ['call_image','done','查看画布图片 · A-001·v2','原图'],
    paired ? ['call_prior','done','查看画布图片 · A-001·v1','原图']
      : ['call_missing','failed','查看画布图片','未找到原图']
  ];
  if (turn===2) rows.reverse();
  for (const [i,[call,state,label,meta]] of rows.entries()) {
    const item = '.aieyra-t-batch-item:nth-child('+(i+1)+')[data-digest-key="'+call+'_'+turn+'"][data-state="'+state+'"]';
    await check(item+' .aieyra-t-batch-label',label);
    await check(item+' .aieyra-t-batch-meta',meta);
  }
  const detail = (await interact({op:'capture'})).images[0].file;
  return {turn,summary,detail};
}

async function exercise(ready, send, evidence) {
  const dir = path.dirname(ready.folder);
  assert.match(path.basename(dir), /^aieyra-foreground-\d+$/);
  assert.match(path.basename(path.dirname(dir)), /^aieyra-ui-session-/);
  assert.equal(path.dirname(path.dirname(dir)).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase());
  const pin = path.join(dir, 'test-icon.png'), tag = 'MATRIX-IMAGE-'+randomUUID().slice(0,8);
  fs.copyFileSync('核心/OS/Program/official/link/product/desktop/icon.png',pin,fs.constants.COPYFILE_EXCL);
  const project = program==='code' ? await seedProject(dir,pin) : null;
  const observed = Array.from({length:project ? textTurn-1 : 1},(_,i)=>readsImage(i+1)?Promise.withResolvers():null);
  const servers = routes.map(route=>fixture(tag,pin,evidence.calls,observed,project,route));
  try {
    for (const server of servers) {
      server.listen(0,'127.0.0.1');
      await once(server,'listening');
    }
    const config = path.join(dir,'settings.json');
    const initial = configure(config,servers);
    const verifyDefaults = stage=>{
      const {settings} = cfg.load(config);
      const snapshot = checkDefaults(settings,initial);
      if (params) {
        snapshot.profiles = profileParameters(settings);
        if (stage!=='initial') checkProfileEdit(evidence.defaults[0].profiles,snapshot.profiles,stage!=='reply-1');
      }
      (evidence.defaults ??= []).push({stage,...snapshot});
    };
    if (switching) verifyDefaults('initial');
    const surface = project ? 'folded-overlay' : 'home';
    const interact = op=>send({surface,...op});
    const wait = selector=>interact({op:'wait',selector,ms:8000});
    const click = selector=>interact({op:'click',selector,ms:250});
    if (project) {
      await send({op:'wait',surface:'home',selector:'#dock-code',ms:8000});
      await send({op:'click',surface:'home',selector:'#dock-code',ms:650});
      await send({op:'wait-surface',surface,ms:8000});
    }
    const name = project ? '展开 Mira 的对话' : '展开 Eyra 的对话';
    const portrait = await interact({op:'wait',name,ms:8000});
    await interact({op:'click',ref:portrait.ref,ms:760});
    await wait('#message:enabled');
    for (let turn=1; turn<=textTurn; turn++) {
      const step = scenario?.turns[turn-1];
      if (step?.select) {
        if (params && turn===4) {
          evidence.returnSelection = {};
          await followEyra(send,step.route.model,evidence.returnSelection);
        } else {
          const frames = await selectSessionModel(send,step.route.model,params?editSessionParams:null);
          if (turn===2) Object.assign(evidence,frames);
          else evidence.returnSelection = frames;
        }
        verifyDefaults('selection-'+turn);
      }
      const target = switching ? project.address+'·'+step.version : batch ? (turn===1?'A-001·v2 和 A-001·v1':'A-001·v1 和 A-001·v2')
        : project ? project.address+(turn>1?'·v1':'') : '测试图标';
      const text = tag+'-'+turn+(!readsImage(turn)?' 这一轮只聊文字。':' 请用看图工具检查'+target+'。');
      await click('#message');
      await interact({op:'type',selector:'#message',text,ms:220});
      await wait('#send:enabled');
      await click('#send');
      if (batch && observed[turn-1]) {
        const detail = await observeBatch(interact,turn);
        (evidence.batches ??= []).push(detail);
        observed[turn-1].resolve();
      } else if (observed[turn-1]) {
        const expect = {inView:true};
        const title = faults.has(turn) ? '查看画布图片' : project ? '查看画布图片 · '+project.address+(currentVersion(turn)?'·v2':'·v1') : '查看图片 test-icon.png';
        const status = faults.get(turn)?.label ?? '原图';
        const mode = await interact({op:'wait',selector:'.aieyra-t-meta',name:status,expect,ms:8000});
        const label = await interact({op:'wait',selector:'.aieyra-t-brief-text',name:title,expect,ms:3000});
        assert(mode.inView && mode.text===status && label.inView && label.text===title);
        const frame = (await interact({op:'capture'})).images[0].file;
        if (turn===1) evidence.toolFrame = frame;
        else if (faults.has(turn)) (evidence.failureFrames ??= {})[status] = frame;
        else if (cross && turn===5) evidence.returnToolFrame = frame;
        else evidence.historyFrame = frame;
        observed[turn-1].resolve();
      }
      // Wait on the actual rendered paragraph. Neither a wire response
      // nor the existence of a transient chat row confirms delivery.
      const reply = await interact({op:'wait',selector:project?'#program-panel-content p':'#conversation p',
        name:replyText(turn), ms:18000});
      const shot = await interact({op:'capture'});
      evidence.frames.push(shot.images[0].file);
      assert(reply.inView && reply.text===replyText(turn), 'Missing rendered reply on turn '+turn);
      if (switching) verifyDefaults('reply-'+turn);
      if (faults.has(turn) || mixed) project.restore();
    }
    assert(!evidence.calls.some(r=>r.error), 'The local service rejected a request');
    const toolTurns = cross ? [1,3,5] : switching ? [1,3] : recovery ? [1,2,3,4] : [1,2];
    if (project) {
      assert.deepEqual(evidence.calls.filter(r=>r.action).map(r=>r.action),toolTurns.map(()=>['open','list','view']).flat());
    }
    const probes = evidence.calls.filter(r=>r.check);
    assert.deepEqual(probes.map(r=>r.model),switching?[model,alternate]:[model]);
    if (switching) {
      assert.deepEqual(evidence.calls.filter(r=>r.reply).map(r=>r.turn),scenario.turns.map((_,i)=>i+1));
      if (params) checkEffort(evidence.calls);
      const rows = readUsage(dir);
      evidence.ledger = rows.map(({session,...row})=>row);
      evidence.totals = checkUsage(rows,evidence.calls.map(r=>r.expectedUsage));
    }
    assert.deepEqual(evidence.calls.filter(r=>r.tool).map(r=>r.turn),toolTurns);
    assert.deepEqual(evidence.calls.filter(r=>r.reply).map(r=>r.images),recovery?[1,0,0,1,0]:paired?[2,2,0]:cross?[1,0,1,0,1,0]:switching?[1,0,1,0]:[1,1,0]);
    if (recovery) assert.deepEqual(evidence.calls.filter(r=>r.failedView).map(r=>r.turn),[...faults.keys()]);
  } finally {
    for (const gate of observed) gate?.resolve();
    for (const server of servers) {
      server.closeAllConnections();
      server.close();
    }
    project?.restore?.();
  }
}

async function run(out, ticket) {
  const before = identity();
  const evidence = {build:before,queue:ticket.seq,model,program,protocol,recovery,mixed,paired,switching,cross,params,transport:'loopback',passed:false,calls:[],frames:[]};
  let stable;
  const env = Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^(AIEYRA_|ELECTRON_|NODE_OPTIONS)/i.test(k)));
  const child = spawn('python',['-B','核心/OS/AIDEBUG/settings-controls/launch.py','--exe',exe,'--part','ui-probe','--output',out],
    {env:{...env,PYTHONUTF8:'1',AIEYRA_STYLE_RELOAD:'0'},stdio:['pipe','pipe','inherit'],windowsHide:true});
  const closed = once(child,'close');
  const lines = createInterface({input:child.stdout})[Symbol.asyncIterator]();
  async function next() {
    const row = await lines.next();
    if (row.done) throw Error('Native probe ended early');
    return JSON.parse(row.value);
  }
  async function send(op) {
    child.stdin.write(JSON.stringify({...op,frames:false})+'\n');
    const row = await next();
    if (!row.ok) throw Error(row.error);
    return row.value;
  }
  try {
    try {
      const ready = await next();
      assert(ready.ready);
      try {
        await exercise(ready,send,evidence);
      } catch (error) {
        // A failed native interaction is still useful evidence. Keep its
        // screenshot separate from frames of confirmed assistant messages.
        const frame = await send({op:'capture',surface:program==='code'?'folded-overlay':'home'}).catch(()=>null);
        evidence.failedFrame = frame?.images?.[0]?.file;
        throw error;
      }
    } finally {
      child.stdin.end();
      await closed;
    }
    assert.equal(child.exitCode,0);
    const observation = path.join(out,'observation.json');
    assert(read(observation).passed);
    const after = identity();
    stable = false;
    assert.deepEqual(after,before);
    stable = true;
    evidence.observationSHA = hash(fs.readFileSync(observation));
    evidence.passed = true;
  } catch (error) {
    evidence.error = error.message;
    throw error;
  } finally {
    evidence.daily = dailyReference({buildId:before.build,runtime:stable?before.runtime:undefined,stable,
      nodes:[program==='code'?'code.canvas':'os.home'],scene:'matrix.agent-vision'});
    if (fs.existsSync(out)) fs.writeFileSync(path.join(out,'matrix-vision.json'),JSON.stringify(evidence,null,2),{flag:'wx'});
  }
  console.log('Matrix vision replay passed',protocol,before.build,out);
}

assert([1,2,3].includes(args.length) || (args.length===4 && (recovery || batch || switching) && program==='code'),
  'Provide a new evidence directory, optional protocol and program, with optional recovery, mixed, paired, switch, cross or params after code');
assert(['home','code'].includes(program), 'Unsupported program');
assert(['chat_completions','responses'].includes(protocol), 'Unsupported protocol');
const out = path.resolve(args[0]);
assert(!fs.existsSync(out) && !out.toLowerCase().startsWith(root.toLowerCase()+path.sep));
process.chdir(root);
await coordinatedReplay('matrix.agent-vision', ticket=>run(out,ticket));
