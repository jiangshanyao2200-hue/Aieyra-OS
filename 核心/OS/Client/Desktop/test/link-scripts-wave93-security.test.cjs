'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const LINK_DIR = path.resolve(__dirname, '../../../Program/official/link');
const SCRIPTS_DIR = path.join(LINK_DIR, 'product', 'office', 'scripts');
const PYTHON_EXE = path.join(LINK_DIR, 'product', 'runtime', 'python', 'python.exe');

test('growth-delta.mjs blocks Windows reserved names and hardlinked/oversized files via single-fd check', async t => {
  const mod = await import(pathToFileURL(path.join(SCRIPTS_DIR, 'growth-delta.mjs')).href);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w93-gd-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const validFile = path.join(tmp, 'ok.txt');
  fs.writeFileSync(validFile, 'hello\n', 'utf8');
  const sha = s => crypto.createHash('sha256').update(s).digest('hex');

  // 1) Reserved Windows device name rejected BEFORE filesystem open
  for (const badName of ['CON', 'nul.txt', 'COM1', 'dir/PRN.md']) {
    const call = async req => req.action === 'agenda'
      ? { issues: [{ id: 'i1', acceptance: 'acc', tasks: [{ id: 't1', seat: 's1', paths: [badName] }] }] }
      : { file: { digest: sha('hello\n'), content: 'hello\n' } };
    await assert.rejects(() => mod.checkpoint(tmp, call, 't1'), /任务路径无效/);
  }

  // 2) Hardlinked file rejected (nlink !== 1n)
  const hardAlias = path.join(tmp, 'hard-ok.txt');
  let linked = false;
  try { fs.linkSync(validFile, hardAlias); linked = true; } catch {}
  if (linked) {
    const call = async req => req.action === 'agenda'
      ? { issues: [{ id: 'i1', acceptance: 'acc', tasks: [{ id: 't1', seat: 's1', paths: ['ok.txt'] }] }] }
      : { file: { digest: sha('hello\n'), content: 'hello\n' } };
    await assert.rejects(() => mod.checkpoint(tmp, call, 't1'), /存在额外链接|文件过大/);
    fs.unlinkSync(hardAlias);
  }

  // 3) Valid single-link file succeeds
  const callOk = async req => req.action === 'agenda'
    ? { issues: [{ id: 'i1', acceptance: 'acc', tasks: [{ id: 't1', seat: 's1', paths: ['ok.txt'] }] }] }
    : { file: { digest: sha('hello\n'), content: 'hello\n' } };
  const cp = await mod.checkpoint(tmp, callOk, 't1');
  assert.equal(cp.task, 't1');
  assert.equal(cp.files['ok.txt'], sha('hello\n'));
});

test('Link Office Python scripts enforce receipt containment, strict enroll port/size limits, project_space bounds, and task_worktree op allowlist', () => {
  const pyCode = `
import importlib.util, io, json, os, sys, tempfile, unittest
from pathlib import Path

scripts_dir = Path(sys.argv[1])
sys.path.insert(0, str(scripts_dir))

import task_delegation
import project_space
import task_worktree

spec = importlib.util.spec_from_file_location("enroll_agent", scripts_dir / "enroll-agent.py")
enroll_agent = importlib.util.module_from_spec(spec)
spec.loader.exec_module(enroll_agent)

class FakeClient:
    url = "http://127.0.0.1:17936"
    def call(self, endpoint, *a, **kw):
        if endpoint == "seats":
            return {"actor_id": "actor-1"}
        if endpoint == "center/registry":
            return {"governance": [{"actor_id": "actor-1", "active": True, "role": "leader", "projects": ["os"]}]}
        return {}

class TestWave93LinkScripts(unittest.TestCase):
    def test_task_delegation_blocks_absolute_and_traversal_receipt_paths(self):
        with tempfile.TemporaryDirectory() as td:
            d = Path(td)
            secret = d.parent / "outside-secret.json"
            delegator = task_delegation.TaskDelegator(FakeClient(), {"state_dir": str(d)})
            for bad in [str(secret), "/etc/passwd", "..\\\\escape.json", "delegate-short.json", "not-delegate.json", None, 123]:
                with self.assertRaises(task_delegation.DelegationError) as ctx:
                    delegator.receipt_path({"receipt": bad})
                self.assertEqual(ctx.exception.code, "invalid_task_delegation_receipt_path")
            valid_name = "delegate-" + ("a" * 48) + ".json"
            self.assertEqual(delegator.receipt_path({"receipt": valid_name}), d / valid_name)

            # Bounded read rejects oversized files (> 1 MiB)
            big = d / "big.json"
            big.write_bytes(b"{" + b" " * (task_delegation.MAX_JSON_BYTES + 16) + b"}")
            with self.assertRaises(task_delegation.DelegationError):
                task_delegation.read(big)

    def test_enroll_agent_strict_port_and_bounded_http_json(self):
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / "cred.json"
            for bad_port in ["80@attacker.invalid", "17930", 0, -1, 65536, True, False, None, 17930.5]:
                with self.assertRaises(ValueError):
                    enroll_agent.enroll("agent", "os", out, port=bad_port)
            # Bounded HTTP JSON reader rejects > 256 KiB payload
            oversized = io.BytesIO(b"{" + b" " * (enroll_agent.MAX_HTTP_JSON_BYTES + 8) + b"}")
            with self.assertRaises(ValueError):
                enroll_agent._read_bounded_json(oversized)
            valid = io.BytesIO(b'{"csrf":"ok"}')
            self.assertEqual(enroll_agent._read_bounded_json(valid), {"csrf": "ok"})

    def test_project_space_path_containment_and_unregistered_snapshot(self):
        with tempfile.TemporaryDirectory() as td:
            repo = Path(td).resolve()
            ps = project_space.ProjectSpace(repo, "office", "os", lock=None, atomic=None, read=json.loads)
            # Absolute path or traversal must raise WorkspaceError
            for bad_parts in [("/etc/passwd",), ("C:\\\\Windows\\\\win.ini",), ("..", "escape"), ("a\\nb",), ("",)]:
                with self.assertRaises(project_space.WorkspaceError):
                    ps.path(*bad_parts)
            # Unregistered snapshot raises WorkspaceError instead of TypeError
            with self.assertRaises(project_space.WorkspaceError) as ctx:
                ps.snapshot("stage1", "a" * 40, lambda: "actor-1")
            self.assertEqual(str(ctx.exception), "project_space_not_registered")

    def test_task_worktree_rejects_unknown_operation(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td)
            for bad_op in ["destroy", "create", "", None, "STATUS"]:
                with self.assertRaises(task_worktree.WorkspaceError) as ctx:
                    task_worktree.task_worktree(p, p, "office", {"project": "os", "id": "t1"}, bad_op, None, None, lock=None, atomic=None, read=None)
                self.assertEqual(str(ctx.exception), "invalid_task_worktree_operation")

suite = unittest.defaultTestLoader.loadTestsFromTestCase(TestWave93LinkScripts)
res = unittest.TextTestRunner(stream=sys.stdout, verbosity=2).run(suite)
sys.exit(0 if res.wasSuccessful() else 1)
`;
  const pyExe = fs.existsSync(PYTHON_EXE) ? PYTHON_EXE : 'python3';
  const out = execFileSync(pyExe, ['-B', '-X', 'utf8', '-c', pyCode, SCRIPTS_DIR], {
    encoding: 'utf8',
    windowsHide: true,
  });
  assert.match(out, /OK/);
});
