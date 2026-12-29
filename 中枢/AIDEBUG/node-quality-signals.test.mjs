import test from 'node:test';
import assert from 'node:assert/strict';
import {assessQuality,signalSummary} from './node-quality.mjs';
import {measurementSnapshot} from './situation.mjs';

const time=1000000,node='os.home',network={nodes:[{id:node,checkIds:['entry']},{id:'hub.map'}]};
const normal={node,kind:'frame',status:'steady',at:time-1,accepted:12,last:17,ceiling:18,
 label:'交互帧间隔 P95',unit:'ms',recent:[9,10,11,12,14,15,16,17]};
const assess=(signals,state='pass')=>assessQuality(network,[{id:'entry',state,risk:'high'}],{signals,time}).nodes[node];

test('the live summary and the quality queue only project complete, consistent normal samples',()=>{
 const read=row=>measurementSnapshot({enabled:true,rows:[row]},time);
 const valid=read(normal);
 assert.equal(valid.summary.rising,1);
 assert.equal(assess(valid.current).trend.points,1);
 const sparse=normal.recent.slice();
 delete sparse[0];
 for(const [name,change] of Object.entries({
  learning:{accepted:1},missing:{accepted:null},hole:{recent:sparse},short:{recent:normal.recent.slice(1)},
  wrongEnd:{last:17.5},invalid:{recent:[NaN,...normal.recent.slice(1)]},busy:{kind:'busy'}
 })){
  const {summary,current}=read({...normal,...change});
  assert.equal(summary.rising,0,name);
  const result=assess(current);
  assert.equal(result.trend,null,name);
  assert.equal(result.priority,0,name);
  assert.equal(result.score,100,name);
 }
});

test('one current reading per node and metric drives both pairs and trends',()=>{
 const other={...normal,node:'hub.map',at:time,status:'alert'};
 const spike={...normal,status:'alert'};
 const recovered={...normal,at:time,recent:[]};
 const summarize=rows=>signalSummary(network,rows,time);
 assert.equal(summarize([normal,normal]).trends.length,1);
 assert.equal(summarize([normal,{...normal,kind:'input'}]).trends.length,2);
 assert.equal(summarize([other,spike,spike]).pairs.length,1);
 for(const old of [normal,spike])for(const rows of [[old,recovered,other],[other,recovered,old]]){
  assert.equal(summarize(rows).trends.length,0);
  assert.equal(summarize(rows).pairs.length,0);
  assert.equal(assess(rows).priority,0);
 }
});

test('same-time readings agree with the live view regardless of arrival order',()=>{
 const watch={...normal,status:'watch',last:42,recent:[]};
 for(const rows of [[normal,watch],[watch,normal]]){
  const live=measurementSnapshot({enabled:true,rows},time);
  assert.equal(live.summary.watches,1);
  assert.equal(assess(rows).signals,1);
  assert.equal(assess(rows).trend,null);
  assert.equal(signalSummary(network,rows,time).trends.length,0);
 }
});

test('expired and future signals cannot count, and a fresh alert never overrules an actual failure',()=>{
 const alert={node,at:time,kind:'frame',status:'alert',label:'帧 P95'};
 for(const at of [time-900000,time+1]){
  assert.equal(assess([{...alert,at}]).priority,0);
  assert.equal(signalSummary(network,[{...normal,at}],time).trends.length,0);
 }
 const active={...alert,at:time-899999};
 assert.equal(assess([active,active]).priority,3);
 assert.equal(assess([active,active]).signals,1);
 assert.equal(assess([normal],'unknown').priority,2);
 const failed=assess([alert],'fail');
 assert.equal(failed.priority,5);
 assert.equal(failed.next,'entry');
 assert.equal(failed.score,0);
});
