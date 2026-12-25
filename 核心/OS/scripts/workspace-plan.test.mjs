// AI-CHAIN: workspace.canvas -> desktop.ipc | Export only visible project sections, in a stable readable order. | partners | partners.controls
import test from 'node:test';
import assert from 'node:assert/strict';
import {planMarkdown} from '../Program/workspace/project-plan.mjs';

test('project Markdown distinguishes quotes, user decisions and unconfirmed notes',()=>{
  const md=planMarkdown({revision:7,sections:{
    review:{revision:7,authority:'model_inference',text:'还需复查'},
    request:{revision:1,authority:'user_quote',text:'保留历史'},
    decision:{revision:3,authority:'confirmed_decision',text:'使用离线模式'},
    delivery:{revision:5,actor:'executor',text:'替换入口',needs_recheck:true},
    hidden:{text:'foreign'},
    criteria:{text:''}
  },history:[{text:'已撤回'}]});
  assert.ok(md.indexOf('保留历史')<md.indexOf('使用离线模式')&&md.indexOf('使用离线模式')<md.indexOf('还需复查'));
  for(const text of ['用户原话','用户确认','调查成员 · 推断','执行成员 · 推断','第 7 版','用户要求已更新，需复核'])assert.ok(md.includes(text));
  assert.doesNotMatch(md,/已撤回|foreign|验收条件/);
});
