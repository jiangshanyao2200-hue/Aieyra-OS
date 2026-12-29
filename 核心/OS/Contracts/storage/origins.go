// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/storage/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: OriginsFile; Origin; OriginDocument; originSet; originKey; ValidateOrigins; readOrigins; Relocate; Relocate; Origins; PreviousPaths; IdentityConfig
// Impact: python -B scripts/code-atlas.py show Contracts/storage/origins.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package storage

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"unicode/utf8"
)

const OriginsFile = ".aieyra-origins.json"

// Origin maps old private paths at the moment they are used, without rewriting
// message text, historical tool arguments, request IDs or original transcripts.
type Origin struct {
	From      string `json:"from"`
	To        string `json:"to"`
	Directory bool   `json:"directory"`
	Windows   bool   `json:"windows"`
}
type OriginDocument struct {
	IdentityConfig string   `json:"identity_config,omitempty"`
	Schema         int      `json:"schema"`
	ProfileID      string   `json:"profile_id"`
	Mappings       []Origin `json:"mappings"`
}
type originSet struct {
	mappings       []Origin
	identityConfig string
}

func cleanOriginPath(value string, windows, foldCase bool) string {
	unc := false
	if windows {
		value = strings.ReplaceAll(value, "\\", "/")
		if foldCase {
			value = strings.ToLower(value)
		}
		unc = strings.HasPrefix(value, "//")
	}
	cleaned := path.Clean(value)
	if unc && cleaned != "/" && !strings.HasPrefix(cleaned, "//") {
		cleaned = "/" + cleaned
	}
	return cleaned
}

func originKey(value string, windows bool) string {
	return cleanOriginPath(value, windows, true)
}

func hasASCIIControl(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] < 0x20 || s[i] == 0x7f {
			return true
		}
	}
	return false
}

func isNTObjectPrefix(s string) bool {
	return len(s) >= 3 && (s[0] == '\\' || s[0] == '/') && s[1] == '?' && s[2] == '?' && (len(s) == 3 || s[3] == '\\' || s[3] == '/')
}

func ValidateOrigins(d OriginDocument, id string) error {
	if d.Schema != 1 || d.ProfileID != id || len(d.Mappings) > 10000 {
		return fmt.Errorf("invalid migration path mapping")
	}
	seen := map[string]bool{}
	for _, m := range d.Mappings {
		if hasASCIIControl(m.From) || hasASCIIControl(m.To) || isNTObjectPrefix(m.From) {
			return fmt.Errorf("invalid migration path mapping")
		}
		from := originKey(m.From, m.Windows)
		drive := len(from) > 3 && (('a' <= from[0] && from[0] <= 'z') || ('A' <= from[0] && from[0] <= 'Z')) && from[1:3] == ":/"
		absolute := strings.HasPrefix(from, "/") || drive
		if !absolute || from == "/" || len(from) == 3 && from[1:] == ":/" || hasASCIIControl(from) || m.To == "" || m.To == "." && !m.Directory || path.Clean(m.To) != m.To || strings.HasPrefix(m.To, "/") || strings.ContainsAny(m.To, "\\:") || strings.HasPrefix(m.To, "../") || m.To == ".." || seen[from] {
			return fmt.Errorf("invalid migration path mapping")
		}
		seen[from] = true
	}
	if d.IdentityConfig != "" {
		found := false
		for _, m := range d.Mappings {
			if !m.Directory && m.To == "Config/config.json" && originKey(m.From, m.Windows) == originKey(d.IdentityConfig, m.Windows) {
				found = true
				break
			}
		}
		if !found {
			return fmt.Errorf("migration config identity has no matching origin")
		}
	}
	return nil
}

