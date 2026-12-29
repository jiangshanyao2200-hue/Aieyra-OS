// AI-CHAIN: hub.growth -> hub.map | Account roots and owner-local workstation clusters. | center | center.growth
// Partition accounts first. A cluster of accounts can never consume some
// arbitrary prefix of the next user's stations. Keys survive directory sorting.
export function growthFamilies(rows,viewer,center,layout){
 const accounts=[],owners=new Map();
 for(const row of rows){
  if(row.link||!Number.isSafeInteger(row.id)||row.id<=0||owners.has(row.id))continue;
  const owner={id:row.id,stations:[]};
  owners.set(row.id,owner);
  if(row.id===viewer)accounts.unshift(owner);else accounts.push(owner);
 }
 for(const row of rows)if(row.link)owners.get(row.member)?.stations.push(row.id);
 // The selected account gets a dedicated arc. Its stations are distinct
 // leaves, with overflow expanded in place, even when other users group.
 const self=owners.get(viewer);
 const top=self?.stations.length>0;
 const root=layout(accounts.length,center,self?1:0);
 const make=(ids,point,points,owner=0)=>({ids,start:ids[0],point,points,owner});
 const sectors=[];
 for(const s of root){
  const families=accounts.slice(s.start,s.end);
  const ids=families.map(m=>m.id);
  const parent=make(ids,s.point,s.points);
  parent.children=[];
  sectors.push(parent);
  for(const [i,account] of families.entries()){
   const stations=account.stations;
   if(!stations.length)continue;
   const isSelf=account===self;
   const p=s.points[i];
   const roomy=isSelf&&top&&accounts.length<=4;
   if(roomy){
    // Above the centre, away from the status caption below the growth node.
    p.x=center.x;p.y=center.y-center.ry*.67;p.step=135;
    if(accounts.length===2){
     const peer=root[1].points[0];
     peer.x=center.x-center.rx;peer.y=center.y+center.ry*.09;
    }
   }
   const span=roomy?Math.min(416,center.rx*1.72):p.step*.93;
   const slots=roomy?Math.min(4,stations.length):isSelf?Math.min(3,stations.length):1;
   const angle=roomy?-Math.PI/2:Math.atan2(p.y-center.y,p.x-center.x);
   const kick=roomy?center.ry*.33:p.step*.38;
   const dx=Math.cos(angle),dy=Math.sin(angle);
   const ax=p.x,ay=p.y;
   if(!roomy){
    p.x-=kick*dx;p.y-=kick*dy;p.step*=.62;
   }
   for(let j=0;j<slots;j++){
    const group=stations.slice(j,j===slots-1?undefined:j+1);
    const step=Math.min(125,span/slots);
    const shift=(j-(slots-1)*.5)*step;
    const x=ax+dx*kick-dy*shift,y=ay+dy*kick+dx*shift;
    const point={x,y,step};
    const cols=Math.ceil(Math.sqrt(group.length)),nrows=Math.ceil(group.length/cols);
    const spacing=cols===1?step:step*.88/cols;
    const points=group.map((_,k)=>{
     const row=Math.floor(k/cols),width=Math.min(cols,group.length-row*cols);
     return {x:x+(k%cols-(width-1)*.5)*spacing,y:y+(row-(nrows-1)*.5)*spacing,step:spacing};
    });
    parent.children.push({...make(group,point,points,account.id),origin:p});
   }
  }
 }
 return sectors;
}
