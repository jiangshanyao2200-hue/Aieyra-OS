"""Static style dependencies and upgrades use only synthetic temporary sources."""
import json
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

import atlas


class StaticEdgeTests(unittest.TestCase):
    def test_import_forms_only_reference_local_styles(self):
        css = b"""
            /* @import "ignored.css"; */
            @import 'in same folder.css' print;
            @import url("./sibling.css?rev=2#x") layer(app);
            @IMPORT URL(../shared/theme.css);
            @import url(https://example.invalid/offsite.css);
            .button {background:url("no.css")}
        """
        names = ["ui/parent.css", "ui/in same folder.css", "ui/sibling.css",
                 "shared/theme.css", "ui/ignored.css", "ui/no.css"]
        rows = {name: {"imports": "[]"} for name in names}
        rows[names[0]]["imports"] = json.dumps(atlas.extract(names[0], css)[1])
        edges = atlas.graph(rows)
        self.assertEqual(set(edges), set(names[1:4]))
        self.assertEqual(atlas.affected([names[2]], {}, edges)[names[0]], [names[2], names[0]])

    def test_previous_extract_is_replaced_without_creating_a_source_edit(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, state = Path(tmp)/"sources", Path(tmp)/"state"
            root.mkdir()
            (root/"page.html").write_text('<link rel="stylesheet" href="ui.css?test">', encoding="utf8")
            (root/"ui.css").write_text('@import url("./tokens.css");', encoding="utf8")
            (root/"tokens.css").write_text("body{color:blue}", encoding="utf8")
            first = atlas.scan(root, state)
            with closing(atlas.connect(state, root)) as db:
                revision = first["revision"]
                batches = db.execute("select count(*) from changes").fetchone()[0]
                db.execute("update files set imports='[]' where path='ui.css'")
                db.execute("delete from source_edges")
                db.execute("update meta set value=? where key='sourceEdgesFormat'", ("2/"+revision,))
                db.commit()
            second = atlas.scan(root, state)
            self.assertEqual((second["revision"], second["changes"]), (revision, 0))
            with closing(atlas.connect(state, root)) as db:
                self.assertEqual(atlas.edge_index_state(db), (revision, True))
                self.assertEqual([tuple(row) for row in db.execute("select caller,dependency from source_edges order by caller")],
                                 [("page.html","ui.css"), ("ui.css","tokens.css")])
                self.assertEqual(db.execute("select count(*) from changes").fetchone()[0], batches)
            self.assertEqual(atlas.scan(root, state)["changes"], 0)
            (root/"tokens.css").write_text("body{color:green}", encoding="utf8")
            update = atlas.scan(root, state, full=True)
            self.assertEqual(update["changes"], 1)
            with closing(atlas.connect(state, root)) as db:
                note = json.loads(db.execute("select data from changes where id=?", (update["batch"],)).fetchone()[0])
                self.assertEqual(note["affected"]["page.html"], ["tokens.css","ui.css","page.html"])

    def test_root_gomod_chain_contract_and_mixed_cjk_source_context(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, state = Path(tmp)/"repo", Path(tmp)/"state"
            (root/"pkg").mkdir(parents=True)
            (root/"核心"/"OS"/"Contracts").mkdir(parents=True)
            (root/"go.mod").write_text("module example.com/app\n", encoding="utf8")
            (root/"pkg"/"helper.go").write_text("package pkg\nfunc RenderPulse() {}\n", encoding="utf8")
            (root/"main.go").write_text('package main\nimport "example.com/app/pkg"\nfunc main() {}\n', encoding="utf8")
            (root/"核心"/"OS"/"Contracts"/"code-chains.json").write_text('{"schema":"aieyra.code-chains/1"}', encoding="utf8")
            atlas.scan(root, state)
            with closing(atlas.connect(state, root)) as db:
                edges = [tuple(r) for r in db.execute("select caller,dependency from source_edges order by caller,dependency")]
                self.assertIn(("main.go", "pkg/helper.go"), edges)
                contract = db.execute("select document from source_chain_contract where id=1").fetchone()
                self.assertIsNotNone(contract)
                self.assertIn("aieyra.code-chains/1", contract[0])
                # Mixed CJK + ASCII query must extract helper.go / RenderPulse and return callers.
                ctx = atlas.source_context(db, "排查helper.go和RenderPulse的调用链")
                self.assertEqual(ctx["state"], "indexed")
                self.assertTrue(any(f["path"] == "pkg/helper.go" and "main.go" in f["callers"] for f in ctx["files"]))

    def test_python_dot_import_and_js_commented_imports(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, state = Path(tmp)/"proj", Path(tmp)/"state"
            (root/"mod").mkdir(parents=True)
            (root/"mod"/"helper.py").write_text("def work():\n    return 1\n", encoding="utf8")
            (root/"mod"/"app.py").write_text("from . import helper\n", encoding="utf8")
            (root/"real.mjs").write_text("export const x = 1;\n", encoding="utf8")
            (root/"fake.mjs").write_text("export const y = 2;\n", encoding="utf8")
            (root/"entry.mjs").write_text(
                "// import './fake.mjs';\n/* import './fake.mjs'; */\nimport './real.mjs';\n",
                encoding="utf8",
            )
            atlas.scan(root, state)
            with closing(atlas.connect(state, root)) as db:
                edges = [tuple(r) for r in db.execute("select caller,dependency from source_edges")]
                self.assertIn(("mod/app.py", "mod/helper.py"), edges)
                self.assertIn(("entry.mjs", "real.mjs"), edges)
                self.assertNotIn(("entry.mjs", "fake.mjs"), edges)


if __name__ == "__main__":
    unittest.main()