func readOrigins(root, id string) (*originSet, error) {
	if err := CheckProfilePath(root); err != nil {
		return nil, fmt.Errorf("invalid migration path mapping file")
	}
	file := filepath.Join(root, OriginsFile)
	st, err := os.Lstat(file)
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if IsRedirectedEntry(file, st) || !st.Mode().IsRegular() || st.Size() > 8<<20 {
		return nil, fmt.Errorf("invalid migration path mapping file")
	}
	dir, err := os.OpenRoot(root)
	if err != nil {
		return nil, err
	}
	defer dir.Close()
	f, err := dir.Open(OriginsFile)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !os.SameFile(st, opened) {
		return nil, fmt.Errorf("invalid migration path mapping file")
	}
	data, err := io.ReadAll(io.LimitReader(f, (8<<20)+1))
	if err != nil {
		return nil, err
	}
	var d OriginDocument
	if len(data) > 8<<20 || !utf8.Valid(data) {
		return nil, fmt.Errorf("invalid migration path mapping file")
	}
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&d); err != nil || dec.Decode(new(any)) != io.EOF {
		return nil, fmt.Errorf("invalid migration path mapping file")
	}
	if err = ValidateOrigins(d, id); err != nil {
		return nil, err
	}
	sort.SliceStable(d.Mappings, func(i, j int) bool {
		return len(originKey(d.Mappings[i].From, d.Mappings[i].Windows)) > len(originKey(d.Mappings[j].From, d.Mappings[j].Windows))
	})
	return &originSet{mappings: d.Mappings, identityConfig: d.IdentityConfig}, nil
}

func Relocate(config, value string) string { return Bound(config).Relocate(value) }

func (p Profile) Relocate(value string) string {
	if !p.Unified || p.origins == nil {
		return value
	}
	for _, m := range p.origins.mappings {
		from, v := originKey(m.From, m.Windows), originKey(value, m.Windows)
		base := filepath.Join(p.Root, filepath.FromSlash(m.To))
		if v == from {
			return base
		}
		if m.Directory && strings.HasPrefix(v, from+"/") {
			// Keep original suffix case even when comparing Windows identities.
			raw := cleanOriginPath(value, m.Windows, false)
			parts := strings.Split(raw, "/")
			prefixParts := strings.Split(from, "/")
			if len(parts) <= len(prefixParts) {
				continue
			}
			suffix := strings.Join(parts[len(prefixParts):], "/")
			// Always reject NTFS ADS (':') and ASCII control characters in relocated suffixes regardless of platform.
			if strings.ContainsRune(suffix, ':') || hasASCIIControl(suffix) || (!m.Windows && strings.Contains(suffix, "\\")) {
				continue
			}
			dest := filepath.Join(base, filepath.FromSlash(suffix))
			rel, err := filepath.Rel(base, dest)
			if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) || filepath.IsAbs(rel) {
				continue
			}
			return dest
		}
	}
	return value
}

// Origins returns an independent copy for subsequent offline moves.
func (p Profile) Origins() []Origin {
	if p.origins == nil {
		return nil
	}
	return append([]Origin(nil), p.origins.mappings...)
}

// PreviousPaths returns recorded former names of this exact current path.
// They are identities only: callers must never use them to read the old root.
// Multiple moves can yield multiple names, so the owner must resolve ambiguity
// against its durable records instead of choosing an arbitrary migration order.
func (p Profile) PreviousPaths(value string) []string {
	return p.previousPaths(value, runtime.GOOS == "windows")
}

func (p Profile) previousPaths(value string, windows bool) []string {
	if !p.Unified || p.origins == nil {
		return nil
	}
	current := originKey(value, windows)
	raw := cleanOriginPath(value, windows, false)
	seen := map[string]bool{}
	var result []string
	for _, m := range p.origins.mappings {
		target := originKey(filepath.Join(p.Root, filepath.FromSlash(m.To)), windows)
		suffix := ""
		if current != target {
			if !m.Directory || !strings.HasPrefix(current, target+"/") {
				continue
			}
			suffix = strings.Join(strings.Split(raw, "/")[len(strings.Split(target, "/")):], "/")
		}
		former := m.From
		unc := false
		if m.Windows {
			former = strings.ReplaceAll(former, "\\", "/")
			unc = strings.HasPrefix(former, "//")
		}
		former = path.Join(former, suffix)
		if unc && !strings.HasPrefix(former, "//") {
			former = "/" + former
		}
		if m.Windows {
			former = strings.ReplaceAll(former, "/", "\\")
		}
		// A more specific forward mapping may override this parent mapping.
		if originKey(p.Relocate(former), windows) != current || seen[former] {
			continue
		}
		seen[former] = true
		result = append(result, former)
	}
	sort.Strings(result)
	return result
}

// IdentityConfig keeps path-derived draft identities stable through moves.
// It is an identity only; file IO must still use the current Config path.
func (p Profile) IdentityConfig() string {
	if p.origins != nil && p.origins.identityConfig != "" {
		return p.origins.identityConfig
	}
	return p.Config
}
