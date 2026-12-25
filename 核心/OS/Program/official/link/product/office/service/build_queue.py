"""Read-only projection of the Hub build coordinator for its matching OS office."""
import hashlib
import json
import os
from pathlib import Path
import sqlite3
from contextlib import closing


def alive(pid):
    if not isinstance(pid,int) or not 0 < pid <= 0x7fffffff:
        return False
    if os.name=="nt":
        import _winapi
        try:
            handle = _winapi.OpenProcess(_winapi.SYNCHRONIZE, False, pid)
        except PermissionError:
            return True
        except OSError:
            return False
        try:
            return _winapi.WaitForSingleObject(handle, 0) == _winapi.WAIT_TIMEOUT
        finally:
            _winapi.CloseHandle(handle)
    try:
        os.kill(pid,0)
    except ProcessLookupError:
        return False
    except PermissionError:
        pass
    return True


# AI-CHAIN: link.sharing -> hub.engine | 按工程和资料归属只读投影构建与验收队列 | link | link.sharing
def build_queue(view):
    if view["project"]!="os" or not os.environ.get("LOCALAPPDATA"):
        return None
    try:
        root=Path(__file__).resolve().parents[8]
        profile=json.loads((root/"中枢/Core/profile.json").read_text(encoding="utf-8-sig"))
        local=Path(os.environ["LOCALAPPDATA"])/profile["installation"]
        expected=local/profile["profile"]/"Programs/Link Office/Link Shared/projects/os"
        if not local.is_absolute() or Path(view["shared_folder"])!=expected:
            return None
        key=hashlib.sha256(root.as_posix().lower().encode()).hexdigest()[:20]
        file=local/profile["diagnostics"]/"link-build"/(key+".sqlite3")
        if not file.exists():
            return {"state":"idle","jobs":[]}
        if file.resolve()!=file or file.stat().st_nlink!=1:
            return None
        with closing(sqlite3.connect(file.as_uri()+"?mode=ro",uri=True,timeout=.12)) as db:
            db.row_factory=sqlite3.Row
            fields="seq,kind,scene,queued,started,ended,result"
            db.execute("BEGIN")
            jobs=[{k:r[k] for k in fields.split(",")} for r in db.execute(
                "SELECT "+fields+",pid FROM jobs WHERE ended IS NULL ORDER BY seq") if alive(r["pid"])]
            recent=[dict(row) for row in db.execute("SELECT "+fields+" FROM jobs WHERE ended IS NOT NULL ORDER BY ended DESC,seq DESC LIMIT 4")]
            if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='observations'").fetchone():
                for row in [*jobs,*recent]:
                    info=db.execute("SELECT detail FROM observations WHERE seq=?",(row["seq"],)).fetchone()
                    if info:
                        row["observation"]=json.loads(info[0])
            return {"state":"busy" if jobs else "idle", "jobs":jobs, "last":recent[0] if recent else None,
                    "recent":recent}
    except (OSError,sqlite3.Error,ValueError,KeyError,AttributeError,IndexError):
        return {"state":"unavailable","jobs":[]}
