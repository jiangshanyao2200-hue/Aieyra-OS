"""Discovery must not make a sibling checkout the current project."""
from pathlib import Path
import tempfile
import unittest
import catalog


class RootDiscovery(unittest.TestCase):
    def make(self, root, markers):
        for key in markers:
            file = root / key
            file.parent.mkdir(parents=True, exist_ok=True)
            file.touch()

    def test_product_and_candidate(self):
        self.assertEqual(catalog.resolve_root(), Path(__file__).resolve().parents[3] / "核心/OS")
        with tempfile.TemporaryDirectory() as temp:
            home = Path(temp).resolve()
            candidate = home / "Aieyra OS"
            source = candidate / "核心/OS"
            self.make(source, catalog.CURRENT_MARKERS)
            self.assertEqual(catalog.resolve_root(explicit=candidate), source)
            self.assertEqual(catalog.resolve_root(explicit=source), source)
            self.assertEqual(catalog.resolve_root(parent=home), source)
            self.assertIsNone(catalog.foreground_binary(source))
            binary = candidate / "Aieyra OS.exe"
            binary.touch()
            self.assertEqual(catalog.resolve_root(binary=binary), source)
            self.assertEqual(catalog.foreground_binary(source), binary)
            other = home / "Aieyra OS Next"
            self.make(other, catalog.ROOT_MARKERS)
            self.assertEqual(catalog.resolve_root(explicit=other), other)
            with self.assertRaisesRegex(ValueError, "ambiguous"):
                catalog.resolve_root(parent=home)
            with self.assertRaisesRegex(ValueError, "missing"):
                catalog.resolve_root(parent=other)


if __name__ == "__main__":
    unittest.main()
