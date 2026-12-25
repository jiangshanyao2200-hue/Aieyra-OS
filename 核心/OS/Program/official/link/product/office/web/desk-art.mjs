import {deviceKind} from './station-status.mjs';
function seatHash(id) {
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h;
}
const palette = ['#18222c','#305969','#58c1a5','#acd77d','#f3d493','#d78770','#f1aebb','#e0eced','#788bc3','#a188c9'];
export function appearanceOf(seat) {
  const avatar=seat.pixel_avatar;
  if (!avatar) return {};
  const style=avatar.appearance || {drawing:avatar.pixels};
  if ((seat.fixed || seat.role==='core' || seat.role==='leader') &&
      !(style.leader && avatar.leader_binding===seat.station_binding?.version)) return {};
  return style;
}
export function pixelImage(rows, colors=palette) {
  if (!Array.isArray(rows) || !rows.length || rows.length>64 || !Array.isArray(colors) || colors.length!==10 ||
      !colors.every(c=>typeof c==='string' && /^#[0-9a-f]{6}$/i.test(c)) ||
      !rows.every(row=>typeof row==='string' && row.length===rows[0].length && /^[.0-9]{1,64}$/.test(row))) return '';
  const paths=colors.map(()=>[]);
  rows.forEach((row,y)=>Array.from(row).forEach((v,x)=>{if(v!=='.')paths[Number(v)].push('M'+x+' '+y+'h1v1h-1z');}));
  return '<svg viewBox="0 0 '+rows[0].length+' '+rows.length+'" aria-hidden="true" shape-rendering="crispEdges">'+
    paths.map((p,i)=>p.length?'<path fill="'+colors[i]+'" d="'+p.join('')+'"/>':'').join('')+'</svg>';
}

// An Agent supplies geometry, never markup. The service applies the same
// bounds before saving. Recheck at the rendering boundary for imported offices.
const hex = /^#[0-9a-f]{6}$/i;
const commands = {M:2,L:2,Q:4,C:6,Z:0};
export function validPath(d) {
  if(typeof d!=='string' || d.length>512 || !/^[MLQCZ0-9. ]+$/.test(d))return false;
  const tokens=d.match(/[MLQCZ]|[0-9.]+/g)||[];
  if(tokens[0]!=='M')return false;
  let segments=0,open=false;
  for(let i=0;i<tokens.length;){
    const op=tokens[i++];
    if(!Object.hasOwn(commands,op) || (op!=='M'&&!open))return false;
    if(op==='M')open=true;
    else if(op==='Z')open=false;
    else segments++;
    for(let j=0;j<commands[op];j++){
      const n=tokens[i++];
      if(!/^[0-9]{1,2}(?:\.[0-9]{1,2})?$/.test(n)||Number(n)>64)return false;
    }
  }
  return segments>0;
}
export function validSymbol(s){
  return !!s && typeof s==='object' && Object.keys(s).length===2 && typeof s.color==='string' && hex.test(s.color) &&
    Array.isArray(s.layers) && s.layers.length>0 && s.layers.length<=8 &&
    s.layers.every(layer=>layer && Object.keys(layer).length===2 && validPath(layer.d) && typeof layer.paint==='string' &&
      (['face','fold','light','line'].includes(layer.paint)||hex.test(layer.paint)));
}

// One optical grid, three translucent finishes. The art carries no base,
// frame, bitmap or status dot. Only the active part of a mark moves.
const tones={
  ice:'color-mix(in srgb,currentColor 9%,white)',
  mist:'color-mix(in srgb,currentColor 48%,white)',
  tone:'currentColor',
  shade:'color-mix(in srgb,currentColor 60%,#536684)',
  deep:'color-mix(in srgb,currentColor 27%,#263c59)'
};
const finishes={
  face:[0,0,84,96,'ice','tone','shade'],
  fold:[76,100,24,0,'mist','shade','deep'],
  light:[20,0,76,80,'ice','mist','tone']
};
function gradient(key,name){
  const [x1,y1,x2,y2,...colors]=finishes[name];
  return '<linearGradient id="'+key+'-'+name+'" x1="'+x1+'%" y1="'+y1+'%" x2="'+x2+'%" y2="'+y2+'%">'+
    colors.map((tone,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+tones[tone]+'"/>').join('')+'</linearGradient>';
}
const blade=(d,paint='face',extra='')=>'<path d="'+d+'" fill="url(#'+paint+')" '+extra+'/>';
const glint=(d,alpha=.76,width=.75)=>'<path d="'+d+'" fill="none" stroke="white" stroke-opacity="'+alpha+'" stroke-width="'+width+'"/>';
const sweep=d=>'<path class="sweep" d="'+d+'" fill="none" stroke="#fff" stroke-width="1.65" pathLength="100"/>';
function render(id,shape,art,group=false,color=''){
  const key=(group?'group-':'desk-')+seatHash(id);
  const paints=new Set();
  const body=art.replace(/url\(#(\w+)\)/g,(_,name)=>{
    paints.add(name);return 'url(#'+key+'-'+name+')';
  });
  const defs=Array.from(paints,name=>gradient(key,name)).join('');
  return '<svg class="'+(group?'group-art':'studio')+'" viewBox="-20 -8 104 80" aria-hidden="true"'+
    ' data-mark="'+shape+'" fill="none" stroke-linecap="round" stroke-linejoin="round"'+
    (color?' style="color:'+color+'"':'')+'><defs>'+defs+'</defs>'+body+'</svg>';
}

function member(name,body){
  return '<g class="portrait face-'+name+'">'+body+'</g>';
}

// A folded glider, with the underside just visible along the spine.
function glider(){
  const edge='M7 27.5 56 7 37.5 56';
  return '<g class="glider">'+
    blade('M20 34 56 7 28 42 21 51Z','fold')+
    blade('M8 25.5 54 5.7Q60 3.4 56.6 8.6L25.6 35.9 7.6 30.4Q2.5 28.9 8 25.5Z','light')+
    blade('M56 6Q60 4.5 58 10L40 56Q38 61 35 56L25.6 35.9Z')+
    glint('M8 27 55 6.7M26 36 56.5 7.3 38.5 56')+sweep(edge)+'</g>';
}
// Two continuous bands change depth only at their crossing.
function weave(){
  const path='M19 33 30 22C39 13 44 9 51 12C62 16 62 31 53 39L40 51';
  const half='<path d="'+path+'" transform="translate(0 1)" stroke="url(#fold)" stroke-width="10"/>'+
    '<path d="'+path+'" stroke="url(#face)" stroke-width="8.5"/>'+
    glint('M16.5 30 28 19C38 9 45 5 53 9',.7)+sweep(path);
  return '<g class="weave">'+half+'</g><g transform="rotate(180 32 32)"><g class="weave second">'+half+'</g></g>';
}
// Eyra and Vera share the silhouette of the Aieyra monogram.
function summit(){
  return member('core',blade('M4 52 27 10Q31 3 35 10L39 17 19 53Q18 55 15 55H6Q2 55 4 52Z','light')+
    blade('M4 52 29 29 19 53Q18 55 15 55H6Q2 55 4 52Z')+
    glint('M4.5 52 28 10Q31 5 34 10')+sweep('M4 53 29 9Q31 6 34 10L38 17'))+
    member('workstation',blade('M41 20 60 52Q62 55 58 55H47Q45 55 43 53L32 36Z','face')+
    blade('M32 36 59 53Q61 55 58 55H47Q45 55 43 53Z','fold')+
    glint('M33 36 41 21 59 52')+sweep('M33 36 41 21 59 53'));
}
// The two bent strokes of a code bracket each belong to one member.
function brackets(){
  const half=blade('M25 9Q27 7 29 10L30 19 16 34 5 35Q1 31 5 28Z','light')+
    blade('M5 28Q3 32 10 32H17L30 46 27 54Q26 57 23 54L4 35Q1 32 5 28Z','face')+
    blade('M5 35 16 32 30 46 27 54Z','fold','opacity=".57"')+
    glint('M5 29 25 9M6 32H16L29 46')+sweep('M26 9 5 30Q3 32 6 35L25 54');
  return member('executor',half)+member('workspace','<g transform="rotate(180 32 32)">'+half+'</g>');
}
function flare(){
  const petal=blade('M32 2C34 21 43 29 62 32L39 32Q33 31 32 25Z','light')+
    blade('M32 2V25Q32 30 29 31C25 27 27 19 32 2Z','face','opacity=".9"')+
    glint('M32 3C34 21 44 29 61 32',.65);
  const face=blade('M32 2Q35 29 62 32Q35 35 32 62Q29 35 2 32Q29 29 32 2Z','fold');
  return '<g class="flare">'+face+[0,90,180,270].map(rot=>'<g transform="rotate('+rot+' 32 32)">'+petal+'</g>').join('')+
    '<path d="M32 20Q33 31 44 32Q33 33 32 44Q31 33 20 32Q31 31 32 20Z" fill="#fff"/></g>';
}
function iris(){
  const petal=blade('M10.6 15.4A27 27 0 0 1 31.6 5L35.5 21.7 25.5 23Z','face')+
    blade('M10.6 15.4 25.5 23 35.5 21.7 31.6 5Z','fold','opacity=".5"')+
    glint('M11.8 14.6A27 27 0 0 1 31.5 5',.86);
  return '<g class="iris">'+Array.from({length:6},(_,i)=>'<g transform="rotate('+i*60+' 32 32)">'+petal+'</g>').join('')+'</g>';
}
// External stations keep distinct silhouettes for the different hosts.
// A faceted paintbrush and a stroke use the office's shared glass finishes.
function brush(){
  const spine='M22 31Q35 15 53 5Q64 1 58 13Q47 29 33 41';
  return blade('M4 55Q11 53 12 44Q13 34 22 34L31 43Q31 53 21 56Q12 59 4 55Z')+
    blade('M4 55Q18 54 24 40L31 43Q30 54 20 56Q12 58 4 55Z','fold')+
    blade(spine+'Z','light')+
    blade('M28 36 58 6Q62 7 58 13Q47 29 33 41Z')+
    blade('M21 32 25 27 37 38 32 42Z','fold')+
    blade('M32 56Q42 48 60 53Q54 53 49 56Q42 60 32 56Z','light')+
    glint('M13 45Q15 37 21 36M25 27 36 37M29 25 52 7')+sweep(spine);
}

function layers(n=3){
  const facet='M6 30 29 18Q32 16.5 35 18L58 30Q61 32 58 34L35 46Q32 47.5 29 46L6 34Q3 32 6 30Z';
  return Array.from({length:n},(_,i)=>'<g transform="translate(0 '+((n-1)/2-i)*12+')">'+
    blade(facet,['fold','face','light'][i])+
    glint('M6 31 30 18Q32 17 35 18L58 31',.64)+
    (i===n-1?sweep('M5 31 30 18Q32 17 35 18L58 31'):'')+'</g>').join('');
}
function tile(){
  const sheet='M12 20 39 7Q44 5 44 10V40Q44 43 41 45L14 58Q9 60 9 55V25Q9 22 12 20Z';
  return '<g transform="translate(10 0)">'+blade(sheet,'fold')+'</g>'+
    blade(sheet)+glint('M10 53V25Q10 22 13 21L40 8')+sweep('M10 53V25Q10 22 13 21L40 8');
}
function command(){
  const ribbon='M8 12Q8 7 13 10L38 28Q43 32 38 36L13 54Q8 57 8 52V44L25 32 8 20Z';
  return blade(ribbon)+blade('M8 12Q8 7 13 10L38 28Q43 32 38 36L25 32 8 20Z','light')+
    glint('M9 11 39 32 10 53')+blade('M34 46H54Q58 46 58 50T54 54H34Q30 54 30 50T34 46Z','light')+sweep('M9 11 39 32 10 53');
}
function folio(){
  return blade('M5 16Q5 11 11 11H23Q26 11 28 14L32 19H53Q59 19 59 25V47Q59 53 53 53H11Q5 53 5 47Z','fold')+
    blade('M5 32Q5 28 10 28L54 22Q59 21 59 26V48Q59 53 53 53H11Q5 53 5 47Z')+glint('M6 32Q6 29 11 28L54 22');
}
function crest(){
  return blade('M6 17 24 29 32 8 40 29 58 17 50 48Q49 52 45 52H19Q15 52 14 48Z','fold')+
    blade('M6 17 32 35 58 17 50 45 14 45Z')+
    blade('M6 17 32 35 14 45Z','light')+blade('M32 8 40 29 32 35 24 29Z','light')+
    glint('M6 17 32 35 58 17M15 45H49')+sweep('M6 17 32 35 58 17');
}
function compass(){
  return [0,90,180,270].map((rot,i)=>'<g transform="rotate('+rot+' 32 32)">'+
    blade('M32 4 43 21 32 29 21 21Z',i%2?'face':'light')+blade('M32 4V29L43 21Z','fold','opacity=".6"')+'</g>').join('')+
    sweep('M4 32 32 4 60 32 32 60Z');
}
function prism(){
  return blade('M32 4 56 17 56 45 32 59 8 45 8 17Z','fold')+
    blade('M8 17 32 4 56 17 32 31Z','light')+blade('M8 17 32 31 32 59 8 45Z')+
    blade('M32 17 44 24 44 38 32 45 20 38 20 24Z','fold')+glint('M20 24 32 31 44 24M32 31V45')+
    sweep('M8 17 32 4 56 17 56 45 32 59 8 45Z');
}
function growth(){
  return [0,1,2].map(i=>'<g transform="translate('+(6+18*i)+' '+(32-12*i)+')">'+
    blade('M0 4 7 0 15 4 8 8Z','light')+blade('M0 4 8 8V'+(26+12*i)+'L0 '+(22+12*i)+'Z')+
    blade('M8 8 15 4V'+(22+12*i)+'L8 '+(26+12*i)+'Z','fold')+'</g>').join('')+sweep('M6 36 13 32 21 36 24 24 31 20 39 24 42 12 49 8 57 12');
}
const marks={center_lab:prism,operations:growth,browser:glider,link:weave,core:summit,executor:brackets,center:flare,settings:iris,
  iris:brush,workspace:brackets,workstation:summit,principal:crest,maintainer:compass,reception:weave,archive:layers,
  pc:command,server:layers,phone:tile};
function custom(id,symbol){
  const art=symbol.layers.map(({d,paint})=>{
    if(paint==='line')return '<path d="'+d+'" stroke="currentColor" stroke-width="4"/>';
    return hex.test(paint)?'<path d="'+d+'" fill="'+paint+'"/>':blade(d,paint);
  }).join('');
  return render(id,'custom',art+sweep(symbol.layers[0].d),false,symbol.color);
}
export function deskArt(seat){
  if(Object.hasOwn(marks,seat.program))return render(seat.id,seat.program,marks[seat.program]());
  const style=appearanceOf(seat);
  if(validSymbol(style.symbol))return custom(seat.id,style.symbol);
  const drawing=pixelImage(style.drawing,style.palette);
  if(drawing)return drawing;
  const duty=style.template||seat.permanent||seat.fixed?.id;
  const shape=duty==='core'?'principal':Object.hasOwn(marks,duty)?duty:deviceKind(seat.agent,seat.name);
  return render(seat.id,shape,marks[shape]());
}
export function groupDeskArt({whole,team,id}){
  return render(id,whole?'link':team?'team':'project',whole?weave():team?compass():folio(),true);
}

// Both the local roster and Eyra Link use this exact station. Data and permissions
// stay with the owning directory and never enter the other team's layout.
export function createStationElement(doc){
 const seat=doc.createElement('article');
 seat.className='seat home-seat';seat.tabIndex=0;
 seat.setAttribute('role','button');seat.setAttribute('aria-expanded','false');
 seat.innerHTML='<span class="seat-art"><span class="seat-arrival" aria-hidden="true"></span><span class="art"></span></span>'+
  '<strong class="name"><i aria-hidden="true" hidden></i><span></span><small></small></strong>'+
  '<span class="seat-state"><span class="status-signal" aria-hidden="true"><i></i><i></i><i></i></span>'+
  '<span class="seat-state-label"></span><span class="seat-worker"></span></span>'+
  '<span class="seat-brief"></span><span class="seat-project"></span>';
 return seat;
}
