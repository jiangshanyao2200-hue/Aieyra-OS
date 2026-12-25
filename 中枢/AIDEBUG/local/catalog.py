"""Discover local source modules and existing debug entry points."""
from pathlib import Path
import fnmatch
import json
import os
import stat
import sys

HERE = Path(__file__).resolve().parent
SKIP = {".git", "node_modules", "__pycache__", ".central", ".tools", "vendor", "dist", "out", "build", "evidence", "test-runtime"}
CODE = {".py", ".pyw", ".go", ".js", ".cjs", ".mjs", ".jsx", ".ts", ".tsx", ".css", ".html",
        ".ps1", ".psm1", ".cmd", ".bat", ".sql", ".cs", ".csproj", ".sh", ".rc", ".c", ".h",
        ".cpp", ".hpp", ".rs", ".proto", ".vue", ".s", ".wasm", ".svg"}
SOURCE = CODE | {".mod", ".sum", ".json", ".md", ".yaml", ".yml", ".toml", ".sln", ".lock"}
SOURCE_NAMES = {"Dockerfile", "Makefile", "CMakeLists.txt", "requirements.txt"}
EXCLUDED_PATHS = {"Data", "工作目录", "Prompt", "Terminal", ".aieyra-updates", "output", "AIDEBUG/验收", "Client/Desktop/assets/monaco",
                  "runtime/search",
                  "Program/official/link/Link Shared", "Program/official/link/Aieyra Link",
                  "Program/official/link/product/runtime/python", "Program/official/link/product/runtime/native"}


ROOT_MARKERS = ("Core/go.mod", "Core/cmd/aieyra-os/main.go", "AIDEBUG/foreground.cjs", "Program/official/center/program.json")
CURRENT_MARKERS = ("Core/go.mod", "Contracts/product-layout.json", "Client/Desktop/host/main.cjs")
LAUNCHERS = ("Aieyra OS Next.exe", "Aieyra OS.exe")
LINK_SOURCE = Path("Program/official/link")
REVIEW_DOCS = {"../文档/计划/全局重构计划.md", "../文档/计划/桌面-执行计划.md",
               "../文档/计划/中枢开发共识.md", "../文档/模块说明/Client-Desktop.md", "../文档/INDEX.md"}


def current_sources(base):
    source = base / "核心" / "OS"
    if (unlinked(source.parent) and unlinked(source)
            and all((source / marker).is_file() for marker in CURRENT_MARKERS)):
        return source
    return None


def resolve_root(explicit=None, binary=None, parent=None):
    if explicit is not None:
        root = Path(explicit).resolve()
        if not root.is_dir():
            raise ValueError(f"OS source directory missing: {root}")
        modern = current_sources(root)
        if modern:
            return modern
        nested = root / "Aieyra OS"
        if ((root / "Aieyra OS.exe").is_file() and not (root / ROOT_MARKERS[0]).is_file()
                and unlinked(nested) and all((nested / marker).is_file() for marker in ROOT_MARKERS)):
            return nested
        return root  # Explicit source-only workspaces may contain just the scene under investigation.
    if binary:
        executable = Path(binary).absolute()
        choices = [executable.parent]
        if executable.name.casefold() == "aieyra os.exe":
            nested = executable.parent / "Aieyra OS"
            if unlinked(nested):
                choices.append(nested)
    elif parent is None and HERE.parts[-3:] == ("中枢", "AIDEBUG", "local"):
        choices = [HERE.parents[2]]
    elif parent is None and HERE.parts[-3:] == ("Program", "development", "center"):
        choices = [HERE.parents[2]]
    else:
        parent = parent or HERE.parent
        choices = [parent / name for name in ("Aieyra OS Next", "Aieyra OS")]
    matches = {path.resolve() for path in choices if any(
        all((path / marker).is_file() for marker in group) for group in (ROOT_MARKERS, CURRENT_MARKERS))}
    matches.update(src.resolve() for path in choices if (src := current_sources(path)))
    if len(matches) != 1:
        reason = "ambiguous" if matches else "missing"
        raise ValueError(f"OS source {reason} among {', '.join(map(str, choices))}; specify --root")
    return matches.pop()


