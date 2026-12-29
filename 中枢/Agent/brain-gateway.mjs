// 中枢 Agent / 外部接入者双向外部大脑网关（External-Brain Gateway）
// 一端面向 Aieyra OS 暴露四协议模型接口（chat_completions / responses / google_generate / anthropic_messages），
// 另一端面向外部 Agent / 中枢 Agent 暴露受鉴权的 /bridge/* 双向控制面，实现实时接管扮演 Eyra、多轮工具调用、
// 缓存与请求头逐轮审计以及透明代理抓包。

import http from 'node:http';
import os from 'node:os';
import { projectTurn } from '../AIDEBUG/runtime-telemetry.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  announcedCallDigest,
  auditWireRequest,
  detectRoute,
  parseWireRequest,
  sanitizeHeaders,
  sanitizeUrl,
  sha256,
  writeWireResponse,
} from './protocol-codec.mjs';

export const ADVERTISED_MODELS = Object.freeze([
  { id: 'external-eyra-gpt', object: 'model', owned_by: 'aieyra-external-agent', protocol: 'responses' },
  { id: 'external-eyra-gemini', object: 'model', owned_by: 'aieyra-external-agent', protocol: 'google_generate' },
  { id: 'external-eyra-chat', object: 'model', owned_by: 'aieyra-external-agent', protocol: 'chat_completions' },
  { id: 'external-eyra-claude', object: 'model', owned_by: 'aieyra-external-agent', protocol: 'anthropic_messages' },
]);

function isLoopbackOrWildcardHost(hostname) {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return false;
  if (h === 'localhost' || h.endsWith('.localhost') || h === '0.0.0.0' || h === '::' || h === '::1') return true;
  if (/^127\.(?:\d{1,3}\.){2}\d{1,3}$/.test(h)) return true;
  if (/^::ffff:127\.(?:\d{1,3}\.){2}\d{1,3}$/.test(h)) return true;
  if (/^::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}$/.test(h)) return true;
  if (/^::ffff:(?:0\.0\.0\.0|0:0)$/.test(h)) return true;
  if (/^(?:0+:){7}0*1$/.test(h) || /^(?:0+:){7}0+$/.test(h)) return true;
  return false;
}

export function validateUpstreamUrl(raw, { origin = null, port = null } = {}) {
  const nextUpstream = typeof raw === 'string' ? raw.trim() : '';
  if (!nextUpstream) return '';
  let parsed;
  try { parsed = new URL(nextUpstream); } catch {
    const err = new Error('invalid_upstream_url');
    err.httpStatus = 400;
    throw err;
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
    const err = new Error('invalid_upstream_protocol');
    err.httpStatus = 400;
    throw err;
  }
  if (parsed.username || parsed.password) {
    const err = new Error('upstream_credentials_forbidden');
    err.httpStatus = 400;
    throw err;
  }
  const upstreamPort = parsed.port || (parsed.protocol === 'https:' ? '443' : '80');
  if ((origin && parsed.origin === origin) || (port && parsed.protocol === 'http:' && isLoopbackOrWildcardHost(parsed.hostname) && upstreamPort === String(port))) {
    const err = new Error('upstream_self_loop_forbidden');
    err.httpStatus = 400;
    throw err;
  }
  return nextUpstream;
}

