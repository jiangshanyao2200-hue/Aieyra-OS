import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {verifyImageBatch} from './matrix-vision-wire.mjs';

const sha = value=>createHash('sha256').update(value).digest('hex');
const url = value=>'data:image/png;base64,'+Buffer.from(value).toString('base64');
const current = {id:'current',sha:sha('one')}, prior = {id:'prior',sha:sha('two')};
const expected = [current,prior];
const valid = [['current','one'],['prior','two']];

function batch(protocol,results,pixels) {
  if (protocol==='chat_completions') {
    const tools = results.map(({id})=>({role:'tool',tool_call_id:id,content:'{}'}));
    return [...tools,{role:'user',content:pixels.flatMap(([id,value])=>[
      {type:'text',text:'Image observations from toolbox (tool_call_id='+id+'):'},
      {type:'image_url',image_url:{url:url(value)}}
    ])}];
  }
  return results.map(({id})=>({type:'function_call_output',call_id:id,
    output:[{type:'input_text',text:'{}'},...pixels.filter(([key])=>id===key)
      .map(([,value])=>({type:'input_image',image_url:url(value)}))]}));
}

for (const protocol of ['chat_completions','responses']) {
  const run = (pixels,order=expected)=>verifyImageBatch(protocol,batch(protocol,order,pixels),order);
  test(protocol+' accepts distinct images in either call order',()=>{
    assert.deepEqual(run(valid),expected);
    assert.deepEqual(run(valid.toReversed(),expected.toReversed()),expected.toReversed());
    assert.deepEqual(run(valid.toReversed()),expected);
  });
  test(protocol+' accepts a missing original only on the failed receipt',()=>{
    const mixed = [current,{id:'prior',sha:null}];
    assert.deepEqual(run([valid[0]],mixed),mixed);
    assert.throws(()=>run([['prior','one']],mixed));
  });
  test(protocol+' rejects swapped, copied, missing and duplicate images',()=>{
    assert.throws(()=>run([['current','two'],['prior','one']]));
    assert.throws(()=>run([['current','one'],['prior','one']]));
    assert.throws(()=>run([valid[0]]));
    assert.throws(()=>run([...valid,valid[0]]));
  });
  test(protocol+' rejects duplicate receipts and stale pixels outside the batch',()=>{
    const rows = batch(protocol,expected,valid);
    assert.throws(()=>verifyImageBatch(protocol,[rows[0],...rows],expected));
    const stale = batch(protocol,[{id:'old'}],[['old','one']]);
    assert.throws(()=>verifyImageBatch(protocol,[...stale,...rows],expected));
  });
}
