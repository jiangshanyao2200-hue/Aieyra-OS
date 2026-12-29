// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/modules/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: Package; loadSource; ReadSourceFile; ordinaryPath; boundedRead; Load; FromFiles; write
// Impact: python -B scripts/code-atlas.py show Core/modules/package.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package modules

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

type Package struct {
	Manifest Manifest
	Files    map[string][]byte
	Digest   string
}

func (m *Manager) loadSource(ctx context.Context, source string) (*Package, error) {
	if m.LoadSource != nil {
		return m.LoadSource(ctx, source)
	}
	return Load(ctx, source)
}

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

// ReadSourceFile gives host format adapters the same bounded, unlinked input
// policy as ordinary packages. It does not grant trust or execution rights.
func ReadSourceFile(ctx context.Context, source string, limit int64) ([]byte, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if !filepath.IsAbs(source) || isUNCSource(source) || limit < 0 || limit > MaxBytes+MaxManifest {
		return nil, fmt.Errorf("invalid source path or limit")
	}
	if err := ordinaryPath(source); err != nil {
		return nil, err
	}
	info, err := os.Lstat(source)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || storage.IsRedirectedEntry(source, info) || info.Size() > limit {
		return nil, fmt.Errorf("invalid or oversized source file")
	}
	f, err := os.Open(source)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil {
		return nil, err
	}
	if !opened.Mode().IsRegular() || opened.Size() > limit || !os.SameFile(info, opened) {
		return nil, fmt.Errorf("invalid or oversized source file")
	}
	if err = singleFile(f); err != nil {
		return nil, err
	}
	b, err := boundedRead(f, limit)
	if err == nil {
		err = ctx.Err()
	}
	return b, err
}

