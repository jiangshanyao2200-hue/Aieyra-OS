const test = require('node:test');
const assert = require('node:assert/strict');
const role = {generation: 3, role: 'matrix', id: 'eyra'};
const input = {from:'user', to:role.role, generation:role.generation, agent_id:role.id, state:'delivered'};

test('ask replies in both archive formats never start a new home or chat turn', async () => {
  const {isAskReplyMessage,turnInputs,turnInput,trailingInputs} = await import('../ui/turn-scope.mjs');
  const rows = [{...input,id:'initial',text:'回答这个问题'}, {...input,id:'a',origin:'ask_reply'},
    {...input,id:'b',display_text:'回答：确认'}, {...input,id:'c',text:'【用户回答你的提问】问：继续吗'}];
  assert.deepEqual(rows.map(isAskReplyMessage), [false,true,true,true]);
  assert.equal(isAskReplyMessage(null),false);
  assert.equal(isAskReplyMessage({from:'matrix',text:rows[3].text}),false);
  assert.deepEqual(turnInputs(rows,role),[rows[0]]);
  assert.equal(turnInput(rows,role).id,'initial');
  assert.deepEqual([...trailingInputs(rows,[],role,'initial')],[]);
});

test('a tool receipt without a turn ID belongs only to an unambiguous delivered input', async () => {
  const {homeTurnOperations} = await import('../ui/home-work-turn.mjs');
  const rows=[{...input,id:'one'},{...input,id:'ask',origin:'ask_reply'}];
  const legacy={generation:3}, attributed={generation:3,turn_id:'one'};
  const ops=[legacy,attributed,{generation:2,turn_id:'one'},{generation:3,turn_id:'two'}];
  assert.deepEqual(homeTurnOperations(ops,'one',role,rows),[legacy,attributed]);
  assert.deepEqual(homeTurnOperations(ops,'one',role,[...rows,{...input,id:'two'}]),[attributed]);
});

test('one set of status keyframes reaches every desktop and module shell', () => {
  const fs=require('node:fs'), path=require('node:path');
  const ui=path.resolve(__dirname,'../ui');
  const read=file=>fs.readFileSync(path.join(ui,file),'utf8');
  const files=fs.readdirSync(ui);
  const css=files.filter(f=>f.endsWith('.css')).map(read).join('\n');
  for (const id of ['link-state-in','link-state-breathe','st-in','st-out']) {
    assert.equal(css.split('@keyframes '+id+' ').length-1,1,id);
    assert.ok(read('appearance.css').includes('@keyframes '+id+' '));
  }
  for(const file of files.filter(f=>f.endsWith('.html'))) {
    const doc=read(file);
    if(/(desktop|module)-shell\.css/.test(doc)) assert.ok(doc.includes('appearance.css'),file);
  }
});
