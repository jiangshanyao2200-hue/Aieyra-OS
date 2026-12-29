// AI-CHAIN: workspace.canvas -> lib.canvas | Project saved associations onto visible frame endpoints without editing the project | studio | studio.assets
// The graph owns placement IDs. The display owns frame-to-frame lanes.
// Neither the camera nor the current DOM is a source of membership.
export const wireKey=(from,to)=>JSON.stringify([from,to]);

export function projectWires(scene){
  const nodes=new Map(),parents=new Map();
  for(const f of scene.folders)nodes.set(f.containerId,f);
  for(const p of scene.placements){
    nodes.set(p.placementId,p);
    if(p.containerId)parents.set(p.placementId,p.containerId);
  }
  const owner=id=>{
    if(!nodes.has(id))return;
    const parent=parents.get(id);
    return parent&&nodes.has(parent)?parent:id;
  };
  const lanes=new Map();
  for(const edge of scene.links||[]){
    const from=owner(edge.from),to=owner(edge.to);
    // Shelved placements retain persisted links until restored or deleted.
    if(!from||!to||from===to||parents.has(edge.from)&&parents.get(edge.from)===parents.get(edge.to))continue;
    const key=wireKey(from,to);
    let lane=lanes.get(key);
    if(!lane){
      lane={key,from,to,members:[]};
      lanes.set(key,lane);
    }
    // A pin on a picture belongs to the picture, never to the surrounding frame.
    // An explicit frame-to-frame wire has priority over inherited pins.
    const direct=from===edge.from&&to===edge.to;
    if(from===edge.from&&(direct||!lane.fromSide))lane.fromSide=edge.fromSide;
    if(to===edge.to&&(direct||!lane.toSide))lane.toSide=edge.toSide;
    lane.members.push(edge);
  }
  return {nodes,owner,lanes};
}

// The same records can move into a different group without a new links array.
// A stale menu or pointer press must never act on the replacement lane.
export function sameWires(before,scene,links){
  if(!before||!scene)return false;
  const after=projectWires(scene);
  const checked=new Set();
  for(const edge of links){
    const key=wireKey(before.owner(edge.from),before.owner(edge.to));
    if(checked.has(key))continue;
    const a=before.lanes.get(key),b=after.lanes.get(key);
    if(!a||!b||a.members.length!==b.members.length||a.members.some((v,i)=>v!==b.members[i]))return false;
    checked.add(key);
  }
  return true;
}
