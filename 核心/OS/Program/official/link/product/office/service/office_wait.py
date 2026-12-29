"""Passive local Link long poll. Never receive, acknowledge or renew a session."""

from bisect import bisect_left
from contextlib import ExitStack, closing
import json
import sqlite3
from threading import Event, Lock
import time

from os_scope import collaborates
from project_board import normalize, overlaps, task_paths
from service_common import Problem
from shared_office import project_folder


EVENTS = ("inbox", "task", "plan", "files")
POLL_SECONDS = 0.5
RECHECK_SECONDS = 4
MAX_WAITERS = 16


def _arguments(value):
    timeout = value.get("timeout", 30)
    events = value.get("events", list(EVENTS))
    if (set(value) - {"session_id", "timeout", "events", "watch_paths"} or not value.get("session_id")
            or type(timeout) is not int or not 0 <= timeout <= 60
            or not isinstance(events, list) or not 1 <= len(events) <= len(EVENTS)
            or any(event not in EVENTS for event in events) or len(set(events)) != len(events)
            or ("watch_paths" in value and "files" not in events)):
        raise Problem("office_wait_invalid", "使用本人连接，等待 0 至 60 秒。可选 inbox、task、plan、files，各选一次。")
    return timeout, events


def _scope(app, peer, session, seat, binding):
    project = seat.get("work_project", peer["project"])
    if not collaborates(app, project):
        raise Problem("project_scope_denied", "请使用本人已登记的项目。", 403)
    if (binding["session"]["id"] != session["id"]
            or binding["native_session_id"] != session["native_session_id"]):
        raise Problem("office_wait_changed", "工位连接已变化，请在当前工位重新等待。", 409)
    return (project, session["id"], session["seat_id"], session["seat_epoch"],
            binding["native_session_id"], binding["version"])


def _unread(db, actor, project, binding):
    # Match the inbox's pending state and native generation. Window callbacks
    # still awaiting delivery, recovery probes and withdrawn routes do not count.
    direct = db.execute("""
        SELECT count(*) FROM office_delivery_index d
        JOIN station_chat_deliveries m ON m.id=d.delivery_id
        WHERE d.pending=1 AND d.target=? AND d.native=? AND d.binding_version=?
          AND d.is_check=0 AND m.project=?
          AND NOT EXISTS (SELECT 1 FROM inactive_office_deliveries i WHERE i.delivery_id=d.delivery_id)
        """, (actor, binding["native_session_id"], binding["version"], project)).fetchone()[0]
    # The shared coordination channel is eligible only for explicit mentions
    # of this actor. A notification for a mention is not a read receipt.
    mentions = db.execute("""
        SELECT count(*) FROM messages m
        WHERE m.project IN (?, 'coordination') AND m.sender!=? AND m.mentions!='[]'
          AND NOT EXISTS (SELECT 1 FROM receipts r WHERE r.message_id=m.id AND r.actor_id=?)
          AND EXISTS (SELECT 1 FROM json_each(m.mentions) j WHERE j.value=?)
        """, (project, actor, actor, actor)).fetchone()[0]
    return direct, mentions


def _tasks(db, actor, project):
    rows = db.execute("""
        SELECT t.id,t.version,t.status,v.actor IS NOT NULL OR
            (t.status='planned' AND t.assignee=?) AS pending
        FROM tasks t LEFT JOIN task_verifiers v ON v.task=t.id AND v.actor=? AND v.finished=0
        WHERE t.project=? AND (v.actor IS NOT NULL OR
            (t.status IN ('planned','doing','blocked','delivered') AND (t.owner=? OR t.assignee=?)))
        """, (actor, actor, project, actor, actor))
    return {key: (version, status, bool(pending)) for key, version, status, pending in rows}


def _changes(previous, current):
    return sum(previous.get(key) != current.get(key) for key in previous.keys() | current.keys())


def _path_filter(watched):
    # Remove descendants before bisection so a nearer sibling cannot hide
    # an occupied parent. Use the board's comparison for either direction.
    if "*" in watched:
        return bool
    roots, order = [], []
    for path in sorted(watched, key=lambda p: p.casefold() + "/"):
        if not roots or not overlaps(roots[-1], path):
            roots.append(path)
            order.append(path.casefold() + "/")

    def related(paths):
        for path in paths:
            i = bisect_left(order, path.casefold() + "/")
            if ((i < len(roots) and overlaps(roots[i], path))
                    or (i > 0 and overlaps(roots[i-1], path))):
                return True
        return False
    return related


