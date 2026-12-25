'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {captureWindow}=require('./window-contrast.cjs');
const {evaluate,waitFor}=require('./desktop-wire.cjs');

async function run({home,extensions,moduleRuntime,config,quit}){
  if(config!==process.env.AIEYRA_FOREGROUND_DEMO)throw Error('Independent profile required');
  const root=path.dirname(config), report={passed:false};
  try{
    await waitFor('settings in the OS bar',()=>evaluate(home,()=>typeof document.getElementById('api-bubble')?.onclick==='function'));
    await evaluate(home,()=>document.getElementById('api-bubble').click());
    await extensions.ready('settings');
    const pane=extensions.contents('settings');
    if(process.env.AIEYRA_PERSONAL_RELOAD==='1'){
      report.personal=await require('./personal-reload.cjs')({root,pane,home,extensions,moduleRuntime});
      report.passed=true;return;
    }
    async function captureAppearance(file){
      const view=extensions.window('settings'),owner=view.host||view.owner;
      owner.show();owner.focus();
      await waitFor('visible settings control',()=>evaluate(pane,async()=>{
        const node=document.querySelector('#look-fields input[type=range]');
        if(!node?.checkVisibility())return false;
        const clip=document.getElementById('settings-body').getBoundingClientRect(),box=node.getBoundingClientRect();
        if(box.top<clip.top||box.bottom>clip.bottom){
          node.scrollIntoView({block:'center',behavior:'instant'});await new Promise(requestAnimationFrame);
        }
        const r=node.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===node;
      }));
      await new Promise(resolve=>setTimeout(resolve,450));
      return captureWindow(owner,path.join(root,file));
    }
    await waitFor('appearance',()=>evaluate(pane,()=>{
      document.querySelector('#appearance-tab')?.click();
      return !!document.querySelector('#look-tab-people');
    }));
    if(process.env.AIEYRA_AGENT_APPEARANCE==='1'||process.env.AIEYRA_AGENT_WINDOWS==='1'){
      Object.assign(report,await require('./program-appearance.cjs')({home,pane,extensions,moduleRuntime,config,root}));return;
    }
    if(process.env.AIEYRA_FORM_ALIGNMENT==='1'){
      const result=await require('./settings-form-alignment.cjs')({pane,extensions,moduleRuntime,root});
      Object.assign(report,result);return;
    }
    if(process.env.AIEYRA_VISUAL_CONTACT==='1'){
      const page=extensions.window('settings'),owner=page.owner;
      pane.setBackgroundThrottling(false);
      owner.setSize(1180,800);owner.show();owner.focus();
      const pause=ms=>new Promise(done=>setTimeout(done,ms));
      const click=id=>evaluate(pane,id=>document.getElementById(id).click(),id);
      const capture=async name=>{await pause(160);await captureWindow(owner,path.join(root,name+'.png'));};
      await click('profile-tab');await capture('personal');
      report.names=await evaluate(pane,()=>[...document.querySelectorAll('.identity-controls input')].map(n=>{n.focus();const s=getComputedStyle(n);return {id:n.id,background:s.backgroundColor,border:s.borderTopWidth,image:s.backgroundImage,shadow:s.boxShadow};}));
      report.pair=await evaluate(pane,()=>{
       const photo=id=>{const r=document.getElementById(id).getBoundingClientRect();return {width:r.width,height:r.height,centerY:r.y+r.height/2};};
       const slot=document.getElementById('avatar-user'),palette=document.getElementById('user-ring-colors'),saved=palette.querySelector('[aria-pressed=true]'),other=palette.querySelector('[aria-pressed=false]');other.click();
       const edge=getComputedStyle(slot,'::before').borderTopColor,outer=getComputedStyle(slot,'::after').borderTopColor,swatch=getComputedStyle(other,'::before').backgroundColor;
       const pair={user:photo('avatar-user-img'),eyra:photo('avatar-eyra-img'),edge,outer,swatch};saved.click();return pair;
      });
      await click('requests-tab');
      report.metrics=await waitFor('cache metric and numeric neighbour',()=>evaluate(pane,()=>{
        const hint=document.querySelector('#request-summary .metric-unreported'),numeric=document.querySelector('#request-summary dd');
        return hint&&numeric&&{text:hint.textContent,hint:parseFloat(getComputedStyle(hint).fontSize),numeric:parseFloat(getComputedStyle(numeric).fontSize)};
      }));
      await capture('requests');
      await click('aieyra-tab');await capture('api');
      await click('prompts-tab');await click('fixed-tab');await capture('agreement');
      await click('task-tab');await capture('work');await click('safety-tab');await capture('safety');
      await click('appearance-tab');await click('look-tab-text');
      await evaluate(pane,()=>document.querySelector('.look-fonts .glass-select').click());await capture('select-open');
      await evaluate(pane,()=>{const opened=document.querySelector('.glass-select[aria-expanded=true]');opened?.click();});
      await click('look-tab-status');await pause(360);
      const phases=[];
      const receipts=[
        {tool:'project',action:'read'},{tool:'exec_command',command:'git status'},{tool:'project',action:'search'},
        {tool:'apply_patch'},{tool:'browser'},{tool:'exec_command',command:'dir'},{tool:'write_stdin',input:'hello'}
      ];
      for(const receipt of receipts){
        // Drive the same public ring projection as a work receipt. Holding
        // this tool steady lets all three frames observe one action.
        const sample=await evaluate(pane,async receipt=>{
          const {toolHaloEffect}=await import('./model.mjs'),effect=toolHaloEffect(receipt);
          const {paintRoleRing,createRoleRing,roleIdentity}=await import('../../../../../中枢/UI/role-identity.mjs');
          const {profile}=await window.aieyra.profile(),identity=roleIdentity(profile,'matrix');
          document.querySelectorAll('#look-stage > :not([data-sampled-tool])').forEach(n=>{n.style.opacity='0';n.style.pointerEvents='none';});
          const stage=document.getElementById('look-stage'),ring=createRoleRing(identity,{state:'tool',toolEffect:effect,live:true});
          stage.querySelector('[data-sampled-tool]')?.remove();ring.dataset.sampledTool=effect;stage.append(ring);ring.style.cssText='position:absolute;top:4px;left:4px;width:140px;height:140px;z-index:4';stage.style.position='relative';
          paintRoleRing(ring,identity,'tool',document,{toolEffect:effect,live:true});
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const r=ring.getBoundingClientRect(),mark=ring.querySelector('.halo-tool[data-mark="'+effect+'"]');
          return {effect,x:r.x,y:r.y,width:r.width,height:r.height,animation:getComputedStyle(mark.querySelector('.tool-ink')).animationName,animations:mark.querySelector('.tool-ink').getAnimations().length,display:getComputedStyle(mark).display};
        },receipt);
        const effect=sample.effect;
        await pause(150);
        for(let i=0;i<3;i++){const image=await pane.capturePage({x:Math.max(0,Math.floor(sample.x)-8),y:Math.max(0,Math.floor(sample.y)-8),width:Math.ceil(sample.width)+16,height:Math.ceil(sample.height)+16});fs.writeFileSync(path.join(root,'tool-'+effect+'-'+i+'.png'),image.toPNG());await pause(220);}
        phases.push(sample);
      }
      report.reduced=await evaluate(pane,async()=>{
       document.body.classList.add('reduce-motion');
       await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
       const mark=document.querySelector('[data-sampled-tool] .halo-tool[data-mark=typing]'),ink=mark.querySelector('.tool-ink');
       return {visible:getComputedStyle(mark).display!=='none',animations:ink.getAnimations().length};
      });
      report.phases=phases;report.passed=report.reduced.visible&&report.reduced.animations===0&&report.metrics.hint<report.metrics.numeric&&report.pair.edge===report.pair.swatch&&report.pair.outer===report.pair.swatch&&Math.abs(report.pair.user.width-report.pair.eyra.width)<1&&Math.abs(report.pair.user.centerY-report.pair.eyra.centerY)<1&&new Set(phases.map(p=>p.animation)).size===7&&phases.every(p=>p.animations>0&&p.display!=='none')&&report.names.length===2&&report.names.every(n=>n.image==='none'&&n.background==='rgba(0, 0, 0, 0)'&&n.shadow==='none'&&n.border==='0px');return;
    }
    if(process.env.AIEYRA_ALL_UI_PAGES==='1'){
      const owner=extensions.window('settings').owner;
      owner.setSize(1140,780);owner.show();owner.focus();
      const pages=[['home','dock-home',''],['coding','dock-coding','coding-module-view'],['browser','browser-bubble','browser-view'],['contacts','dock-contacts','contacts-module-view'],['link','dock-link','link-view'],['center','dock-center','center-module-view'],['servers','dock-servers','servers-module-view'],['settings','api-bubble','settings-view']];
      report.pages=[];
      async function select([key,tab,view],capture){
       const point=await evaluate(home,id=>{
        const n=document.getElementById(id),r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        return {x,y,hit:n.contains(document.elementFromPoint(x,y))};
       },tab);
       if(!point.hit)throw Error('Top bar hit area '+key);
       const z=home.getZoomFactor(),x=Math.round(point.x*z),y=Math.round(point.y*z);
       for(const type of ['mouseDown','mouseUp'])home.sendInputEvent({type,x,y,button:'left',clickCount:1});
       const state=await waitFor('current page '+key,()=>evaluate(home,({key,view})=>{
        const actual=document.body.dataset.view||'';
        const active=key==='home'?document.body.dataset.desktopPage==='home':key==='link'?['link-view','control-view','link-module-view'].includes(actual):actual===view;
        return active&&{view:actual,bar:document.getElementById('status-anchor').getBoundingClientRect().bottom,width:innerWidth,height:innerHeight};
       },{key,view}));
       await new Promise(r=>setTimeout(r,360));
       const visible=pages.filter(([id])=>extensions.window(id)?.isVisible()).map(([id])=>id);
       const layers=owner.contentView.children.filter(v=>v.getVisible()).map(v=>{const url=v.webContents?.getURL()||'';return {localPage:url.startsWith('file:')?url.split('/').at(-1).split('?')[0]:new URL(url||'about:blank').protocol,bounds:v.getBounds()};});
       if(capture)await captureWindow(owner,path.join(root,'page-'+key+'.png'));
       return {key,hit:point.hit,...state,visible,layers};
      }
      for(const page of pages)report.pages.push(await select(page,true));
      const jump=id=>evaluate(home,id=>document.getElementById(id).click(),id);
      for(const page of [pages[6],pages[2],pages[7]])await jump(page[1]);
      await waitFor('rapid server / browser / settings return',()=>evaluate(home,()=>document.body.dataset.view==='settings-view') .then(on=>on&&extensions.window('settings').isVisible()&&!extensions.window('servers').isVisible()));
      report.rapid=true;report.passed=report.pages.length===pages.length&&report.pages.every(p=>p.hit&&p.visible.every(id=>id===p.key));return;
    }
    if(process.env.AIEYRA_UI_NAVIGATION==='1'){
      const owner=extensions.window('settings').owner;owner.setSize(1140,780);owner.show();owner.focus();
      const pause=ms=>new Promise(done=>setTimeout(done,ms));
      const order=()=>evaluate(home,async()=>(await window.aieyra.moduleState()).order);
      const before=await order(),z=home.getZoomFactor();
      const center=async id=>evaluate(home,id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};},id);
      const from=await center('dock-servers'),to=await center('dock-coding');
      const pointer=(type,x,y,pressed=false)=>home.sendInputEvent({type,x:Math.round(x*z),y:Math.round(y*z),
       ...(type==='mouseMove'?{modifiers:pressed?['leftButtonDown']:[]}:{button:'left',clickCount:1})});
      pointer('mouseMove',from.x,from.y);pointer('mouseDown',from.x,from.y);await pause(420);
      report.armed=await evaluate(home,()=>document.getElementById('dock-servers').getAttribute('aria-grabbed'));
      for(let i=1;i<=12;i++){pointer('mouseMove',from.x+(to.x-from.x-8)*i/12,from.y,true);await pause(23);}
      pointer('mouseUp',to.x-8,from.y);
      report.order=await waitFor('persisted drag order',async()=>{const ids=await order();return ids.indexOf('servers')<ids.indexOf('coding')&&ids;},3500);
      await pause(550); // Release suppression belongs to the completed drag.
      await evaluate(home,()=>document.getElementById('dock-servers').click());
      await waitFor('server page visible',()=>extensions.window('servers')?.isVisible());
      const servers=extensions.contents('servers');
      report.servers=await waitFor('server list without password book',()=>evaluate(servers,()=>document.querySelector('#ask-add')?.onclick&&
       ({rail:!!document.querySelector('#rail'),vault:!!document.querySelector('#v-vault,#vault-dialog'),width:innerWidth,actions:document.querySelector('#ask-add').innerText})));
      await waitFor('server page replaces the settings surface',()=>evaluate(home,()=>document.body.dataset.view==='servers-module-view'));
      await waitFor('settings native layer retired',()=>!extensions.window('settings').isVisible());
      await pause(400);await captureWindow(owner,path.join(root,'servers-list.png'));
      fs.writeFileSync(path.join(root,'servers-content.png'),(await servers.capturePage()).toPNG());
      const timeline=require('node:child_process').spawn('python',['-B',path.join(__dirname,'window-frames.py'),owner.getNativeWindowHandle().readUInt32LE().toString(),root],{windowsHide:true});
      let failure='';timeline.stderr.on('data',chunk=>failure+=chunk);
      const finished=new Promise((resolve,reject)=>{timeline.once('error',reject);timeline.once('exit',code=>code===0?resolve():reject(Error(failure||'frame recorder failed')));});
      await new Promise((resolve,reject)=>{timeline.stdout.once('data',resolve);timeline.once('error',reject);timeline.once('exit',reject);});
      await evaluate(home,()=>document.getElementById('api-bubble').click());
      await finished;report.samples=JSON.parse(fs.readFileSync(path.join(root,'switch-frames.json'),'utf8'));
      for(const id of ['api-bubble','dock-servers','api-bubble'])await evaluate(home,id=>document.getElementById(id).click(),id);
      await waitFor('latest page wins',()=>extensions.window('settings').isVisible()&&!extensions.window('servers').isVisible());
      await pause(600);
      const tab=await center('dock-servers');
      pointer('mouseMove',tab.x,tab.y);pointer('mouseDown',tab.x,tab.y);await pause(420);
      for(let i=1;i<=8;i++){pointer('mouseMove',tab.x,tab.y+16*i,true);await pause(24);}
      pointer('mouseUp',tab.x,tab.y+128);
      await waitFor('server is detached by its held tab',()=>extensions.window('servers')?.host?.isVisible());
      report.detached=true;await pause(550);
      await evaluate(home,()=>document.getElementById('dock-servers').click());
      await waitFor('same server page returns to the OS',()=>!extensions.window('servers')?.host&&extensions.window('servers')?.isVisible());
      report.returned=servers===extensions.contents('servers');
      await evaluate(home,order=>window.aieyra.moduleOrder({order}),before);
      report.passed=report.armed==='true'&&report.detached&&report.returned&&!report.servers.vault&&!report.servers.rail;return;
    }
    if(process.env.AIEYRA_TYPE_EFFECTS==='1'){
      pane.setBackgroundThrottling(false);
      const page=extensions.window('settings');page.owner.setSize(1180,800);page.owner.show();page.owner.focus();
      report.effects=[];
      for(const tone of ['#e2e6ec','#313b49'])for(const [stroke,shadow]of [[0,0],[1,2],[4,32]]){
        const result=await evaluate(pane,({tone,stroke,shadow})=>{
          document.getElementById('look-tab-text').click();
          for(const [key,value]of [['stroke_width',stroke],['shadow_blur',shadow]]){
            const n=document.querySelector('[data-look-field="'+key+'"] input[type=range]');n.value=value;n.dispatchEvent(new Event('input',{bubbles:true}));
          }
          const root=document.querySelector('#look-stage .eyra-text'),text=root.querySelector('p')||root,style=getComputedStyle(text);
          let sample=document.getElementById('type-sample');
          if(!sample){sample=document.createElement('div');sample.id='type-sample';document.body.append(sample);}
          sample.style.cssText='position:fixed;left:32px;top:32px;z-index:10000;box-sizing:border-box;padding:20px;width:340px;height:64px;display:flex;align-items:center;';
          for(const prop of ['font-family','font-weight','font-size','letter-spacing','color','text-shadow','-webkit-text-stroke','paint-order'])sample.style.setProperty(prop,style.getPropertyValue(prop));
          sample.style.backgroundColor=tone;sample.textContent='第 12 页。我们从这里接着读。';
          return {tone,stroke,shadow,paint:style.textShadow,outline:style.webkitTextStrokeWidth,x:32,y:32,width:340,height:64};

        },{tone,stroke,shadow});
        await new Promise(resolve=>setTimeout(resolve,220));
        const {x,y,width,height}=result,name='text-'+tone.slice(1)+'-'+shadow+'.png';
        fs.writeFileSync(path.join(root,name),(await pane.capturePage({x,y,width,height},{stayAwake:true})).toPNG());
        report.effects.push({...result,file:name});
      }
      report.passed=report.effects.every(r=>r.shadow===0?r.paint==='none':r.paint!=='none');return;
    }
    if(process.env.AIEYRA_MAX_AVATAR==='1'){
      await evaluate(pane,()=>{
        document.getElementById('look-tab-people').click();
        const slider=document.querySelector('[data-look-field="eyraAvatar"] input[type=range]');
        slider.value=slider.max;slider.dispatchEvent(new Event('input',{bubbles:true}));
        document.getElementById('look-save').click();
      });
      report.saved=await waitFor('maximum avatar persisted',()=>evaluate(pane,async()=>{
        const layout=(await window.aieyra.profile()).profile.chatLayout;
        const status=document.getElementById('look-status').textContent;
        if(status&&!status.includes('正在')&&!status.includes('已保存')&&!status.includes('修改'))throw Error(status);
        return layout.eyraAvatar===200&&layout.eyraAvatar;
      }));
      report.clearance=await require('./settings-clearance.cjs')({root,pane,extensions,moduleRuntime,zoom:1.2});
      report.passed=report.clearance.length===56&&report.clearance.every(row=>row.passed);return;
    }
    if(process.env.AIEYRA_SETTINGS_CLEARANCE==='1'){
      report.clearance=await require('./settings-clearance.cjs')({root,pane,extensions,moduleRuntime});
      report.passed=report.clearance.length===56&&report.clearance.every(row=>row.passed);return;
    }
    if(process.env.AIEYRA_PROMPT_FOOTER==='1'){
      await evaluate(pane,()=>{
       document.getElementById('look-tab-people').click();
       const slider=document.querySelector('[data-look-field="eyraAvatar"] input[type=range]');
       slider.value=slider.max;slider.dispatchEvent(new Event('input',{bubbles:true}));
       document.getElementById('look-save').click();
      });
      report.saved=await waitFor('large avatar saved before editing',()=>evaluate(pane,async()=>(await window.aieyra.profile()).profile.chatLayout.eyraAvatar===200));
      report.prompts=await require('./prompt-footer.cjs')({root,pane,extensions,moduleRuntime});
      report.passed=report.prompts.length===8&&report.prompts.every(row=>row.passed);return;
    }
    if(process.env.AIEYRA_LOOK_GALLERY==='1'){
      report.gallery=await require('./appearance-gallery.cjs')({root,pane,extensions,moduleRuntime});
      report.passed=report.gallery.length===30;return;
    }
    if(process.env.AIEYRA_LOOK_NUMBER==='1'){
      report.edits=[];
      for(const placement of ['attached','detached']){
        if(placement==='detached')await moduleRuntime.action({module:'settings',action:'detach'});
        await evaluate(pane,()=>document.getElementById('look-tab-people').click());
        const focus=()=>evaluate(pane,()=>{
          const row=document.querySelector('[data-look-field="userName"]'),field=row.querySelector('.range-number');
          field.scrollIntoView({block:'center'});field.focus();field.select();
          return row.querySelector('[type=range]').value;
        });
        const read=()=>evaluate(pane,()=>{const row=document.querySelector('[data-look-field="userName"]');
          return [row.querySelector('input[type=range]').value,row.querySelector('.range-number').value];});
        const key=keyCode=>{pane.sendInputEvent({type:'keyDown',keyCode});pane.sendInputEvent({type:'keyUp',keyCode});};
        pane.focus();const start=await focus();key('Backspace');key('Tab');
        const cleared=await read();
        await focus();await pane.insertText('22.75');key('Enter');const decimal=await read();
        await focus();await pane.insertText('33.25');key('Escape');const cancelled=await read();
        report.edits.push({placement,start,cleared,decimal,cancelled,passed:cleared.every(v=>v===start)&&
          decimal.every(v=>v==='22.75')&&cancelled.every(v=>v==='22.75')});
      }
      report.passed=report.edits.every(e=>e.passed);return;
    }
    if(process.env.AIEYRA_LOOK_CONTRAST==='1'){
      report.contrast=await require('./appearance-contrast.cjs')({pane,extensions,moduleRuntime,captureAppearance});
      report.passed=report.contrast.every(row=>row.ratio>=4.5&&
        (row.placement==='attached'||row.lastSliderReachable));return;
    }
    await evaluate(pane,()=>{
      document.querySelector('#look-tab-people').click();
      const range=key=>document.querySelector('[data-look-field="'+key+'"] input[type=range]');
      const set=(key,v)=>{const node=range(key);node.value=v;node.dispatchEvent(new Event('input',{bubbles:true}));};
      set('eyraAvatar',155);set('userAvatar',77.35);set('userName',22.25);set('eyraIdentityGap',21.5);
    });
    await captureAppearance('appearance-people.png');
    const layoutFile=path.resolve(__dirname,'../Program/settings/look-layout.mjs');
    const beforeEdit=fs.statSync(layoutFile);
    try{
      await evaluate(pane,()=>{
        const input=document.querySelector('[data-look-field="eyraAvatar"] .range-number');
        input.focus();
        window.lookEditorProbe=input;
        // Disturb this isolated DOM only. A fresh import of the layout must
        // restore the real field order without replacing the draft's editor.
        const grid=input.closest('.look-grid');
        grid.moveBefore(grid.lastElementChild,grid.firstElementChild);
      });
      fs.utimesSync(layoutFile,beforeEdit.atime,new Date());
      report.hotLayout=await waitFor('live layout with active editor',()=>evaluate(pane,()=>{
        const input=document.querySelector('[data-look-field="eyraAvatar"] .range-number');
        if(input.closest('.look-grid').firstElementChild.dataset.lookField!=='eyraAvatar')return false;
        const result={sameEditor:input===window.lookEditorProbe,focused:input===document.activeElement,value:input.value};
        if(!result.sameEditor||!result.focused||result.value!=='155')throw Error('Layout reload lost the active draft');
        return result;
      }),6000);
    }finally{fs.utimesSync(layoutFile,beforeEdit.atime,beforeEdit.mtime);}
    // Existing sessions may still have the former grouping and a closed
    // details element. Exercise the CSS transition in the isolated renderer.
    report.cachedMarkup=await evaluate(pane,async()=>{
      document.querySelector('#look-tab-text').click();
      await new Promise(requestAnimationFrame);
      const stage=document.getElementById('look-stage'),fields=document.getElementById('look-fields');
      const details=document.createElement('details'),summary=document.createElement('summary');
      details.className='look-preview';summary.textContent='实景预览';stage.before(details);details.append(summary,stage);
      const wrappers=[...fields.children].map(grid=>{
        const group=document.createElement('div');group.className='settings-area look-group';
        grid.before(group);group.append(grid);return group;
      });
      try{
        const buttons=[...fields.querySelectorAll('.look-fonts button')].map(n=>n.getBoundingClientRect());
        const result={preview:stage.checkVisibility({contentVisibilityAuto:true})&&stage.clientHeight>0,
          summaryHeight:summary.getBoundingClientRect().height,fontChoices:buttons.length,
          aligned:buttons.every((r,i)=>r.width>42&&r.y===buttons[0].y&&(!i||r.x>=buttons[i-1].right-1))};
        if(!result.preview||result.summaryHeight||result.fontChoices!==3||!result.aligned)throw Error('Cached layout '+JSON.stringify(result));
        return result;
      }finally{details.replaceWith(stage);for(const group of wrappers)group.replaceWith(...group.children);}
    });
    await evaluate(pane,()=>{
      document.querySelector('#look-tab-text').click();
      for(const [key,v] of [['textSize',23.25],['lineHeight',2.83],['weight',537.25],['paragraph_spacing',17.25],['stroke_width',2.75],['shadow_blur',22.5],['first_line_indent',2]]){
        const n=document.querySelector('[data-look-field="'+key+'"] input[type=range]');n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}));
      }
      document.querySelector('#look-save').click();
    });
    await waitFor('saved layout',()=>evaluate(pane,()=>document.querySelector('#look-status').textContent.includes('已保存')));
    report.afterSave=await evaluate(pane,async()=>{
      const p=(await window.aieyra.profile()).profile.chatLayout;
      const a=(await window.aieyra.appearance({action:'os_appearance_read'})).settings;
      return {eyra:p.eyraAvatar,user:p.userAvatar,userName:p.userName,eyraGap:p.eyraIdentityGap,
        size:p.textSize,line:p.lineHeight,weight:a.regions.assistant.weight,stroke:a.regions.assistant.stroke_width,
        paragraph:a.regions.assistant.paragraph_spacing,shadow:a.regions.assistant.shadow_blur,indent:a.first_line_indent};
    });
    const expected={eyra:155,user:77.35,userName:22.25,eyraGap:21.5,size:23.25,line:2.83,weight:537.25,stroke:2.75,paragraph:17.25,shadow:22.5,indent:2};
    if(Object.keys(expected).some(k=>report.afterSave[k]!==expected[k]))throw Error('Saved settings differ: '+JSON.stringify(report.afterSave));
    const loaded=new Promise(resolve=>pane.once('did-finish-load',resolve));
    pane.reload();
    await loaded;
    await waitFor('new settings document',()=>evaluate(pane,()=>{
      if(document.querySelector('#status-anchor')?.dataset.ready!=='true')return false;
      document.querySelector('#appearance-tab').click();
      document.querySelector('#look-tab-people')?.click();
      const row=document.querySelector('[data-look-field="eyraAvatar"]');
      return row&&!row.querySelector('.range-recommended')&&
        row.querySelector('input[type=range]').value==='155'&&document.querySelector('[data-look-field="userAvatar"] input[type=range]').value==='77.35';
    }).catch(()=>false));
    report.reopened=true;
    report.sliders=await evaluate(pane,()=>{
      const result=[];
      for(const tab of ['text','people','layout','status']){
        document.getElementById('look-tab-'+tab).click();
        for(const slider of document.querySelectorAll('#look-fields input[type=range]')){
          const row=slider.closest('label'),id=row.dataset.lookField,prior=slider.value;
          if(row.querySelector('button')||document.getElementById('look-stage').closest('details'))throw Error('Retired control '+id);
          slider.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));
          const min=Number(slider.value);
          slider.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
          const fine=Number(slider.value);
          if(fine!==Number((min+.01).toFixed(2)))throw Error('Custom step lost '+id);
          slider.value=prior;slider.dispatchEvent(new Event('input',{bubbles:true}));
          result.push({tab,id,min,fine});
        }
      }
      document.getElementById('look-tab-people').click();
      return result;
    });
    if(report.sliders.length!==24)throw Error('Incomplete custom controls: '+report.sliders.length);
    await captureAppearance('appearance-reopened.png');
    report.typography=await evaluate(pane,async()=>{
      const choose=(field,value)=>{
        const select=document.querySelector('[data-look-field="'+field+'"] select');
        select.value=value;
        select.dispatchEvent(new Event('change',{bubbles:true}));
      };
      const style=node=>{
        const s=getComputedStyle(node);
        return {font:s.fontFamily,shadow:s.textShadow,weight:s.fontWeight,stroke:s.webkitTextStrokeWidth,indent:s.textIndent,line:s.lineHeight};
      };
      document.querySelector('#look-tab-text').click();
      choose('font_latin','sora');choose('font_cjk','noto_serif');
      await document.fonts.ready;
      const paragraph=document.querySelector('#look-stage .eyra .chat-text p');
      const body=style(paragraph);
      document.querySelector('#look-tab-status').click();
      choose('status_font_latin','inter');choose('status_font_cjk','noto_sans');
      const shadow=document.querySelector('[data-look-field="status_shadow_blur"] input[type=range]');
      shadow.value=4;shadow.dispatchEvent(new Event('input',{bubbles:true}));
      await document.fonts.ready;
      const status=style(document.querySelector('#look-status-example'));
      if(!/sora/i.test(body.font)||!/noto serif/i.test(body.font)||!body.shadow.includes('22.5px')||body.weight!=='537.25'||body.stroke!=='5.5px'||parseFloat(body.indent)<=0||
         !/inter/i.test(status.font)||!/noto sans/i.test(status.font)||status.shadow==='none')throw Error('字体、阴影或段落缩进未应用 '+JSON.stringify({body,status}));
      return {body,status};
    });
    await evaluate(pane,()=>window.aieyraExtension.detach());
    const shell=extensions.window('settings').host;
    await waitFor('detached titlebar',()=>evaluate(shell.webContents,()=>!!document.querySelector('#module-bell')?.onclick).catch(()=>false));
    await evaluate(pane,()=>{document.querySelector('#prompts-tab').click();document.querySelector('#task-tab').click();});
    await waitFor('editable prompts',()=>evaluate(pane,()=>!document.querySelector('#task-prompt-editor').disabled));
    await evaluate(pane,async()=>{
      const api=window.aieyra,original=await api.builtinRole({action:'read',builtin:'eyra'});
      const prev=original.prompts.find(row=>row.id==='work');
      const result=await api.builtinRole({action:'save',builtin:'eyra',prompt_directory:original.prompt_directory,prompts:[{id:'work',text:prev.text+' 并发编辑',version:prev.version}]});
      if(!result.ok)throw Error(result.error);
      const input=document.querySelector('#task-prompt-editor');input.focus();input.value='保留在编辑器中的草稿';input.dispatchEvent(new Event('input'));document.querySelector('#save-task-prompt').click();
    });
    const {BrowserWindow}=require('electron');
    const popup=await waitFor('native notice below detached bell',async()=>{
      const popup=BrowserWindow.getAllWindows().find(w=>w.getParentWindow()===shell&&w.webContents.getURL().endsWith('/surface-menu.html')&&w.isVisible()&&w.getOpacity()>0);
      return popup&&await evaluate(popup.webContents,()=>document.querySelector('.notice-preview-text')?.textContent.includes('当前草稿已保留'))&&popup;
    });
    const owner=shell.getContentBounds(),bounds=popup.getBounds();
    report.detached={owner,bounds,popupFocused:popup.isFocused(),inside:bounds.x>=owner.x-2&&bounds.y>owner.y&&bounds.x+bounds.width<=owner.x+owner.width+2};
    fs.writeFileSync(path.join(root,'detached-preview.png'),(await popup.webContents.capturePage()).toPNG());
    if(report.detached.popupFocused||!report.detached.inside)throw Error('Incorrect native placement or focus');
    await waitFor('native notice expiry',()=>!popup.isVisible(),9000);
    report.detached.editor=await evaluate(pane,()=>({draft:document.querySelector('#task-prompt-editor').value,status:document.querySelector('#task-prompt-status').textContent,rebase:!document.querySelector('#task-prompt-rebase').disabled}));
    if(report.detached.editor.draft!=='保留在编辑器中的草稿'||report.detached.editor.status||!report.detached.editor.rebase)throw Error('Conflict recovery unavailable');
    await evaluate(shell.webContents,()=>document.querySelector('#module-bell').click());
    await waitFor('detached notice history',()=>evaluate(popup.webContents,()=>[...document.querySelectorAll('.notice-list article')].some(n=>n.textContent.includes('当前草稿已保留'))));
    report.detached.history=true;
    const migrated=process.env.AIEYRA_DEMO_APPEARANCE_SAMPLE;
    if(migrated){
      const settings=JSON.parse(fs.readFileSync(migrated,'utf8'));
      const look=await evaluate(pane,async settings=>{
        const previous=await window.aieyra.appearance({action:'os_appearance_read'});
        const result=await window.aieyra.appearance({action:'os_appearance_update',expected_version:previous.version,patch:{layout_theme:settings.layout_theme}});
        return {ok:result.ok,id:result.settings?.layout_theme?.id};
      },settings);
      if(!look.ok||look.id!==settings.layout_theme.id)throw Error('旧主题载入失败');
      const expected=settings.layout_theme.definition.tokens['--ui-accent'];
      const applied=await waitFor('migrated theme applied to home',()=>evaluate(home,color=>{
        const accent=getComputedStyle(document.documentElement).getPropertyValue('--ui-accent').trim();
        return accent===color&&accent;
      },expected));
      report.migratedTheme={id:look.id,accent:applied};
      fs.writeFileSync(path.join(root,'migrated-theme.png'),(await home.capturePage(undefined,{stayAwake:true})).toPNG());
    }
    report.passed=true;
  }catch(e){report.error=e.message;report.stack=e.stack;}
  finally{fs.writeFileSync(path.join(root,'appearance-review.json'),JSON.stringify(report,null,2));await quit();}
}
module.exports={run};
