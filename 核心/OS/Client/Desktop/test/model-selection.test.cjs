'use strict';
// AI-CHAIN: api.models -> desktop.ipc | A profile's label must not revoke an explicit selection on reload.
const test=require('node:test');
const assert=require('node:assert/strict');
const setup=require('../src/model-setup.cjs');
const media=require('../src/role-media.cjs');
const pool=require('../src/model-pool.cjs');
const spec=require('../src/spec.cjs');

function settings(){
 const c={id:'conn',base_url:'https://example.invalid/v1',api_key:'',api_key_history:[],request_timeout_seconds:30,enabled:true};
 const models=['chat','image','video'].map(kind=>({id:kind,kind,name:kind,connection_id:c.id,base_url:c.base_url,
  model:'a-'+kind,enabled:true,adapter:'openai',api_protocol:'responses',context_window:128000,parameters:pool.parameters(spec.defaults())}));
 return {model_pool_version:1,api_profiles:models,provider_connections:[c],matrix_profile:'chat',active_profile:'chat'};
}
test('role and session choices survive validation, activation and JSON round trip without inventing evidence',()=>{
 const s=settings();
 setup.setRoles(s,{matrix_profile:'video',matrix_alternates:['image'],subconscious_profile:'image',
  vision_profile:'image',execution_profile:'video',image_profiles:['chat'],video_profile:'image'});
 pool.validate(s,true);
 const copy=pool.synchronize(JSON.parse(JSON.stringify(s)));
 pool.validate(copy,true);
 assert.equal(copy.active_profile,'video');assert.equal(copy.matrix_profile,'video');
 assert.deepEqual(copy.matrix_alternates,['image']);assert.equal(copy.subconscious_profile,'image');
 assert.equal(copy.vision_profile,'image');assert.equal(copy.execution_profile,'video');
 assert.equal(copy.video_profile,'image');assert.deepEqual(copy.image_profiles,['chat']);
 assert.equal(pool.action(copy,'use','image').active_profile,'image');
 assert.equal(pool.action(copy,'select','image').matrix_profile,'image');
 assert(!copy.api_profiles.some(p=>p.tool_calls||p.response_verified));
});
test('Iris can bind a media profile across categories but cannot bind disabled/missing entries or run video',()=>{
 const s=settings(),role={id:'artist-default'},image={mode:'custom',profile_id:'video'};
 media.assign(s,role,media.merge(s,role,{image}));
 assert.equal(s.role_media[role.id].image.profile_id,'video');
 assert.throws(()=>media.merge(s,role,{video:image}),/仅配置图片/);
 s.api_profiles[2].enabled=false;
 assert.throws(()=>media.merge(s,role,{image}),/未启用/);
 assert.throws(()=>setup.setRoles(s,{matrix_profile:'video'}));
 assert.throws(()=>setup.setRoles(s,{matrix_profile:'unknown'}));
});
