package CORE

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

func TestCanvasSnapshotAddressAndDigest(t *testing.T) {
	dir := t.TempDir()
	root, e := os.OpenRoot(dir)
	if e != nil {
		t.Fatal(e)
	}
	defer root.Close()
	type obj = map[string]any
	placements := []obj{}
	versions := []obj{{"versionId": "v1"}, {"versionId": "v2"}}
	for i := 1; i <= 10; i++ {
		placements = append(placements, obj{"artifactId": "a", "placementId": fmt.Sprint(i), "coordRef": "-AA-2", "containerId": "folder", "activeVersionId": "v2"})
	}
	placements[1]["pinnedVersionId"] = "v2"
	raw := rawJSON(obj{"canvasSchemaVersion": 1, "projectId": "proj-a", "placements": placements,
		"artifacts": obj{"a": obj{"artifactId": "a", "versions": versions, "adoptedVersionId": "v1"}},
		"reference": obj{"projectId": "proj-a", "artifactId": "a", "placementId": "2", "versionId": "v2"}})
	save := func(digest string) {
		bytes := rawJSON(obj{"revision": 7, "scene": json.RawMessage(raw), "scene_sha256": digest})
		if err := os.WriteFile(filepath.Join(dir, "scene.json"), bytes, 0600); err != nil {
			t.Fatal(err)
		}
	}
	save("wrong")
	if _, err := readCanvasSnapshot(root, "proj-a"); err == nil {
		t.Fatal("unverified snapshot read")
	}
	save(fmt.Sprintf("%x", sha256.Sum256(raw)))
	if _, err := readCanvasSnapshot(root, "proj-b"); err == nil {
		t.Fatal("foreign snapshot read")
	}
	s, err := readCanvasSnapshot(root, "proj-a")
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct{ address, placement, version string }{
		{"-aa-2#1", "1", "v1"}, {"＠-AA-2#10.V2", "10", "v2"}, {"@-AA-2#2", "2", "v2"}, {"-AA-2#2·v1", "2", "v1"},
	} {
		got, err := s.selectWork(root, portableArgs{Action: "list", Coord: tc.address})
		if err != nil {
			t.Fatal(err)
		}
		rows := got.(obj)["rows"].([]any)
		if len(rows) != 1 || rows[0].(obj)["placement_id"] != tc.placement || rows[0].(obj)["version_id"] != tc.version ||
			rows[0].(obj)["address"] != "-AA-2#"+tc.placement {
			t.Fatal(tc, rows)
		}
	}
	for _, bad := range []string{"A0", "A1#0", "A1#1..v2", "-AA-2#01", "A1#", "A1#2·v0", "../A1"} {
		if _, err := parseCanvasLocation(bad); err == nil {
			t.Error("accepted", bad)
		}
	}
	if _, err := s.selectWork(root, portableArgs{Action: "view", Coord: "-AA-2#1"}); err == nil {
		t.Fatal("address alone cannot read pixels")
	}
}