function readBody(req, maxBytes = 16 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;
    req.on('data', chunk => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        req.pause();
        const err = new Error('request_body_too_large');
        err.httpStatus = 413;
        err.closeConnection = true;
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks));
    });
    req.on('error', err => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function sendJson(res, status, data, { close = false } = {}) {
  if (res.destroyed || res.headersSent) return;
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  if (close) headers.Connection = 'close';
  res.writeHead(status, headers);
  const body = JSON.stringify(data);
  if (close) {
    res.end(body, () => {
      try { res.socket?.destroy(); } catch {}
    });
  } else {
    res.end(body);
  }
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

const MAX_STATE_FILE_BYTES = 64 * 1024;
const BASE_HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

function collectHopByHopHeaders(connectionValues) {
  const set = new Set(BASE_HOP_BY_HOP_HEADERS);
  for (const raw of connectionValues) {
    if (typeof raw !== 'string') continue;
    for (const token of raw.split(',')) {
      const name = token.trim().toLowerCase();
      if (name) set.add(name);
    }
  }
  return set;
}

function isUnsafeStatePath(p) {
  if (typeof p !== 'string' || !p.trim()) return true;
  if (/[\x00-\x1f\x7f]/.test(p)) return true;
  if (p.length >= 2 && (p[0] === '\\' || p[0] === '/') && (p[1] === '\\' || p[1] === '/')) return true;
  if (p.length >= 3 && (p[0] === '\\' || p[0] === '/') && p[1] === '?' && p[2] === '?' && (p.length === 3 || p[3] === '\\' || p[3] === '/')) return true;
  return false;
}

export function defaultGatewayStateFile() {
  const localAppData = process.env.LOCALAPPDATA;
  if (process.platform === 'win32' && localAppData && path.isAbsolute(localAppData) && !isUnsafeStatePath(localAppData)) {
    return path.join(localAppData, 'AieyraOS-PublicSource', 'AIDEBUG', 'external-brain-gateway.json');
  }
  const xdg = process.env.XDG_RUNTIME_DIR;
  if (xdg && path.isAbsolute(xdg) && !isUnsafeStatePath(xdg)) {
    return path.join(xdg, 'aieyra', 'external-brain-gateway.json');
  }
  return path.join(os.homedir(), '.aieyra', 'run', 'external-brain-gateway.json');
}

function writePrivateStateFile(filePath, data) {
  if (isUnsafeStatePath(filePath)) throw new Error('invalid_state_file_path');
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const dirStat = fs.lstatSync(dir);
  if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) throw new Error('unsafe_state_file_dir');
  try {
    const existing = fs.lstatSync(filePath);
    if (existing.isSymbolicLink() || !existing.isFile()) throw new Error('unsafe_state_file_target');
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }
  const tmp = `${filePath}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
  const payload = Buffer.from(JSON.stringify(data, null, 2) + '\n', 'utf8');
  let fd = null;
  try {
    fd = fs.openSync(tmp, 'wx', 0o600);
    fs.writeFileSync(fd, payload);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmp, filePath);
  } catch (err) {
    if (fd !== null) { try { fs.closeSync(fd); } catch {} }
    try { fs.unlinkSync(tmp); } catch {}
    throw err;
  }
}

function readPrivateStateFile(filePath, maxBytes = MAX_STATE_FILE_BYTES) {
  if (isUnsafeStatePath(filePath)) throw new Error('invalid_state_file_path');
  const lst = fs.lstatSync(filePath, { bigint: true });
  if (lst.isSymbolicLink() || !lst.isFile() || lst.size > BigInt(maxBytes)) {
    throw new Error('unsafe_or_oversized_state_file');
  }
  const fd = fs.openSync(filePath, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
  try {
    const fst = fs.fstatSync(fd, { bigint: true });
    if (!fst.isFile() || fst.dev !== lst.dev || fst.ino !== lst.ino || fst.size > BigInt(maxBytes)) {
      throw new Error('unsafe_or_changed_state_file');
    }
    const chunks = [];
    let total = 0;
    const buf = Buffer.allocUnsafe(Math.min(16384, maxBytes + 1));
    for (;;) {
      const n = fs.readSync(fd, buf, 0, Math.min(buf.length, maxBytes + 1 - total), null);
      if (n <= 0) break;
      total += n;
      if (total > maxBytes) throw new Error('oversized_state_file');
      chunks.push(Buffer.from(buf.subarray(0, n)));
    }
    return JSON.parse(Buffer.concat(chunks, total).toString('utf8'));
  } finally {
    fs.closeSync(fd);
  }
}

function publicTurn(turn, { includeRaw = false } = {}) {
  const { _prefixBlob, _rawTools, ...parsedPublic } = turn.parsed;
  return {
    id: turn.id,
    seq: turn.seq,
    state: turn.state,
    mode: turn.mode,
    receivedAt: turn.receivedAt,
    completedAt: turn.completedAt,
    elapsedMs: turn.elapsedMs,
    parsed: parsedPublic,
    audit: turn.audit,
    reply: turn.reply,
    error: turn.error,
    ...(includeRaw ? { rawBody: turn.rawBody, tools: _rawTools } : {}),
  };
}

// AI-NODE: hub.agent-bridge | Agent 协议审计 | BrainGateway | foundation.bridge
// AI-CHAIN: core.provider -> hub.agent-bridge | 隔离模型调用经过本地协议桥
// AI-CHAIN: hub.agent-bridge -> hub.desktop-host | 隔离资料内仅发布审计布尔值和数值
export class BrainGateway {
  #observers = new Set();
  onAudit(observer) {
    this.#observers.add(observer);
    return () => this.#observers.delete(observer);
  }
  #publish(turn) {
    if (!this.#observers.size) return;
    const row = projectTurn(turn);
    for (const observer of this.#observers) {
      try { observer(row); } catch { /* A display outage cannot fail a model turn. */ }
    }
  }
  constructor({
    port = 0,
    mode = 'interactive',
    upstream = '',
    turnTimeoutMs = 240_000,
    stateFile = null,
    exportDir = null,
    scriptQueue = [],
    autoHandler = null,
    auditScope = null,
  } = {}) {
    this.requestedPort = port;
    this.mode = mode;
    this.upstream = validateUpstreamUrl(upstream, { port: port || null });
    this.turnTimeoutMs = turnTimeoutMs;
    this.stateFile = stateFile;
    this.exportDir = typeof exportDir === 'string' && exportDir.trim() ? path.resolve(exportDir.trim()) : null;
    this.token = randomBytes(24).toString('hex');
    this.scriptQueue = Array.isArray(scriptQueue) ? [...scriptQueue] : [];
    this.autoHandler = typeof autoHandler === 'function' ? autoHandler : null;

    this.seq = 0;
    this.turns = [];
    this.pending = new Map(); // id -> { turn, resolve, reject, timer }
    this.waiters = new Set(); // { resolve, timer }
    // The owner supplies a local scope for multi-session runs. It never enters
    // the wire request, public telemetry or exported audit.
    this.auditScope = typeof auditScope === 'function' ? auditScope : null;
    this.lastTurnByKey = new Map();
    this.startedAt = new Date().toISOString();
    this.server = null;
    this.port = null;
  }

  get origin() {
    return this.port ? `http://127.0.0.1:${this.port}` : null;
  }

  get stateSnapshot() {
    return {
      schema: 'aieyra.brain-gateway/1',
      pid: process.pid,
      port: this.port,
      origin: this.origin,
      api_base: this.origin ? `${this.origin}/v1` : null,
      bridge_base: this.origin ? `${this.origin}/bridge` : null,
      token: this.token,
      mode: this.mode,
      upstream: this.upstream || null,
      started_at: this.startedAt,
      models: ADVERTISED_MODELS.map(m => m.id),
    };
  }

  async start() {
    this.server = http.createServer((req, res) => {
      this._handleHttp(req, res).catch(err => {
        if (!res.destroyed && !res.headersSent) {
          const status = err?.httpStatus || (err?.message === 'request_body_too_large' ? 413 : 500);
          sendJson(res, status, { ok: false, error: err?.message || 'internal_error' }, { close: Boolean(err?.closeConnection || status === 413) });
        }
      });
    });
    this.server.keepAliveTimeout = 300_000;
    this.server.headersTimeout = 305_000;
    this.server.requestTimeout = 0;

    await new Promise((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(this.requestedPort, '127.0.0.1', resolve);
    });
    this.port = this.server.address().port;
    try {
      this.upstream = validateUpstreamUrl(this.upstream, { origin: this.origin, port: this.port });
    } catch (err) {
      await this.stop();
      throw err;
    }

    if (this.stateFile) {
      writePrivateStateFile(this.stateFile, this.stateSnapshot);
    }
    return this.stateSnapshot;
  }

  async stop() {
    for (const [id, entry] of this.pending.entries()) {
      clearTimeout(entry.timer);
      entry.reject(new Error('gateway_shutdown'));
      this.pending.delete(id);
    }
    for (const waiter of this.waiters) {
      clearTimeout(waiter.timer);
      waiter.resolve(null);
    }
    this.waiters.clear();
    if (this.server) {
      this.server.closeAllConnections?.();
      await new Promise(resolve => this.server.close(() => resolve()));
      this.server = null;
    }
    if (this.stateFile) {
      try {
        const saved = readPrivateStateFile(this.stateFile);
        if (saved.pid === process.pid && saved.port === this.port) {
          const st = fs.lstatSync(this.stateFile);
          if (!st.isSymbolicLink() && st.isFile()) {
            fs.unlinkSync(this.stateFile);
          }
        }
      } catch {}
    }
  }

  enqueueScript(specs) {
    const items = Array.isArray(specs) ? specs : [specs];
    this.scriptQueue.push(...items);
    return this.scriptQueue.length;
  }

  buildAuditSummary() {
    const byProtocol = {};
    const allIssues = [];
    let cacheChecks = 0;
    let cacheStable = 0;
    let headerCleanCount = 0;

    for (const t of this.turns) {
      const p = t.parsed.protocol;
      if (!byProtocol[p]) {
        byProtocol[p] = { turns: 0, passed: 0, failed: 0, streams: 0, withTools: 0, issues: [] };
      }
      byProtocol[p].turns++;
      if (t.audit.passed) byProtocol[p].passed++;
      else byProtocol[p].failed++;
      if (t.parsed.stream) byProtocol[p].streams++;
      if (t.parsed.toolCount > 0) byProtocol[p].withTools++;
      if (t.audit.checks.headersClean) headerCleanCount++;
      if (t.audit.cache?.comparedToTurnId) {
        cacheChecks++;
        if (t.audit.checks.systemPrefixStable && t.audit.checks.toolSchemaStable && t.audit.checks.historyPrefixStable) {
          cacheStable++;
        }
      }
      for (const issue of t.audit.issues) {
        const record = { turnId: t.id, seq: t.seq, protocol: p, model: t.parsed.model, ...issue };
        allIssues.push(record);
        byProtocol[p].issues.push(record);
      }
    }

    return {
      schema: 'aieyra.brain-audit/1',
      generatedAt: new Date().toISOString(),
      totalTurns: this.turns.length,
      pendingTurns: this.pending.size,
      headersCleanRate: this.turns.length ? headerCleanCount / this.turns.length : 1,
      crossTurnCacheChecks: cacheChecks,
      crossTurnCacheStable: cacheStable,
      allPassed: allIssues.every(i => i.severity !== 'high'),
      byProtocol,
      issues: allIssues,
    };
  }

  _notifyWaiters(turn) {
    for (const waiter of [...this.waiters]) {
      if (waiter.protocol && waiter.protocol !== turn.parsed.protocol) continue;
      clearTimeout(waiter.timer);
      this.waiters.delete(waiter);
      waiter.resolve(turn);
    }
  }

  _waitForPendingTurn({ timeoutMs = 30_000, protocol = null, signal = null } = {}) {
    for (const entry of this.pending.values()) {
      if (!protocol || entry.turn.parsed.protocol === protocol) {
        return Promise.resolve(entry.turn);
      }
    }
    const clampedMs = Number.isFinite(timeoutMs) ? Math.max(100, Math.min(timeoutMs, 300_000)) : 30_000;
    return new Promise(resolve => {
      let waiter;
      let settled = false;
      const cleanup = value => {
        if (settled) return;
        settled = true;
        clearTimeout(waiter.timer);
        this.waiters.delete(waiter);
        signal?.removeEventListener?.('abort', onAbort);
        resolve(value);
      };
      const onAbort = () => cleanup(null);
      waiter = {
        protocol,
        resolve: value => cleanup(value),
        timer: setTimeout(() => cleanup(null), clampedMs),
      };
      this.waiters.add(waiter);
      if (signal?.aborted) {
        cleanup(null);
      } else {
        signal?.addEventListener?.('abort', onAbort, { once: true });
      }
    });
  }

  async _handleHttp(req, res) {
    const pathname = sanitizeUrl(req.url || '/').split('?')[0];
    if (pathname.startsWith('/bridge/')) {
      return this._handleBridge(req, res, pathname);
    }
    const route = detectRoute(req.method, req.url || '/');
    if (route.kind === 'models_list') {
      return sendJson(res, 200, { object: 'list', data: ADVERTISED_MODELS });
    }
    if (route.kind === 'model_turn') {
      return this._handleModelTurn(req, res);
    }
    return sendJson(res, 404, { error: { message: `Unknown route: ${req.method} ${pathname}`, type: 'not_found' } });
  }

  _authorized(req) {
    const auth = req.headers.authorization || '';
    const prefix = 'Bearer ';
    if (!auth.startsWith(prefix)) return false;
    return safeEqual(auth.slice(prefix.length), this.token);
  }

  _parseBridgeJson(raw) {
    if (!raw.length) return {};
    try {
      const parsed = JSON.parse(raw.toString('utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        const err = new Error('invalid_json_object');
        err.httpStatus = 400;
        throw err;
      }
      return parsed;
    } catch (err) {
      if (err?.httpStatus) throw err;
      const bad = new Error('invalid_json');
      bad.httpStatus = 400;
      throw bad;
    }
  }

  async _handleBridge(req, res, pathname) {
    if (!this._authorized(req)) {
      return sendJson(res, 403, { ok: false, error: 'unauthorized' });
    }
    const parsedUrl = new URL(req.url, 'http://127.0.0.1');

    if (req.method === 'GET' && pathname === '/bridge/health') {
      return sendJson(res, 200, {
        ok: true,
        pid: process.pid,
        port: this.port,
        origin: this.origin,
        mode: this.mode,
        upstream: this.upstream || null,
        totalTurns: this.turns.length,
        pendingTurns: this.pending.size,
        scriptQueueLength: this.scriptQueue.length,
        startedAt: this.startedAt,
      });
    }

    if (req.method === 'POST' && pathname === '/bridge/mode') {
      const raw = await readBody(req);
      const body = this._parseBridgeJson(raw);
      if (body.mode) {
        if (!['interactive', 'auto', 'script', 'proxy'].includes(body.mode)) {
          return sendJson(res, 400, { ok: false, error: 'invalid_mode' });
        }
        this.mode = body.mode;
      }
      if (typeof body.upstream === 'string') {
        try {
          this.upstream = validateUpstreamUrl(body.upstream, { origin: this.origin, port: this.port });
        } catch (err) {
          return sendJson(res, err?.httpStatus || 400, { ok: false, error: err?.message || 'invalid_upstream_url' });
        }
      }
      if (Array.isArray(body.script)) {
        if (body.replace_script) this.scriptQueue = [];
        this.scriptQueue.push(...body.script);
      }
      return sendJson(res, 200, {
        ok: true,
        mode: this.mode,
        upstream: this.upstream || null,
        scriptQueueLength: this.scriptQueue.length,
      });
    }

    if (req.method === 'GET' && pathname === '/bridge/turns') {
      const onlyPending = parsedUrl.searchParams.get('pending') === '1';
      const includeRaw = parsedUrl.searchParams.get('raw') === '1';
      const rawLimit = parsedUrl.searchParams.get('limit');
      const parsedLimit = rawLimit === null || rawLimit === '' ? 50 : Number(rawLimit);
      const limit = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(200, Math.floor(parsedLimit))) : 50;
      const list = onlyPending
        ? [...this.pending.values()].map(e => e.turn)
        : this.turns.slice(-limit);
      return sendJson(res, 200, {
        ok: true,
        total: this.turns.length,
        pending: this.pending.size,
        turns: list.map(t => publicTurn(t, { includeRaw })),
      });
    }

    if (req.method === 'GET' && pathname === '/bridge/turns/wait') {
      const rawTimeout = parsedUrl.searchParams.get('timeout');
      const parsedTimeout = rawTimeout === null || rawTimeout === '' ? 30_000 : Number(rawTimeout);
      const timeoutMs = Number.isFinite(parsedTimeout) ? parsedTimeout : 30_000;
      const protocol = parsedUrl.searchParams.get('protocol') || null;
      const includeRaw = parsedUrl.searchParams.get('raw') === '1';
      const ac = new AbortController();
      const onClose = () => { if (!res.writableEnded) ac.abort(); };
      res.once('close', onClose);
      try {
        const turn = await this._waitForPendingTurn({ timeoutMs, protocol, signal: ac.signal });
        if (ac.signal.aborted || res.destroyed) return;
        if (!turn) {
          return sendJson(res, 200, { ok: true, timeout: true, turn: null });
        }
        return sendJson(res, 200, { ok: true, timeout: false, turn: publicTurn(turn, { includeRaw }) });
      } finally {
        res.removeListener('close', onClose);
      }
    }

    const turnDetail = /^\/bridge\/turns\/([^/]+)$/.exec(pathname);
    if (req.method === 'GET' && turnDetail) {
      const turn = this.turns.find(t => t.id === turnDetail[1]);
      if (!turn) return sendJson(res, 404, { ok: false, error: 'turn_not_found' });
      return sendJson(res, 200, { ok: true, turn: publicTurn(turn, { includeRaw: true }) });
    }

    const turnReply = /^\/bridge\/turns\/([^/]+)\/reply$/.exec(pathname);
    if (req.method === 'POST' && turnReply) {
      const entry = this.pending.get(turnReply[1]);
      if (!entry) return sendJson(res, 404, { ok: false, error: 'pending_turn_not_found' });
      const raw = await readBody(req);
      // Another reply, expiry or provider disconnect can win while the
      // response body is being read. Only the owner still pending may commit.
      if (this.pending.get(turnReply[1]) !== entry)
        return sendJson(res, 404, { ok: false, error: 'pending_turn_not_found' });
      const replySpec = this._parseBridgeJson(raw);
      clearTimeout(entry.timer);
      this.pending.delete(entry.turn.id);
      entry.resolve(replySpec);
      return sendJson(res, 200, { ok: true, id: entry.turn.id, accepted: true });
    }

    if (req.method === 'GET' && pathname === '/bridge/audit') {
      return sendJson(res, 200, { ok: true, audit: this.buildAuditSummary() });
    }

    if (req.method === 'POST' && pathname === '/bridge/export') {
      const raw = await readBody(req);
      const body = this._parseBridgeJson(raw);
      const bundle = {
        schema: 'aieyra.external-brain-session/1',
        exportedAt: new Date().toISOString(),
        gateway: {
          mode: this.mode,
          startedAt: this.startedAt,
          totalTurns: this.turns.length,
        },
        audit: this.buildAuditSummary(),
        turns: this.turns.map(t => publicTurn(t, { includeRaw: Boolean(body.include_raw) })),
      };
      if (body.path) {
        if (!this.exportDir) {
          return sendJson(res, 403, { ok: false, error: 'export_path_disabled' });
        }
        if (typeof body.path !== 'string' || !body.path.trim() || /[\x00-\x1f]/.test(body.path)) {
          return sendJson(res, 400, { ok: false, error: 'invalid_export_path' });
        }
        fs.mkdirSync(this.exportDir, { recursive: true });
        const rootReal = fs.realpathSync(this.exportDir);
        const target = path.resolve(rootReal, body.path.trim());
        const rel = path.relative(rootReal, target);
        if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || !target.toLowerCase().endsWith('.json')) {
          return sendJson(res, 403, { ok: false, error: 'export_path_outside_allowed_dir' });
        }
        const reservedWin = /^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9]|lpt[0-9])$/i;
        if (rel.split(/[\\/]+/).some(seg => reservedWin.test(seg.split('.')[0].replace(/[ ]+$/, '')))) {
          return sendJson(res, 400, { ok: false, error: 'invalid_export_path' });
        }
        // Walk ancestors via lstatSync so dangling symlinks are caught instead of skipped as non-existent.
        let cursor = path.dirname(target);
        while (true) {
          try {
            const cst = fs.lstatSync(cursor);
            if (cst.isSymbolicLink()) {
              return sendJson(res, 403, { ok: false, error: 'export_symlink_escape_forbidden' });
            }
            break;
          } catch (err) {
            if (err?.code !== 'ENOENT') throw err;
            const parent = path.dirname(cursor);
            if (parent === cursor) break;
            cursor = parent;
          }
        }
        const ancestorReal = fs.realpathSync(cursor);
        const ancestorRel = path.relative(rootReal, ancestorReal);
        if (ancestorRel.startsWith('..') || path.isAbsolute(ancestorRel)) {
          return sendJson(res, 403, { ok: false, error: 'export_symlink_escape_forbidden' });
        }
        try {
          if (fs.lstatSync(target).isSymbolicLink()) {
            return sendJson(res, 403, { ok: false, error: 'export_symlink_target_forbidden' });
          }
        } catch (err) {
          if (err?.code !== 'ENOENT') throw err;
        }
        fs.mkdirSync(path.dirname(target), { recursive: true });
        const tmp = `${target}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
        try {
          fs.writeFileSync(tmp, JSON.stringify(bundle, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' });
          fs.renameSync(tmp, target);
        } finally {
          try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
        }
        return sendJson(res, 200, { ok: true, path: target, turns: bundle.turns.length });
      }
      return sendJson(res, 200, { ok: true, bundle });
    }

    if (req.method === 'POST' && pathname === '/bridge/shutdown') {
      sendJson(res, 200, { ok: true, shutting_down: true });
      setImmediate(() => this.stop());
      return;
    }

    return sendJson(res, 404, { ok: false, error: 'unknown_bridge_endpoint' });
  }

  async _handleModelTurn(req, res) {
    const started = Date.now();
    const rawBuf = await readBody(req);
    let rawBody = {};
    if (rawBuf.length > 0) {
      try {
        rawBody = JSON.parse(rawBuf.toString('utf8'));
      } catch {
        return sendJson(res, 400, { error: { message: 'Invalid JSON request body', type: 'invalid_request_error' } });
      }
    }

    const parsed = parseWireRequest({
      method: req.method,
      url: req.url || '/',
      headers: req.headers,
      body: rawBody,
    });
    const key = JSON.stringify([parsed.protocol, parsed.model, this.auditScope?.(parsed) ?? null]);
    const prev = this.lastTurnByKey.get(key) || null;
    const audit = auditWireRequest(parsed, rawBody, prev);

    const turn = {
      id: `turn_${String(++this.seq).padStart(4, '0')}_${randomUUID().slice(0, 6)}`,
      seq: this.seq,
      state: 'pending',
      mode: this.mode,
      receivedAt: new Date().toISOString(),
      completedAt: null,
      elapsedMs: null,
      parsed,
      audit,
      rawBody,
      _rawBytes: rawBuf.length,
      reply: null,
      error: null,
    };
    this.turns.push(turn);
    if (this.turns.length > 300) this.turns.shift();
    // Bound total retained rawBody bytes across turns (32 MiB) to prevent multi-GiB heap retention.
    let retainedRawBytes = 0;
    for (let idx = this.turns.length - 1; idx >= 0; idx--) {
      const t = this.turns[idx];
      if (t.rawBody === null) continue;
      retainedRawBytes += t._rawBytes || 0;
      if (retainedRawBytes > 32 * 1024 * 1024 && idx < this.turns.length - 1) {
        t.rawBody = null;
        t._rawBytes = 0;
      }
    }

    // 透明代理审计模式：记录完整线级审计并透传至真实上游
    if (this.mode === 'proxy' && this.upstream) {
      try { return await this._proxyTurn(req, res, rawBuf, turn, key, started); }
      finally { this.#publish(turn); }
    }

    try {
      let replySpec = null;
      if ((this.mode === 'script' || this.mode === 'auto') && this.scriptQueue.length > 0) {
        const next = this.scriptQueue.shift();
        replySpec = typeof next === 'function' ? await next(turn) : next;
      } else if (this.mode === 'auto' || (this.mode === 'script' && this.scriptQueue.length === 0 && this.autoHandler)) {
        replySpec = this.autoHandler
          ? await this.autoHandler(turn)
          : {
              text: `[External-Agent Auto · ${parsed.protocol}/${parsed.model}] 收到第 ${turn.seq} 轮请求（消息 ${parsed.messageCount} 条，工具 ${parsed.toolCount} 个，缓存前缀${audit.passed ? '通过' : '存在告警'}）。`,
            };
      } else {
        // interactive 实时接管模式：挂起 HTTP 连接，等待外部 Agent / 中枢 Agent 审阅并回复
        replySpec = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            this.pending.delete(turn.id);
            reject(new Error(`interactive_turn_timeout_${this.turnTimeoutMs}ms`));
          }, this.turnTimeoutMs);
          // The request stream is already consumed. The response stream
          // remains open while the caller waits for the external turn.
          const disconnected = () => {
            if (!res.writableEnded && this.pending.has(turn.id)) {
              clearTimeout(timer);
              this.pending.delete(turn.id);
              turn.state = 'client_disconnected';
              reject(new Error('client_disconnected'));
            }
          };
          this.pending.set(turn.id, { turn, resolve, reject, timer });
          if (res.destroyed) return disconnected();
          res.once('close', disconnected);
          this._notifyWaiters(turn);
        });
      }

      const encoded = await writeWireResponse(res, parsed, audit, replySpec);
      turn.state = encoded.fault ? 'fault_injected' : 'completed';
      turn.reply = {
        id: encoded.id,
        text: encoded.text,
        reasoning: encoded.reasoning,
        tool_calls: encoded.toolCalls.map(tc => ({ id: tc.id, name: tc.name, arguments: tc.argsStr })),
        finish_reason: encoded.finishReason,
        usage: encoded.usage,
        usageEstimated: replySpec?.usage?.prompt_tokens == null || replySpec?.usage?.cached_tokens == null,
        fault: encoded.fault,
      };
      turn.completedAt = new Date().toISOString();
      turn.elapsedMs = Date.now() - started;
      this.lastTurnByKey.delete(key);
      this.lastTurnByKey.set(key, {
        id: turn.id,
        protocol: parsed.protocol,
        model: parsed.model,
        systemDigest: parsed.systemDigest,
        toolSchemaDigest: parsed.toolSchemaDigest,
        messages: parsed.messages,
        _prefixBlob: parsed._prefixBlob,
        // The observer can authenticate a completed text boundary without
        // storing a second copy of the response or exporting its contents.
        announcedCall: parsed.protocol === 'responses' && turn.state === 'completed' &&
          encoded.finishReason === 'tool_calls' && !encoded.reasoning && encoded.toolCalls.length===1
          ? announcedCallDigest(encoded.text,turn.reply.tool_calls[0]) : null,
        finalDigest: parsed.protocol === 'responses' && turn.state === 'completed' &&
          encoded.finishReason === 'stop' && !encoded.reasoning && !encoded.toolCalls.length &&
          encoded.text?.trim() ? sha256(encoded.text) : null,
      });
      while (this.lastTurnByKey.size > 128) {
        this.lastTurnByKey.delete(this.lastTurnByKey.keys().next().value);
      }
    } catch (err) {
      turn.state = turn.state === 'client_disconnected' ? 'client_disconnected' : 'failed';
      turn.error = err?.message || String(err);
      turn.completedAt = new Date().toISOString();
      turn.elapsedMs = Date.now() - started;
      if (!res.destroyed && !res.headersSent) {
        sendJson(res, 504, { error: { message: turn.error, type: 'external_agent_bridge_error' } });
      }
    } finally { this.#publish(turn); }
  }

  async _proxyTurn(req, res, rawBuf, turn, key, started) {
    const base = this.upstream.replace(/\/+$/, '');
    const reqUrl = req.url || '/';
    const targetUrl =
      base.endsWith('/v1') && reqUrl.startsWith('/v1/')
        ? base + reqUrl.slice(3)
        : base + reqUrl;

    const reqConn = req.headers.connection;
    const reqHopByHop = collectHopByHopHeaders(Array.isArray(reqConn) ? reqConn : [reqConn]);
    const forwardHeaders = {};
    for (const [k, v] of Object.entries(req.headers)) {
      const lower = k.toLowerCase();
      if (lower === 'host' || lower === 'content-length' || reqHopByHop.has(lower)) continue;
      if (v !== undefined) forwardHeaders[k] = v;
    }

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(new Error(`proxy_turn_timeout_${this.turnTimeoutMs}ms`)), this.turnTimeoutMs);
    timer.unref?.();
    const onClose = () => { if (!res.writableEnded) ac.abort(new Error('client_disconnected')); };
    res.once('close', onClose);
    const upperMethod = String(req.method || 'GET').toUpperCase();
    const hasBody = !['GET', 'HEAD'].includes(upperMethod);

    try {
      const upstreamRes = await fetch(targetUrl, {
        method: req.method,
        headers: forwardHeaders,
        ...(hasBody ? { body: rawBuf } : {}),
        redirect: 'error',
        signal: ac.signal,
      });
      const respHopByHop = collectHopByHopHeaders([upstreamRes.headers.get('connection')]);
      const willStreamBody = Boolean(upstreamRes.body) && upperMethod !== 'HEAD' && upstreamRes.status !== 204 && upstreamRes.status !== 304;
      const stripContentLength = willStreamBody || upstreamRes.headers.has('content-encoding');
      const respHeaders = {};
      upstreamRes.headers.forEach((v, k) => {
        const lower = k.toLowerCase();
        if (lower === 'content-encoding' || respHopByHop.has(lower)) return;
        if (stripContentLength && lower === 'content-length') return;
        respHeaders[k] = v;
      });
      res.writeHead(upstreamRes.status, respHeaders);
      const previewChunks = [];
      let previewBytes = 0;
      const MAX_PREVIEW_BYTES = 4096;
      if (upstreamRes.body) {
        for await (const chunk of upstreamRes.body) {
          if (previewBytes < MAX_PREVIEW_BYTES) {
            const buf = Buffer.from(chunk);
            const take = Math.min(buf.length, MAX_PREVIEW_BYTES - previewBytes);
            previewChunks.push(take === buf.length ? buf : buf.subarray(0, take));
            previewBytes += take;
          }
          if (!res.destroyed && !res.write(chunk)) {
            await new Promise(resolve => {
              const done = () => { res.off('drain', done); res.off('close', done); res.off('error', done); resolve(); };
              res.once('drain', done);
              res.once('close', done);
              res.once('error', done);
            });
          }
        }
      }
      if (!res.destroyed) res.end();
      const bodyPreview = Buffer.concat(previewChunks).toString('utf8').slice(0, 4000);
      turn.state = upstreamRes.ok ? 'proxied' : 'proxied_error';
      turn.reply = {
        proxied: true,
        upstreamStatus: upstreamRes.status,
        upstreamHeaders: sanitizeHeaders(respHeaders),
        bodyPreview,
      };
      turn.completedAt = new Date().toISOString();
      turn.elapsedMs = Date.now() - started;
      this.lastTurnByKey.set(key, {
        id: turn.id,
        protocol: turn.parsed.protocol,
        model: turn.parsed.model,
        systemDigest: turn.parsed.systemDigest,
        toolSchemaDigest: turn.parsed.toolSchemaDigest,
        messages: turn.parsed.messages,
        _prefixBlob: turn.parsed._prefixBlob,
      });
      while (this.lastTurnByKey.size > 128) {
        const oldestKey = this.lastTurnByKey.keys().next().value;
        this.lastTurnByKey.delete(oldestKey);
      }
    } catch (err) {
      const reason = ac.signal.aborted ? (ac.signal.reason?.message || String(ac.signal.reason || 'aborted')) : (err?.message || String(err));
      turn.state = reason === 'client_disconnected' ? 'client_disconnected' : 'proxy_failed';
      turn.error = reason;
      turn.completedAt = new Date().toISOString();
      turn.elapsedMs = Date.now() - started;
      if (!res.destroyed && !res.headersSent) {
        sendJson(res, 502, { error: { message: `Proxy error: ${turn.error}`, type: 'proxy_error' } });
      } else if (!res.destroyed && !res.writableEnded) {
        res.destroy();
      }
    } finally {
      clearTimeout(timer);
      res.removeListener('close', onClose);
    }
  }
}

function normalizeLoopbackGatewayOrigin(raw) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('invalid_gateway_origin');
  let parsed;
  try { parsed = new URL(raw.trim()); } catch { throw new Error('invalid_gateway_origin'); }
  if (parsed.protocol !== 'http:' || parsed.username || parsed.password) throw new Error('invalid_gateway_origin');
  const host = parsed.hostname.toLowerCase();
  if (!['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host)) throw new Error('non_loopback_gateway_origin');
  return parsed.origin;
}

export class BrainGatewayClient {
  constructor(state) {
    this.origin = normalizeLoopbackGatewayOrigin(state?.origin);
    this.token = typeof state?.token === 'string' ? state.token : '';
  }

  static fromStateFile(filePath) {
    const raw = readPrivateStateFile(filePath);
    return new BrainGatewayClient(raw);
  }

  async _call(method, route, body = null, { timeoutMs = 60_000 } = {}) {
    const res = await fetch(`${this.origin}${route}`, {
      method,
      redirect: 'error',
      headers: {
        Authorization: `Bearer ${this.token}`,
        ...(body !== null ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== null ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json();
    if (!res.ok || data?.ok === false) {
      throw new Error(data?.error || `bridge_http_${res.status}`);
    }
    return data;
  }

  health() { return this._call('GET', '/bridge/health'); }
  setMode(payload) { return this._call('POST', '/bridge/mode', payload); }
  turns({ pending = false, raw = false, limit = 50 } = {}) {
    const q = new URLSearchParams({ limit: String(limit) });
    if (pending) q.set('pending', '1');
    if (raw) q.set('raw', '1');
    return this._call('GET', `/bridge/turns?${q}`);
  }
  waitTurn({ timeoutMs = 30_000, protocol = null, raw = false } = {}) {
    const q = new URLSearchParams({ timeout: String(timeoutMs) });
    if (protocol) q.set('protocol', protocol);
    if (raw) q.set('raw', '1');
    return this._call('GET', `/bridge/turns/wait?${q}`, null, { timeoutMs: timeoutMs + 5000 });
  }
  getTurn(id) { return this._call('GET', `/bridge/turns/${encodeURIComponent(id)}`); }
  replyTurn(id, spec) { return this._call('POST', `/bridge/turns/${encodeURIComponent(id)}/reply`, spec); }
  audit() { return this._call('GET', '/bridge/audit'); }
  exportBundle(opts = {}) { return this._call('POST', '/bridge/export', opts); }
  shutdown() { return this._call('POST', '/bridge/shutdown', {}); }
}