class _FileWatch:
    """Per-wait projection of the task and reservation ledgers, never the filesystem."""

    def __init__(self, actor, project, paths):
        self.actor, self.project, self.paths = actor, project, paths
        self.tasks, self.reservations = {}, {}
        self.previous = None
        self.watched = set()
        self.through = 0

    def read_tasks(self, db):
        rows = db.execute("""
            SELECT id,coalesce(owner,assignee),status,scope,write_paths FROM tasks
            WHERE project=? AND status IN ('planned','doing','blocked')
              AND coalesce(owner,assignee) IS NOT NULL
              AND NOT EXISTS (SELECT 1 FROM actors WHERE id=coalesce(tasks.owner,tasks.assignee) AND revoked=1)
            """, (self.project,))
        self.tasks = {("task", key): (owner, status != "planned", task_paths(
            {"scope":scope, "write_paths":json.loads(paths)})) for key, owner, status, scope, paths in rows}

    def read_board(self, board, once):
        # One short read snapshot for the active set and its release history.
        # A plan-only database need not have a reservation ledger yet.
        if not board.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='events'").fetchone():
            return []
        with board:
            board.execute("BEGIN")
            through = board.execute("SELECT coalesce(max(seq),0) FROM events").fetchone()[0]
            if through == self.through:
                return []
            self.reservations = {("scope", seq): (owner, True, json.loads(paths))
                for seq, owner, paths in board.execute("""
                    SELECT seq,actor,json_extract(data,'$.paths') FROM events e
                    WHERE action='begin' AND NOT EXISTS
                        (SELECT 1 FROM events WHERE ref=e.seq AND action='finish')""")}
            after = self.through
            if once:
                # Do not offer, advance or create a cursor. Repeated hooks see
                # the same handoff until the station explicitly confirms sync.
                row = board.execute("SELECT seen FROM cursors WHERE actor=?", (self.actor,)).fetchone()
                after = row[0] if row else 0
            self.through = through
            # A project lead may have closed this station's own reservation.
            # Keep its former scope for this delta, never as a write grant.
            watched = self.watched | self.interests()
            if (not once and self.previous is None) or not watched:
                return []
            related = _path_filter(watched)
            return [("scope", ref) for ref, paths in board.execute("""
                SELECT ref,json_extract(data,'$.paths') FROM events
                WHERE action='finish' AND seq>? AND actor!=?""", (after, self.actor))
                    if related(json.loads(paths))]

    def interests(self):
        return self.paths or {p for rows in (self.tasks, self.reservations)
                              for owner, _, paths in rows.values() if owner == self.actor for p in paths}

    def update(self, counts, releases, once, files_only):
        self.watched = self.interests()
        # Keep the previous counts contract for a mixed wait with no file
        # scope. A files-only request always gets explicit zeroes.
        if not self.watched and not self.previous and not files_only and not releases:
            self.previous = {}
            return

        # Preserve reservation identities: the release of one file must not
        # clear a different scope, even for two reservations by the same peer.
        related = _path_filter(self.watched)
        current = {ref: (owner, held, paths) for rows in (self.tasks, self.reservations)
                   for ref, (owner, held, paths) in rows.items() if owner != self.actor and related(paths)}
        handoffs = set(releases)
        previous = self.previous if self.previous is not None else ({} if once else current)
        handoffs.update(ref for ref, (_, held, _) in previous.items() if held and ref[0] == "task"
                        and (ref not in self.tasks or not self.tasks[ref][1]))
        changed = {ref for ref in current.keys() | previous.keys() if current.get(ref) != previous.get(ref)}
        self.previous = current
        held = sum(item[1] for item in current.values())
        counts.update(files=len(changed | handoffs), conflicts=held, intersections=len(current)-held,
                      handoffs=len(handoffs))


def _plans(db):
    # A project may already have a board before anyone has published a plan.
    if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='plans'").fetchone():
        return {}
    return dict(db.execute("SELECT name,max(version) FROM plans GROUP BY name"))


def _data_version(db):
    return db.execute("PRAGMA data_version").fetchone()[0]


def _open_board(stack, root, project):
    path = project_folder(root, project, create=False) / "station-board.sqlite3"
    if not path.exists():
        return None
    if path.resolve() != path or not path.is_file() or path.stat().st_nlink != 1:
        raise Problem("board_location_invalid", "项目共享区位置已变化。", 409)
    return stack.enter_context(closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=0.2)))


def _result(events, counts):
    labels = []
    if counts["inbox"]:
        labels.append(f'收件箱有 {counts["inbox"]} 条未签收投递')
    if counts["mentions"]:
        labels.append(f'有 {counts["mentions"]} 条未读点名')
    if counts["task"]:
        labels.append(f'有 {counts["task"]} 项任务待处理或有变化')
    if counts["plan"]:
        labels.append(f'有 {counts["plan"]} 份项目计划更新')
    if counts.get("files"):
        labels.append(f'有 {counts["files"]} 项相关文件范围需核对')
    if counts.get("intersections"):
        labels.append(f'有 {counts["intersections"]} 项他席计划与本席相交')
    if counts.get("conflicts"):
        labels.append(f'有 {counts["conflicts"]} 项他席占用')
    if counts.get("handoffs"):
        labels.append(f'有 {counts["handoffs"]} 项释放，写入前请重新核对并认领')
    return {"events": events, "counts": counts, "timed_out": not events,
            "reason": "，".join(labels) + "。" if labels else "本次等待未发现新事件。"}


