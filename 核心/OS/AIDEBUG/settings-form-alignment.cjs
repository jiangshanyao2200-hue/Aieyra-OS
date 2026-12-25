'use strict';
const path=require('node:path');
const {evaluate,waitFor}=require('./desktop-wire.cjs');
const {captureWindow}=require('./window-contrast.cjs');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

module.exports=async function({pane,extensions,moduleRuntime,root}){
 const forms=[],axes=[],fields=[],interactions=[];
 pane.setBackgroundThrottling(false);
 const click=id=>evaluate(pane,id=>document.getElementById(id).click(),id);
 for(const placement of ['attached','detached']){
  if(placement==='detached')await moduleRuntime.action({module:'settings',action:'detach'});
  const page=extensions.window('settings'),owner=page.host||page.owner;
  owner.setMinimumSize(440,480);owner.show();owner.focus();
  for(const width of [1180,460]){
   owner.setSize(width,820);await pause(270);
   await click('providers-tab');
   await waitFor('service selection',()=>evaluate(pane,()=>!!document.querySelector('#provider-add-area .glass-select')));
   const selected=await evaluate(pane,()=>document.getElementById('provider-preset').options[0].value);
   for(const preset of [selected,'custom']){
    await evaluate(pane,preset=>{
     const node=document.getElementById('provider-preset');node.value=preset;
     node.dispatchEvent(new Event('change',{bubbles:true}));
     document.getElementById('settings-body').scrollTo({top:0,behavior:'instant'});
    },preset);await pause(150);
    const result=await evaluate(pane,()=>{
     const key=document.getElementById('api-key'),style=getComputedStyle(key),box=key.getBoundingClientRect();
     const group=document.querySelector('.provider-add'),surface=getComputedStyle(group);
     const trigger=group.querySelector('.glass-select'),ts=getComputedStyle(trigger),bounds=group.getBoundingClientRect();
     const css=el=>({bg:getComputedStyle(el).backgroundColor,image:getComputedStyle(el).backgroundImage,shadow:getComputedStyle(el).boxShadow});
     return {inset:parseFloat(style.paddingLeft),rightInset:parseFloat(style.paddingRight),key:css(key),trigger:css(trigger),surface:css(group),
      height:box.height,keyWidth:box.width,placeholder:key.placeholder,title:document.querySelector('#providers-page h2').textContent,
      presetLabel:document.querySelector('.add-preset').firstChild.textContent.trim(),name:getComputedStyle(trigger).fontFamily,
      horizontalOverflow:group.scrollWidth-group.clientWidth,inside:box.right<=bounds.right+1&&box.left>=bounds.left-1,
      viewport:innerWidth,groupBg:surface.backgroundColor,buttonInset:parseFloat(ts.paddingLeft)};
    });
    const shot=placement+'-'+width+'-'+(preset==='custom'?'custom':'service')+'.png';
    await captureWindow(owner,path.join(root,shot));forms.push({placement,width,preset,shot,...result});
   }
   if(width===460){
    await evaluate(pane,()=>document.querySelector('#provider-add-area .glass-select').click());
    await waitFor('service menu opened',()=>evaluate(pane,()=>!!document.querySelector('.glass-select-option[role=option]')?.checkVisibility()));
    await captureWindow(owner,path.join(root,placement+'-menu.png'));
    await evaluate(pane,()=>{
     const select=document.getElementById('provider-preset'),i=[...select.options].findIndex(n=>n.value==='custom');
     document.querySelector('.glass-select-option[data-index="'+i+'"]').click();
    });
    const sampleName='UI local '+placement;
    const focused=await evaluate(pane,name=>{
     const set=(id,value)=>{const n=document.getElementById(id);n.value=value;n.dispatchEvent(new Event('input',{bubbles:true}));};
     set('provider-name',name);set('provider-url','http://127.0.0.1:'+ (name.endsWith('attached')?'1':'2')+'/v1');set('api-key','ui-fixture-'+name.replaceAll(' ','-')+'-'+('m'.repeat(140))+'1234');
     const field=document.getElementById('api-key');field.focus();field.setSelectionRange(field.value.length,field.value.length);
     const css=getComputedStyle(field);return {focused:document.activeElement===field,masked:field.type==='password',inset:parseFloat(css.paddingLeft),rightInset:parseFloat(css.paddingRight),overflow:document.querySelector('.provider-add').scrollWidth-document.querySelector('.provider-add').clientWidth};
    },sampleName);
    await captureWindow(owner,path.join(root,placement+'-key-focused.png'));
    await click('provider-add-submit');
    const saved=await waitFor('local service saved with masked key',()=>evaluate(pane,name=>{
     const error=document.querySelector('#providers-status.error');if(error?.textContent)throw Error(error.textContent);
     const row=[...document.querySelectorAll('.provider-card')].find(n=>n.querySelector('.provider-row strong')?.textContent===name);
     const edit=row?.querySelector('.key-line-edit'),mask=row?.querySelector('.key-line-mask')?.textContent||'';
     if(!edit||edit.disabled||!mask||!edit.checkVisibility())return null;
     const masked=/[•*]{2,}/u.test(mask)&&!row.textContent.includes('ui-fixture-');

     edit.click();return {masked,cleared:document.getElementById('api-key').value===''};
    },sampleName));
    const edit=await waitFor('editable connection',()=>evaluate(pane,()=>{
     const row=document.querySelector('.provider-edit-save');if(!row||row.disabled)return null;
     const name=document.querySelector('[aria-label="编辑服务商名称"]');if(!name)return null;
     const inset=parseFloat(getComputedStyle(name).paddingLeft);
     name.value+=' saved';name.dispatchEvent(new Event('input',{bubbles:true}));row.click();return {inset};
    }));
    await waitFor('edited service is persisted',()=>evaluate(pane,name=>[...document.querySelectorAll('.provider-row strong')].some(n=>n.textContent===name+' saved'),sampleName));
    interactions.push({placement,focused,saved,edit,renamed:true});
   }
   if(placement==='attached'&&width===1180){
    for(const tab of ['profile','appearance','aieyra','providers','connection','requests','prompts']){
     await click(tab+'-tab');await pause(75);
     const rows=await evaluate(pane,()=>[...document.querySelectorAll('#settings-body input,#settings-body textarea')].filter(n=>
      n.checkVisibility()&&!n.closest('.identity-controls')&&!['range','color','checkbox','radio','number','hidden'].includes(n.type)).map(n=>{
       const s=getComputedStyle(n),r=n.getBoundingClientRect();
       return {id:n.id||n.className,placeholder:n.placeholder,width:r.width,padding:parseFloat(s.paddingLeft),background:s.backgroundColor,shadow:s.boxShadow,
        border:s.borderLeftWidth,type:n.type};
      }));
     fields.push({tab,rows});
    }
   }
   await click('appearance-tab');await click('look-tab-people');
   for(const pair of [[200,56],[100,150],[140,100]]){
    const row=await evaluate(pane,async pair=>{
     for(const [key,v] of [['eyraAvatar',pair[0]],['userAvatar',pair[1]]]){
      const slider=document.querySelector('[data-look-field="'+key+'"] input[type=range]');
      slider.value=v;slider.dispatchEvent(new Event('input',{bubbles:true}));
     }
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const result={};
     for(const role of ['eyra','user']){
      const entry=document.querySelector('#look-stage .chat-entry.'+role),n=entry.querySelector('.chat-name'),t=entry.querySelector('.chat-text');
      const a=entry.firstElementChild.getBoundingClientRect(),name=n.getBoundingClientRect(),body=t.getBoundingClientRect();
      result[role]={name:name.left,body:body.left,avatar:a.width,center:a.left+a.width/2,gap:name.left-a.right};
     }
     return result;
    },pair);
    const shot=placement+'-'+width+'-chat-'+pair.join('-')+'.png';await captureWindow(owner,path.join(root,shot));axes.push({placement,width,pair,shot,...row});
   }
  }
 }
 const passed=forms.every(r=>r.inset>=10&&r.rightInset>=10&&r.title==='服务商'&&r.surface.bg==='rgba(0, 0, 0, 0)'&&r.surface.image==='none'&&r.surface.shadow==='none'&&r.key.image==='none'&&r.trigger.image==='none'&&r.key.bg==='rgba(0, 0, 0, 0)'&&r.trigger.bg==='rgba(0, 0, 0, 0)'&&r.horizontalOverflow<=1&&r.inside)&&axes.every(r=>Math.abs(r.user.name-r.eyra.name)<=1&&Math.abs(r.eyra.name-r.eyra.body)<=1&&Math.abs(r.user.name-r.user.body)<=1);
 return {forms,axes,fields,interactions,passed:passed&&interactions.length===2&&interactions.every(r=>r.focused.focused&&r.focused.masked&&r.focused.inset>=10&&r.focused.rightInset>=10&&r.focused.overflow<=1&&r.saved.masked&&r.saved.cleared&&r.edit.inset>=10&&r.renamed)};
};
