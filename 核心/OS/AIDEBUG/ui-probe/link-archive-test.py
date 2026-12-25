"""AI-CHECK: link.retirement | temporary office only, no original content in snapshots."""
# AI-CHAIN: hub.replays -> link.retirement | Disposable office confirms retirement and filtered step data. | link | link.retirement
import sys, sqlite3, json, tempfile, threading, unittest, time
from pathlib import Path
from types import SimpleNamespace as NS
from contextlib import contextmanager, closing
product = Path(__file__).resolve().parents[2]/"Program/official/link/product"
sys.path[:0] = [str(product / suffix) for suffix in ("office/scripts","office/service","runtime")]
from station_archive import StationArchive, Problem
from shared_office import project_folder
from project_board import transaction


class ArchiveTest(unittest.TestCase):
    def test_lino_progress(self):
        from main import Handler
        app = NS(lock=threading.RLock(), runtime_identity={"office_id":"temporary"})
        handler = NS(server=NS(app=app))
        data = dict(action="progress", id="0123456789ab", phase="done", tool="verify")
        self.assertTrue(Handler.lino_action(handler, data)["ok"])
        self.assertEqual(set(app.lino_steps[0]), {"id", "action", "phase", "at"})
        for edit in (dict(tool="retire"), dict(phase="approved"), dict(id="x"), dict(body="private")):
            with self.assertRaises(Problem):
                Handler.lino_action(handler, {**data, **edit})
        self.assertEqual(len(app.lino_steps), 1)

    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        path = Path(root.name).resolve()
        def store(name):
            @contextmanager
            def db():
                with closing(sqlite3.connect(path/name)) as conn, conn:
                    conn.row_factory=sqlite3.Row
                    yield conn
            return NS(db=db,path=path/name)
        control, self.hub = store("control"),store("hub")
        self.seat = dict(id="ext-seat-demo",actor_id="agent-a",name="demo",membership_state="active",project="os")
        with control.db() as db:
            db.executescript("""CREATE TABLE agent_credentials(actor_id,revoked);
            INSERT INTO agent_credentials VALUES('agent-a',0);
            CREATE TABLE agent_station_bindings(actor_id TEXT PRIMARY KEY,seat_id,native_session_id,version,updated);
            INSERT INTO agent_station_bindings VALUES('agent-a','ext-seat-demo','first',3,0),('agent-b','ext-seat-b','second',7,0);
            CREATE TABLE agent_station_audit(actor_id,action,document,created);
            CREATE TABLE agent_sessions(actor_id,state,lease_until);
            INSERT INTO agent_sessions VALUES('agent-a','expired',0);""")
        with self.hub.db() as db:
            db.executescript("""CREATE TABLE actors(id,revoked); INSERT INTO actors VALUES('agent-a',0);
            CREATE TABLE project_groups(core_actor); CREATE TABLE project_domains(leader);
            CREATE TABLE link_fixed_duties(actor); CREATE TABLE link_user_consensus(id, revision);
            INSERT INTO link_user_consensus VALUES('c1',1);
            CREATE TABLE link_user_quotes(document);""")
        self.app = NS(store=control,office=NS(shared_root=path),duty_roster=[],
                      agent_access=NS(lock=threading.RLock()),hub=NS(client=NS(store=self.hub)),
                      registry=lambda:dict(seats=[self.seat],organizations=[]))
        a = self.a = StationArchive(self.app)
        self.data = dict(station="demo",actor="agent-a",seat=self.seat["id"],tasks=[],
            quotes=[dict(project="os",id="q1",text="不要滚动条 abc-private")],
            agreements=[dict(projects=["os"],id="c1",revision=1,text="abc-private")],
            messages=[dict(id="m1",body="abc-private",kind="handoff")],
            memories=[],plans=[],checkpoints=[],documents=[])
        a.sources=lambda db,s:dict(self.data)

    def test_minimal_replay(self):
        seat=self.seat["id"]
        rev=self.a.review(seat)["revision"]
        for note in ["token=do-not-keep","不要滚动条 abc-private"]:
            with self.assertRaises(Problem):
                self.a.review(seat,expected=rev,summary=note)
        for _ in range(2):
            self.assertTrue(self.a.review(seat,expected=rev,summary="已验证图标")["archived"])
        with self.hub.db() as db:
            self.assertNotIn("abc-private",str(list(db.iterdump())))
            self.assertEqual(db.execute("SELECT count(*) FROM link_insights").fetchone()[0],4)
            db.execute("INSERT INTO link_user_quotes VALUES(?)",(json.dumps(dict(supersedes="q1")),))
            db.execute("INSERT INTO link_user_consensus VALUES('c1',2)")
        self.assertEqual([r["kind"] for r in self.a.recall("")],["review"])
        with self.app.store.db() as db:
            self.assertEqual(db.execute("SELECT revoked FROM agent_credentials").fetchone()[0],1)

    def test_archive_releases_only_retired_binding_and_recovers_old_archives(self):
        seat=self.seat["id"]
        rev=self.a.review(seat)["revision"]
        def check(version, native=""):
            with self.app.store.db() as db:
                rows=db.execute("SELECT actor_id,native_session_id,version FROM agent_station_bindings ORDER BY actor_id")
                self.assertEqual([tuple(r) for r in rows],[("agent-a",native,version),("agent-b","second",7)])
        check(3,"first")
        for _ in range(2):
            self.a.review(seat,expected=rev,summary="已完成归档")
            check(4)
        with self.app.store.db() as db:
            db.execute("UPDATE agent_station_bindings SET native_session_id='legacy' WHERE actor_id='agent-a'")
            db.execute("UPDATE agent_sessions SET state='connected',lease_until=?", (time.time()+1000,))
        StationArchive(self.app)
        check(4,"legacy")
        with self.app.store.db() as db:
            db.execute("UPDATE agent_sessions SET state='expired',lease_until=0")
        for _ in range(2):
            StationArchive(self.app)
            check(5)
        with self.app.store.db() as db:
            events=db.execute("SELECT document FROM agent_station_audit WHERE action='archive_release'").fetchall()
            self.assertEqual(len(events),2)
            self.assertNotIn("legacy",str([r[0] for r in events]))
        self.assertEqual(self.a.review(seat)["revision"],rev)

    def test_claim_and_revision(self):
        seat=self.seat["id"]
        rev=self.a.review(seat)["revision"]
        self.data["messages"].clear()
        with self.assertRaises(Problem): self.a.review(seat,expected=rev,summary="整理结论")
        with transaction(project_folder(self.app.office.shared_root,"os")) as db:
            db.execute("INSERT INTO events(actor,action,request_id,fingerprint,data) VALUES('agent-a','begin','r','f','{}')")
        fresh=self.a.review(seat)
        self.assertEqual(fresh["scopes"],[1])
        with self.assertRaises(Problem): self.a.review(seat,expected=fresh["revision"],summary="整理结论")
        self.assertFalse(self.a.recall(""))
    def test_protection(self):
        self.seat["project"]="eyra-team"
        with self.assertRaises(Problem): self.a.review(self.seat["id"])
        self.seat["project"]="os"
        with self.app.store.db() as db:
            db.execute("UPDATE agent_sessions SET state='connected',lease_until=?",(time.time()+120,))
        with self.assertRaises(Problem): self.a.review(self.seat["id"])


if __name__=="__main__":
    unittest.main()
