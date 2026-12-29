# @file-map:start
# 文件: link/office/service/paths.py
# 位置: 二环·工位服务 | 本机控制、接入、凭据、工位与租约的HTTP服务。
# 约束: 服务绑定本机并核对所有者身份；凭据与工作正文不因短暂失联清空；关闭使用租约排空
# 下游: 无已解析的项目内静态导入
# 上游: link/office/service/main.py, link/office/service/office_runtime.py
# 链路: 目录 CODEMAP.md → docs/CODE-MAP.json
# 验证: python -X utf8 -B -m unittest discover -s link/office/tests/service
# 目录: <module> 为导入、状态与入口接线；以下为稳定区域锚点，调用名是静态线索。
#   installation_root | function
#   relocated_os_root | function
#   user_storage_base | function
#   storage_locator | function
#   external_path | function
#   data_root | function
#   shared_directory | function
#   configuration_file | function
#   initialize | function
# 维护: 修改接口/入口/约束后运行 scripts/code_map.py --write；具体经验写入本目录 CODEMAP.md 的经验区。
# @file-map:end
"""Software and private user storage have separate roots."""

from pathlib import Path
import json
import os
import re
import stat
import sys

SOURCE_ROOT = Path(__file__).resolve().parents[1]
STATION_ALIAS = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}\Z")
WIN_RESERVED = re.compile(r"^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|\Z)", re.IGNORECASE)
MAX_META_JSON = 64 * 1024


def _read_bounded_json(path, limit=MAX_META_JSON):
    path = Path(path)
    if path.is_symlink():
        raise ValueError("symlink_metadata_rejected")
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0)
    fd = os.open(path, flags)
    try:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode) or st.st_size > limit:
            raise ValueError("invalid_metadata_file")
        chunks = []
        total = 0
        while True:
            chunk = os.read(fd, min(16384, limit + 1 - total))
            if not chunk:
                break
            total += len(chunk)
            if total > limit:
                raise ValueError("metadata_file_too_large")
            chunks.append(chunk)
    finally:
        os.close(fd)
    return json.loads(b"".join(chunks).decode("utf-8-sig"))


# @chain-region installation_root | calls: Path, Path(os.environ.get('AIEYRA_CONTROL_HOME', SOURCE_ROOT)).resolve, os.environ.get
def installation_root():
    return Path(os.environ.get("AIEYRA_CONTROL_HOME", "").strip() or SOURCE_ROOT).resolve()


def relocated_os_root(project, previous):
    """Recognize only the removed research sibling of this Link installation."""
    if project != "os" or not previous:
        return None
    old = Path(previous)
    if not old.is_absolute() or old.name != "Aieyra OS 研发":
        return None
    current = old.with_name("Aieyra OS")
    if (current / "核心/OS/Program/official/link/product/office" != SOURCE_ROOT
            or not (current / "AGENTS.md").is_file()):
        return None
    try:
        old.lstat()  # Existing directories and dangling junctions still belong to the owner.
    except FileNotFoundError:
        return current
    except OSError:
        pass
    return None


# @chain-region user_storage_base | calls: Path, Path.home, os.environ.get
def user_storage_base():
    if sys.platform == "win32":
        return Path(os.environ.get("LOCALAPPDATA", "").strip() or Path.home() / "AppData/Local")
    if sys.platform == "darwin":
        return Path.home() / "Library/Application Support"
    return Path(os.environ.get("XDG_DATA_HOME", "").strip() or Path.home() / ".local/share")


# AI-CHAIN: link.entry -> link.channel | 本机登记目录指向实际办公室入口，隔离资料及显式配置优先 | link | link.channel
def office_client_root(aidebug=False):
    """Discover the integrated installation only for the station client."""
    if aidebug or any(os.environ.get(k,"").strip() for k in ("AIEYRA_RESEARCH_LINK_PROFILE","AIEYRA_LINK_TEST_ROOT")):
        return standalone_data_root(aidebug)
    if sys.platform=="win32" and len(SOURCE_ROOT.parents)>6:
        root=SOURCE_ROOT.parents[6]
        marker=root/"中枢/Core/profile.json"
        if marker.is_file() and not marker.is_symlink() and (root/"核心/OS/Program/official/link/product/office").resolve()==SOURCE_ROOT:
            try:
                layout=_read_bounded_json(marker)
            except (OSError, ValueError):
                layout={}
            if isinstance(layout, dict) and layout.get("schema")==1 and layout.get("installation")=="AieyraOS-PublicSource" and layout.get("profile")=="CoreData":
                return external_path(user_storage_base()/"AieyraOS-PublicSource/CoreData/Programs/Link Office")
    return standalone_data_root(aidebug)


