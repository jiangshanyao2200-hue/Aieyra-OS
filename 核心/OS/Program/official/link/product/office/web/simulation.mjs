const roster = [
  ['main','总控工位','os','working','pc'],
  ['design','界面负责人','ui','working','pc'],
  ['service','服务负责人','api','idle','server'],
  ['deputy','联调副手','api','working','pc'],
  ['layout','画布布局','ui','working','pc'],
  ['mobile','移动端适配','ui','waiting','phone'],
  ['events','事件服务','api','working','server'],
  ['verify','接口验证','api','idle','pc'],
];
export const fullTeam = roster.length;
const dialogue = [
  ['main','coordination','先把工位画布跑通。界面组和服务组各自确认进度。'],
  ['design','ui','我来核对工位选中态，画布位置先沿用现有布局。'],
  ['service','api','事件通道已连接，正在等第一批工位上报。'],
  ['layout','ui','缩放中心已对齐，拖动后工位会停在原来的位置。',['design'],1],
  ['mobile','ui','我在窄屏上复测双指缩放，稍后给你结果。',['layout'],3],
  ['events','api','新的状态事件已经送达，可以开始验证。',['verify'],2],
  ['verify','api','收到，我会检查重连时是否重复收到事件。',['events'],5],
  ['deputy','api','联调通过后我来合并结果。',['verify'],6],
  ['design','ui','收到布局结果。移动端的滚动也一起测一下。',['mobile'],4],
  ['mobile','ui','窄屏复测完成，阅读对话时画布位置稳定。',['design'],8],
];
export function demoUtterance(index, seats, log) {
  const slot=index%dialogue.length;
  const [sender,project,body,mentions=[],replySlot]=dialogue[slot];
  const seat=seats.find(s=>s.actor_id===sender);
  if(!seat || mentions.some(actor=>!seats.some(s=>s.actor_id===actor))) return null;
  const parent=log.findLast(m=>m.slot===replySlot);
  return {id:'demo-'+index,seq:index+1,slot,sender,sender_name:seat.name,project,body,brief:body,mentions,
    reply_to:parent?.id,reply_name:parent?.sender_name,created:Date.now()/1000};
}

export function simulation(step, count = fullTeam, now = Date.now()) {
  const phase = Math.floor(Math.max(0,step-count)/2)%2;
  const seats = Array.from({length:Math.min(step,count)},(_,i)=>{
    const [id,name,project,state,platform] = roster[i] || ['member-'+i,'协作工位 '+(i+1),i%2?'api':'ui',i%4?'working':'idle',i%3?'pc':'server'];
    const current = id==='verify' && phase ? 'working' : state;
    const sid='sim-'+id;
    return {id:sid, actor_id:id, name, project, platform: {phone:'android',server:'linux',pc:'windows'}[platform],
      identity:{engineer:['林舟','陈悦','周宁','许禾','方远','沈青','顾平','叶秋'][i%8],user:'设计组用户 '+(i%3+1)},
      link_test:{outbound:'received',inbound:'acknowledged',peer_out:i%4!==3,peer_in:i%3!==2},
      runtime:{seat_id:sid,bound:true,session_state:'connected',state:{working:'running',idle:'idle',waiting:'waiting_user'}[current],
        observed_at:now,lease_until:now+45000}};
  });
  const governance = [['main','leader','*'],['design','leader','ui'],['service','leader','api'],['deputy','deputy','api']]
    .map(([actor_id,role,project])=>({actor_id,role,projects:[project],active:true}));
  const task=(id,title,project,scope,owner,assignee=null,depends_on=[])=>({id,title,project,scope,owner,assignee,depends_on,
    updated:now,status:'doing'});
  const tasks=[
    task('map','画布布局','ui','canvas','layout','design'),
    task('touch','触控交互','ui','canvas/input','mobile',null,['map']),
    task('events','事件流','api','events','events','service'),
    task('integration','联调验证','api','checks','deputy',null,['events']),
    task('accept','接口验收','api','tests','verify',null,[phase?'events':'integration']),
  ];
  return {seats,governance,tasks,projects:[{id:'os',name:'本地 Link'},{id:'ui',name:'界面组'},{id:'api',name:'服务组'}]};
}

