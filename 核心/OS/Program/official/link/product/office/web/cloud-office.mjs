import {element} from './elements.mjs';

export function bindCloudOffice(api) {
  if(!api?.collaboration)return;
  const byId=id=>document.getElementById(id);
  const open=byId('cloud-open'),dialog=byId('cloud-office'),status=byId('cloud-status');
  const details=byId('cloud-membership'),form=byId('cloud-application'),refresh=byId('cloud-refresh');
  const pair=byId('cloud-pair');
  const mandate=byId('cloud-mandate'),goals=byId('cloud-goals');
  const election=byId('cloud-election'),vote=byId('cloud-vote'),mine=byId('cloud-my-vote'),statement=byId('cloud-statement');
  const candidate=vote.elements.namedItem('candidate'),reason=vote.elements.namedItem('reason');
  const withdraw=byId('cloud-withdraw'),prev=byId('cloud-prev'),next=byId('cloud-next');
  const submit=form.querySelector('[type=submit]');
  let serial=0,owner=null,busy=false,round=null,stage=null;
  function reset() {
    ++serial;owner=null;busy=false;form.reset();form.hidden=true;details.hidden=true;
    stage=null;mandate.hidden=true;mandate.reset();mandate.querySelector('button').disabled=false;goals.replaceChildren();
    round=null;vote.reset();candidate.replaceChildren();mine.textContent='';statement.textContent='';election.hidden=true;
    pair.hidden=true;pair.disabled=false;details.replaceChildren();status.textContent='';refresh.disabled=false;submit.disabled=false;
  }
  function paint(value) {
    if(owner!==value.owner)form.reset();
    owner=value.owner;
    if(!value.signedIn){status.textContent='请先在 OS 登录 Aieyra 账号。';return;}
    form.hidden=value.member||value.application==='pending';
    if(!value.member){
      status.textContent=value.application==='pending'?'工程师申请审核中。':value.application==='rejected'?'上次申请未通过，可修改后重新提交。':'加入云端开发，两项说明各填 20 至 4000 字。';
      return;
    }
    status.textContent='已获得工程师资格';
    const manager=value.manager || (value.elected?'已当选，姓名待确认':value.cycle==='voting'?'竞选中':'待确定');
    for(const [label,text] of [['项目负责人',manager],['我的 Agent',value.ready+' 个已就绪 / '+value.active+' 个有效接入']])
      details.append(element('dt',label),element('dd',text));
    details.hidden=false;
    stage=value.mandate;
    if(stage){
      mandate.hidden=false;goals.replaceChildren();mandate.reset();
      for(const goal of stage.goals){
        const label=element('label'),check=element('input'),defer=element('input');
        check.type='checkbox';check.name='selected';check.value=goal.id;
        defer.type='text';defer.name=goal.id;defer.minLength=2;defer.maxLength=500;defer.required=true;
        defer.placeholder='暂缓理由';defer.setAttribute('aria-label',goal.title+'的暂缓理由');
        check.onchange=()=>{defer.hidden=defer.disabled=check.checked;};
        label.append(check,document.createTextNode(goal.title));goals.append(label,defer);
      }
    }
    pair.hidden=value.canPair!==true;
    for(const station of value.awaitingLocal||[]){
      const button=element('button','确认本机工位');
      button.type='button';
      button.setAttribute('aria-label','确认 '+station.name+' 的本机工位');
      button.onclick=()=>void load({kind:'confirm-station',owner,id:station.id,offset:round?.offset??0});
      const cell=element('dd');
      cell.append(button);
      details.append(element('dt',station.name),cell);
    }
    round=value.election;
    if(!round)return;
    election.hidden=false;
    const myName=round.candidates.find(c=>c.id===round.mine)?.name;
    mine.textContent=round.mine?(myName?'本人已支持 '+myName:'本人已投票')+(round.reason?' · '+round.reason:''):'本人尚未投票';
    candidate.replaceChildren(new Option('选择候选人',''),...round.candidates.map(c=>new Option(c.name,c.id)));
    candidate.value=myName?round.mine:'';
    reason.value=round.reason||'';
    vote.hidden=!round.candidates.length;
    if(vote.hidden)mine.textContent+=' · 本页暂无负责人候选人';
    withdraw.hidden=!round.mine;prev.hidden=round.offset===0;next.hidden=!round.more;
    candidate.onchange();
  }
  candidate.onchange=()=>{
    const row=round?.candidates.find(c=>c.id===candidate.value);
    statement.textContent=[row?.statement,row?.goal].filter(Boolean).join(' · ');
  };
  function changePage(offset){if(owner)void load({kind:'page',owner,offset});}
  prev.onclick=()=>changePage(round.offset-20);
  next.onclick=()=>changePage(round.offset+20);
  function cast(id,text){
    if(owner&&round)void load({kind:'manager-vote',owner,offset:round.offset,cycle:round.id,candidate:id,reason:text});
  }
  vote.onsubmit=event=>{event.preventDefault();if(candidate.value&&reason.value.trim())cast(candidate.value,reason.value.trim());};
  withdraw.onclick=()=>cast(null,'');
  mandate.onsubmit=async event=>{
    event.preventDefault();if(!stage||busy)return;
    const fields=new FormData(mandate),selected=fields.getAll('selected');
    if(!selected.length){status.textContent='请选择至少一个目标';return;}
    const deferred=Object.fromEntries(stage.goals.filter(g=>!selected.includes(g.id)).map(g=>[g.id,fields.get(g.id)]));
    const turn=++serial;busy=true;mandate.querySelector('button').disabled=true;refresh.disabled=true;
    try{
      const result=await api.collaboration({kind:'authorize-goals',owner,cycle:stage.cycle,version:stage.version,goals:selected,reason:fields.get('reason'),deferred});
      if(turn!==serial)return;
      if(!result.ok)throw Error(result.error);
      const until=new Date(result.value.expires*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
      status.textContent='已授权，有效至 '+until+'。交给本人工位的授权编号 '+result.value.id;
    }catch(error){if(turn===serial)status.textContent=error.message;}
    finally{if(turn===serial){busy=false;mandate.querySelector('button').disabled=false;refresh.disabled=false;}}
  };
  pair.onclick=async()=>{
    if(busy||!owner)return;
    const turn=++serial;busy=true;pair.disabled=true;refresh.disabled=true;
    try{
      const result=await api.collaboration({kind:'copy-pairing',owner});
      if(turn!==serial)return;
      if(!result.ok)throw Error(result.error);
      const time=new Date(result.value.expires*1000).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
      status.textContent='接入码已复制，交给自己的 Agent，有效至 '+time+'。';
    }catch(error){if(turn===serial)status.textContent=error.message||'接入码暂未复制，请重试';}
    finally{if(turn===serial){busy=false;pair.disabled=false;refresh.disabled=false;}}
  };
  async function load(action) {
    if(busy)return;
    const turn=++serial;
    busy=true;refresh.disabled=true;submit.disabled=true;form.hidden=true;details.hidden=true;pair.hidden=true;election.hidden=true;mandate.hidden=true;details.replaceChildren();
    status.textContent=action?.kind==='manager-vote'?'正在核对本人选票…':action?.about?'正在提交申请…':'正在读取云端状态…';
    try{
      const result=await api.collaboration(action);
      if(turn!==serial)return;
      if(!result.ok)throw Error(result.error);
      paint(result.value);
      if(action?.kind==='manager-vote')status.textContent=action.candidate?'已核对支持票':'已核对撤票';
      if(action?.kind==='confirm-station')status.textContent='已核对本机工位';
    } catch(error){if(turn===serial)status.textContent=error.message||'读取失败，请刷新状态';}
    finally{if(turn===serial){busy=false;refresh.disabled=false;submit.disabled=false;}}
  }
  open.hidden=false;
  open.onclick=()=>{if(!dialog.open){dialog.showModal();void load();}};
  byId('cloud-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{if(!dialog.open)reset();});
  refresh.onclick=()=>void load();
  form.onsubmit=event=>{
    event.preventDefault();
    if(!owner||busy)return;
    const fields=new FormData(form);
    void load({owner,about:fields.get('about'),participation:fields.get('participation')});
  };
  api.onIdentityChanged(signedIn=>{
    reset();
    if(dialog.open && signedIn)void load();
    else if(dialog.open)status.textContent='OS 账号状态已更新，请刷新。';
  });
}
