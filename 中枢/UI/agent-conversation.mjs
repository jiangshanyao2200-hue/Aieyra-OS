// AI-CHAIN: workspace.artist -> lib.domain | A reusable in-canvas conversation shares its owner's camera.
// Callers supply live identity, transcript and actions. They own the draft,
// IME state and request lifecycle. No DOM is copied or moved into a portal.
export function createAgentConversation(doc,{
  label,inputLabel,maxLength,identity,transcript,headerActions=[],composeExtras=[],actions=[],
  greeting,onCollapse,headerless=false,collapseLabel='收起对话'
}){
  const make=(tag,name)=>{
    const node=doc.createElement(tag);
    node.className='agent-conversation'+(name?'-'+name:'');
    return node;
  };
  const root=make('section'),head=make('header','head'),body=make('div','body');
  const welcome=make('div','welcome'),title=doc.createElement('strong');
  const composer=make('div','composer'),input=make('textarea','input'),row=make('div','actions');
  const collapse=make('button','collapse');
  root.setAttribute('aria-label',label);
  collapse.type='button';
  collapse.setAttribute('aria-label',collapseLabel);
  collapse.title=collapseLabel;
  collapse.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4v12m11-11-5 5 5 5"/></svg>';
  collapse.addEventListener('click',onCollapse);
  if(!headerless)head.append(identity,...headerActions,collapse);
  title.textContent=greeting;
  welcome.append(title);
  body.append(transcript,welcome);
  input.rows=1;
  input.setAttribute('aria-label',inputLabel);
  if(Number.isSafeInteger(maxLength)&&maxLength>0)input.maxLength=maxLength;
  row.append(...actions);
  composer.append(...composeExtras,input,row);
  composer.addEventListener('click',event=>{
    if(event.target===composer||event.target===row)input.focus({preventScroll:true});
  });
  if(!headerless)root.append(head);
  root.append(body,composer);
  return {root,head,body,collapse,welcome,composer,input,row};
}