def foreground_binary(root, explicit=None):
    root = root.resolve()
    parent_entry = root.parent / "Aieyra OS.exe" if root.name.casefold() == "aieyra os" and all(
        (root / marker).is_file() for marker in ROOT_MARKERS) else None
    if len(root.parents) >= 2 and current_sources(root.parents[1]) == root:
        parent_entry = root.parents[1] / "Aieyra OS.exe"
    if explicit:
        supplied = Path(explicit).absolute()
        path = Path(os.path.abspath(supplied))
        if path.parent != root and path != parent_entry:
            raise ValueError(f"OS binary outside selected source {root}: {path}")
        if not path.is_file() or path.suffix.lower() != ".exe":
            raise ValueError(f"OS binary missing or not an executable: {path}")
        if not unlinked(path) or supplied.resolve() != path:
            raise ValueError(f"OS binary outside selected source {root}: {path}")
        return path.resolve()
    found = [root / name for name in LAUNCHERS if (root / name).is_file()]
    if len(found) > 1:
        raise ValueError(f"Ambiguous OS binaries in {root}; specify --binary")
    selected = found[0] if found else parent_entry
    return foreground_binary(root, selected) if selected and selected.is_file() else None


def unlinked(path):
    try:
        info = path.lstat()
    except FileNotFoundError:
        return False
    return not stat.S_ISLNK(info.st_mode) and not getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT


def grouped_link(root):
    """Only the retained official office at the grouped installation's fixed location."""
    entry = root / LINK_SOURCE
    target = root.parent / LINK_SOURCE
    if (root.name.casefold() == "aieyra os" and not unlinked(entry) and target.is_dir()
            and target.resolve() == target and entry.resolve() == target):
        return target
    return None


def source_file(root, name):
    relative = Path(name)
    if name in REVIEW_DOCS and root.name.casefold() == "aieyra os":
        path = root.parent / relative.relative_to("..")
    elif relative.is_absolute() or relative.drive or ".." in relative.parts:
        return None
    elif relative.is_relative_to(LINK_SOURCE):
        base = grouped_link(root) or root / LINK_SOURCE
        path = base / relative.relative_to(LINK_SOURCE)
    else:
        path = root / relative
    return path if path.resolve() == path else None


def files(root):
    def unreadable(error):
        if not isinstance(error, FileNotFoundError):
            raise error

    trees = [(root, Path())]
    link = grouped_link(root)
    if link:
        trees.append((link, LINK_SOURCE))
    for physical, logical in trees:
        for directory, dirs, names in os.walk(physical, onerror=unreadable):
            parent = Path(directory)
            prefix = logical / parent.relative_to(physical)
            dirs[:] = sorted(d for d in dirs if d not in SKIP and (prefix / d).as_posix() not in EXCLUDED_PATHS
                             and unlinked(parent / d))
            for name in names:
                path = parent / name
                if parent == root and name.lower() in {"config.json","auth.json"}:
                    continue
                if (path.suffix.lower() in SOURCE or name in SOURCE_NAMES) and not name.endswith(".min.js") and unlinked(path):
                    yield (prefix / name).as_posix(), path
    for name in sorted(REVIEW_DOCS):
        path = source_file(root, name)
        if path and path.is_file():
            yield name, path


