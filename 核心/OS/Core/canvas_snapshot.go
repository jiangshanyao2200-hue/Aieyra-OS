// AI-CHAIN: workspace.canvas -> core.rpc | Bind a human coordinate to one project snapshot before returning metadata or original bytes.
package CORE

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

type canvasLocation struct {
	coord   string
	ordinal int
	version string
}

var canvasShortAddress = regexp.MustCompile(`^[@＠]?(-?[A-Za-z]{1,7}-?[1-9][0-9]{0,7})(?:#([1-9][0-9]{0,7}))?(?:[·.]([vV][1-9][0-9]{0,7}))?$`)

func parseCanvasLocation(raw string) (canvasLocation, error) {
	if raw == "" {
		return canvasLocation{}, nil
	}
	parts := canvasShortAddress.FindStringSubmatch(strings.TrimSpace(raw))
	if parts == nil {
		return canvasLocation{}, errors.New("画布地址无效，请使用 A1、A1#2 或 A1#2·v1")
	}
	n, _ := strconv.Atoi(parts[2])
	return canvasLocation{strings.ToUpper(parts[1]), n, strings.ToLower(parts[3])}, nil
}

type canvasSnapshot struct {
	ProjectID           string
	CanvasSchemaVersion int
	Artifacts           map[string]canvasReadArtifact
	Placements          []struct {
		CoordRef, ArtifactID, ActiveVersionID, PinnedVersionID, PlacementID, ContainerID string
		Serial                                                                           int64
	}
	Reference struct{ ProjectID, ArtifactID, PlacementID, VersionID string }
}

func readCanvasSnapshot(root *os.Root, id string) (*canvasSnapshot, error) {
	const maxSnapshotBytes = 16 << 20
	linfo, e := root.Lstat("scene.json")
	if e != nil || !linfo.Mode().IsRegular() || storage.IsRedirectedEntry(filepath.Join(root.Name(), "scene.json"), linfo) || linfo.Size() <= 0 || linfo.Size() > maxSnapshotBytes {
		return nil, errors.New("项目尚无可读取的画布快照")
	}
	f, e := root.Open("scene.json")
	if e != nil {
		return nil, errors.New("项目尚无可读取的画布快照")
	}
	defer f.Close()
	info, e := f.Stat()
	if e != nil || !os.SameFile(linfo, info) || !info.Mode().IsRegular() || info.Size() <= 0 || info.Size() > maxSnapshotBytes {
		return nil, errors.New("项目尚无可读取的画布快照")
	}
	raw, e := io.ReadAll(io.LimitReader(f, maxSnapshotBytes+1))
	if e != nil || len(raw) > maxSnapshotBytes {
		return nil, errors.New("项目尚无可读取的画布快照")
	}
	var envelope struct {
		Scene  json.RawMessage
		Digest string `json:"scene_sha256"`
	}
	if json.Unmarshal(raw, &envelope) != nil {
		return nil, errors.New("项目尚无可读取的画布快照")
	}
	if envelope.Digest != "" {
		digest := sha256.Sum256(envelope.Scene)
		if hex.EncodeToString(digest[:]) != envelope.Digest {
			return nil, errors.New("画布快照校验失败，请打开原项目恢复")
		}
	}
	var scene canvasSnapshot
	if json.Unmarshal(envelope.Scene, &scene) != nil || scene.ProjectID != id || scene.CanvasSchemaVersion < 0 || scene.CanvasSchemaVersion > 1 {
		return nil, errors.New("工作区项目不匹配或快照版本不可用")
	}
	return &scene, nil
}

// The renderer assigns a stable public number per placement. Earlier
// projects stored it on the artwork. Unnumbered snapshots still use grid
// addresses, including A-1 (column A, row -1).
var canvasArtworkNumber = regexp.MustCompile(`^@?[aA]-([0-9]{1,12})(?:[·.]([vV][1-9][0-9]{0,7}))?$`)

func (scene *canvasSnapshot) placementNumber(i int) int64 {
	p := scene.Placements[i]
	n := p.Serial
	if n == 0 {
		n = scene.Artifacts[p.ArtifactID].Serial
	}
	if n < 1 || n > 999999999999 {
		return 0
	}
	return n
}

