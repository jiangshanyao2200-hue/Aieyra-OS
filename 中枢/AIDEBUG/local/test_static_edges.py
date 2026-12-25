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


if __name__ == "__main__":
    unittest.main()