def discover(root, names):
    names = set(names)
    scenes = {}
    def add(key, title, command, cwd, inputs, *, kind="source", automatic=False):
        scenes[key] = dict(id=key, title=title, command=command, cwd=cwd, inputs=inputs, kind=kind, automatic=automatic)
    quality_test = "Program/development/center/quality_verify.py"
    if "Client/Desktop/tools/check.cjs" in names:
        add("engineering-desktop-suite", "桌面完整回归（隔离资料）",
            ["node", "tools/check.cjs", "test", "{output}/observation.json"], "Client/Desktop",
            ["Client/Desktop/*", "Program/*", "Contracts/*", "Halo/*", "Tool/*", "Agent/*", "SDK/*"])
    if quality_test in names:
        add("engineering-quality", "工程质量证据与版本失效",
            [sys.executable, "-B", "-X", "utf8", quality_test], ".",
            ["Program/development/center/quality*.py", "Program/development/center/learning.py", "Program/development/center/job_receipt.py", "Program/development/center/atlas.py",
             "Program/development/center/catalog.py", "Contracts/code-chains.json",
             "Contracts/engineering-quality.json", "scripts/code-atlas.py"])
    if "Core/request_retry_accounting_test.go" in names:
        add("engineering-usage-ledger", "前台与后台用量账本轮换",
            ["go", "test", "-p=1", "-count=1", "-run",
             "^(TestBackgroundUsageRotatesSharedLedger|TestRetryBackoffCancelAccountsOriginalAttemptOnce)$", "."],
            "Core", ["Core/matrix_agent_runtime.go", "Core/matrix_agents.go", "Core/request_retry_accounting_test.go"])
    if "Core/workspace_context_test.go" in names:
        add("engineering-home-connection", "首页连续对话复用模型连接",
            ["go", "test", "-p=1", "-count=1", "-run", "^TestEyraReuses(Provider|Streaming)ConnectionAcrossHomeTurns$", "."],
            "Core", ["Core/workspace_context_test.go", "Core/api.go", "Core/chat_tools.go", "Core/responses.go", "Core/matrix_agent_runtime.go",
                     "Core/matrix_agents.go", "API/codec/types.go", "API/transport/client.go"])
    capture_test = "Program/development/center/subconscious_verify.py"
    access_test = "Program/development/center/center_access_verify.py"
    if os.name == "nt" and access_test in names and (root / "runtime/central/center-worker.exe").is_file():
        add("center-subconscious", "中枢正式采样、训练、记忆授权、恢复反思及迁移接续",
            [sys.executable, "-B", "-X", "utf8", access_test, "--root", str(root), "--evidence", "{output}/observation.json"], ".",
            [access_test, "Program/development/center/center_aidebug.py", "Program/development/center/profile_store.py",
             "Program/development/center/desktop_worker.py", "Program/development/center/subconscious.py",
             "Program/development/center/build_desktop_worker.py", "Program/development/center/central.py"])
    agent_queue = "Program/development/center/agent_queue_verify.py"
    wait_test = "Program/development/center/scenes/agent_wait_test.go"
    if {agent_queue, wait_test, "Core/matrix_human_test.go"} <= names:
        add("center-agent-queue", "Core 等待回复、任务代次与中枢工位观测",
            [sys.executable, "-B", "-X", "utf8", agent_queue, "--source", str(root),
             "--evidence", "{output}/observation.json"], ".",
            [agent_queue, wait_test, "Core/matrix_human*.go", "Core/workspace_link_board.go",
             "Program/official/center/*", "Program/development/center/subconscious.py"])
    host_queue = "Program/development/center/host_agent_queue_verify.py"
    if os.name == "nt" and host_queue in names:
        add("center-agent-host", "正式宿主中 Mira 的人工决定、同代继续及工位释放",
            [sys.executable, "-B", "-X", "utf8", host_queue, "--root", str(root),
             "--output", "{output}/observation.json"], ".",
            [host_queue, "AIDEBUG/live-development.py", "AIDEBUG/desktop-wire.cjs", "Core/matrix_human*.go",
             "Core/workspace_link_board.go", "Core/program_agents.go", "Core/conversation_agents.go",
             "Agent/program/catalog.json", "Client/Desktop/host/main.cjs", "Client/Desktop/host/center-worker.cjs",
             "Program/official/center/service.cjs", "Program/development/center/desktop_worker.py",
             "Program/development/center/subconscious.py", "Program/development/center/session_wire_verify.py"])
    if capture_test in names:
        add("engineering-center-observation-retry", "中枢重试、并发采样和训练证据接续",
            [sys.executable, "-B", "-X", "utf8", capture_test], ".",
            [capture_test, "Program/development/center/subconscious.py", "Program/development/center/desktop_worker.py",
             "Program/development/center/build_desktop_worker.py"])
    queue_test = "Program/development/center/source_queue_verify.py"
    if {queue_test, "Program/official/center/service.cjs", "Client/Desktop/host/main.cjs"} <= names:
        add("engineering-center-queue", "中枢工位计数的来源时钟、训练输入与态势读回",
            [sys.executable, "-B", "-X", "utf8", queue_test, "--root", str(root),
             "--evidence", "{output}/observation.json"], ".",
            [queue_test, "Program/official/center/service.cjs", "Program/official/center/health-model.cjs",
             "Program/development/center/subconscious.py", "Program/development/center/body_report.py",
             "Program/development/center/host_observations.py", "Client/Desktop/host/main.cjs"])
    session_recall = "Program/development/center/session_recall_verify.py"
    if os.name == "nt" and session_recall in names:
        add("engineering-session-recall", "发行 worker 的会话授权、版本撤回与中英混合检索",
            [sys.executable, "-B", "-X", "utf8", session_recall, "--root", str(root),
             "--evidence", "{output}/observation.json"], ".",
            [session_recall, "Program/development/center/subconscious.py", "Program/development/center/desktop_worker.py",
             "Program/development/center/build_desktop_worker.py", "Program/development/center/atlas.py"])
    field = "Program/development/center/field_train_verify.py"
    device_probe = "Program/development/center/device_capabilities_verify.ps1"
    if os.name == "nt" and device_probe in names:
        add("center-device-capabilities", "Windows 温区、节流读数和睡眠事件",
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-File", device_probe,
             "-Evidence", "{output}/observation.json"], ".", [device_probe])
        device_readback = "Program/development/center/device_observation_verify.py"
        worker = root / "runtime/central/center-worker.exe"
        if device_readback in names and worker.is_file():
            add("engineering-device-readback", "本机设备工作进程读取封存观测",
                [sys.executable, "-B", "-X", "utf8", device_readback, "--root", ".", "--worker", str(worker),
                 "--evidence", "{output}/observation.json"], ".",
                [device_probe, device_readback, "Program/development/center/device_observation.py",
                 "Program/development/center/desktop_worker.py", "Program/development/center/job_receipt.py"])
    if field in names:
        add("engineering-center-link-sensing", "本地中枢学习模型识别现场 Link 断连",
            [sys.executable, "-B", "-X", "utf8", field, "--root", ".", "--evidence", "{output}", "--check-link"], ".",
            [field, "Program/development/center/scenes/integrity-cycle.cjs", "Program/development/center/subconscious.py",
             "Program/official/center/*", "Client/Desktop/src/update-integrity.cjs"])
    bell_recovery = "Program/development/center/scenes/bell-recovery.cjs"
    if bell_recovery in names:
        add("center-bell-recovery", "前台告警、历史铃铛、缺失采样及重开后的恢复记录",
            ["node", bell_recovery, "{output}/observation.json"], ".",
            [bell_recovery, "Program/official/center/service.cjs", "Program/official/center/status-log.cjs",
             "Program/official/center/health-model.cjs", "Client/Desktop/host/main.cjs", "Client/Desktop/host/json-storage.cjs"])
    link_recovery = "Program/official/link/AIDEBUG/recovery_workflow_smoke.py"
    link_relay = "Program/official/link/AIDEBUG/project_office_smoke.py"
    remote_lease = "Program/official/link/AIDEBUG/remote_lease_verify.py"
    if os.name == "nt" and link_relay in names:
        add("engineering-link-coordination", "Link 三席与跨项目点名：收件、回复、重开与本人签收",
            [sys.executable, "-B", "-X", "utf8", link_relay, "--output", "{output}/observation.json"], ".",
            [link_relay, "Program/official/link/AIDEBUG/stations.py", "Program/official/link/AIDEBUG/smoke50.py",
             "Program/official/link/AIDEBUG/handoff_smoke.py", "Program/official/link/product/office/scripts/*",
             "Program/official/link/product/office/service/*", "Program/official/link/product/runtime/coordination_core/*",
             "Program/development/center/project_map.py", "../文档/计划/中枢开发共识.md"])
    if remote_lease in names:
        add("engineering-link-cloud-lease", "Link 云工位激活、撤销与本机租约",
            [sys.executable, "-B", "-X", "utf8", remote_lease], ".",
            [remote_lease, "Program/official/link/product/office/service/agent_access.py",
             "Program/official/link/product/office/service/delivery_store.py", "Program/official/link/AIDEBUG/federated_server.py",
             "Program/official/link/cloud/server/*"])
    if os.name == "nt" and link_recovery in names:
        add("engineering-link-recovery", "Link 原工单与回执跨重启接续",
            [sys.executable, "-B", "-X", "utf8", link_recovery, "{output}/observation.json"], ".",
            [link_recovery, "Program/official/link/AIDEBUG/smoke50.py", "Program/official/link/AIDEBUG/stations.py",
             "Program/official/link/AIDEBUG/handoff_smoke.py", "Program/official/link/product/office/scripts/link-office.py",
             "Program/official/link/product/office/service/*", "Program/official/link/product/runtime/coordination_core/*"])
    calibration = "Program/development/center/receipt_calibration_verify.py"
    if calibration in names:
        add("engineering-receipt-calibration", "预测与独立数据库回读校准",
            [sys.executable, "-B", "-X", "utf8", calibration, "--evidence", "{output}/calibration"], ".",
            [calibration, "Program/development/center/job_receipt.py"])
    for name in sorted(names):
        if name.endswith((".test.cjs", ".test.mjs", ".test.js")):
            add("node/" + name, Path(name).stem, ["node", "--test", "--test-reporter=tap", name], ".", [name])
    for mod in sorted(n for n in names if Path(n).name == "go.mod"):
        folder = Path(mod).parent
        for package in sorted({Path(p).parent for p in names if p.startswith(folder.as_posix() + "/") and p.endswith("_test.go")}):
            rel = package.relative_to(folder).as_posix()
            add("go/" + package.as_posix(), package.as_posix(), ["go", "test", "-count=1", "./" + rel], folder.as_posix(), [package.as_posix() + "/*.go", mod])
    center = "Program/official/center/"
    core_tests = "Core/host/module_runtime_test.go"
    if core_tests in names and center + "service.cjs" in names:
        inputs = [center + "*", "Client/Desktop/test/center-situation.test.cjs"]
        add("center-projection", "中枢健康投影", ["node", "--test", "--test-reporter=tap", inputs[1]], ".", inputs, automatic=True)
        add("center-window", "中枢窗口 · 过期观测", [sys.executable, "-X", "utf8", str(HERE / "scenes/visual.py"), str(root), "{output}"], ".", inputs + ["Client/Desktop/ui/*"], automatic=True)
        add("center-perception", "中枢感知 · 离屏可读与点击回执", [sys.executable, "-X", "utf8", str(HERE / "scenes/perception.py"), str(root), "{output}"], ".",
            [center + "*", "Client/Desktop/ui/*", "Program/development/center/scenes/perception.py",
             "Program/development/center/scenes/health.cjs"])
        add("center-frame-clock", "中枢帧时钟与后台停帧", [sys.executable, "-X", "utf8",
            str(HERE / "scenes/frame_clock.py"), str(root), "{output}"], ".", [center + "*", "Client/Desktop/ui/*"])
        add("center-training-visibility", "中枢训练明细 · 标识可见性", [sys.executable, "-X", "utf8",
            str(HERE / "scenes/text_visibility.py"), str(root), "{output}"], ".", [center + "ui/*", "Client/Desktop/ui/*"])
        add("core-navigation", "Core · 程序导航", ["go", "test", "./host", "-run", "^TestDesktopModuleValidationIncludesActualProgramNavigation$", "-count=1", "-v"], "Core",
            ["Core/host/module_runtime*.go", "Core/go.mod", "Program/official/catalog.json", center + "manifest.json", center + "program.json", "Client/Desktop/host/module-catalog.json"], automatic=True)
    binary = foreground_binary(root, os.environ.get("AIEYRA_CENTRAL_OS_BINARY")) if "AIDEBUG/foreground.cjs" in names else None
    if binary:
        if os.name == "nt" and "AIDEBUG/settings-controls/launch.py" in names:
            from desktop_checks import catalogue
            catalogue(add, binary)
        add("os-foreground", "OS · 前台演示", [str(binary), "--aidebug"], ".", ["AIDEBUG/foreground.cjs", "Core/cmd/aieyra-os/*"], kind="built")
        sdk = "Program/development/center/sdk_author_verify.py"
        if os.name == "nt" and sdk in names:
            add("engineering-sdk-author", "SDK 作者签名导出、宿主导入与回退",
                [sys.executable, "-B", "-X", "utf8", sdk, str(root), str(binary), "{output}/observation.json"], ".",
                [sdk, "AIDEBUG/live-development.py", "SDK/tools/package.cjs", "SDK/examples/program-notebook/*",
                 "Core/modules/*", "Core/extensionhost/*", "Core/workspace_modules.go"])
    return scenes


