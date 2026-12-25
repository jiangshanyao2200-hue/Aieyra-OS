'use strict';
const {evaluate,waitFor}=require('./desktop-wire.cjs');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

function measureReading(home,anchor=''){
  return evaluate(home,key=>{
    const list=document.querySelector('#home-inbox .sd-list'),bounds=list.getBoundingClientRect();
    const rows=[...list.querySelectorAll('.sd-row')],visible=rows.filter(row=>{
      const r=row.getBoundingClientRect();return r.top>=bounds.top&&r.bottom<=bounds.bottom;
    });
    const row=key?visible.find(row=>row.dataset.key===key):visible[0],focus=document.activeElement;
    return {key:row?.dataset.key,y:row?.getBoundingClientRect().top-bounds.top,top:list.scrollTop,count:rows.length,
      first:rows[0].dataset.key,focus:focus.dataset.key||focus.id,next:focus.nextElementSibling?.dataset.key,
      x:Math.round(bounds.left+bounds.width*.8),mouseY:Math.round(bounds.top+bounds.height*.6)};
  },anchor);
}

module.exports=async function({win,home,call,model,capture}){
  const contacts=new Map(),cases=[];
  async function add(name){
    const contact=await call({action:'contact_create',request_id:'reading-'+name,name,model_id:model});
    contacts.set(contact.sessions[0].id,contact.id);
    return contact.sessions[0].id;
  }
  const waitRow=(key,present)=>waitFor('row '+key,()=>evaluate(home,({key,present})=>
    !!document.querySelector('#home-inbox [data-key="'+key+'"]')===present,{key,present}));
  for(let i=0;i<32;i++)await add('阅读定位 '+String(i+1).padStart(2,'0'));
  await waitFor('long inbox',()=>evaluate(home,()=>document.querySelectorAll('#home-inbox .sd-row').length>=33));
  home.debugger.attach('1.3');
  const measure=()=>measureReading(home);
  const wheel=async deltaY=>{
    const {x,mouseY:y}=await measure();
    await home.debugger.sendCommand('Input.dispatchMouseEvent',{type:'mouseWheel',x,y,deltaX:0,deltaY});
    await delay(550);
  };
  for(const size of ['wide','narrow']){
    win.setMinimumSize(540,570);win.setSize(size==='wide'?1180:660,710);await delay(350);
    await wheel(-10000);
    const topAdded=await add('顶部 '+size);await waitRow(topAdded,true);
    const atTop=await measure();
    cases.push({size,action:'top',after:atTop,passed:atTop.top<=1&&atTop.first===topAdded});
    await wheel(862);
    const before=await measure();if(before.top<180||!before.key)throw Error('list did not scroll');
    await capture('inbox-'+size+'-before.png');
    const newId=await add('更新 '+size);await waitRow(newId,true);await delay(200);
    const after=await measureReading(home,before.key);
    cases.push({size,action:'insert',before,after,passed:after.key===before.key&&Math.abs(after.y-before.y)<=1});
    await capture('inbox-'+size+'-after.png');
    await evaluate(home,()=>{
      const list=document.querySelector('#home-inbox .sd-list'),bounds=list.getBoundingClientRect();
      const visible=[...list.querySelectorAll('.sd-row')].filter(n=>n.getBoundingClientRect().top>=bounds.top&&n.getBoundingClientRect().bottom<=bounds.bottom);
      visible[Math.min(1,visible.length-1)].focus({preventScroll:true});
    });
    const focused=await measure();
    if(!contacts.has(focused.focus)||!focused.next)throw Error('unexpected focus fixture');
    await call({action:'contact_delete',id:contacts.get(focused.focus)});await waitRow(focused.focus,false);
    const removed=await measure();
    cases.push({size,action:'remove-focused',before:focused,after:removed,passed:removed.focus===focused.next});
  }
  return cases;
};
module.exports.measureReading=measureReading;