// ordinaryPath validates every ancestor top-down before descending so a
// redirected parent (symlink or Windows NTFS junction) is never traversed.
// Reject explicit ".." segments before filepath.Clean so `<symlink>/..` cannot
// be lexically collapsed past Lstat while still followed by the OS kernel.
func ordinaryPath(name string) error {
	for _, seg := range strings.FieldsFunc(name, func(r rune) bool { return r == '/' || r == '\\' }) {
		if seg == ".." {
			return fmt.Errorf("linked package path: %s", name)
		}
	}
	abs, err := filepath.Abs(name)
	if err != nil {
		return err
	}
	clean := filepath.Clean(abs)
	vol := filepath.VolumeName(clean)
	rest := strings.TrimPrefix(clean, vol)
	current := vol + string(filepath.Separator)
	if info, e := os.Lstat(current); e == nil && storage.IsRedirectedEntry(current, info) {
		return fmt.Errorf("linked package path: %s", current)
	}
	for _, part := range strings.Split(strings.TrimLeft(rest, `/\`), string(filepath.Separator)) {
		if part == "" || part == "." {
			continue
		}
		current = filepath.Join(current, part)
		info, e := os.Lstat(current)
		if e != nil {
			if os.IsNotExist(e) {
				return nil
			}
			return e
		}
		if storage.IsRedirectedEntry(current, info) {
			return fmt.Errorf("linked package path: %s", current)
		}
	}
	return nil
}

func boundedRead(reader io.Reader, limit int64) ([]byte, error) {
	b, err := io.ReadAll(io.LimitReader(reader, limit+1))
	if err == nil && int64(len(b)) > limit {
		err = fmt.Errorf("package input exceeds size limit")
	}
	return b, err
}

func newPackageCollector(ctx context.Context) (map[string][]byte, func(string, io.Reader, int64) error) {
	files := map[string][]byte{}
	seen := map[string]bool{}
	dirs := map[string]string{}
	var total int64
	add := func(name string, reader io.Reader, size int64) error {
		if err := ctx.Err(); err != nil {
			return err
		}
		if err := FileName(name); err != nil {
			return err
		}
		key := strings.ToLower(name)
		if seen[key] || dirs[key] != "" || len(files) >= MaxFiles {
			return fmt.Errorf("duplicate file or file limit exceeded: %s", name)
		}
		for dir := path.Dir(name); dir != "." && dir != "/"; dir = path.Dir(dir) {
			ldir := strings.ToLower(dir)
			if seen[ldir] {
				return fmt.Errorf("file and directory path collision: %s", name)
			}
			if prev, ok := dirs[ldir]; ok && prev != dir {
				return fmt.Errorf("directory case collision: %s", name)
			}
			dirs[ldir] = dir
		}
		seen[key] = true
		limit := MaxBytes
		if key == "manifest.json" {
			limit = MaxManifest
		}
		if size < 0 || size > limit || total+size > MaxBytes+MaxManifest {
			return fmt.Errorf("package size limit exceeded")
		}
		data, e := boundedRead(reader, min(limit, MaxBytes+MaxManifest-total))
		if e != nil {
			return e
		}
		total += int64(len(data))
		files[name] = data
		return nil
	}
	return files, add
}

func readZipArchive(ctx context.Context, archive *zip.Reader, add func(string, io.Reader, int64) error) error {
	if len(archive.File) > MaxFiles*4 {
		return fmt.Errorf("archive entry limit exceeded")
	}
	for _, file := range archive.File {
		if err := ctx.Err(); err != nil {
			return err
		}
		if file.Mode()&os.ModeSymlink != 0 {
			return fmt.Errorf("archive links are forbidden")
		}
		if file.FileInfo().IsDir() {
			if e := FileName(strings.TrimSuffix(file.Name, "/")); e != nil {
				return e
			}
			continue
		}
		if !file.Mode().IsRegular() || file.UncompressedSize64 > uint64(MaxBytes) {
			return fmt.Errorf("invalid archive file")
		}
		reader, e := file.Open()
		if e != nil {
			return e
		}
		err := add(file.Name, reader, int64(file.UncompressedSize64))
		_ = reader.Close()
		if err != nil {
			return err
		}
	}
	return nil
}

// LoadZipBytes decodes an already-verified ZIP archive buffer without reopening
// the path, avoiding TOCTOU swap windows in format adapters.
func LoadZipBytes(ctx context.Context, raw []byte) (*Package, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if int64(len(raw)) > MaxBytes+MaxManifest {
		return nil, fmt.Errorf("invalid package archive")
	}
	archive, err := zip.NewReader(bytes.NewReader(raw), int64(len(raw)))
	if err != nil {
		return nil, err
	}
	files, add := newPackageCollector(ctx)
	if err := readZipArchive(ctx, archive, add); err != nil {
		return nil, err
	}
	return FromFiles(files)
}

func Load(ctx context.Context, source string) (*Package, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if !filepath.IsAbs(source) || isUNCSource(source) {
		return nil, fmt.Errorf("package source must be absolute")
	}
	if err := ordinaryPath(source); err != nil {
		return nil, err
	}
	info, err := os.Lstat(source)
	if err != nil {
		return nil, err
	}
	if storage.IsRedirectedEntry(source, info) {
		return nil, fmt.Errorf("linked package path: %s", source)
	}
	files, add := newPackageCollector(ctx)
	entries := 0
	if info.IsDir() {
		dirRoot, openErr := os.OpenRoot(source)
		if openErr != nil {
			return nil, openErr
		}
		defer dirRoot.Close()
		err = fs.WalkDir(dirRoot.FS(), ".", func(rel string, entry fs.DirEntry, e error) error {
			entries++
			if entries > MaxFiles*4 {
				return fmt.Errorf("package entry limit exceeded")
			}
			if e != nil {
				return e
			}
			if ctx.Err() != nil {
				return ctx.Err()
			}
			if rel == "." {
				return nil
			}
			fullName := filepath.Join(source, filepath.FromSlash(rel))
			if entry.Type()&os.ModeSymlink != 0 {
				return fmt.Errorf("package links are forbidden: %s", rel)
			}
			st, e := entry.Info()
			if e != nil {
				return e
			}
			if storage.IsRedirectedEntry(fullName, st) {
				return fmt.Errorf("linked package directory or file")
			}
			if entry.IsDir() {
				return nil
			}
			if !st.Mode().IsRegular() {
				return fmt.Errorf("package contains non-regular file")
			}
			f, e := dirRoot.Open(rel)
			if e != nil {
				return e
			}
			defer f.Close()
			opened, e := f.Stat()
			if e != nil {
				return e
			}
			if !opened.Mode().IsRegular() || !os.SameFile(st, opened) {
				return fmt.Errorf("linked package directory or file")
			}
			if e = singleFile(f); e != nil {
				return e
			}
			return add(rel, f, opened.Size())
		})
	} else {
		if !info.Mode().IsRegular() || info.Size() > MaxBytes+MaxManifest {
			return nil, fmt.Errorf("invalid package archive")
		}
		f, e := os.Open(source)
		if e != nil {
			return nil, e
		}
		defer f.Close()
		opened, e := f.Stat()
		if e != nil {
			return nil, e
		}
		if !opened.Mode().IsRegular() || opened.Size() > MaxBytes+MaxManifest || !os.SameFile(info, opened) {
			return nil, fmt.Errorf("invalid package archive")
		}
		if e = singleFile(f); e != nil {
			return nil, e
		}
		archive, e := zip.NewReader(f, opened.Size())
		if e != nil {
			return nil, e
		}
		err = readZipArchive(ctx, archive, add)
	}
	if err != nil {
		return nil, err
	}
	return FromFiles(files)
}

// FromFiles is also used by the legacy .aieyra adapter after its own hash check.
// There is one manifest/integrity validator for every package entry path.
func FromFiles(files map[string][]byte) (*Package, error) {
	raw, ok := files["manifest.json"]
	if !ok {
		return nil, fmt.Errorf("manifest.json missing at package root")
	}
	m, err := DecodeManifest(raw)
	if err != nil {
		return nil, err
	}
	if len(files) != len(m.Files)+1 {
		return nil, fmt.Errorf("package contains undeclared or missing files")
	}
	for name, declared := range m.Files {
		b, ok := files[name]
		if !ok || int64(len(b)) != declared.Size || sum(b) != declared.SHA256 {
			return nil, fmt.Errorf("file integrity mismatch: %s", name)
		}
	}
	if _, err = m.PublisherKey(); err != nil {
		return nil, err
	}
	canonical, err := json.Marshal(m)
	if err != nil {
		return nil, err
	}
	copyFiles := make(map[string][]byte, len(files))
	for n, b := range files {
		copyFiles[n] = append([]byte(nil), b...)
	}
	copyFiles["manifest.json"] = canonical
	return &Package{Manifest: m, Files: copyFiles, Digest: sum(canonical)}, nil
}

func (p *Package) write(directory string) error {
	if err := ordinaryPath(directory); err != nil {
		return err
	}
	if err := os.MkdirAll(directory, 0700); err != nil {
		return err
	}
	names := make([]string, 0, len(p.Files))
	for name := range p.Files {
		names = append(names, name)
	}
	sort.Strings(names)
	for _, name := range names {
		file := filepath.Join(directory, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
			return err
		}
		f, err := os.OpenFile(file, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err != nil {
			return err
		}
		_, err = f.Write(p.Files[name])
		if err == nil {
			err = f.Sync()
		}
		closed := f.Close()
		if err == nil {
			err = closed
		}
		if err != nil {
			return err
		}
	}
	return nil
}