func (scene *canvasSnapshot) lookup(raw string) (canvasLocation, int64, map[int64]int, error) {
	numbers := make(map[int64]int)
	for i := range scene.Placements {
		if n := scene.placementNumber(i); n > 0 {
			numbers[n]++
		}
	}
	// Accept the same full-width letters, digits and punctuation as the UI.
	normalized := strings.Map(func(r rune) rune {
		if r >= '！' && r <= '～' {
			return r - 0xfee0
		}
		return r
	}, strings.TrimSpace(raw))
	if match := canvasArtworkNumber.FindStringSubmatch(normalized); match != nil && len(numbers) > 0 {
		number, _ := strconv.ParseInt(match[1], 10, 64)
		if number == 0 {
			return canvasLocation{}, 0, nil, errors.New("作品编号应从 A-001 开始")
		}
		if numbers[number] > 1 {
			return canvasLocation{}, 0, nil, errors.New("作品编号重复，请从画布重新选择具体作品")
		}
		return canvasLocation{version: strings.ToLower(match[2])}, number, numbers, nil
	}
	loc, err := parseCanvasLocation(normalized)
	return loc, 0, numbers, err
}

// Count every placement, including collapsed folders, in the same order as the canvas.
// The display number is a locator only. Reading pixels always requires immutable IDs.
func (scene *canvasSnapshot) selectWork(root *os.Root, a portableArgs) (any, error) {
	loc, target, numbers, e := scene.lookup(a.Coord)
	if e != nil {
		return nil, e
	}
	if loc.version != "" && a.Version != "" && a.Version != loc.version {
		return nil, errors.New("画布地址与作品版本不一致")
	}
	if a.Action != "list" && a.Action != "view" {
		return nil, errors.New("请提供正确的操作和坐标或请求号")
	}
	rows := []any{}
	var selected any
	ref := scene.Reference
	more := false
	counts := make(map[string]int)
	for i, v := range scene.Placements {
		counts[v.CoordRef]++
		ordinal := counts[v.CoordRef]
		if loc.coord != "" && v.CoordRef != loc.coord || loc.ordinal > 0 && ordinal != loc.ordinal {
			continue
		}
		number := scene.placementNumber(i)
		if target != 0 && target != number {
			continue
		}
		address := v.CoordRef + "#" + strconv.Itoa(ordinal)
		numbered := number > 0 && numbers[number] == 1
		if numbered {
			address = fmt.Sprintf("A-%03d", number)
		}
		art := scene.Artifacts[v.ArtifactID]
		if a.Action == "view" {
			if v.ArtifactID == a.Artifact && v.PlacementID == a.Placement && a.Placement != "" {
				ticket, err := readCanvasPixels(root, scene.ProjectID, art, v.CoordRef, a)
				if err != nil {
					return nil, err
				}
				if numbered {
					ticket.facts["address"] = address
				}
				return ticket, nil
			}
			continue
		}
		version := v.ActiveVersionID
		if art.AdoptedVersionID != "" {
			version = art.AdoptedVersionID
		}
		if v.PinnedVersionID != "" {
			version = v.PinnedVersionID
		}
		versions := make([]string, 0, len(art.Versions))
		for _, item := range art.Versions {
			versions = append(versions, item.VersionID)
		}
		requested := loc.version
		if requested == "" {
			requested = a.Version
		}
		if requested != "" {
			if !slices.Contains(versions, requested) {
				continue
			}
			version = requested
		}
		if ref.ProjectID == scene.ProjectID && ref.ArtifactID == v.ArtifactID && ref.PlacementID == v.PlacementID && ref.VersionID != "" && slices.Contains(versions, ref.VersionID) && (requested == "" || requested == ref.VersionID) {
			selected = map[string]string{"artifact_id": ref.ArtifactID, "placement_id": ref.PlacementID, "coord": v.CoordRef, "address": address, "version_id": ref.VersionID}
		}
		if len(rows) == 64 {
			more = true
			continue
		}
		if len(versions) > 32 {
			versions = versions[len(versions)-32:]
		}
		rows = append(rows, map[string]any{"versions": versions, "adopted_version_id": art.AdoptedVersionID, "coord": v.CoordRef, "address": address, "artifact_id": v.ArtifactID, "version_id": version, "placement_id": v.PlacementID, "folder_id": v.ContainerID})
	}
	if a.Action == "view" {
		return nil, errors.New("原图与当前项目、摆放或坐标不一致，请按作品编号重新定位")
	}
	return map[string]any{"project_id": scene.ProjectID, "rows": rows, "selected": selected, "bounded": more}, nil
}
