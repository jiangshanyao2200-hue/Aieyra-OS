"""Exercise an in-place OS update against the real Link HTTP generation cache."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import threading
import time
from urllib.error import HTTPError
from urllib.request import build_opener, ProxyHandler
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import TestCase, main
from unittest.mock import patch

product = Path(__file__).resolve().parents[3] / "Program/official/link/product"
sys.path[:0] = [str(product / "office/service"), str(product / "runtime")]
import main as service


class Generation(TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.assembly = Path(tmp.name).resolve()
        root = self.assembly / "core/os/program/official/link/product/office"
        (root / "web").mkdir(parents=True)
        (root / "web/index.html").write_bytes(b"first")
        self.manifest = root.parents[1] / "os-assets.json"
        self.routes = {"/old.mjs": "old.mjs"}
        (self.assembly / "old.mjs").write_bytes(b"export default 1")
        self.publish()
        self.enterContext(patch.object(service, "ROOT", root))
        app = SimpleNamespace(local_link=True, office=SimpleNamespace(),
                              device_link=SimpleNamespace(close=lambda: None))
        self.server = service.Server(0, app)
        self.addCleanup(self.server.server_close)
        node = os.environ.get("AIEYRA_CONTROL_NODE") or shutil.which("node") or ""
        self.enterContext(patch.dict(os.environ, {"AIEYRA_CONTROL_NODE": node}))
        self.first = self.server.canvas_revision

    def publish(self):
        self.manifest.write_text(json.dumps(self.routes), encoding="utf-8")

    def asset(self, name):
        self.server._canvas_checked = 0
        self.server.refresh_canvas()
        worker = getattr(self.server, "_canvas_worker", None)
        if worker:
            worker.join(10)
            self.assertFalse(worker.is_alive())
        return self.server.canvas_asset(name)

    def test_add_remap_and_retire(self):
        self.routes["/new.mjs"] = "new.mjs"
        (self.assembly / "new.mjs").write_bytes(b"export default 2")
        self.publish()
        data, rev = self.asset("/new.mjs")
        self.assertNotEqual(self.first, rev)
        self.assertEqual(data, b"export default 2")
        self.routes = {"/old.mjs": "new.mjs"}
        self.publish()
        self.assertEqual(self.asset("/new.mjs")[0], None)
        self.assertEqual(self.asset("/old.mjs")[0], data)

    def test_incomplete_updates_do_not_evict_live_generation(self):
        (self.server.web_root / "index.html").write_bytes(b"second")
        for fragment in (b"{", b"[]", b"{}", b'{"/new.mjs":"missing.mjs"}'):
            self.manifest.write_bytes(fragment)
            self.assertEqual(self.asset("/index.html"), (b"first", self.first))
        self.manifest.unlink()
        self.assertEqual(self.asset("/index.html"), (b"first", self.first))
        self.publish()
        self.assertEqual(self.asset("/index.html")[0], b"second")

    def test_invalid_sources_leave_the_previous_mapping_intact(self):
        for source in ("../old.mjs", "private.txt", os.path.abspath("external.mjs")):
            self.routes["/old.mjs"] = source
            self.publish()
            self.assertEqual(self.asset("/old.mjs"), (b"export default 1", self.first))

    def module_page(self):
        if not (os.environ.get("AIEYRA_CONTROL_NODE") or shutil.which("node")):
            self.skipTest("Node required for module-link tests")
        page = b'<html data-release=""><script type="module" src="/link.mjs"></script></html>'
        self.entry = self.server.web_root / "link.mjs"
        self.entry.write_bytes(b'import value from "./old.mjs"; export default value')
        (self.server.web_root / "index.html").write_bytes(page)
        data, self.live = self.asset("/index.html")
        self.assertEqual(data, page)
        self.assertNotEqual(self.first, self.live)

    def test_restart_preflight_rejects_a_broken_initial_canvas(self):
        self.module_page()
        inputs = dict(self.server._canvas_bytes)
        inputs.update({"/vendor/d3.min.js": b"void 0", "desktop:preload.cjs": b"void 0"})
        inputs["/index.html"] = inputs["/index.html"].replace(
            b"<script ", b'<script defer src="/vendor/d3.min.js"></script><script ')
        self.server._check_initial_canvas(inputs)
        for route in ("desktop:preload.cjs", "/vendor/d3.min.js", "/link.mjs", "/old.mjs"):
            with self.assertRaises(ValueError):
                self.server._check_initial_canvas({k: v for k, v in inputs.items() if k != route})
        with self.assertRaises(ValueError):
            self.server._check_initial_canvas({**inputs, "/link.mjs": b'import {missing} from "./old.mjs"'})

    def test_open_document_keeps_its_imports_across_multiple_publications(self):
        self.module_page()
        entry = self.entry.read_bytes()
        self.server.app.runtime_identity = {"release": "test"}
        serve = threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.02}, daemon=True)
        serve.start()
        self.addCleanup(serve.join, 2)
        self.addCleanup(self.server.shutdown)
        opener = build_opener(ProxyHandler({}))

        def get(route):
            with opener.open(self.server.origin + route, timeout=3) as response:
                return response.read(), response.headers["Content-Security-Policy"]

        page, policy = get("/")
        tag = "?canvas_rev=" + self.live
        self.assertIn(("/link.mjs" + tag).encode(), page)
        self.assertIn(("/old.mjs" + tag).encode(), page)
        self.assertLess(page.index(b'type="importmap"'), page.index(b'type="module"'))
        self.assertIn("script-src 'self' 'sha256-", policy)
        self.assertNotIn("unsafe-inline", policy.split("script-src ", 1)[1].split(";")[0])
        self.entry.write_bytes(b"export default 8")
        self.assertEqual(self.asset("/link.mjs")[0], b"export default 8")
        self.entry.write_bytes(b"export default 9")
        (self.assembly / "old.mjs").write_bytes(b"export default 99")
        data, revision = self.asset("/link.mjs")
        self.assertEqual(data, b"export default 9")
        self.assertNotEqual(revision, self.live)
        self.assertIn(revision.encode(), get("/")[0])
        self.assertEqual(get("/link.mjs" + tag)[0], entry)
        self.assertEqual(get("/old.mjs" + tag)[0], b"export default 1")
        self.assertEqual(get("/old.mjs?canvas_rev=" + revision)[0], b"export default 99")
        for href in ("/link.mjs?canvas_rev=", "/link.mjs?canvas_rev=none",
                     "/link.mjs" + tag + "&canvas_rev=" + revision):
            with self.assertRaises(HTTPError) as error:
                get(href)
            self.assertEqual(error.exception.code, 404)
            error.exception.close()

    def test_only_opened_generations_retained_and_expired_never_falls_forward(self):
        self.module_page()
        page, first, _, _ = self.server.canvas_document()
        self.assertIn(first.encode(), page)
        self.assertIsNone(self.server.canvas_script("desktop:preload.cjs", [first]))
        for i in range(7):
            files = dict(self.server._canvas_bytes)
            files["/link.mjs"] = f"export default {i}".encode()
            rev = f"{i:016x}"
            self.server._publish_canvas(({}, None, files, rev))
            self.server._canvas_checked = time.monotonic()
            if i > 2:
                self.server.canvas_document()
            if i < 6:
                self.assertEqual(self.server.canvas_script("/link.mjs", [first]), self.entry.read_bytes())
        self.assertEqual(len(self.server._canvas_documents), 4)
        self.assertIsNone(self.server.canvas_script("/link.mjs", [first]))
        self.assertEqual(self.server.canvas_script("/link.mjs", [rev]), b"export default 6")

    def test_incomplete_page_and_missing_static_or_named_import(self):
        self.module_page()
        index = self.server.web_root / "index.html"
        page, entry = index.read_bytes(), self.entry.read_bytes()
        for fragment in (b"", b'<html data-release=""><script', b"<html></html>"):
            index.write_bytes(fragment)
            self.assertEqual(self.asset("/index.html"), (page, self.live))
        index.write_bytes(page)
        self.entry.unlink()
        self.assertEqual(self.asset("/link.mjs"), (entry, self.live))
        for change in (b"", b"export {", b'import "./missing.mjs"', b'import {missing} from "./old.mjs"'):
            self.entry.write_bytes(change)
            self.assertEqual(self.asset("/link.mjs"), (entry, self.live))
        self.entry.write_bytes(entry)
        self.routes = {"/other.mjs": "old.mjs"}
        self.publish()
        self.assertEqual(self.asset("/old.mjs"), (b"export default 1", self.live))
        self.routes["/old.mjs"] = "old.mjs"
        self.publish()
        self.assertNotEqual(self.asset("/link.mjs")[1], self.live)

    def test_link_cycles_without_running_code_and_detect_same_stat_save(self):
        self.module_page()
        other = self.server.web_root / "peer.mjs"
        other.write_bytes(b'import "./link.mjs"; export default 1; throw Error("must not evaluate")')
        self.entry.write_bytes(b'import value from "./peer.mjs"; export default value')
        data, newer = self.asset("/peer.mjs")
        self.assertEqual(data, other.read_bytes())
        self.assertNotEqual(newer, self.live)
        stat = other.stat()
        other.write_bytes(data.replace(b"default 1", b"default 2"))
        os.utime(other, ns=(stat.st_atime_ns, stat.st_mtime_ns))
        changed, latest = self.asset("/peer.mjs")
        self.assertEqual(changed, other.read_bytes())
        self.assertNotEqual(latest, newer)
        other.unlink()
        self.assertEqual(self.asset("/peer.mjs"), (changed, latest))

    def test_concurrent_reads_keep_old_bytes_and_skip_superseded_edit(self):
        self.module_page()
        started, release = threading.Event(), threading.Event()
        original = self.entry.read_bytes()
        final = b'export default "final"'
        run = subprocess.run

        def checking(*args, **kwargs):
            started.set()
            if not release.wait(4):
                raise TimeoutError("test gate")
            return run(*args, **kwargs)

        self.entry.write_bytes(b'export default "intermediate"')
        with patch.object(subprocess, "run", side_effect=checking) as validator:
            self.server._canvas_checked = 0
            try:
                self.assertEqual(self.server.canvas_asset("/link.mjs"), (original, self.live))
                self.assertTrue(started.wait(3))
                worker = getattr(self.server, '_canvas_worker', None)
                self.assertIsNotNone(worker, 'validation must not run in the requesting thread')
                self.server._canvas_checked = 0
                for _ in range(12):
                    self.assertEqual(self.server.canvas_asset("/link.mjs"), (original, self.live))
                self.assertEqual(validator.call_count, 1)
                self.entry.write_bytes(final)
            finally:
                release.set()
            worker.join(10)
            self.assertFalse(worker.is_alive())
            self.assertEqual(validator.call_count, 2)
        data, rev = self.server.canvas_asset("/link.mjs")
        self.assertEqual(data, final)
        self.assertNotEqual(rev, self.live)

    def test_failure_cooldown_and_recovery_do_not_require_a_restart(self):
        self.module_page()
        self.entry.write_bytes(b"export default 2")
        with patch.object(subprocess, "run", side_effect=subprocess.TimeoutExpired("node", 6)) as check:
            for _ in range(3):
                self.assertEqual(self.asset("/index.html")[1], self.live)
            self.assertEqual(check.call_count, 1)
        self.entry.write_bytes(b"export default 3")
        self.assertNotEqual(self.asset("/index.html")[1], self.live)

    def test_boot_without_node_then_keep_last_valid_script(self):
        self.module_page()
        before = self.entry.read_bytes()
        with patch.dict(os.environ, {"AIEYRA_CONTROL_NODE": ""}):
            app = SimpleNamespace(local_link=True, office=SimpleNamespace(),
                                  device_link=SimpleNamespace(close=lambda: None))
            server = service.Server(0, app)
            self.addCleanup(server.server_close)
            with patch.object(subprocess, "run", side_effect=AssertionError("unexpected Node")):
                self.assertEqual(server.canvas_asset("/link.mjs"), (before, self.live))
                self.entry.write_bytes(b"export const broken =")
                self.assertEqual(self.asset("/link.mjs"), (before, self.live))

    def test_vendor_tag_cannot_replace_the_module_entry(self):
        self.module_page()
        index = self.server.web_root / "index.html"
        vendor = self.server.web_root / "vendor"
        vendor.mkdir()
        (vendor / "d3.min.js").write_bytes(b"window.d3 = {};")
        d3 = b'<script defer src="/vendor/d3.min.js"></script>'
        page = index.read_bytes().replace(b"<script", d3 + b"<script")
        index.write_bytes(page)
        data, good = self.asset("/index.html")
        self.assertEqual(data, page)
        for change in (page.replace(d3, b""), page.replace(b'type="module"', b'async'),
                       page[:page.index(d3)] + d3 + b"</html>"):
            index.write_bytes(change)
            self.assertEqual(self.asset("/index.html"), (page, good))

    def test_worker_start_failure_does_not_disable_refresh(self):
        self.module_page()
        self.entry.write_bytes(b"export default 7")
        with patch.object(threading.Thread, "start", side_effect=RuntimeError("unavailable")):
            self.assertEqual(self.asset("/link.mjs")[1], self.live)
        self.assertNotEqual(self.asset("/link.mjs")[1], self.live)

    def test_shutdown_waits_for_checker_and_discards_late_result(self):
        self.module_page()
        started, release = threading.Event(), threading.Event()

        def checking(*args, **kwargs):
            started.set()
            if not release.wait(4):
                raise TimeoutError("test gate")
            return subprocess.CompletedProcess([], 0)

        self.entry.write_bytes(b"export default 9")
        with patch.object(subprocess, "run", side_effect=checking):
            self.server._canvas_checked = 0
            try:
                self.assertEqual(self.server.canvas_revision, self.live)
                self.assertTrue(started.wait(3))
                closer = threading.Thread(target=self.server.server_close)
                closer.start()
                self.assertTrue(self.server._canvas_stop.wait(2))
            finally:
                release.set()
            closer.join(5)
            self.assertFalse(closer.is_alive())
            self.assertIsNone(self.server._canvas_worker)
            self.assertEqual(self.server.canvas_revision, self.live)


if __name__ == "__main__":
    main()
