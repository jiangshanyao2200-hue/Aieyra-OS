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

    def test_modules_supports_both_repo_root_and_core_os_root(self):
        repo_root = Path(__file__).resolve().parents[3]
        core_os_root = repo_root / "核心/OS"
        from_repo = catalog.modules(repo_root, [])
        from_core = catalog.modules(core_os_root, [])
        self.assertTrue(any(k.startswith("desktop:") for k in from_repo), "repo root must discover desktop modules")
        self.assertTrue(any(k.startswith("module:") for k in from_repo), "repo root must discover module registry")
        self.assertTrue(any(k.startswith("edition:") for k in from_repo), "repo root must discover editions")
        self.assertEqual(
            {k for k in from_repo if k.startswith(("desktop:", "module:", "edition:"))},
            {k for k in from_core if k.startswith(("desktop:", "module:", "edition:"))},
        )

    def test_discover_supports_both_repo_root_and_core_os_root(self):
        import fnmatch
        repo_root = Path(__file__).resolve().parents[3]
        repo_names = [name for name, _ in catalog.files(repo_root)]
        scenes = catalog.discover(repo_root, repo_names)
        for required in (
            "engineering-desktop-suite",
            "engineering-usage-ledger",
            "engineering-home-connection",
            "core-navigation",
        ):
            self.assertIn(required, scenes, f"repo root must discover scene {required}")
        home_inputs = scenes["engineering-home-connection"]["inputs"]
        self.assertTrue(
            any(fnmatch.fnmatch("核心/OS/Core/api.go", pat) for pat in home_inputs),
            f"inputs {home_inputs} must match repo-root 核心/OS/Core/api.go",
        )
        self.assertEqual(scenes["engineering-home-connection"]["cwd"], "核心/OS/Core")
        self.assertEqual(scenes["core-navigation"]["cwd"], "中枢/Core")


if __name__ == "__main__":
    unittest.main()
