// AI-CHAIN: workspace.artist -> ui.halo | The canvas and the contact shortcut share a single identity. | studio | studio.entry
export const artistId='artist-default';
export const artistName='Iris';
export const artistIdentity=Object.freeze({
  role:'canvas-artist', name:artistName, avatar:new URL('./iris.png',import.meta.url).href,
  // Inherit the active Halo theme like every other built-in contact.
  ring:'pulse'
});

// 0.3.2 and the first 0.3.4 builds stored the job title as the default name.
// Project-specific names remain verbatim. Neither identity nor alias is a session key.
export function artistAlias(name){
  return !name||name==='绘图专家'?artistName:name;
}
export function artistPhase(state){
  switch(state){
    case 'active':return 'tool';
    case 'stopping':return 'waiting';
    case 'warn':return 'error';
    default:return 'idle';
  }
}