def modules(root, names):
    result = {}
    for name in sorted(names):
        p = Path(name)
        if len(p.parts) > 1:
            result.setdefault(p.parts[0], {"path": p.parts[0], "kind": "source"})
        if p.name not in {"manifest.json", "go.mod", "package.json"}:
            continue
        key = p.parent.as_posix()
        row = {"path": key, "kind": p.name}
        if p.name != "go.mod":
            try:
                data = json.loads((root / name).read_bytes())
                if isinstance(data, dict):
                    row.update(id=data.get("id") or data.get("name"), version=data.get("version"), entry=data.get("entrypoints", data.get("main")))
            except (ValueError, OSError):
                row["state"] = "unreadable"
        result[key] = row
    catalog = root / "Client/Desktop/host/module-catalog.json"
    if catalog.is_file():
        for page in json.loads(catalog.read_bytes()):
            key = "desktop:" + page["id"]
            result[key] = {"path": "Client/Desktop", "kind": "desktop", **page}
    editions_dir = root.parent.parent / "中枢/Core/editions"
    modules_reg = editions_dir / "modules.json"
    if modules_reg.is_file():
        try:
            reg = json.loads(modules_reg.read_bytes())
            for mod in reg.get("modules", []):
                mid = mod.get("id")
                if not mid:
                    continue
                result["module:" + mid] = {
                    "path": (mod.get("roots") or mod.get("files") or ["中枢/Core/editions"])[0],
                    "kind": "module-registry",
                    "id": mid,
                    "title": mod.get("title"),
                    "ring": mod.get("ring"),
                    "requires": mod.get("requires", []),
                    "capabilities": mod.get("capabilities", []),
                }
            for recipe_file in sorted(editions_dir.glob("*.json")):
                if recipe_file.name == "modules.json":
                    continue
                recipe = json.loads(recipe_file.read_bytes())
                eid = recipe.get("id") or recipe_file.stem
                result["edition:" + eid] = {
                    "path": f"中枢/Core/editions/{recipe_file.name}",
                    "kind": "edition",
                    "id": eid,
                    "title": recipe.get("title"),
                    "product": recipe.get("product"),
                    "output": recipe.get("output"),
                    "modules": recipe.get("modules", []),
                }
        except (ValueError, OSError):
            pass
    return result


def matching(paths, scene):
    return sorted(p for p in paths if any(fnmatch.fnmatchcase(p, pattern) for pattern in scene["inputs"]))

