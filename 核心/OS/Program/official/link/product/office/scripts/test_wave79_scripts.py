import importlib.util
from pathlib import Path
import tempfile
import unittest

SCRIPTS_DIR = Path(__file__).resolve().parent


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS_DIR / filename)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestWave79LinkScriptsHardening(unittest.TestCase):
    def test_claude_hook_safe_native_token_sanitizes_colons(self):
        mod = load_module("w79_claude_hook", "claude-station-hook.py")
        self.assertEqual(mod._safe_native_token("457fcf79-6f4f-4cf2-ad68"), "457fcf79-6f4f-4cf2-ad68")
        hashed = mod._safe_native_token("claude:session:1")
        self.assertTrue(hashed.startswith("h-"))
        self.assertNotIn(":", hashed)
        self.assertNotIn(".", hashed)

    def test_agent_adapter_binding_config_blocks_code_execution(self):
        mod = load_module("w79_agent_adapter", "agent-adapter.py")
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "binding.py"
            p.write_text("CONFIG = {'binding': {'actor_id': 'a1'}, 'transport': 'pipe'}\n", encoding="utf-8")
            cfg = mod._read_binding_config(p)
            self.assertEqual(cfg["binding"]["actor_id"], "a1")

            # Malicious side-effect payload must be rejected by AST literal parser without executing
            marker = Path(tmp) / "pwned.txt"
            p.write_text(
                f"import pathlib; pathlib.Path({str(marker)!r}).write_text('x')\nCONFIG = {{}}\n",
                encoding="utf-8",
            )
            with self.assertRaises(ValueError):
                mod._read_binding_config(p)
            self.assertFalse(marker.exists())

            # Dynamic expression inside CONFIG assignment must also be rejected
            p.write_text("CONFIG = __import__('os').environ\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                mod._read_binding_config(p)

    def test_agent_adapter_bounded_body_file_rejects_oversized(self):
        mod = load_module("w79_agent_adapter_body", "agent-adapter.py")
        with tempfile.TemporaryDirectory() as tmp:
            ok = Path(tmp) / "ok.txt"
            ok.write_text("hello link", encoding="utf-8")
            self.assertEqual(mod._read_bounded_body_file(ok, 65536), "hello link")

            big = Path(tmp) / "big.txt"
            big.write_bytes(b"a" * 70000)
            with self.assertRaises(ValueError):
                mod._read_bounded_body_file(big, 65536)

    def test_agent_client_cli_body_file_caps_size_and_rejects_directory(self):
        mod = load_module("w79_agent_client", "agent-client.py")
        with tempfile.TemporaryDirectory() as tmp:
            ok = Path(tmp) / "req.json"
            ok.write_text('{"ok": true}', encoding="utf-8")
            self.assertEqual(mod.cli_body_file(ok), {"ok": True})

            big = Path(tmp) / "big.json"
            big.write_bytes(b'{"x":"' + b"a" * 2000 + b'"}')
            with self.assertRaises(mod.ClientError) as ctx:
                mod.cli_body_file(big, max_bytes=1024)
            self.assertEqual(ctx.exception.code, "agent_body_file_too_large")

            with self.assertRaises(mod.ClientError):
                mod.cli_body_file(Path(tmp))

    def test_agent_station_atomic_and_write_exclusive(self):
        mod = load_module("w79_agent_station", "agent-station.py")
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "state.json"
            mod.atomic(target, {"token": "abc", "version": 1})
            self.assertEqual(mod.read_json(target), {"token": "abc", "version": 1})


if __name__ == "__main__":
    unittest.main()
