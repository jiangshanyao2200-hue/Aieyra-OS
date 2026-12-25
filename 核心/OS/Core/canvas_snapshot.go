// AI-CHAIN: workspace.canvas -> core.rpc | Bind a human coordinate to one project snapshot before returning metadata or original bytes.
package CORE

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"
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
	Placements          []struct{ CoordRef, ArtifactID, ActiveVersionID, PinnedVersionID, PlacementID, ContainerID string }
	Reference           struct{ ProjectID, ArtifactID, PlacementID, VersionID string }
}

func readCanvasSnapshot(root *os.Root, id string) (*canvasSnapshot, error) {
	raw, e := root.ReadFile("scene.json")
	var envelope struct {
		Scene  json.RawMessage
		Digest string `json:"scene_sha256"`
	}
	if e != nil || json.Unmarshal(raw, &envelope) != nil {
		return nil, errors.New("项目尚无可读取的画布快照")
	}
	if envelope.Digest != "" {
		digest := sha256.Sum256(envelope.Scene)
		if hex.EncodeToString(digest[:]) != envelope.Digest {
			return nil, errors.New("画布快照校验失败，请打开原项目恢复")
		}
	}
	var scene canvasSnapshot
	if json.Unmarshal(envelope.Scene, &scene) != nil || scene.ProjectID != id || scene.CanvasSchemaVersion > 1 {
		return nil, errors.New("工作区项目不匹配或快照版本不可用")
	}
	return &scene, nil
}

// Count every placement, including collapsed folders, in the same order as the canvas.
// The display number is a locator only. Reading pixels always requires immutable IDs.
func (scene *canvasSnapshot) selectWork(root *os.Root, a portableArgs) (any, error) {
	loc, e := parseCanvasLocation(a.Coord)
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
	for _, v := range scene.Placements {
		counts[v.CoordRef]++
		ordinal := counts[v.CoordRef]
		if loc.coord != "" && v.CoordRef != loc.coord || loc.ordinal > 0 && ordinal != loc.ordinal {
			continue
		}
		address := v.CoordRef + "#" + strconv.Itoa(ordinal)
		art := scene.Artifacts[v.ArtifactID]
		if a.Action == "view" {
			if v.ArtifactID == a.Artifact && v.PlacementID == a.Placement && a.Placement != "" {
				return readCanvasPixels(root, scene.ProjectID, art, v.CoordRef, a)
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
		if ref.ProjectID == scene.ProjectID && ref.ArtifactID == v.ArtifactID && ref.PlacementID == v.PlacementID && ref.VersionID != "" {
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
