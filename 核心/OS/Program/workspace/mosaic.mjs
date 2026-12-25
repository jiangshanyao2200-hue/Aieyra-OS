// AI-CHAIN: workspace.canvas -> lib.canvas | Justified image rows, shared by live resize, placement and hit testing | studio | studio.assets
// All measurements are in canvas units. No crop, no image deformation and no
// metadata strip. A row's common height exactly fills its inner width.
export const ratioOf=v=>Number.isFinite(v?.width)&&v.width>0&&Number.isFinite(v?.height)&&v.height>0?v.width/v.height:1;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

export function containerSize(w,h){
  if(!Number.isFinite(w)||!Number.isFinite(h))throw Error('容器尺寸无效');
  // Fractional dimensions belong to the canvas. Rounding here also moved
  // the untouched edge when the user resized the other axis.
  return {width:clamp(w,218,12000),height:clamp(h,190,64000)};
}

// The frame owns its dimensions. Reflow the images inside it, and distribute
// any unavoidable spare space equally rather than changing the opposite edge.
export function containerGrid(media,preferred){
  if(!media.length)return justified(media);
  if(!preferred){
    const auto=justified(media);
    const width=Math.max(218,auto.width),height=Math.max(190,auto.height);
    if(auto.width===width&&auto.height===height)return auto;
    const dx=(width-auto.width)/2,dy=(height-auto.height)/2;
    return {...auto,width,height,tiles:auto.tiles.map(t=>({...t,x:t.x+dx,y:t.y+dy}))};
  }
  const {width,height}=containerSize(preferred.width,preferred.height);
  const inner=width-20,available=height-45;
  let best;
  for(const weight of media.length>1?[1,.75,1.34,.52,1.8]:[1]){
    const layout=justified(media,{width,height},weight);
    const k=Math.min(inner/(layout.width-20),available/(layout.height-45));
    const area=(layout.width-20)*(layout.height-45)*k*k;
    if(!best||area>best.area*1.001)best={layout,k,area};
    if(area>inner*available*.995)break;
  }
  const {layout,k}=best;
  const left=10+Math.max(0,inner-(layout.width-20)*k)/2;
  const top=35+Math.max(0,available-(layout.height-45)*k)/2;
  const tiles=layout.tiles.map(t=>({x:left+(t.x-10)*k,y:top+(t.y-35)*k,
    width:t.width*k,height:t.height*k,pictureHeight:t.height*k}));
  return {width,height,tiles,rows:layout.rows};
}

function justified(media,preferred,weight=1){
  const ratios=media.map(ratioOf),n=ratios.length,pad=10,head=35,gap=8;
  if(!n)return {width:220,height:head+pad,tiles:[],rows:0};
  const sum=ratios.reduce((a,b)=>a+b,0);
  const ideal=clamp(172/Math.sqrt(sum/n),108,216);
  const available=preferred?.width;
  const automatic=Math.min(1340,Math.max(192,Math.min(ideal*sum+(n-1)*gap,205*Math.sqrt(n*1.48))));
  let width=Number.isFinite(available)?clamp(available-2*pad,170,11980):automatic;
  if(!preferred&&n===2)width=clamp(ideal*sum+gap,205,394);
  if(!preferred&&n===1)width=clamp(194*Math.sqrt(sum),1,268);
  // Narrow portraits can make a full-width row extremely tall. Constrain
  // width by available content instead of introducing empty cells.
  width=Math.min(width,Math.max(1,sum*(preferred?Math.min(64000,Math.max(280,preferred.height||0)):340)+gap*(n-1)));
  const requested=preferred?.height-head-pad;
  const target=requested>0?clamp(Math.sqrt(width*requested/sum)*weight,50,64000):ideal;
  // Find row breaks in source order. Bound look-ahead even on large imports.
  // Comparing complete partitions avoids an oversized last orphan.
  const cost=new Float64Array(n+1),next=new Uint32Array(n),heights=new Float64Array(n);
  for(let i=n-1;i>=0;i--){
    let total=0;
    cost[i]=Infinity;
    for(let j=i;j<Math.min(n,i+64);j++){
      total+=ratios[j];
      const h=(width-(j-i)*gap)/total;
      if(h<=0)break;
      const drift=Math.log(h/target);
      const candidate=cost[j+1]+drift*drift*(j-i+1)+.028+
        (j===i&&n>1&&h>target*1.4 ? .45 : 0);
      if(candidate<cost[i]){cost[i]=candidate;next[i]=j+1;heights[i]=h;}
      if(h<target*.28)break;
    }
  }
  const tiles=[];
  let y=head,rows=0;
  for(let i=0;i<n;i=next[i]){
    const height=heights[i];
    let x=pad;
    for(let j=i;j<next[i];j++){
      const w=height*ratios[j];
      tiles.push({x,y,width:w,height,pictureHeight:height});
      x+=w+gap;
    }
    rows++;y+=height+gap;
  }
  return {width:width+2*pad,height:y-gap+pad,tiles,rows};
}
