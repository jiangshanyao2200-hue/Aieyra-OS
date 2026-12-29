import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setupSystemNotices} from '../ui/system-notices.mjs';

// Keep the actual bell and list handlers. Only the DOM and delivery callbacks are synthetic.
function bell(t){
  const noop=()=>{},win=new EventTarget(),doc=new EventTarget();
  doc.defaultView=win;doc.getSelection=()=>null;
  doc.createElement=()=>{
    const n=new EventTarget(),classes=new Set(),attrs=new Map();
    return Object.assign(n,{
      ownerDocument:doc,children:[],dataset:{},style:{setProperty:noop,removeProperty:noop},
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle:noop},
      getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),
      append(...items){for(const item of items)this.insertBefore(item,null);},
      replaceChildren(...items){this.children=[];this.append(...items);},
      insertBefore(item,ref){item.remove();item.parent=this;this.children.splice(ref?this.children.indexOf(ref):this.children.length,0,item);},
      remove(){if(this.parent)this.parent.children=this.parent.children.filter(e=>e!==this);this.parent=null;},
      contains:()=>false,matches:()=>false,focus:noop
    });
  };
  doc.body=doc.createElement();
  const ids=new Map(['status-anchor','system-slot','system-bubble','system-popover'].map(id=>[id,doc.createElement()]));
  doc.getElementById=id=>ids.get(id);
  const panel=ids.get('system-popover');panel.hidden=true;
  let api;
  t.after(()=>api?.dispose());
  for(const [key,value] of Object.entries({document:doc,window:win,getComputedStyle:()=>({getPropertyValue:()=>0})})){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key];});
  }
  const calls=[];
  let scope,docs,onDismiss;
  function paint(key,...names){
    scope=key;docs=names.map(id=>({id,kind:'system',title:'系统信息',read:false}));
    api.paint(scope,docs);
  }
  api=setupSystemNotices({
    load:async document=>({document,content:'fixture'}),markRead:async()=>true,
    nativeOpen:async request=>request.action?null:'clear',
    dismiss:async id=>{
      calls.push([scope,id]);
      if(onDismiss&&await onDismiss(id)===false)return false;
      docs=docs.filter(doc=>doc.id!==id);api.paint(scope,docs);return true;
    }
  });
  const clear=panel.children[0].children[1],list=panel.children[1];
  return {api,paint,calls,clear,rows:()=>list.children,visible:()=>list.children.map(n=>n.dataset.noticeId),
    intercept:fn=>{onDismiss=fn;},
    run:native=>native?api.openBell(undefined,{windowId:1,box:{anchor:{},width:400,maxHeight:500}}):clear.onclick()};
}

test('bell clear captures the list before animation and keeps arriving errors',async t=>{
  const b=bell(t);b.paint('A','initial');
  const clearing=b.run(false);
  b.paint('A','initial','late');
  b.api.report({id:'temporary',message:'Arrived during animation'});
  await clearing;
  assert.deepEqual(b.calls,[['A','initial']]);
  assert.deepEqual(b.visible(),['temporary','late']);
});

for(const native of [false,true]){
  const surface=native?'native':'page';
  test(surface+' clear stops when the session changes during a dismiss',async t=>{
    const b=bell(t);b.paint('A','first','shared');
    b.intercept(id=>{if(id==='first')b.paint('B','shared');});
    await b.run(native);
    assert.deepEqual(b.calls,[['A','first']]);
    assert.deepEqual(b.visible(),['shared']);
  });
  test(surface+' clear keeps failed rows usable and still handles local and remote siblings',async t=>{
    const b=bell(t);b.paint('A','failed','thrown','ok');
    b.api.report({id:'temporary',message:'Only on this device'});
    b.intercept(id=>{if(id==='failed')return false;if(id==='thrown'){if(native)return false;throw Error('offline');}});
    await b.run(native);
    assert.deepEqual(b.calls,[['A','failed'],['A','thrown'],['A','ok']]);
    assert.deepEqual(b.visible(),['failed','thrown']);
    assert.ok(b.rows().every(row=>!row.classList.contains('leaving')));
    b.intercept(null);
    await b.run(native);
    assert.deepEqual(b.visible(),[]);
  });
}

test('a new session can clear immediately while an old dismiss is unresolved',async t=>{
  const b=bell(t);b.paint('A','old','shared');
  let release,entered;
  const started=new Promise(resolve=>{entered=resolve;});
  const blocked=new Promise(resolve=>{release=resolve;});
  b.intercept(async id=>{if(id==='old'){entered();await blocked;return false;}});
  const old=b.run(false);await started;
  b.paint('B','shared');
  try{
    assert.equal(b.clear.disabled,false);
    await b.run(false);
    assert.deepEqual(b.calls,[['A','old'],['B','shared']]);
  }finally{release();await old;}
  assert.deepEqual(b.visible(),[]);
});

test('replacing a local message during animation does not clear its replacement',async t=>{
  const b=bell(t);b.paint('A');
  b.api.report({id:'temporary',message:'First'});
  const clearing=b.run(false);
  b.api.report({id:'temporary',message:'Replacement'});
  await clearing;
  assert.deepEqual(b.visible(),['temporary']);
  assert.deepEqual(b.calls,[]);
  await b.run(false);
  assert.deepEqual(b.visible(),[]);
});


test('native clear includes the original batch beyond the 200-row preview, never the next arrival',async t=>{
  const b=bell(t);
  const ids=Array.from({length:201},(_,i)=>'n'+i);
  b.paint('A',...ids);
  const batch=b.run(true);
  b.paint('A',...ids,'after');
  await batch;
  assert.deepEqual(b.visible(),['after']);
  assert.equal(b.calls.length,201);
});
