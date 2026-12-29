'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {createActions}=require('../host/cockpit-actions.cjs');

function fixture(){
 const rect={top:0,bottom:200,left:1,right:400};
 const element=(dataset={},textContent='')=>({
   dataset,textContent,isConnected:true,closest:()=>null,checkVisibility:()=>true,getClientRects:()=>[rect],
   getBoundingClientRect:()=>rect,querySelector:()=>null
 });
 const text=element({},'private body');
 const user={...element({id:'test-user'}),matches:q=>q.startsWith('.user'),querySelector:()=>text};
 const dom={message:element(),conversation:element(),'answer-stage':element({kind:'final'}),voice:element({bodyId:'test-reply'},'private answer')};
 const document={body:element({view:'home',chatExpanded:'true'}),visibilityState:'visible',getElementById:key=>dom[key],
  querySelectorAll:q=>q.includes('chat-entry')?[user]:[]};
 const owner={isDestroyed:()=>false,isVisible:()=>true,isMinimized:()=>false,isFocused:()=>true};
 const home={id:7,isDestroyed:()=>false,getOwnerBrowserWindow:()=>owner,
  executeJavaScript:code=>vm.runInNewContext(code,{document,innerWidth:720,innerHeight:500})};
 const act=createActions({home,activePage:()=> 'home',programView:()=>({contents:home}),isSandbox:false});
 return {act,document,owner,dom,text};
}
const proof={action:'read_dom',witness:{request:'test-user',reply:'test-reply'}};
test('public desktop observation leaks no message, draft, or raw ID',async()=>{
 const {act,dom}=fixture();
 dom.message.value='private draft';
 const report=await act(proof);
 assert.equal(report.witness.draft,true);
 assert.ok(report.witness.foreground&&report.witness.request&&report.witness.reply);
 assert.doesNotMatch(JSON.stringify(report),/private|test-user|test-reply/);
 assert.equal((await act({action:'read_dom'})).witness,undefined);
});
test('stale IDs, a hidden surface, off-screen text, lost focus and work-in-progress cannot confirm a reply',async()=>{
 const {act,owner,dom,document,text}=fixture();
 const other=(await act({action:'read_dom',witness:{request:'x',reply:'y'}})).witness;
 assert.ok(!other.request&&!other.reply);
 owner.isFocused=()=>false;
 assert.equal((await act(proof)).witness.foreground,false);
 document.visibilityState='hidden';assert.equal((await act(proof)).witness.request,false);
 document.visibilityState='visible';dom['answer-stage'].dataset.kind='work';
 text.getBoundingClientRect=()=>({top:300,bottom:400,left:1,right:100});
 const result=await act(proof);assert.ok(!result.witness.request&&!result.witness.reply);
});
test('daily action restrictions stay in place',async()=>{
 const {act}=fixture();
 for(const patch of [{action:'type'},{action:'click'},{action:'expand_chat'},{witness:{request:'bad key'}},
   {witness:{reply:'alone'}},{surface:'hub'},{selector:'#message'},{witness:{extra:'text'}}])
   await assert.rejects(act({...proof,...patch}));
});
