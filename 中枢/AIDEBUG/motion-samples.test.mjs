import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {motionSamples, renderMotionSample} from './motion-samples.mjs';

function fixture({system=false, reduce=false, hidden=false, visible=true}={}) {
  const runs=[];
  let watcher, stage, disconnected=false;
  class Observer {
    constructor(callback) {watcher=callback;}
    observe(target) {stage=target;}
    disconnect() {disconnected=true;}
  }
  const doc = {
    hidden, body:{dataset:{visible:String(visible)},classList:{contains:name=>name==='reduce-motion'&&reduce}},
    defaultView:{IntersectionObserver:Observer,matchMedia:()=>({matches:system})},
    createElement(tag) {
      return {
        ownerDocument:doc,tag,children:[],attrs:{},isConnected:true,
        append(child) {this.children.push(child);},
        setAttribute(key,value) {this.attrs[key]=String(value);},
        animate(frames,settings) {
          let resolve,reject;
          const finished = new Promise((yes,no)=>{resolve=yes;reject=no;});
          const animation = {
            target:this,frames,settings,finished,cancelled:0,
            cancel(){this.cancelled++;reject(new Error('cancelled'));},
            finish(){resolve();}
          };
          runs.push(animation);
          return animation;
        }
      };
    },
    createElementNS(namespace,tag) {
      assert.equal(namespace,'http://www.w3.org/2000/svg');
      return doc.createElement(tag);
    }
  };
  const parent = doc.createElement('div');
  return {doc,parent,runs,detached:()=>disconnected,
    enter(){watcher([{isIntersecting:true,intersectionRatio:1}]);},
    exit(){watcher([{isIntersecting:false,intersectionRatio:0}]);},
    mount(sample){const stop = renderMotionSample(doc,parent,sample);return {stage,stop};}
  };
}
function tree(node) {return [node,...node.children.flatMap(tree)];}
function content(node) {return tree(node).map(n=>n.textContent||'').join(' ');}
const samples = motionSamples();

test('每个动效作为独立节点，参数能定位到实际生产实现',()=>{
  assert.ok(samples.length>=11);
  assert.equal(new Set(samples.map(n=>n.id)).size,samples.length);
  assert.deepEqual(JSON.parse(JSON.stringify(samples)),samples);
  const files = new Map();
  for(const n of samples) {
    assert.match(n.id,/^motion-sample:[a-z-]+$/);
    assert.equal(n.kind,'motion-sample');
    assert.equal(n.zone,'dev.library');
    assert.equal(n.material,'动效样件');
    assert.ok(n.label && n.summary && n.context && n.reduced && n.timing);
    for(const t of n.tracks) {
      assert.ok(n.materialKeys.includes(t.symbol) && n.materialKeys.includes(t.source));
      if(!files.has(t.source)) files.set(t.source,readFileSync(new URL('../../'+t.source,import.meta.url),'utf8'));
      const source = files.get(t.source);
      assert.ok(source.includes(t.symbol),t.source+' · '+t.symbol);
      const rule = source.split(/\r?\n/).find(line=>line.includes(t.symbol) && (line.includes('animation:')||line.includes('animate(')||line.includes('animateUI(')));
      assert.ok(rule,t.symbol);
      const d=t.duration;
      if(typeof d==='number') {
        const seconds=(d/1000+'s').replace(/^0\./,'.');
        const declaration=rule.includes('.animate(')?source.slice(source.indexOf(rule)).split(';',1)[0]:rule;
        assert.ok([d+'ms',seconds,d/1000+'s','duration:'+d].some(token=>declaration.includes(token)) || source.includes(t.symbol+' '+d+'ms'),t.symbol);
      } else assert.ok(rule.includes('--ui-'+d)||rule.includes("kind:'"+d+"'"));
    }
  }
});

test('只在可见时播一轮，离开与清理都会打断并且不会重播',async()=>{
  for(const n of samples) {
    const f=fixture();
    const {stage,stop}=f.mount(n);
    assert.equal(f.runs.length,0);
    assert.equal(stage.inert,true);
    assert.equal(stage.attrs['aria-hidden'],'true');
    assert.ok(tree(stage).every(el=>['div','span','svg','g','path','circle','rect'].includes(el.tag)));
    const facts=content(f.parent);
    for(const value of [n.context,n.reduced,...n.sources,...n.tracks.map(t=>t.detail)]) assert.ok(facts.includes(value),value);
    f.enter();
    const count=f.runs.length;
    assert.ok(count>=n.tracks.length,n.id);
    f.enter();
    assert.equal(f.runs.length,count);
    const symbols=new Set(n.tracks.map(t=>t.symbol));
    for(const run of f.runs) {
      const {duration,delay,iterations,fill}=run.settings;
      assert.ok(duration>0 && delay>=0 && duration+delay<=2500);
      assert.equal(iterations,1);
      assert.equal(fill,'backwards');
      assert.ok(run.frames.length>=2);
      assert.ok(tree(stage).includes(run.target));
    }
    // 每个参数条目都必须在场景中有实际承载帧的元素。
    for(const t of n.tracks) {
      if(f.runs.some(r=>r.settings.duration===({move:360,enter:240}[t.duration]||t.duration)
        && (r.settings.easing===t.easing||r.frames[0].easing===t.easing))) symbols.delete(t.symbol);
    }
    assert.equal(symbols.size,0,n.id);
    f.exit();
    stop();
    f.enter();
    assert.equal(f.runs.length,count);
    assert.ok(f.runs.every(a=>a.cancelled===1));
    assert.equal(f.detached(),true);
    await Promise.allSettled(f.runs.map(a=>a.finished));
  }
});

test('静态终态保留文字或图形，系统、宿主、窗口可见性分别生效',()=>{
  for(const n of samples) {
    for(const options of [{system:true},{reduce:true},{hidden:true},{visible:false}]) {
      const f=fixture(options);
      const {stage,stop}=f.mount(n);
      f.enter();
      assert.equal(f.runs.length,0);
      assert.ok(content(stage).trim() || tree(stage).some(el=>el.tag==='path'));
      assert.ok(f.detached());
      stop();
    }
  }
  const css=readFileSync(new URL('./motion-samples.css',import.meta.url),'utf8');
  assert.doesNotMatch(css,/\b(?:animation|transition|infinite)\b/);
  assert.match(css,/\.hms-old\s*\{opacity:0\}/);
  assert.match(css,/\.hms-stage\s*\{[^}]*min-block-size:/);
});

test('结束释放观察器，未入场清理和意外输入均无副作用',async()=>{
  const f=fixture();
  const {stage,stop}=f.mount(samples[0]);
  stage.isConnected=false;
  f.exit();
  assert.equal(f.detached(),false);
  stage.isConnected=true;
  f.enter();
  assert.ok(f.runs.length>0);
  f.runs.forEach(a=>a.finish());
  await Promise.allSettled(f.runs.map(a=>a.finished));
  assert.ok(f.detached());
  stop();
  assert.ok(f.runs.every(a=>a.cancelled===0));
  const other=fixture();
  assert.equal(renderMotionSample(other.doc,other.parent,{id:'motion-sample:unknown'}),undefined);
  assert.equal(other.parent.children.length,0);
  const cancelled=other.mount({...samples[0],context:'UNTRUSTED',source:'UNTRUSTED'});
  cancelled.stop();
  other.enter();
  assert.ok(other.detached());
  assert.equal(other.runs.length,0);
  assert.ok(!content(other.parent).includes('UNTRUSTED'));
});
