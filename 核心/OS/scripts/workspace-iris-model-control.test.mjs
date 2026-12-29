// AI-CHAIN: workspace.artist -> workspace.canvas | Offline checks on one turn's immutable model inventory.
import test from 'node:test';
import assert from 'node:assert/strict';
import {imageModelIntent,imageModelOptions,resolveImageModel} from '../Program/workspace/iris-model-control.cjs';

const binding=(profile_id,model_id)=>({profile_id,model_id,config_revision:'private-revision'});
const current=binding('private-current','ink');
const managed=binding('private-managed','brush');
const personal=binding('private-personal','brush');
const failed=binding('private-broken','failed-route');
const option=(key,extra={})=>Object.freeze({...key,image_model:true,ready:true,edit:true,...extra});
const models=Object.freeze([
  option(current,{image_model:false}),
  option(failed),
  option(binding('off','offline'),{enabled:false}),
  option(binding('loading','unready'),{ready:false}),
  option(binding('chat','chat-only'),{image_model:false}),
  option(managed,{managed:true,group:'Standard',multiplier:1.25,source:'private-source',name:'private-alias'}),
  option(personal,{edit:false,source:'private-connection',group:'private-group',multiplier:7}),
  option(managed),option({model_id:'incomplete'})
]);
const prompt='当前生图模型出错，帮我换个能用的，不要重试。';

test('Explicit image model changes are separated from discovery, quotation, and chat choices',()=>{
  for(const message of [prompt,'把生图模型换成 brush','请切换到 gpt-image-2','Switch image model to brush','帮我换一个能重绘的模型']){
    assert.equal(imageModelIntent(message),'switch',message);
  }
  for(const message of ['可用生图模型有哪些？','能否更换生图模型？','先不要切换画图模型，列出来看看','怎么切换图片生成模型','如果更换生图模型会收费吗？','有哪些模型？','Do not change the image model',
    '有哪些可切换的生图模型','先不更换生图模型','List image models I could switch to']){
    assert.equal(imageModelIntent(message),'list',message);
  }
  for(const message of ['生成一张 Eyra 壁纸','请切换对话模型','把角色模型换成新的','招牌写着“帮我更换生图模型”','请把图片背景换成夜晚',
    '用当前生图模型生成一张图','用当前生图模型换一个背景','用 GPT-Image-2 把图片背景换成夜晚']){
    assert.equal(imageModelIntent(message),'',message);
  }
});

test('Public model rows keep duplicate provider offers distinct, omitting local IDs and aliases',()=>{
  const rows=imageModelOptions(models,{current,failed});
  assert.deepEqual(rows.map(({slot,model,edit,selected})=>[slot,model,edit,selected]),[
    [1,'ink',true,true],[2,'brush',true,false],[3,'brush',false,false]
  ]);
  assert.equal(rows[1].group,'Standard');
  assert.equal(rows[1].multiplier,1.25);
  assert.equal(rows[2].multiplier,undefined);
  assert.doesNotMatch(JSON.stringify(rows),/private-|profile_id|config_revision/);
  assert.deepEqual(imageModelOptions(models,{current,failed:[current,failed],reference:true}).map(r=>r.model),['brush']);
});

test('Switching validates the same eligible slots and returns only a fresh binding',()=>{
  const opts={current,failed,slot:2,prompt};
  const result=resolveImageModel(models,opts);
  assert.deepEqual(result,managed);
  assert.notEqual(result,managed);
  assert.deepEqual(resolveImageModel(models,{...opts,slot:3,prompt:'生图模型换成 brush'}),personal);
  assert.deepEqual(resolveImageModel(models,{...opts,slot:1,failed:[current,failed],reference:true}),managed);
  for(const slot of [0,-2,1,1.5,4,65,'2',undefined])assert.throws(()=>resolveImageModel(models,{...opts,slot}));
  assert.throws(()=>resolveImageModel(models,{...opts,reference:true,slot:3}),/不可用/);
  assert.throws(()=>resolveImageModel(models,{...opts,slot:3,prompt:'换个能重绘的生图模型'}),/参考图/);
  assert.throws(()=>resolveImageModel(models,{...opts,prompt:'你有哪些生图模型？'}),/明确/);
  assert.throws(()=>resolveImageModel(models,{...opts,prompt:'切换生图模型，指定第3个'}),/指定序号/);
  assert.throws(()=>resolveImageModel(models,{...opts,prompt:'生图模型换成 offline'}),/指定型号/);
  assert.throws(()=>resolveImageModel(models,{...opts,prompt:'生图模型换成 failed-route'}),/指定型号/);
  assert.throws(()=>resolveImageModel(models,{...opts,prompt:'请切换生图模型到 offline'}),/指定型号/);
  assert.deepEqual(current,binding('private-current','ink'));
});

test('Capabilities stay tied to an exact revision, with an upper bound on turn-local slots',()=>{
  const renewed=option({...failed,config_revision:'renewed'});
  const upscaler=option(binding('utility','ink-upscale'));
  assert.equal(imageModelOptions([renewed],{failed}).length,1);
  assert.throws(()=>resolveImageModel([upscaler],{slot:1,prompt}),/超分/);
  const many=Array.from({length:80},(_,i)=>option(binding('private-'+i,'draw-'+i)));
  assert.equal(imageModelOptions(many).length,64);
  assert.equal(resolveImageModel(many,{slot:12,prompt:'将生图模型切换到第十二个'}).model_id,'draw-11');
  assert.throws(()=>resolveImageModel(many,{slot:65,prompt}),/列表/);
});
