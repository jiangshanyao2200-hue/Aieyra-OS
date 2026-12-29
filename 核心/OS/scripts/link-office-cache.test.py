"""Offline checks for publishing a complete, immutable adapter revision."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Event
from types import SimpleNamespace
import unittest
from unittest.mock import patch

SERVICE = Path(__file__).resolve().parents[1] / "Program/official/link/product/office/service"
sys.path.insert(0, str(SERVICE))
from office_extensions import OfficeExtensions, digest, encode


class AdapterCache(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.actor = "fixture"
        app = SimpleNamespace(
            local_link=False,
            registry=lambda: {"seats": [{"actor_id": self.actor, "membership_state": "active"}]},
            agent_access=SimpleNamespace(binding=lambda _: None),
            device_link=SimpleNamespace(status=lambda: {}),
        )
        self.office = OfficeExtensions(app, folder.name)
        self.reader = OfficeExtensions(app, folder.name)
        self.directory = self.office.root / "adapters" / self.actor
        self.directory.mkdir(parents=True)
        self.sources = {
            "manifest.json": encode({"protocol": "aieyra-office-adapter/1", "name": "Fixture",
                                     "host": "generic", "entry": "entry.py",
                                     "files": ["entry.py", "helper.py"], "capabilities": ["inspect"]}),
            "entry.py": b"import helper\n",
            "helper.py": b"sample = 1\n",
        }
        for name, data in self.sources.items():
            (self.directory / name).write_bytes(data)
        self.revision = digest(encode({name: digest(data) for name, data in self.sources.items()}))
        self.cached = self.office.root / "revisions" / self.actor / self.revision

    def status(self):
        return self.reader.status()["adapters"][0]

    def test_interrupted_write_allows_clean_retry(self):
        write = Path.write_bytes

        def interrupt(path, data):
            if path.name == "helper.py":
                raise OSError("interrupted")
            return write(path, data)

        with patch.object(Path, "write_bytes", interrupt):
            self.assertIsNone(self.office.module(self.actor))
        retry = self.office.module(self.actor)
        self.assertIsNotNone(retry)
        self.assertEqual(retry["revision"], self.revision)
        self.assertNotIn(self.actor, self.office.errors)
        self.assertEqual(list(self.cached.parent.iterdir()), [self.cached])
        self.assertEqual({p.name: p.read_bytes() for p in self.cached.iterdir()}, self.sources)

    def test_concurrent_status_never_sees_a_partial_revision(self):
        writing, release = Event(), Event()
        write = Path.write_bytes

        def pause(path, data):
            if path.name == "helper.py" and not writing.is_set():
                writing.set()
                if not release.wait(5):
                    raise AssertionError("writer timed out")
            return write(path, data)

        with patch.object(Path, "write_bytes", pause), ThreadPoolExecutor(max_workers=1) as pool:
            writer = pool.submit(self.office.module, self.actor)
            try:
                self.assertTrue(writing.wait(5))
                published = self.cached.exists()
                visible = self.status()
            finally:
                release.set()
            row = writer.result(timeout=5)
        self.assertEqual(visible["state"], "adapted")
        self.assertFalse(published)
        self.assertEqual(visible["revision"], self.revision)
        self.assertEqual(row["revision"], self.revision)
        self.assertEqual(list(self.cached.parent.iterdir()), [self.cached])

    def test_publish_failure_removes_only_staging_and_can_retry(self):
        with patch.object(Path, "rename", side_effect=PermissionError("occupied")):
            self.assertIsNone(self.office.module(self.actor))
        self.assertEqual(list(self.cached.parent.iterdir()), [])
        self.assertEqual(self.office.module(self.actor)["revision"], self.revision)

    def test_conflicting_winner_is_not_accepted_or_replaced(self):
        def publish_other(staged, target):
            self.assertEqual(target, self.cached)
            self.assertEqual({p.name: p.read_bytes() for p in staged.iterdir()}, self.sources)
            target.mkdir()
            for name, data in self.sources.items():
                (target / name).write_bytes(b"changed\n" if name == "helper.py" else data)
            raise FileExistsError()

        with patch.object(Path, "rename", publish_other):
            self.assertIsNone(self.office.module(self.actor))
        self.assertEqual(self.status()["state"], "registered")
        self.assertEqual((self.cached / "helper.py").read_bytes(), b"changed\n")
        self.assertEqual(list(self.cached.parent.iterdir()), [self.cached])

    def test_reuse_verified_bytes_and_reject_changed_cache(self):
        first = self.office.module(self.actor)
        self.assertEqual(Path(first["entry"]), self.cached / "entry.py")
        with patch.object(Path, "write_bytes", side_effect=AssertionError("rewrote revision")):
            self.assertEqual(self.office.module(self.actor), first)
        helper = self.cached / "helper.py"
        helper.write_bytes(b"changed\n")
        self.assertIsNone(self.office.module(self.actor))
        self.assertEqual(self.status()["state"], "registered")
        self.assertEqual(helper.read_bytes(), b"changed\n")
        helper.unlink()
        self.assertIsNone(self.office.module(self.actor))
        self.assertFalse(helper.exists())

    def test_source_change_keeps_prior_revision_separate(self):
        previous = self.office.module(self.actor)
        self.reader.app.agent_access = SimpleNamespace(
            binding=lambda _: {"native_session_id": "fixture"},
            native_bindings=lambda **_: {self.actor: {"native_session_id": "fixture", "version": 1}},
        )
        verified = self.office.root / "verified" / (self.actor + ".json")
        verified.parent.mkdir()
        verified.write_bytes(encode({"revision": self.revision, "native_session_id": "fixture",
                                     "binding_version": 1, "self": True, "peer_in": True, "peer_out": True}))
        self.assertEqual(self.status()["state"], "verified")
        (self.directory / "helper.py").write_bytes(b"sample = 2\n")
        current = self.office.module(self.actor)
        self.assertNotEqual(current["revision"], previous["revision"])
        self.assertEqual((self.cached / "helper.py").read_bytes(), self.sources["helper.py"])
        self.assertEqual(Path(current["entry"]).with_name("helper.py").read_bytes(), b"sample = 2\n")
        self.assertEqual(self.status()["state"], "adapted")
        self.assertFalse(self.status()["checks"]["self"])


if __name__ == "__main__":
    unittest.main()
