// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/extensionhost/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: loadSource
// Impact: python -B scripts/code-atlas.py show Core/extensionhost/legacy.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package extensionhost

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/aieyra/aieyra-os/CORE/modules"
	"github.com/aieyra/aieyra-os/contracts/storage"
	program "github.com/aieyra/aieyra-os/program/contract"
)

func isUNCSource(source string) bool {
	if len(source) >= 2 && (source[0] == '\\' || source[0] == '/') && (source[1] == '\\' || source[1] == '/') {
		return true
	}
	if strings.HasPrefix(source, `\??\`) || strings.HasPrefix(source, `/??/`) {
		return true
	}
	for _, r := range source {
		if r < 0x20 || r == 0x7f {
			return true
		}
	}
	return false
}

func hasDotSegment(raw string) bool {
	for _, seg := range strings.FieldsFunc(raw, func(r rune) bool { return r == '/' || r == '\\' }) {
		if seg == "." || seg == ".." {
			return true
		}
	}
	return false
}

func validateOrdinaryLegacySource(source string) (string, os.FileInfo, error) {
	if !filepath.IsAbs(source) || isUNCSource(source) || hasDotSegment(source) {
		return "", nil, fmt.Errorf("invalid source path")
	}
	clean := filepath.Clean(source)
	vol := filepath.VolumeName(clean)
	rest := strings.TrimPrefix(clean, vol)
	current := vol + string(filepath.Separator)
	if info, err := os.Lstat(current); err == nil && storage.IsRedirectedEntry(current, info) {
		return "", nil, fmt.Errorf("linked package path: %s", current)
	}
	parts := strings.Split(strings.TrimLeft(rest, `/\`), string(filepath.Separator))
	var leaf os.FileInfo
	for i, part := range parts {
		if part == "" || part == "." {
			continue
		}
		current = filepath.Join(current, part)
		info, err := os.Lstat(current)
		if err != nil {
			return "", nil, err
		}
		if storage.IsRedirectedEntry(current, info) {
			return "", nil, fmt.Errorf("linked package path: %s", current)
		}
		if i == len(parts)-1 {
			leaf = info
		}
	}
	if leaf == nil {
		st, err := os.Lstat(clean)
		return clean, st, err
	}
	return clean, leaf, nil
}

func loadSource(ctx context.Context, source string) (*modules.Package, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if !strings.EqualFold(filepath.Ext(source), ".aieyra") {
		return modules.Load(ctx, source)
	}
	// Validate absolute/non-UNC/non-dot/non-redirected path via Lstat before
	// touching the filesystem so Windows UNC paths never trigger outbound SMB
	// probes and symlinks/junctions are never bypassed via `<link>/..`.
	clean, info, err := validateOrdinaryLegacySource(source)
	if err != nil {
		return nil, err
	}
	if info.IsDir() {
		return modules.Load(ctx, clean)
	}
	raw, err := modules.ReadSourceFile(ctx, clean, modules.MaxBytes+modules.MaxManifest)
	if err != nil {
		return nil, err
	}
	// A modern ZIP may retain the historical suffix. Decode the exact verified
	// bytes directly so no second open or TOCTOU swap can occur.
	if bytes.HasPrefix(raw, []byte("PK")) {
		return modules.LoadZipBytes(ctx, raw)
	}
	if int64(len(raw)) > modules.MaxBytes {
		return nil, fmt.Errorf("invalid or oversized source file")
	}
	manifestPath, _, err := validateOrdinaryLegacySource(clean + ".manifest.json")
	if err != nil {
		return nil, err
	}
	meta, err := modules.ReadSourceFile(ctx, manifestPath, modules.MaxManifest)
	if err != nil {
		return nil, err
	}
	files, err := program.ConvertLegacy(meta, raw)
	if err != nil {
		return nil, err
	}
	return modules.FromFiles(files)
}