def standalone_data_root(aidebug=False):
    override = os.environ.get("AIEYRA_RESEARCH_LINK_PROFILE","").strip() or os.environ.get("AIEYRA_LINK_TEST_ROOT","").strip()
    if override:
        return external_path(override)
    return user_storage_base() / ("Aieyra Link Standalone AIDEBUG" if aidebug else "Aieyra Link Standalone")


# @chain-region storage_locator | calls: Path, Path.home, ValueError, os.environ.get, target.is_absolute
def storage_locator():
    override = os.environ.get("AIEYRA_CONTROL_STORAGE")
    if override:
        target = Path(override)
        if not target.is_absolute():
            raise ValueError("storage_locator_must_be_absolute")
        return target
    return standalone_data_root() / "storage.json"


# @chain-region external_path | calls: Path, SOURCE_ROOT.resolve, ValueError, installation_root, target.is_absolute, target.is_relative_to, target.resolve
def external_path(value):
    raw = str(value)
    if not raw or any(ord(ch) < 32 or ord(ch) == 127 for ch in raw) or raw.startswith(("\\\\", "//", "/\\", "\\/")):
        raise ValueError("private_storage_must_be_local_path")
    target = Path(value)
    if not target.is_absolute():
        raise ValueError("private_storage_must_be_absolute")
    target = target.resolve()
    software_roots = [installation_root(), SOURCE_ROOT.resolve()]
    for software in software_roots:
        if target == software or target.is_relative_to(software) or software.is_relative_to(target):
            raise ValueError("private_storage_must_be_outside_software")
    return target


# @chain-region data_root | calls: ValueError, any, external_path, installation_root, isinstance, json.loads, legacy.exists, legacy.iterdir …
def data_root():
    override = os.environ.get("AIEYRA_CONTROL_DATA")
    if override:
        return external_path(override)
    locator = storage_locator()
    if locator.exists() or locator.is_symlink():
        try:
            value = _read_bounded_json(locator)
            if not isinstance(value, dict) or value.get("schema_version") != 1 or not isinstance(value.get("data_root"), str):
                raise ValueError()
            target = external_path(value["data_root"])
        except (OSError, ValueError, AttributeError, TypeError) as error:
            raise ValueError("invalid_storage_locator") from error
        if not target.is_dir():
            raise ValueError("configured_storage_unavailable")
        return target
    legacy = installation_root() / "data"
    if legacy.exists() and any(legacy.iterdir()):
        raise ValueError("legacy_storage_requires_explicit_migration")
    return external_path(standalone_data_root())


# @chain-region shared_directory | calls: data_root
def shared_directory():
    return data_root() / "shared"


def station_profile(alias):
    if not isinstance(alias, str) or not STATION_ALIAS.fullmatch(alias) or ".." in alias or WIN_RESERVED.match(alias):
        raise ValueError("invalid_station_alias")
    base = data_root() / "agents/stations"
    candidate = base / (alias + ".json")
    if candidate.is_symlink() or not candidate.resolve().is_relative_to(base.resolve()):
        raise ValueError("invalid_station_alias")
    return candidate


# @chain-region configuration_file | calls: data_root
def configuration_file():
    return data_root() / "config" / "control.json"


# @chain-region initialize | calls: (root / 'shared/projects').mkdir, (root / name).mkdir, configuration_file, data_root, installation_root, json.dump, str, target.exists …
def initialize(configuration=None):
    root = data_root()
    for name in ("config", "shared", "agents", "desktop", "logs", "cache", "updates", "backups"):
        (root / name).mkdir(mode=0o700, parents=True, exist_ok=True)
    (root / "shared/projects").mkdir(mode=0o700, exist_ok=True)
    target = configuration_file()
    if not target.exists():
        project = os.environ.get("AIEYRA_RESEARCH_LINK_PROJECT")
        value = configuration or {
            "coordination_mode": "local",
            "os_runtime_registration": False,
            "hub_reconnect": False,
            "runtime_bindings": [],
            "human_projects": [],
            "resources": [],
            "local_projects": [
                {
                    "id": "os",
                    "name": "Aieyra OS" if project else "Aieyra Link",
                    "root": project or str(installation_root().parents[1]),
                    "source": "AGENTS.md",
                }
            ],
        }
        # Exclusive creation preserves a concurrently created user configuration.
        if target.is_symlink():
            raise ValueError("invalid_configuration_file")
        try:
            fd = os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(value, f, ensure_ascii=False, indent=2)
                f.flush()
                os.fsync(f.fileno())
        except FileExistsError:
            pass
    return root
