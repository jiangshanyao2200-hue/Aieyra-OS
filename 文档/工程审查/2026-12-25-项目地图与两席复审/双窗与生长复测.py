"""Playwright 隔离测试。仅路由工程静态资源，使用临时浏览器上下文与内存中的本地共创群宿主。"""
import hashlib, json, mimetypes, os, re, subprocess
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parent
root = out.parents[2]
ui = '核心/OS/Client/Desktop/ui/'
contacts = '核心/OS/Program/contacts/'
host = '核心/OS/Client/Desktop/host/'
files = [contacts + f for f in ['contacts.mjs', 'contacts-module.mjs', 'growth-room.mjs', 'growth-people.mjs']]
files += [host + f for f in ['contacts-room.cjs', 'growth-surface.cjs', 'extensions.cjs']]
files += ['中枢/AIDEBUG/growth.mjs', ui + 'index.html', ui + 'navigation.mjs']
def digest():
    return {f:hashlib.sha256((root / f).read_bytes()).hexdigest() for f in files}
log = dict(time=datetime.now().astimezone().isoformat(), sources=digest(), errors=[])
js = r"""
const {createContactsRoom}=require('./核心/OS/Client/Desktop/host/contacts-room.cjs');
const {growthAgenda}=require('./核心/OS/Client/Desktop/host/growth-surface.cjs');
let account=1, reset, requests=[], rejectOnce=false;
const call=createContactsRoom({
 subscribe(f){reset=f},status:()=>({signedIn:true}),
 async growth(p){
   if(p.action==='room')return {ok:true,seat:account,messages:[],more:false};
   if(p.action==='directory')return {ok:true,seat:account,seats:[{id:1,name:'青岚',online:true,updated:1}],more:false};
   if(p.action==='discuss'){
     requests.push(p.request);
     if(rejectOnce){rejectOnce=false;return {ok:false,error:'测试回执中断'};}
   }
   return {ok:true};
 }
});
async function apply(p){
 if(p.action==='reset'){account++;reset();requests=[];return true;}
 if(p.action==='rejectOnce'){rejectOnce=true;return true;}
 if(p.action==='tally')return {count:requests.length,different:new Set(requests).size};
 if(p.action==='repeatPage'){
   try{await growthAgenda({growth:async()=>({ok:true,seat:1,seats:p.rows,more:false})},null,{peopleSeat:1,peopleAfter:40});return 'accepted'}
   catch(e){return e.message}
 }
 return call(p);
}
(async()=>{for await(const line of require('node:readline').createInterface({input:process.stdin})){
 try{console.log(JSON.stringify(await apply(JSON.parse(line))))}
 catch(e){console.log(JSON.stringify({error:e.message,ok:false}))}
}})();
"""
proc = subprocess.Popen(['node','-e',js],cwd=root,stdin=subprocess.PIPE,stdout=subprocess.PIPE,
    text=True,encoding='utf8',creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
def rpc(msg):
    proc.stdin.write(json.dumps(msg,ensure_ascii=False)+'\n')
    proc.stdin.flush()
    return json.loads(proc.stdout.readline())
def draft():
    return rpc(dict(action='room'))['draft']['text']
def route(req):
    u=urlparse(req.request.url)
    f=(root / unquote(u.path.lstrip('/'))).resolve()
    if u.hostname!='review.invalid' or not f.is_relative_to(root) or not f.is_file():
        return req.abort()
    if f == root / ui / 'index.html':
        # 保留正式结构与样式。入口由下方测试显式导入，不启动整套桌面。
        page=re.sub(r'<script\b[^>]*>.*?</script>', '', f.read_text('utf8'),flags=re.S)
        return req.fulfill(body=page,content_type='text/html; charset=utf-8')
    if f.suffix not in ('.mjs','.js','.css','.woff','.woff2','.ttf','.png','.svg','.webp','.ico','.otf'):
        return req.abort()
    mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'}
    req.fulfill(path=f,content_type=mime.get(f.suffix,mimetypes.guess_type(f)[0] or 'application/octet-stream'))

def open_room(browser,kind):
    p=browser.new_page(viewport={'width':480,'height':640},locale='zh-CN',reduced_motion='reduce')
    p.on('pageerror',lambda e:log['errors'].append(str(e)[:250]))
    p.route('**/*',route)
    p.expose_function('reviewCall',rpc)
    p.set_default_timeout(4000)
    p.goto('https://review.invalid/'+ui+'index.html?extension=contacts')
    p.evaluate("""async kind=>{
      window.r={reads:0,delay:false,writes:0,ack:0,hook:false,hold:null};
      const api={profile:async()=>({profile:{}}),describe:async()=>({chatTarget:{kind:'growth'},placement:'detached'}),
       appearance:async()=>({}),sessionFocus:async()=>{},modalSurface:()=>{},closeWindow:()=>{},
       onDrafts(){r.hook=true;return ()=>{}},
       async growthRoom(p){
        if(p.action==='room'&&++r.reads>1)return new Promise(()=>{});
        const response=await reviewCall(p);
        if(p.action==='draft_save'){
          r.writes++;
          if(r.delay)await new Promise(resolve=>{r.hold=resolve});
          r.ack++;
        }
        return response;
       }};
      if(kind==='detached'){
       const {mountContacts}=await import('../../../Program/contacts/contacts-module.mjs');
       await mountContacts(api);
      }else{
       const {createGrowthRoom}=await import('../../../Program/contacts/growth-room.mjs');
       const {setupNavigation}=await import('./navigation.mjs');
       r.room=createGrowthRoom(api,document,{navigation:setupNavigation()});r.room.open();
      }
    }""",kind)
    p.wait_for_selector('#growth-room-view[data-room-state=live] textarea',state='attached')
    return p
field='#growth-room-view textarea'
def typein(p,text):
    p.locator(field).fill(text)
def read(p):
    return p.locator(field).input_value()
def settled(p,n=1):
    p.wait_for_function('n=>r.ack>=n',arg=n)
def reset():
    rpc(dict(action='reset'))
def free(p):
    p.evaluate('()=>{r.delay=false;r.hold()}')
def run(browser):
    log['browser']=browser.version
    a=open_room(browser,'embedded')
    b=open_room(browser,'detached')
    typein(b,'独立窗草稿');settled(b)
    typein(a,'快聊另写')
    a.wait_for_selector('#growth-room-view .gr-conflict:not([hidden])', state='attached')
    log['conflict']=a.evaluate("""async()=>{
        const el=document.querySelector('#growth-room-view');
        let status='resolved';
        try{await r.room.flushDraft()}catch{status='blocked'}
        return {handoff:status,local:el.querySelector('textarea').value,conflict:!el.querySelector('.gr-conflict').hidden,
                sendDisabled:el.querySelector('.gv-send').disabled}
    }""")
    log['conflict']['host']=draft()
    a.locator('#growth-room-view [data-restore]').click()
    log['conflict']['restore']=read(a)
    assert read(a)==draft()=='独立窗草稿'
    typein(a,'新快聊');settled(a,2)
    typein(b,'保留本窗')
    b.wait_for_selector('#growth-room-view .gr-conflict:not([hidden])',state='attached')
    b.locator('#growth-room-view [data-keep]').click()
    settled(b,3)
    log['conflict']['keep']=draft()
    assert draft()==read(b)=='保留本窗'
    rpc(dict(action='rejectOnce'))
    b.locator('#growth-room-view .gv-send').click()
    b.wait_for_function("()=>document.querySelector('.gr-error').textContent.includes('中断')")
    log['retry']={'afterFailure':read(b)}
    b.locator('#growth-room-view .gv-send').click()
    b.wait_for_function("()=>document.querySelector('#growth-room-view textarea').value===''")
    log['retry'].update(rpc(dict(action='tally')))
    log['retry']['afterSuccess']=draft()
    assert log['retry']==dict(afterFailure='保留本窗',count=2,different=1,afterSuccess='')
    a.close();b.close()
    for close in (False,True):
        reset()
        c=open_room(browser,'detached')
        c.evaluate('()=>{r.delay=true}')
        typein(c,'开会')
        c.wait_for_function('()=>!!r.hold')
        typein(c,'开会改到周三')
        case=dict(typed=read(c),draftHook=c.evaluate('()=>r.hook'),hostBeforeAck=draft())
        if not close:
            free(c);settled(c,2)
        else:
            # 模拟页面被销毁，先触发模块注册的关闭回调，再让在途写入得到确认。
            c.evaluate("()=>window.dispatchEvent(new Event('beforeunload'))")
            free(c);settled(c)
            c.evaluate('()=>new Promise(resolve=>setTimeout(resolve,20))')
        case['writes']=c.evaluate('()=>r.writes')
        c.close()
        new=open_room(browser,'detached')
        case['reopened']=read(new)
        log['disposeBeforeAck' if close else 'normal']=case
        new.close()
    assert log['normal']['typed']==log['normal']['reopened']
    reset()
    p=open_room(browser,'embedded')
    log['directory']=p.evaluate("""async()=>{
      const {peopleDirectory}=await import('../../../Program/contacts/growth-people.mjs');
      const items=Array.from({length:40},(_,k)=>({id:k+1,name:'成员'+(k+1)}));
      const tail=[{id:40,name:'重复的40'},{id:41,name:'成员41'}];
      const requests=[];let done;
      const d=peopleDirectory({doc:document,profile:()=>({}),onUpdate(){done?.()},
        async call(q){
          if(q.action==='presence')return {ok:true};
          requests.push(q.after);
          return {ok:true,seat:1,seats:q.after?tail:items,more:!q.after};
        }});
      await new Promise(resolve=>{done=resolve});
      await new Promise(resolve=>setTimeout(resolve,0));
      await new Promise(resolve=>{done=resolve;d.expand()});
      const r={requests,displayRows:d.members.length,distinct:new Set(d.members.map(m=>m.id)).size,
        last:d.members.slice(-3).map(m=>m.id),hint:d.hint};
      d.dispose();r.hub=await reviewCall({action:'repeatPage',rows:tail});return r;
    }""")
    p.close()
if __name__=='__main__':
    try:
        with sync_playwright() as pw:
            path=Path(os.environ.get('ProgramFiles',r'C:\Program Files'))/'Google/Chrome/Application/chrome.exe'
            b=pw.chromium.launch(executable_path=str(path) if path.is_file() else None,headless=True,
                args=['--disable-background-networking','--no-first-run','--disable-default-apps'])
            try:run(b)
            finally:b.close()
    finally:
        proc.stdin.close();proc.wait(timeout=5)
    assert digest()==log['sources'],'复测过程中源码发生变化，请重跑'
    assert not log['errors'],log['errors']
    print(json.dumps(log,ensure_ascii=False,indent=2))
