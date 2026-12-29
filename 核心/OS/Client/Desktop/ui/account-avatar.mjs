// AI-CHAIN: topbar.account -> topbar.account.card | Same image and fallback in both windows. | topbar | topbar.account.state
const faces=new WeakMap();
export function paintAccountAvatar(host,name,source){
 const initial=Array.from(String(name||'').trim())[0]?.toUpperCase()||'A';
 const image=typeof source==='string'&&/^data:image\/(?:png|jpeg|webp);base64,/.test(source)?source:'';
 const last=faces.get(host);
 if(last?.image===image&&last.initial===initial)return;
 const face={initial,image};
 faces.set(host,face);
 host.textContent=initial;
 if(!image)return;
 // Keep the initial until decoding succeeds. An old account can finish late.
 const photo=host.ownerDocument.createElement('img');
 photo.alt='';photo.draggable=false;
 photo.onload=()=>{if(faces.get(host)===face)host.replaceChildren(photo);};
 photo.src=image;
}
