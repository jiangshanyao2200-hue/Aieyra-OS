import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cityIndex} from './city-index.mjs';
import {consensusMatches} from './knowledge-links.mjs';
import {recentId,recentPath,reviewedTopics,connectKnowledge,boardTopics,selectTopic} from './knowledge-context.mjs';

const text=fs.readFileSync(new URL('知识库/'+recentPath,import.meta.url),'utf8');
const file='中枢/AIDEBUG/知识库/'+recentPath;
const make=()=>({id:recentId,label:'近期需求与开发共识',kind:'kb-doc',docPath:recentPath});
const source='中枢/AIDEBUG/growth.mjs',id='code:'+source;
test('18 项现行决定均有原节、复核和实际落点，工具与人使用同一标题',()=>{
 const topics=reviewedTopics(text);
 assert.equal(topics.length,18);
 assert.deepEqual(topics.map(t=>t.title),[...text.matchAll(/^## (.+)$/gm)].map(m=>m[1]));
 for(const topic of topics){
  assert.ok(topic.source.includes('《')&&topic.summary&&topic.check&&topic.targets.length);
  for(const ref of topic.targets)if(ref.startsWith('code:'))assert.ok(fs.existsSync(new URL('../../'+ref.slice(5),import.meta.url)),ref);
 }
 const docs=[{file:'知识库/旧计划.md',text:'## 生长动画\n循环蔓延'},{file,text}];
 for(const [q,i] of [['生长动画',0],['Link 连线',2],['收件箱',3],['缩放性能',8],['群聊',12]]){
  assert.equal(selectTopic(topics,q)?.title,topics[i].title,q);
  assert.equal(consensusMatches(docs,q)[0]?.title,topics[i].title,q);
 }
 assert.equal(selectTopic(topics,'不会存在的任务'),null);
});
test('只关联实际入图的文档、源码路径和节点，不制造依赖、工作或检查',()=>{
 const book=make(),growth={id:'hub.growth',label:'生长'},other=make();
 const index=cityIndex(null,[book,growth,{id,label:'growth.mjs',path:source}]);
 assert.equal(index.find('生长动画').length,0);
 connectKnowledge(index,text);
 assert.deepEqual(new Set(index.find('生长动画').map(r=>r.id)),new Set([recentId,growth.id,id]));
 assert.equal(index.find('生长动画')[0].id,recentId);
 assert.equal(index.find('growth.mjs')[0].id,id);
 assert.equal(index.related(id).length,1);
 assert.equal(index.incoming.size+index.outgoing.size,0);
 assert.equal(boardTopics(new Map([[recentId,book]]),growth.id).length,2);
 assert.equal(boardTopics(new Map([[recentId,other]]),growth.id).length,0);
 const replaced=cityIndex(null,[other,growth,{id,label:'growth.mjs',path:'different/growth.mjs'}]);
 connectKnowledge(replaced,text);
 assert.equal(replaced.related(id).length,0);
 assert.equal(replaced.find('生长动画').length,2);
 connectKnowledge(replaced,'');
 assert.equal(replaced.find('生长动画').length,0);
 assert.equal(replaced.related('hub.growth').length,0);
});
test('缺失、重名和候选原话不可生成关联',()=>{
 assert.deepEqual(reviewedTopics(text+'\n'+text),[]);
 assert.deepEqual(reviewedTopics('## M08 生长连线只表达真实工作\n> 任务'),[]);
 assert.deepEqual(connectKnowledge(cityIndex(null,[]),text),[]);
 const first=reviewedTopics(text)[0];
 assert.equal(reviewedTopics(text.replace(first.title,'M08 未登记')).length,17);
});
