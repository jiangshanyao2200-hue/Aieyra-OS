import {test} from 'node:test';
import assert from 'node:assert/strict';
import {USAGE_RANGES,usageQuery,usageReport,requestBars} from '../ui/usage-view.mjs';
import {setupUsageSurface,surfaceCovered} from '../ui/usage-surface.mjs';

test('all six ranges are pinned to the same owner, including empty programs',()=>{
 assert.deepEqual(USAGE_RANGES.map(r=>r.id),['run','today','48h','week','month','all']);
 const program={kind:'program',program:'workspace',id:'executor',session_id:'executor'};
 for(const {id:range} of USAGE_RANGES){
  const query={action:'requests_sessions',range,scope_only:true,exclude_uncached:false};
  assert.equal(usageQuery(program,range),null);
  assert.equal(usageQuery({...program,model_target:'*'},range),null);
  assert.equal(usageReport(program,{range,session:'',summary:{input:80}},range).ledger,null);
  assert.deepEqual(usageQuery({kind:'home',session_id:'task',link:{scope:'shared'}},range),{...query,session:'shared'});
  assert.deepEqual(usageQuery({kind:'group',id:'group'},range),{...query,session:'group'});
  assert.deepEqual(usageQuery({kind:'program',program:'iris',usage_scope:'artist'},range),{...query,session:'artist'});
  const code={...program,model_target:'code-session'};
  assert.deepEqual(usageQuery(code,range),{...query,session:'code-session'});
  const ledger={range,session:'code-session',summary:{input:10}};
  assert.equal(usageReport(code,ledger,range).summary.input,10);
  assert.equal(usageReport(code,{...ledger,session:'home'},range).ledger,null);
  assert.equal(usageReport(code,{...ledger,range:'stale'},range).ledger,null);
 }
});

test('usage yields native surfaces without navigation and restores the original focus and reader location',()=>{
 const doc=new EventTarget(),events=[];
 let modal=false,shown=false,focus=0;
 const editor={isConnected:true,focus(options){assert.equal(options.preventScroll,true);focus++;}};
 const parent={insertBefore(node,ref){assert.equal(ref,next);node.parentNode=this;}};
 const next={parentNode:parent};
 doc.body={dataset:{view:'code-module-view'},append(node){node.parentNode=this;}};
 doc.activeElement=editor;
 doc.defaultView={CustomEvent};
 doc.querySelector=()=>modal;
 doc.addEventListener('workspace-modal-change',e=>events.push(e.detail.open));
 const trigger={contains:t=>t===trigger,setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];}};
 const viewer={...trigger,id:'reader',ownerDocument:doc,parentNode:parent,nextSibling:next,dataset:{},hidden:true,
  contains:t=>t===viewer,showPopover(){shown=true;},hidePopover(){shown=false;}};
 const usage=setupUsageSurface(viewer,trigger,restore=>usage.hide(restore));
 const down=target=>doc.dispatchEvent(Object.defineProperty(new Event('pointerdown'),'target',{value:target}));
 const escape=()=>doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
 down(trigger);
 doc.activeElement=trigger;
 usage.show();
 assert.equal(trigger['aria-expanded'],'true');
 assert.equal(viewer.parentNode,doc.body);
 assert.equal(shown,true);
 assert.equal(surfaceCovered(doc),true);
 down(viewer);down(trigger);
 assert.equal(shown,true);
 usage.hide();
 assert.equal(focus,1);
 assert.equal(trigger['aria-expanded'],'false');
 assert.equal(viewer.parentNode,parent);
 assert.equal(viewer.hidden,true);
 assert.equal(viewer.popover,undefined);
 assert.equal(shown,false);
 assert.equal(surfaceCovered(doc),false);
 doc.activeElement=editor;
 usage.show();modal=true;escape();
 assert.equal(shown,true);
 modal=false;escape();
 assert.equal(focus,2);
 usage.show();down(editor);
 assert.equal(shown,false);
 usage.show();doc.dispatchEvent(new Event('workspace-view-before-change'));
 assert.equal(shown,false);
 assert.equal(focus,2);
 assert.deepEqual(doc.body.dataset,{view:'code-module-view'});
 assert.deepEqual(events,[true,false,true,false,true,false,true,false]);
 usage.dispose();
});

test('the 48-hour bars keep same-hour requests on separate dates and distinguish unknown cache',()=>{
 const a={at:new Date(2026,11,20,9,15).toISOString(),input:120,output:2,cached:0,reported:true,requests:7};
 const b={...a,at:new Date(2026,11,21,9,15).toISOString(),cached:30,requests:1};
 const {bars}=requestBars([a,b,{...b,cached:null}],'48h');
 assert.equal(bars.length,2);
 assert.notEqual(bars[0].label,bars[1].label);
 assert.equal(bars[0].requests,7);
 assert.equal(bars[0].miss,120);
 assert.equal(bars[1].cached,30);
 assert.equal(bars[1].unknown,120);
 assert.equal(bars[1].miss,90);
});
