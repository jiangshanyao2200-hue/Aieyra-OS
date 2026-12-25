// AI-CHAIN: workspace.artist -> ui.halo | Identity, status and live work share Eyra's folded chat structure.
import {createRoleRing} from '../../../../../中枢/UI/role-identity.mjs';

// The host owns placement, motion and visibility. Keep a single ring when the
// owner moves from a compact representation into a conversation.
export function createFoldedIdentity(doc,identity,{containerClass='chat-layer-mini',liveRing=false}={}){
  const make=(tag,cls)=>{const node=doc.createElement(tag);node.className=cls;return node;};
  const mini=make('div',containerClass),avatar=make('button','chat-layer-avatar');
  const details=make('div','chat-layer-details'),summary=make('div','chat-layer-summary');
  const name=make('span','chat-layer-name'),status=make('span','chat-layer-status');
  const live=make('div','chat-layer-live chat-text');
  avatar.type='button';avatar.setAttribute('aria-label','展开对话');
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const ring=createRoleRing(identity,liveRing?{doc,live:true}:{doc});
  avatar.append(ring);name.textContent=identity.name;
  summary.classList.add('chat-name');status.classList.add('chat-work-status');
  summary.append(name,status);details.append(summary,live);mini.append(avatar,details);
  return {mini,avatar,ring,details,summary,name,status,live};
}
