import os
import sqlite3
import tempfile
import unittest
from pathlib import Path
import sys

LOCAL_DIR = Path(__file__).resolve().parent
if str(LOCAL_DIR) not in sys.path:
    sys.path.insert(0, str(LOCAL_DIR))

import subconscious
import cli


class TestStage97BoundedUnlinkedIO(unittest.TestCase):
    def test_read_bounded_unlinked_rejects_symlink_and_oversize(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            real = root / "real.json"
            real.write_text('{"ok":true}', encoding="utf-8")

            # Normal bounded read succeeds
            self.assertEqual(subconscious._read_bounded_unlinked(real, 1024), b'{"ok":true}')

            # Oversized read fails cleanly
            with self.assertRaises(ValueError):
                subconscious._read_bounded_unlinked(real, 4)

            # Symlink must be rejected
            link = root / "link.json"
            try:
                os.symlink(real, link)
            except (OSError, NotImplementedError):
                return
            with self.assertRaises(ValueError):
                subconscious._read_bounded_unlinked(link, 1024)

    def test_resume_rejects_symlink_checkpoint(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            db = sqlite3.connect(":memory:")
            db.row_factory = sqlite3.Row
            db.execute("create table meta(key text primary key, value text)")
            subconscious.setup(db)
            target = root / "ckpt.json"
            target.write_text('{"schema":"aieyra.central.checkpoint/1"}', encoding="utf-8")
            link = root / "link-ckpt.json"
            try:
                os.symlink(target, link)
            except (OSError, NotImplementedError):
                return
            with self.assertRaises(ValueError):
                subconscious.resume(db, link)


if __name__ == "__main__":
    unittest.main()
