'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const LINK_DIR = path.resolve(__dirname, '../../../Program/official/link');
const OFFICE_DIR = path.join(LINK_DIR, 'product', 'office');
const PYTHON_EXE = path.join(LINK_DIR, 'product', 'runtime', 'python', 'python.exe');
const official = require('../../../Contracts/official-services.json');

test('growth-agent.mjs bounds response body size and rejects non-object JSON payloads', async () => {
  const { growthAgent } = await import(pathToFileURL(path.join(OFFICE_DIR, 'scripts', 'growth-agent.mjs')).href);
  const binding = {
    endpoint: official.updates + '/api/v1/growth/agent',
    issue: 1,
    seat: 2,
    token: 'A'.repeat(43),
  };

  // 1) Oversized >4 MiB response rejected before JSON.parse
  await assert.rejects(
    () => growthAgent(binding, { action: 'agenda' }, {
      fetchImpl: async () => ({
        ok: true,
        text: async () => '{"ok":true,"pad":"' + 'x'.repeat(4 * 1024 * 1024 + 64) + '"}',
      }),
    }),
    /超过大小上限/,
  );

  // 2) Null / array JSON payload & HTML 502 error page rejected cleanly (not SyntaxError)
  for (const payload of ['null', '[]']) {
    await assert.rejects(
      () => growthAgent(binding, { action: 'agenda' }, {
        fetchImpl: async () => ({ ok: true, text: async () => payload }),
      }),
      /工位暂不可用/,
    );
  }
  await assert.rejects(
    () => growthAgent(binding, { action: 'agenda' }, {
      fetchImpl: async () => ({ ok: false, text: async () => '<html>502 Bad Gateway</html>' }),
    }),
    err => !(err instanceof SyntaxError) && err.responseParse === true,
  );
  // Negative issue / seat rejected
  await assert.rejects(
    () => growthAgent({ ...binding, issue: -1 }, { action: 'agenda' }, { fetchImpl: async () => ({ ok: true, text: async () => '{}' }) }),
    /当前授权/,
  );

  // 3) Valid response succeeds
  const ok = await growthAgent(binding, { action: 'agenda' }, {
    fetchImpl: async () => ({ ok: true, text: async () => JSON.stringify({ ok: true, issues: [] }) }),
  });
  assert.deepEqual(ok, { ok: true, issues: [] });
});

test('codex-window-host aborts in-flight pending controllers on exit and backs off failing sample()', async () => {
  const { runWindow } = require(path.join(OFFICE_DIR, 'scripts', 'codex-window-host.cjs'));

  // 1) Failing readThreadStatus backs off instead of firing on every listen tick
  let listenCount = 0;
  let sampleCalls = 0;
  await runWindow({
    threadId: 'thr-1',
    keepListening: () => listenCount < 4,
    run: async cmd => {
      if (cmd === 'listen') {
        listenCount++;
        return { thread: 'thr-1' };
      }
      return {};
    },
    sendMessageToThread: async () => ({ threadId: 'thr-1' }),
    readThreadStatus: async () => {
      sampleCalls++;
      throw new Error('status_down');
    },
    reportActive: async () => {},
  });
  assert.equal(sampleCalls, 1, `expected 1 backed-off sample call across 4 rapid listens, got ${sampleCalls}`);

  // 2) Plain-text MCP isError reply reports 'rejected' receipt instead of throwing SyntaxError & leaking into uncertainIds
  const reported = [];
  let delivered = 0;
  const deliveryId = 'a'.repeat(64);
  await runWindow({
    threadId: 'thr-1',
    keepListening: () => delivered < 1,
    run: async (cmd, id) => {
      if (cmd === 'listen') {
        delivered++;
        return { thread: 'thr-1', id: deliveryId };
      }
      reported.push([cmd, id]);
      return { result: cmd };
    },
    sendMessageToThread: async () => ({ isError: true, content: [{ type: 'text', text: 'plain text MCP error: busy' }] }),
  });
  assert.deepEqual(reported, [['rejected', deliveryId]]);

  // 3) Source contract: finally block aborts all remaining pending controllers
  const src = fs.readFileSync(path.join(OFFICE_DIR, 'scripts', 'codex-window-host.cjs'), 'utf8');
  assert.match(src, /for\(const controller of pending\)controller\.abort\(\)/);
});

