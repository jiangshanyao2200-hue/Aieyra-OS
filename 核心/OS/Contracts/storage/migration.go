// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/storage/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: MigrationReceiptFile; Migration; ReadMigration; ResolveConfig
// Impact: python -B scripts/code-atlas.py show Contracts/storage/migration.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package storage

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"unicode/utf8"
)

const MigrationReceiptFile = ".aieyra-migration-receipt.json"

var migrationSHA = regexp.MustCompile(`^[a-f0-9]{64}$`)

// Migration records contain identities and a manifest digest, never payloads.
// The source barrier persists after completion to prevent accidental reuse.
type Migration struct {
	Schema       int    `json:"schema"`
	ID           string `json:"id"`
	State        string `json:"state"`
	SourceConfig string `json:"source_config"`
	SourceRoot   string `json:"source_root"`
	Destination  string `json:"destination"`
	ProfileID    string `json:"profile_id"`
	InventorySHA string `json:"inventory_sha,omitempty"`
}

func ReadMigration(root, name string) (*Migration, error) {
	if name != MigrationBarrier && name != MigrationReceiptFile {
		return nil, fmt.Errorf("invalid migration metadata name")
	}
	if err := CheckProfilePath(root); err != nil {
		return nil, fmt.Errorf("invalid migration metadata")
	}
	file := filepath.Join(root, name)
	st, err := os.Lstat(file)
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if IsRedirectedEntry(file, st) || !st.Mode().IsRegular() || st.Size() > 8192 {
		return nil, fmt.Errorf("invalid migration metadata")
	}
	dir, err := os.OpenRoot(root)
	if err != nil {
		return nil, err
	}
	defer dir.Close()
	f, err := dir.Open(name)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !os.SameFile(st, opened) {
		return nil, fmt.Errorf("migration metadata changed")
	}
	b, err := io.ReadAll(io.LimitReader(f, 8193))
	if err != nil {
		return nil, err
	}
	var m Migration
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if len(b) > 8192 || !utf8.Valid(b) || d.Decode(&m) != nil || d.Decode(new(any)) != io.EOF || m.Schema != 1 || !profileID.MatchString(m.ID) || !profileID.MatchString(m.ProfileID) || (m.State != "copying" && m.State != "complete") || isUncOrDevicePath(m.SourceConfig) || isUncOrDevicePath(m.SourceRoot) || isUncOrDevicePath(m.Destination) || hasDotDotSegment(m.SourceConfig) || hasDotDotSegment(m.SourceRoot) || hasDotDotSegment(m.Destination) || !filepath.IsAbs(m.SourceConfig) || !filepath.IsAbs(m.SourceRoot) || !filepath.IsAbs(m.Destination) || pathKey(m.SourceRoot) == pathKey(m.Destination) || (m.State == "complete" && !migrationSHA.MatchString(m.InventorySHA)) {
		return nil, fmt.Errorf("damaged migration metadata; originals retained")
	}
	return &m, nil
}

// ResolveConfig follows only a completed move whose destination independently
// confirms the transaction and profile. It never redirects an admitted service.
func ResolveConfig(config string) (string, error) {
	if strings.TrimSpace(config) == "" {
		return "", fmt.Errorf("configuration identity is required")
	}
	if err := CheckProfilePath(config); err != nil {
		return "", err
	}
	current, err := filepath.Abs(config)
	if err != nil {
		return "", err
	}
	seen := map[string]bool{}
	for n := 0; n < 16; n++ {
		if seen[pathKey(current)] {
			return "", fmt.Errorf("migration redirect cycle")
		}
		seen[pathKey(current)] = true
		p, err := Inspect(current)
		if err != nil {
			return "", err
		}
		m, err := ReadMigration(p.Root, MigrationBarrier)
		if err != nil {
			return "", err
		}
		if m == nil {
			return current, nil
		}
		if m.State != "complete" || pathKey(m.SourceConfig) != pathKey(current) || pathKey(m.SourceRoot) != pathKey(p.Root) {
			return "", fmt.Errorf("profile migration is incomplete; resume profile migrate")
		}
		receipt, err := ReadMigration(m.Destination, MigrationReceiptFile)
		if err != nil {
			return "", err
		}
		marker, err := ReadMarker(m.Destination)
		if err != nil {
			return "", err
		}
		if receipt == nil || *receipt != *m || marker == nil || marker.State != "ready" || marker.ID != m.ProfileID {
			return "", fmt.Errorf("migration destination does not confirm the completed transfer")
		}
		current = filepath.Join(m.Destination, filepath.FromSlash(marker.Config))
	}
	return "", fmt.Errorf("too many migration redirects")
}
