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
	// Reject negative CanvasSchemaVersion.
	negRaw := rawJSON(obj{"canvasSchemaVersion": -1, "projectId": "proj-a", "placements": placements, "artifacts": obj{}})
	negEnvelope := rawJSON(obj{"revision": 8, "scene": json.RawMessage(negRaw), "scene_sha256": fmt.Sprintf("%x", sha256.Sum256(negRaw))})
	if err := os.WriteFile(filepath.Join(dir, "scene.json"), negEnvelope, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := readCanvasSnapshot(root, "proj-a"); err == nil {
		t.Fatal("negative canvasSchemaVersion was accepted")
	}
	// Reject oversized scene.json (>16 MiB).
	big, err := os.Create(filepath.Join(dir, "scene.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err := big.Truncate((16 << 20) + 1); err != nil {
		big.Close()
		t.Fatal(err)
	}
	big.Close()
	if _, err := readCanvasSnapshot(root, "proj-a"); err == nil {
		t.Fatal("oversized scene.json was accepted")
	}
}

func TestCanvasPublicNumberFollowsPlacementAndVersion(t *testing.T) {
	type obj = map[string]any
	scene := canvasSnapshot{}
	err := json.Unmarshal(rawJSON(obj{
		"projectId": "project",
		"artifacts": obj{"a": obj{"artifactId": "a", "serial": 1, "versions": []obj{{"versionId": "v1"}, {"versionId": "v2"}}}},
		"placements": []obj{
			{"placementId": "copy", "artifactId": "a", "serial": 2, "coordRef": "A-1", "activeVersionId": "v2"},
			{"placementId": "first", "artifactId": "a", "coordRef": "B1", "activeVersionId": "v2"},
		},
		"reference": obj{"projectId": "project", "artifactId": "a", "placementId": "first", "versionId": "v2"},
	}), &scene)
	if err != nil {
		t.Fatal(err)
	}
	list := func(label string) obj {
		t.Helper()
		v, err := scene.selectWork(nil, portableArgs{Action: "list", Coord: label})
		if err != nil {
			t.Fatal(err)
		}
		return v.(obj)
	}
	for _, q := range []struct{ label, placement, address, version string }{
		{"A-001", "first", "A-001", "v2"}, {"＠ａ－００１．Ｖ１", "first", "A-001", "v1"},
		{"A-002", "copy", "A-002", "v2"}, {"A-1#1", "copy", "A-002", "v2"},
	} {
		got := list(q.label)
		rows := got["rows"].([]any)
		if len(rows) != 1 {
			t.Fatal(q, got)
		}
		row := rows[0].(obj)
		if row["address"] != q.address || row["placement_id"] != q.placement || row["version_id"] != q.version {
			t.Fatal(q, row)
		}
		if (got["selected"] != nil) != (q.placement == "first" && q.version == "v2") {
			t.Fatal("wrong selected revision", q, got)
		}
	}
	scene.Placements[1].CoordRef = "-AA-3"
	if got := list("A-001")["rows"].([]any)[0].(obj); got["coord"] != "-AA-3" || got["address"] != "A-001" {
		t.Fatal(got)
	}
	if got := list("A-001·v8")["rows"].([]any); len(got) != 0 {
		t.Fatal("missing version substituted", got)
	}
	scene.Reference.VersionID = "v8"
	if list("A-001")["selected"] != nil {
		t.Fatal("stale selection returned")
	}
	for _, a := range []portableArgs{
		{Action: "view", Coord: "A-001"},
		{Action: "view", Coord: "A-001", Artifact: "a", Placement: "copy", Version: "v1"},
		{Action: "list", Coord: "A-001·v2", Version: "v1"},
		{Action: "list", Coord: "A-000"},
	} {
		if _, err := scene.selectWork(nil, a); err == nil {
			t.Fatal("ambiguous or unbound lookup", a)
		}
	}
	scene.Placements[1].Serial = 2
	if _, err := scene.selectWork(nil, portableArgs{Action: "list", Coord: "A-002"}); err == nil {
		t.Fatal("duplicate number accepted")
	}
}
