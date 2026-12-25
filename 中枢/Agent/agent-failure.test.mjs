// AI-CHAIN: hub.agent-bridge -> core.provider | 回环协议拒绝错席、重复、过期及断连后的答复 | foundation | foundation.bridge
import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {BrainGateway,BrainGatewayClient} from './brain-gateway.mjs';

async function fixture(t,timeout=3000){
 const bridge=new BrainGateway({turnTimeoutMs:timeout}),state=await bridge.start();
 t.after(()=>bridge.stop());
 const client=new BrainGatewayClient(state);
 const begin=async signal=>{
  const response=fetch(state.origin+'/v1/responses',{method:'POST',signal,headers:{'content-type':'application/json'},
    body:JSON.stringify({model:'external-eyra-gpt',store:false,instructions:'agent check',input:[{role:'user',content:'local test'}]})});
  response.catch(()=>{});
  const {turn}=await client.waitTurn({timeoutMs:1500});
  assert.ok(turn?.id);
  return {response,id:turn.id};
 };
 // Start reading a legitimate, split reply while the pending turn exists.
 const slow=async id=>{
  const started=once(bridge.server,'request');
  const req=request(state.origin+'/bridge/turns/'+id+'/reply',{method:'POST',headers:{authorization:'Bearer '+state.token}});
  const result=once(req,'response').then(([res])=>{res.resume();return res.statusCode;});
  req.write('{"text":"');
  await started;
  return ()=>{req.end('late"}');return result;};
 };
 return {begin,slow,client,bridge,state};
}

test('a pending turn accepts only the first valid acknowledgment, including concurrent readers',async t=>{
 const {client,begin,slow,bridge,state}=await fixture(t);
 const {response,id}=await begin();
 const outsider=new BrainGatewayClient({...state,token:'not-the-owner'});
 await assert.rejects(outsider.replyTurn(id,{text:'denied'}));
 const late=await slow(id);
 assert.equal((await client.replyTurn(id,{text:'first'})).accepted,true);
 assert.equal((await response).status,200);
 assert.equal(await late(),404);
 assert.equal(bridge.turns[0].reply.text,'first');
 assert.equal(bridge.pending.size,0);
 assert.equal(bridge.turns.length,1);
});

test('a split late reply cannot revive a timed-out request or consume its successor',async t=>{
 const {client,begin,slow,bridge}=await fixture(t,450);
 const expired=await begin(),late=await slow(expired.id);
 assert.equal((await expired.response).status,504);
 const next=await begin();
 assert.notEqual(next.id,expired.id);
 assert.equal(await late(),404);
 assert.equal((await client.replyTurn(next.id,{text:'second'})).accepted,true);
 assert.equal((await next.response).status,200);
 assert.deepEqual(bridge.turns.map(x=>x.state),['failed','completed']);
 assert.equal(bridge.pending.size,0);
});

test('client cancellation removes a pending turn before expiry and rejects stale completion',async t=>{
 const {client,begin,bridge}=await fixture(t);
 const controller=new AbortController(),{id,response}=await begin(controller.signal);
 controller.abort();
 await assert.rejects(response,{name:'AbortError'});
 for(let i=0;i<40&&bridge.pending.size;i++)await delay(15);
 assert.equal(bridge.pending.size,0);
 await assert.rejects(client.replyTurn(id,{text:'late'}),/pending_turn_not_found/);
 assert.equal(bridge.turns[0].state,'client_disconnected');
});

test('a simulated provider failure is terminal and cannot be replied to twice',async t=>{
 const {client,begin,bridge}=await fixture(t);
 const {id,response}=await begin();
 await client.replyTurn(id,{fault:{status:503}});
 assert.equal((await response).status,503);
 assert.equal(bridge.turns[0].state,'fault_injected');
 await assert.rejects(client.replyTurn(id,{text:'late'}),/pending_turn_not_found/);
 assert.equal(bridge.pending.size,0);
});
