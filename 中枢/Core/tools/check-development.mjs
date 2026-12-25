// Run after a Windows build. Only the temporary Link office is started.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkCandidate } from '../../../核心/OS/Program/official/link/product/desktop/office-process.cjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const file = name => resolve(root, name);
const json = name => JSON.parse(readFileSync(file(name), 'utf8'));
const run = (cmd, args) => execFileSync(cmd, args, {
  cwd: root, windowsHide: true, timeout: 90000, encoding: 'utf8'
}).trim();
const exe = file('Aieyra OS.exe');
const receipt = json('Aieyra OS.exe.build.json');
const actual = JSON.parse(run(exe, ['-build-info']));
assert.equal(createHash('sha256').update(readFileSync(exe)).digest('hex'), receipt.binarySHA, '启动器与构建记录不一致');
for (const field of ['build_id', 'source_digest', 'runtime_digest', 'version', 'edition']) {
  assert.ok(receipt.build[field], '构建记录缺少 ' + field);
  assert.equal(actual[field], receipt.build[field], '启动器与记录不符 ' + field);
}
const runtime = run(process.execPath, ['中枢/AIDEBUG/hub.mjs', 'resource-digest']);
assert.equal(runtime, actual.runtime_digest, '运行资源已改变，请重新构建');
const city = json('中枢/AIDEBUG/code-city.json');
assert.ok(city.goAvailable && city.goPackages?.length, '中枢尚未取得 Go 依赖关系，请检查工具链并重新构建');
console.log('Aieyra OS', actual.version, actual.build_id, '中枢 Go 包数', city.goPackages.length);
assert.ok(statSync(file('Aieyra Link.exe')).size, 'Link 启动器为空');
process.env.AIEYRA_LINK_VERIFY_REOPEN = '1';
await checkCandidate(file('核心/OS/Client/Desktop/node_modules/electron/dist/electron.exe'));
console.log('Link 临时办公室已完成启动、工位读取、关闭和重开检查。');
