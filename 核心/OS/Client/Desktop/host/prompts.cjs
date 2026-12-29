// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; path; crypto; cfg; titles; createPromptEditor
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/prompts.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { isUtf8 } = require('node:buffer');
const cfg = require('../src/config.cjs');
const { replaceConfigFile, version: fileVersion } = require('../../../Core/platform/config-file.cjs');
const titles = { self: '人格与沟通', work: '执行与工作', boundary: '安全与边界', thinking: '思考方式' };
function createPromptEditor(directory, defaults, config) {
  const dir = path.resolve(directory);
  const resources=require('../src/resources.cjs');
  const defaultFile=layer=>defaults===undefined?resources.promptPath('Matrix/默认/'+layer.file):path.join(path.resolve(defaults),layer.file);
  const hash = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
  function readRegularUtf8(file, limit, sizeMessage, utf8Message = sizeMessage) {
    const stat = fs.lstatSync(file, { bigint: true });
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > BigInt(limit)) throw Error(sizeMessage);
    const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
    try {
      const fst = fs.fstatSync(fd, { bigint: true });
      if (!fst.isFile() || fst.dev !== stat.dev || fst.ino !== stat.ino || fst.size > BigInt(limit)) throw Error(sizeMessage);
      const chunks = [];
      let total = 0;
      const buf = Buffer.allocUnsafe(Math.min(65536, limit + 1));
      for (;;) {
        const n = fs.readSync(fd, buf, 0, buf.length, null);
        if (n <= 0) break;
        total += n;
        if (total > limit) throw Error(sizeMessage);
        chunks.push(Buffer.from(buf.subarray(0, n)));
      }
      const bytes = Buffer.concat(chunks, total);
      if (bytes.length > limit || !isUtf8(bytes)) throw Error(utf8Message);
      return bytes;
    } finally {
      fs.closeSync(fd);
    }
  }
  const within = (root, target) => { const r = path.relative(root, target); return r === '' || !r.startsWith('..' + path.sep) && r !== '..' && !path.isAbsolute(r); };
  function protectDefaults(){
    const dirs=new Set(cfg.PROMPT_FILES.map(layer=>path.dirname(defaultFile(layer))));
    if(defaults===undefined){
      dirs.add(path.join(resources.root(),'Prompt/Matrix/默认'));
      for(const layer of cfg.PROMPT_FILES)dirs.add(path.dirname(path.join(resources.root(),resources.promptIndex().lookup('Matrix/默认/'+layer.file).path)));
    }
    for(const defaultDir of dirs)if(within(defaultDir,dir)||fs.existsSync(dir)&&fs.existsSync(defaultDir)&&within(fs.realpathSync(defaultDir),fs.realpathSync(dir)))throw Error('官方默认目录不能作为个人提示词目录');
  }
  protectDefaults();
  const resolve = (id) => {
    protectDefaults();
    const layer = cfg.PROMPT_FILES.find((value) => value.id === id);
    if (!layer) throw Error('未知提示词层');
    const file = path.join(dir, layer.file);
    try { if (fs.lstatSync(file).isSymbolicLink()) throw Error('请直接编辑链接目标；界面不会替换提示词链接'); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
    return { ...layer, title: titles[id], file };
  };
  function read(id) {
    const layer = resolve(id);
    let bytes = Buffer.alloc(0), exists = false;
    try {
      bytes = readRegularUtf8(layer.file, 256 * 1024, '提示词必须是最多 256 KiB 的普通 UTF-8 文件', '提示词过大或不是 UTF-8');
      exists = true;
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    const original = readDefault(id);
    let undoVersion = null;
    if (!exists) {
      try {
        const meta = layer.file + '.restore.json';
        const prior = JSON.parse(readRegularUtf8(meta, 2048, '回退元数据无效').toString('utf8'));
        if (prior && typeof prior === 'object' && !Array.isArray(prior) && /^[a-f0-9]{64}$/.test(prior.undoVersion || '')) undoVersion = prior.undoVersion;
      } catch { /* 回退元数据不影响实际提示词读取；恢复时仍校验备份。 */ }
    }
    return { id, title: layer.title, text: exists ? bytes.toString('utf8') : original.text, version: exists ? hash(bytes) : 'missing', exists, source: exists ? 'custom' : original.exists ? 'default' : 'missing', defaultText: original.text, defaultVersion: original.version, defaultAvailable: original.exists, undoVersion };
  }
  function readDefault(id) {
    const layer = cfg.PROMPT_FILES.find(value => value.id === id);
    if (!layer) throw Error('未知提示词层');
    const file = defaultFile(layer);
    let bytes;
    try {
      bytes = readRegularUtf8(file, 256 * 1024, '官方默认提示词资源无效', '官方默认提示词不是有效 UTF-8 资源');
    } catch (e) { if (e.code === 'ENOENT') return { text: '', version: 'missing', exists: false }; throw e; }
    return { text: bytes.toString('utf8'), version: hash(bytes), exists: true };
  }
  function backup(file, current, limit = 256 * 1024) {
    if (!current.exists) return;
    const target = file + '.backup.' + current.version;
    if (!fs.lstatSync(target, { throwIfNoEntry: false })) {
      const payload = Buffer.from(current.text, 'utf8');
      if (hash(payload) !== current.version) throw Error('备份校验失败，原提示词未替换');
      const tmp = target + '.tmp.' + crypto.randomUUID();
      let fd = null;
      try {
        fd = fs.openSync(tmp, 'wx', 0o600);
        fs.writeFileSync(fd, payload);
        fs.fsyncSync(fd);
        fs.closeSync(fd);
        fd = null;
        try {
          fs.linkSync(tmp, target);
        } catch (err) {
          if (err?.code === 'EEXIST') {
            // Another writer already published this immutable backup.
          } else if (['EXDEV', 'EPERM', 'ENOTSUP'].includes(err?.code)) {
            let direct = null;
            try {
              direct = fs.openSync(target, 'wx', 0o600);
              fs.writeFileSync(direct, payload);
              fs.fsyncSync(direct);
            } catch (ex) {
              if (ex?.code !== 'EEXIST') throw ex;
            } finally {
              if (direct !== null) try { fs.closeSync(direct); } catch {}
            }
          } else {
            throw err;
          }
        }
      } finally {
        if (fd !== null) try { fs.closeSync(fd); } catch {}
        try { fs.unlinkSync(tmp); } catch {}
      }
    }
    const bytes = readRegularUtf8(target, limit, '备份校验失败，原提示词未替换');
    if (hash(bytes) !== current.version) throw Error('备份校验失败，原提示词未替换');
  }
  function write(file, text) {
    const expected = fileVersion(file);
    const temp = file + '.tmp.' + crypto.randomUUID();
    try { const fd = fs.openSync(temp, 'wx', 0o600); try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } replaceConfigFile(temp, file, expected); }
    finally { try { fs.unlinkSync(temp); } catch {} }
  }
  function validate(p) {
    if (p.directory !== dir || typeof p.version !== 'string') throw Error('提示词目录或内容已变化，请重新读取');
    return resolve(p.id).file;
  }
  const editor = {
    // Preserve the legacy document for preview. Retired files cannot block a live section.
    agreement(legacy = '') {
      protectDefaults();
      const file = path.join(dir, '协约.txt'), limit = 2 * 1024 * 1024;
      try {
        const bytes = readRegularUtf8(file, limit, '协约必须是最多 2 MiB 的普通 UTF-8 文件', '协约内容无效');
        return {text:bytes.toString('utf8'),exists:true};
      } catch(error) { if(error.code!=='ENOENT')throw error; }
      return {text:legacy,exists:false};
    },
    sections:require('../src/prompt-sections.cjs').library(dir,{protectDefaults,read,readDefault,agreement:legacy=>editor.agreement(legacy),write}),
    list: () => ({ ok: true, dir, layers: Object.keys(titles).map(read) }),
    restoreAll(p) {
      if(p.directory!==dir||p.confirmed!==true||!Array.isArray(p.layers)||p.layers.length!==4)throw Error('请确认四类提示词全部恢复默认');
      const current=Object.keys(titles).map(read),seen=new Set();
      for(const layer of current){const expected=p.layers.find(x=>x.id===layer.id);if(!expected||seen.has(expected.id)||expected.version!==layer.version||expected.defaultVersion!==layer.defaultVersion||!layer.defaultAvailable)throw Error('提示词或默认版本已变化，请重新读取');seen.add(expected.id);}
      // 固定顺序持有全部层锁；CAS和全部备份通过后再执行，写入异常时回滚。
      const lock=(i,run)=>i===current.length?run():cfg.withWriteLock(resolve(current[i].id).file,current[i].version,()=>lock(i+1,run));
      return lock(0,()=>{
        const changed=[];
        for(const layer of current){if(readDefault(layer.id).version!==layer.defaultVersion)throw Error('默认版本已变化，请重新读取');backup(resolve(layer.id).file,layer);}
        try{
          for(const layer of current){if(!layer.exists)continue;const file=resolve(layer.id).file;write(file+'.restore.json',JSON.stringify({undoVersion:layer.version,defaultVersion:layer.defaultVersion}));fs.unlinkSync(file);changed.push(layer);}
        }catch(error){
          const failed=[];for(const layer of changed){try{write(resolve(layer.id).file,layer.text);}catch{failed.push(layer.id);}}
          if(failed.length)throw Error('恢复未完成，已保留全部备份；需从备份恢复：'+failed.join('、'));
          throw error;
        }
        return {ok:true,dir,layers:Object.keys(titles).map(read)};
      });
    },
    save(p) {
      if (p.directory !== dir || typeof p.text !== 'string' || Buffer.byteLength(p.text) > 256 * 1024 || typeof p.version !== 'string') throw Error('提示词目录或内容已变化，请重新读取');
      const { file } = resolve(p.id);
      return cfg.withWriteLock(file, p.version, () => {
        const current = read(p.id);
        if (current.text === p.text) return { ok: true, layer: current };
        backup(file, current);
        write(file, p.text);
        return { ok: true, layer: read(p.id) };
      });
    },
    saveForTransaction(p) {
      const before=read(p.id),result=editor.save(p);
      return {result,rollback(){
        if(before.version===result.layer.version&&before.exists===result.layer.exists)return {ok:true,layer:read(p.id)};
        if(before.exists)return editor.save({...p,text:before.text,version:result.layer.version});
        const file=validate({...p,version:result.layer.version});
        return cfg.withWriteLock(file,result.layer.version,()=>{
          try { fs.unlinkSync(file); } catch (e) { if (e?.code !== 'ENOENT') throw e; }
          return {ok:true,layer:read(p.id)};
        });
      }};
    },
    restore(p) {
      const file = validate(p);
      return cfg.withWriteLock(file, p.version, () => {
        const original = readDefault(p.id), current = read(p.id);
        if (!original.exists || p.defaultVersion !== original.version) throw Error('默认版本已变化，请重新读取后恢复');
        backup(file, current);
        if (current.exists) {
          write(file + '.restore.json', JSON.stringify({undoVersion: current.version, defaultVersion: original.version}));
          fs.unlinkSync(file);
        }
        const layer = read(p.id);
        return { ok: true, layer, undoVersion: layer.undoVersion };
      });
    },
    undo(p) {
      const file = validate(p);
      if (!/^[a-f0-9]{64}$/.test(p.undoVersion || '')) throw Error('无效的恢复备份');
      return cfg.withWriteLock(file, p.version, () => {
        const target = file + '.backup.' + p.undoVersion;
        const bytes = readRegularUtf8(target, 256 * 1024, '恢复备份无效');
        if (hash(bytes) !== p.undoVersion) throw Error('恢复备份已变化');
        backup(file, read(p.id));
        write(file, bytes);
        return { ok: true, layer: read(p.id) };
      });
    },
  };
  return editor;
}
module.exports = { createPromptEditor };

