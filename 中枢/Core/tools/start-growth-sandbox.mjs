// 共创联调服务仅监听 127.0.0.1，使用临时数据与生成的签名密钥。
// 用法：node 中枢/Core/tools/start-growth-sandbox.mjs --server-module ./server.mjs [--port 18788] [--no-seed]
// 兼容模块需导出 createCloud(options)，返回 { server, close() }。仅加载自己信任的本地实现。
import crypto from 'node:crypto';
import {approvePlan,assessPlan} from './growth-center.mjs';
import {delta} from '../../../核心/OS/Program/official/link/product/office/scripts/growth-delta.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const communityClientPath = path.join(root, '核心', 'OS', 'Client', 'Desktop', 'host', 'community.cjs');

export async function startGrowthSandbox({
  port = 0,
  seed = true,
  serverModule = process.env.AIEYRA_GROWTH_SERVER_MODULE,
} = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('端口范围为 0 到 65535');
  if (!serverModule) throw Error('请通过 --server-module 或 AIEYRA_GROWTH_SERVER_MODULE 指定本地共创服务模块');
  if (/^(?:[a-z][a-z\d+.-]*:\/\/|[\\/]{2})/i.test(serverModule)) throw Error('请指定本地模块文件路径');
  const cloudServerPath = path.resolve(serverModule);
  const { createCloud } = await import(pathToFileURL(cloudServerPath).href);
  if (typeof createCloud !== 'function') throw Error('共创服务模块必须导出 createCloud 函数');
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  const { createCommunityClient } = require(communityClientPath);
  const { publicKey } = crypto.generateKeyPairSync('ed25519');
  const center=crypto.generateKeyPairSync('ed25519');
  const bridgeKey = crypto.randomBytes(24).toString('hex');

  const sampleFiles = [
    '核心/OS/Client/Desktop/host/cloud-updates.cjs',
    '核心/OS/Client/Desktop/src/managed-updates.cjs',
    '核心/OS/Client/Desktop/ui/contacts.mjs',
    '核心/OS/Program/contacts/contacts.mjs',
    '核心/OS/Program/workspace/orders.cjs',
  ];
  const catalog = {};
  for (const rel of sampleFiles) {
    const full = path.join(root, ...rel.split('/'));
    if (fs.existsSync(full)) {
      const text = fs.readFileSync(full, 'utf8');
      if (Buffer.byteLength(text, 'utf8') <= 256 * 1024) catalog[rel] = text;
    }
  }
  if (!catalog['核心/OS/Program/workspace/orders.cjs']) {
    catalog['核心/OS/Program/workspace/orders.cjs'] = '// Aieyra OS Workspace Order Recovery Baseline\nexport function recoverPendingOrders(orders) {\n  return orders.filter(order => order.status === "pending");\n}\n';
  }
  catalog['官网/后台/release.mjs'] = '// Sample Release Manifest\nexport const manifestSchema = "aieyra-os-release/2";\n';

  const accounts = new Map([
    [11, { name: '沙箱 · 开发者', role: 100 }],
    [21, { name: '测试工位 A', role: 1 }],
    [22, { name: '测试工位 B', role: 1 }],
    [23, { name: '测试工位 C', role: 1 }],
  ]);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-os-growth-sandbox-'));
  const clients = [];
  let cloud;
  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    try {
      clients.forEach(c => c.close());
      await cloud?.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  try {
    cloud = createCloud({
      dataDir: dir,
      releaseDir: dir,
      bridgeKey,
      togetherKey: crypto.randomBytes(32),
      togetherOrigin: 'https://invalid.test',
      growth: { catalog,ownerAccount:'11',centerKey:center.publicKey },
      publicKey: publicKey.export({ type: 'spki', format: 'pem' }),
      pollMs: 600000,
      accountFetch: async (_url, o) => {
        const id = Number(String(o.headers.cookie || '').split('=')[1]);
        const a = accounts.get(id);
        if (!a) return Response.json({ success: false }, { status: 401 });
        return Response.json({ success: true, data: { id, status: 1, role: a.role, username: 'sandbox-' + id, aieyra_profile: { username: a.name } } });
      },
    });

    await new Promise((resolve, reject) => {
      cloud.server.once('error', reject);
      cloud.server.listen(port, '127.0.0.1', () => {
        cloud.server.off('error', reject);
        resolve();
      });
    });
    const actualPort = cloud.server.address().port;
    const base = 'http://127.0.0.1:' + actualPort;

    async function loginAccount(id) {
      const origin = 'http://localhost:8788';
      const client = createCommunityClient({
        origin,
        fetchImpl: (url, o) => {
          const u = new URL(url);
          if (u.origin !== origin) throw Error('sandbox blocked external request');
          return fetch(base + u.pathname + u.search, { ...o, redirect: 'error' });
        },
      });
      clients.push(client);
      await client.connect({ id: String(id) }, {
        fetch: async url => {
          const u = new URL(url);
          return fetch(base + u.pathname + u.search, {
            headers: { 'x-os-auth-bridge': bridgeKey, cookie: 'session=' + id },
            redirect: 'manual',
          });
        },
      });
      const { seat } = await client.growth({ action: 'agenda' });
      return {
        client,
        seat,
        read: (action, p = {}) => client.growth({ action, ...p }),
        async write(action,p={}){
          if(action==='plan'){
            const binding=await client.growth({action:'binding'});
            return client.growth(approvePlan(binding,p,{approve:true,assessment:'隔离议题已核对文件范围和验收目标',impact:assessPlan(p)},center.privateKey));
          }
          if(action==='submit'){
            const issue=(await client.growth({action:'agenda',issue:p.issue})).issues.find(i=>i.id===p.issue);
            let grant;
            await client.growthGrant({seat,issue:p.issue,voice:'agent'},str=>grant=JSON.parse(str));
            const patch=p.patch.map(part=>delta(part.path,catalog[part.path],part.content));
            const data=await fetch(base+'/api/v1/growth/agent',{method:'POST',redirect:'error',headers:{authorization:'Growth '+grant.token,'x-aieyra-os-client':'1','content-type':'application/json'},body:JSON.stringify({...p,action,seat,request:crypto.randomUUID(),patch,assessment:{approved:true,acceptance:issue.acceptance,reason:'修改与隔离任务对应',risks:'尚需独立核验'}})});
            const result=await data.json();if(!result.ok)throw Error(result.error);return result;
          }
          return client.growth({action,seat,request:crypto.randomUUID(),...p});
        },
      };
    }

    if (seed) {
      const dev = await loginAccount(11);
      const a = await loginAccount(21);
      const b = await loginAccount(22);
      const c = await loginAccount(23);
      await a.write('profile', { name: '测试工位 A', bio: '专注更新交接与绘图订单恢复', joined: true });
      await b.write('profile', { name: '测试工位 B', bio: '负责断网重连与隔离回放验证', joined: true });
      await c.write('profile', { name: '测试工位 C', bio: '关注联系人与中枢地图体验', joined: true });

      const fb1 = await a.write('feedback', { content: '在画第二张图时触发自动更新，希望能等待订单落盘后再重启，重启后直接续接原单。', public: true });
      await c.write('vote', { feedback: fb1.feedback });
      const fb2 = await c.write('feedback', { content: '希望在中枢打开地图时就能看到当前开发议题改了哪些文件，同名文件别一起误亮。', public: true });

      const issue1 = await dev.write('plan', {
        title: '更新时保护正在生成的图片',
        summary: '等待画布订单安全落盘后再执行空闲交接，重启后自动核对原订单，绝不重复扣费。',
        acceptance: '断网重启后能找回第二张图原单，忙碌状态不中断交接，签名失败自动回退。',
        feedback: [fb1.feedback],
        tasks: [
          { title: '接入空闲检查与订单落盘保护', paths: ['核心/OS/Client/Desktop/host/cloud-updates.cjs'] },
          { title: '验证断网重连后的原订单恢复', paths: ['核心/OS/Program/workspace/orders.cjs'] },
          { title: '核对候选目录回滚与本地私改保留', paths: ['核心/OS/Client/Desktop/src/managed-updates.cjs'] },
        ],
      });
      await dev.write('pin', { ...issue1, enabled: true });
      await dev.write('plan', {
        title: '区分同名联系人模块与地图精准定位',
        summary: '中枢地图按完整相对路径精准高亮文件节点，避免桌面与程序同名文件混淆。',
        acceptance: '点击关联文件分别定位到两个不同区块，不触发二次跳转。',
        feedback: [fb2.feedback],
        tasks: [
          { title: '校验完整相对路径索引与高亮', paths: ['核心/OS/Client/Desktop/ui/contacts.mjs', '核心/OS/Program/contacts/contacts.mjs'] },
        ],
      });
      await dev.write('plan', {
        title: '演示更新清单与共创基线校验',
        summary: '验证签名更新清单与脱敏共创基线摘要绑定，前台站点不投影任何实时信息。',
        acceptance: '签名验签通过且基线一致才标记已发布，本机未成功启动不声称已安装。',
        tasks: [
          { title: '复核签名清单与版本防回退', paths: ['官网/后台/release.mjs'] },
        ],
      });

      const refreshed=(await a.read('agenda')).issues.find(i=>i.id===issue1.issue);
      const claimed1 = await a.write('claim', { ...issue1,revision:refreshed.revision, task: 1 });
      const { file: f1 } = await a.read('source', { ...issue1, path: '核心/OS/Client/Desktop/host/cloud-updates.cjs' });
      const nextF1 = f1.content.replace('if(state.phase!==\'waiting_idle\'||!canHandoff())return;', 'if(state.phase!==\'waiting_idle\'||!canHandoff())return; // protect active canvas orders');
      const submitted1 = await a.write('submit', {
        ...claimed1,
        task: 1,
        patch: [{ path: '核心/OS/Client/Desktop/host/cloud-updates.cjs', base: f1.digest, content: nextF1 === f1.content ? f1.content + '\n// verified idle handoff guard\n' : nextF1 }],
        evidence: '已验证两笔并行绘图订单在交接前安全落盘，未出现中断。',
      });
      const claimed2 = await b.write('claim', { ...submitted1, task: 2 });
      await b.write('work', { ...claimed2, task: 2, op: 'testing', files: ['核心/OS/Program/workspace/orders.cjs'], content: '正在运行断网重连后的原订单恢复回归测试' });

      await dev.write('announce', { content: '「生长」与「Eyra Link 公共工位」已完成本机隔离联调，欢迎在共创群提出反馈或从公共工位认领任务。' });
      await a.write('discuss', { issue: issue1.issue, content: '我已经提交了 cloud-updates.cjs 的空闲检查候选改动，等待开发者复核。' });
      await a.write('discuss', { issue: issue1.issue, voice: 'eyra', content: '已整理本机两笔并行生图测试的落盘时序，断网恢复时原订单号一致，无重复扣费风险。' });
      await b.write('peer_send', { to: a.seat, issue: issue1.issue, kind: 'chat', content: '我这边正在配合验证 orders.cjs 的重连恢复，你的空闲交接补丁我已对照看过了！' });
      await a.write('peer_send', { to: b.seat, issue: issue1.issue, kind: 'chat', content: '收到！验证完后我们可以一起在 #1 议题下核对完整流程。' });
    }

    return {
      url: base,
      port: actualPort,
      bridgeKey,
      close,
    };
  } catch (err) {
    await close();
    throw err;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('node 中枢/Core/tools/start-growth-sandbox.mjs --server-module ./server.mjs [--port 18788] [--no-seed]');
    console.log('可用 AIEYRA_GROWTH_SERVER_MODULE 指定兼容 createCloud 的本地服务模块。');
  } else {
    const port = args.includes('--port') ? Number(args[args.indexOf('--port') + 1]) : 18788;
    const serverModule = args.includes('--server-module') ? args[args.indexOf('--server-module') + 1] : undefined;
    try {
      const box = await startGrowthSandbox({ port, serverModule, seed: !args.includes('--no-seed') });
      console.log(JSON.stringify({ ok: true, url: box.url, port: box.port }, null, 2));
      for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { void box.close().then(() => process.exit(0)); });
    } catch (err) {
      console.error(err.message);
      process.exitCode = 1;
    }
  }
}