test('Link service paths.py and native_wakeup.py block station_profile traversal, symlinked storage locator, and malformed WebSocket frames', () => {
  const pyCode = `
import json, os, sys, tempfile, unittest
from pathlib import Path

service_dir = Path(sys.argv[1])
sys.path.insert(0, str(service_dir))

import paths
import native_wakeup

class TestWave95LinkService(unittest.TestCase):
    def test_station_profile_blocks_traversal_and_special_names(self):
        with tempfile.TemporaryDirectory() as td:
            old = os.environ.get("AIEYRA_CONTROL_DATA")
            os.environ["AIEYRA_CONTROL_DATA"] = td
            try:
                for bad in ["../../config/control", "../x", "/abs", "a/b", "a\\\\b", "..", ".", "", "a..b", "bad\\x00name", "CON", "NUL", "com1.bak"]:
                    with self.assertRaises(ValueError):
                        paths.station_profile(bad)
                # UNC path & ancestor of software root rejected by external_path
                with self.assertRaises(ValueError):
                    paths.external_path("\\\\\\\\attacker.invalid\\\\share\\\\data")
                with self.assertRaises(ValueError):
                    paths.external_path(str(paths.SOURCE_ROOT.parents[2]))
                good = paths.station_profile("agy-seat_01.local")
                self.assertEqual(good.name, "agy-seat_01.local.json")
                self.assertTrue(good.resolve().is_relative_to((Path(td) / "agents" / "stations").resolve()))
            finally:
                if old is None:
                    os.environ.pop("AIEYRA_CONTROL_DATA", None)
                else:
                    os.environ["AIEYRA_CONTROL_DATA"] = old

    def test_data_root_rejects_oversized_locator(self):
        with tempfile.TemporaryDirectory() as td:
            loc = Path(td) / "storage.json"
            loc.write_bytes(b"{" + b" " * (paths.MAX_META_JSON + 32) + b"}")
            old_data = os.environ.pop("AIEYRA_CONTROL_DATA", None)
            old_loc = os.environ.get("AIEYRA_CONTROL_STORAGE")
            os.environ["AIEYRA_CONTROL_STORAGE"] = str(loc)
            try:
                with self.assertRaises(ValueError) as ctx:
                    paths.data_root()
                self.assertEqual(str(ctx.exception), "invalid_storage_locator")
            finally:
                if old_loc is None:
                    os.environ.pop("AIEYRA_CONTROL_STORAGE", None)
                else:
                    os.environ["AIEYRA_CONTROL_STORAGE"] = old_loc
                if old_data is not None:
                    os.environ["AIEYRA_CONTROL_DATA"] = old_data

    def test_native_wakeup_rejects_invalid_executable_and_malformed_ws_json(self):
        for bad_exec in [None, "", "relative.exe", "/nonexistent/path/codex.exe"]:
            with self.assertRaises(native_wakeup.WakeError) as ctx:
                native_wakeup.CodexConnection(bad_exec)
            self.assertEqual(str(ctx.exception), "native_executable_unavailable")

        # Simulate malformed UTF-8 / JSON WebSocket frame arriving in receive()
        conn = object.__new__(native_wakeup.CodexConnection)
        conn.buffer = bytearray(b"\\x81\\x04\\xff\\xfe{!")
        conn.closed = __import__("threading").Event()
        conn.chunks = __import__("queue").Queue()
        with self.assertRaises(native_wakeup.WakeError) as ctx:
            conn.receive(__import__("time").monotonic() + 5)
        self.assertEqual(str(ctx.exception), "native_frame_invalid")

suite = unittest.defaultTestLoader.loadTestsFromTestCase(TestWave95LinkService)
res = unittest.TextTestRunner(stream=sys.stdout, verbosity=2).run(suite)
sys.exit(0 if res.wasSuccessful() else 1)
`;
  const pyExe = fs.existsSync(PYTHON_EXE) ? PYTHON_EXE : 'python3';
  const out = execFileSync(pyExe, ['-B', '-X', 'utf8', '-c', pyCode, path.join(OFFICE_DIR, 'service')], {
    encoding: 'utf8',
    windowsHide: true,
  });
  assert.match(out, /OK/);
});
