'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

async function fixture(t){
 const {setupDraftReview}=await import('../ui/program-agent-overlay.mjs');
 class Element extends EventTarget {
  constructor(tag){super();this.tag=tag;this.children=[];this.dataset={};this.textContent='';}
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  setAttribute(k,v){this[k]=v;}
  showModal(){this.open=true;}
  close(){this.open=false;}
  all(){return [this,...this.children.flatMap(x=>x.all())];}
 }
 const input=new Element('textarea'),body=new Element('body');
 const doc={body,createElement:tag=>new Element(tag),getElementById:id=>id==='message'?input:null};
 const local={text:'本窗文字',attachments:['本地附件'],references:['项目图'],pending:['待发甲']};
 const saved={text:'<b>已存正文</b>',attachments:['附件乙'],references:['引用乙'],pending:['待发乙']};
 const value={program:'settings',task_id:'session',core_epoch:'epoch',edit_revision:3,input:true,expanded:true,
  configured:true,ready:true,draftConflict:{id:'conflict-a',local,saved,blocked:'',busy:false}};
 const actions=[];let wait;
 const review=setupDraftReview(doc,()=>value,(action,text)=>{actions.push({action,data:JSON.parse(text)});return wait;});
 body.append(review.entry);review.paint(value);
 t.after(()=>review.close());
 const find=text=>body.all().find(node=>node.textContent===text);
 return {review,input,value,actions,find,doc,hold:v=>wait=v,
  change(p){Object.assign(value,p);review.paint(value);},
  show(){review.entry.onclick();return body.children.find(c=>c.tag==='dialog');}};
}

test('program conflict is opt-in, plain text, cancellable and never submits the composer',async t=>{
 const f=await fixture(t),saved=f.value.draftConflict.saved;
 assert.equal(f.find(saved.text),undefined);
 const dialog=f.show();
 assert.ok(dialog.open);
 for(const label of [saved.text,'附件 · 附件乙','引用 · 引用乙','待发 · 待发乙'])assert.ok(f.find(label));
 assert.equal(f.find('取消').autofocus,true);
 f.find('取消').onclick();assert.equal(f.find(saved.text),undefined);
 f.show().oncancel({preventDefault(){}});assert.equal(f.find(saved.text),undefined);
 assert.deepEqual(f.actions,[]);
});

test('only the conflict id and explicit choice cross the bridge, once per review',async t=>{
 for(const [label,choice] of [['保留本窗草稿','local'],['采用已存草稿','saved']]){
  const f=await fixture(t);f.show();
  let finish;f.hold(new Promise(resolve=>{finish=resolve;}));
  const click=f.find(label).onclick,pending=click();await click();
  assert.equal(f.review.entry.disabled,true);finish({ok:true});await pending;
  await click();
  assert.deepEqual(f.actions,[{action:'draft_resolve',data:{id:'conflict-a',choice}}]);
 }
});

test('a retired confirmation cannot follow a new conversation, draft, overlay or edit',async t=>{
 for(const update of [
  f=>f.change({task_id:'other'}),f=>f.change({core_epoch:'other'}),f=>f.change({project_id:'other'}),
  f=>f.change({edit_revision:4}),f=>f.change({draftConflict:null}),f=>f.change({expanded:false}),
  f=>f.change({draftConflict:{...f.value.draftConflict,id:'next'}}),f=>f.change({history_open:true}),
  f=>f.change({decision:{key:'decision'}}),f=>f.change({sendBusy:true}),f=>f.change({attachmentPending:true}),
  f=>f.change({draftConflict:{...f.value.draftConflict,busy:true}}),f=>f.review.dismiss(),
  f=>f.input.dispatchEvent(new Event('input')),f=>f.input.dispatchEvent(new Event('compositionstart'))
 ]){
  const f=await fixture(t),dialog=f.show(),click=f.find('采用已存草稿').onclick;
  update(f);await click();assert.equal(dialog.open,false);assert.deepEqual(f.actions,[]);
 }
});

test('blocked drafts are readable but neither choice can be submitted',async t=>{
 const f=await fixture(t);
 f.change({draftConflict:{...f.value.draftConflict,blocked:'先核对未确认消息'}});
 f.show();assert.ok(f.find('先核对未确认消息'));
 for(const label of ['保留本窗草稿','采用已存草稿']){
  const button=f.find(label);assert.equal(button.disabled,true);await button.onclick();
 }
 assert.deepEqual(f.actions,[]);f.review.dismiss();
 f.change({draftConflict:null});assert.equal(f.review.entry.hidden,true);
});