# AI-CHAIN: link.sharing -> link.canvas | 本机工位按当前绑定只读等待 | link | link.sharing
class OfficeWait:
    def __init__(self):
        self.lock = Lock()
        self.active = {}

    def notify(self, actor):
        # Only a hint. The reader still checks the committed row, project,
        # binding and session. Coalesced notifications cannot lose a letter.
        with self.lock:
            signal = self.active.get(actor)
            if signal is not None:
                signal.set()

    def wait(self, office, peer, value, session, seat, binding, disconnected=None):
        seconds, requested = _arguments(value)
        actor = peer["actor_id"]
        scope = _scope(office.app, peer, session, seat, binding)
        paths = set()
        if "watch_paths" in value:
            office.writes.check_paths(value["watch_paths"])
            paths = {normalize(p) for p in value["watch_paths"]}
        files = _FileWatch(actor, scope[0], paths) if "files" in requested else None
        with self.lock:
            if actor in self.active or len(self.active) >= MAX_WAITERS:
                raise Problem("office_wait_busy", "已有等待请求或等待席位已满，请稍后再试。", 429)
            signal = self.active[actor] = Event()
        try:
            return self._poll(office, peer, scope, binding, seconds, requested, disconnected, signal, files)
        except (sqlite3.Error, OSError) as exc:
            raise Problem("office_wait_unavailable", "工位或项目共享区暂时不可用，请稍后重新等待。", 503) from exc
        finally:
            with self.lock:
                del self.active[actor]

    def _poll(self, office, peer, scope, binding, seconds, requested, disconnected, signal, files):
        app, actor, project = office.app, peer["actor_id"], scope[0]
        deadline = time.monotonic() + seconds
        check_at = time.monotonic() + RECHECK_SECONDS
        counts = dict.fromkeys(("inbox", "task", "plan", "mentions"), 0)
        board = main_version = board_version = tasks = None
        plans = None
        with ExitStack() as stack:
            # Keep the connections for SQLite's per-connection change counters.
            # Queries finish before sleeping. No transaction, office lock or
            # shared wake event spans the sleep.
            db = None
            if "inbox" in requested or "task" in requested or files:
                db = stack.enter_context(office.switch.db())
                db.execute("PRAGMA query_only=ON")
                db.execute("PRAGMA busy_timeout=200")
            while True:
                # Clear before the snapshot. If a delivery commits during
                # the read, its signal remains set until the next snapshot.
                signal.clear()
                if app.stop.is_set() or (disconnected and disconnected()):
                    raise Problem("office_wait_interrupted", "连接已中断，等待已结束。", 503)
                refresh_files, releases = False, []
                if db is not None and (version := _data_version(db)) != main_version:
                    main_version = version
                    if "inbox" in requested:
                        counts["inbox"], counts["mentions"] = _unread(db, actor, project, binding)
                    if "task" in requested:
                        current = _tasks(db, actor, project)
                        counts["task"] = (_changes(tasks, current) if tasks is not None
                                          else sum(row[2] for row in current.values()))
                        tasks = current
                    if files:
                        files.read_tasks(db)
                        refresh_files = True
                if "plan" in requested or files:
                    if board is None:
                        board = _open_board(stack, office.shared_root, project)
                    if board is not None and (version := _data_version(board)) != board_version:
                        board_version = version
                        if "plan" in requested:
                            current = _plans(board)
                            if plans is not None:
                                counts["plan"] = _changes(plans, current)
                            plans = current
                        if files:
                            releases = files.read_board(board, seconds == 0)
                            refresh_files = True
                    elif plans is None:
                        plans = {}
                if refresh_files:
                    files.update(counts, releases, seconds == 0, requested == ["files"])
                ready = [key for key in requested if counts.get(key) or (key == "inbox" and counts["mentions"])]
                now = time.monotonic()
                if ready or now >= deadline or now >= check_at:
                    access = app.agent_access
                    session = access.session(peer, scope[1])
                    seat = access.validate_center(peer, session)
                    live = office.binding(actor)
                    if _scope(app, peer, session, seat, live) != scope:
                        raise Problem("office_wait_changed", "工位或项目已变化，请在当前工位重新等待。", 409)
                    if ready or now >= deadline:
                        return _result(ready, counts)
                    check_at = now + RECHECK_SECONDS
                # External board writes and disconnects still use the
                # bounded fallback. A local letter wakes only its owner.
                signal.wait(min(POLL_SECONDS, max(0, deadline - time.monotonic())))
