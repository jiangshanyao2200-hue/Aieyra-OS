import test from 'node:test';
import assert from 'node:assert/strict';
import {insertStyle} from '../Program/workspace/expert-heading.mjs';
test('style template preserves existing text and never exceeds the input limit',()=>{
  assert.deepEqual(insertStyle('前后','深蓝',1,6),{value:'前\n深蓝\n后',caret:5});
  assert.deepEqual(insertStyle('前\n后','云',2,6),{value:'前\n云\n后',caret:4});
  assert.deepEqual(insertStyle('','云',0,1),{value:'云',caret:1});
  assert.equal(insertStyle('已满','云',2,2),null);
  assert.equal(insertStyle('已满','  ',0,45),null);
});
