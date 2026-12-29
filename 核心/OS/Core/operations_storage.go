package CORE

// AI-CHAIN: operations.canvas -> core.rpc | Publish immutable versions first, then a single atomic canvas pointer.
import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

var opsDigest = regexp.MustCompile("^[a-f0-9]{64}$")

const opsCanvasFile = "canvas-v1.json"
const opsMaxBoard = 4 << 20

func opsRoot(config string) (string, error) {
	dir, e := storage.GeneratedRoot(config)
	if e != nil {
		return "", e
	}
	dir = filepath.Join(dir, "运营")
	return dir, storage.CheckProfilePath(dir)
}

func opsWorkdir(config string) (string, error) {
	root, e := opsRoot(config)
	if e != nil {
		return "", e
	}
	dir := filepath.Join(root, "项目")
	if e = storage.CheckProfilePath(dir); e != nil {
		return "", e
	}
	if e = os.MkdirAll(dir, 0700); e != nil {
		return "", e
	}
	return dir, nil
}

func opsVersionPath(root, project, widget, ref string) (string, error) {
	if !opsKey.MatchString(project) || !opsKey.MatchString(widget) || !opsDigest.MatchString(ref) {
		return "", errors.New("区块版本标识错误")
	}
	dir := filepath.Join(root, "项目", "p-"+project, "区块", "w-"+widget, ref)
	return dir, storage.CheckProfilePath(dir)
}

func opsHash(m *opsModule) string {
	data, _ := json.Marshal(m)
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func opsReadFile(name string, limit int) ([]byte, error) {
	if e := storage.CheckProfilePath(name); e != nil {
		return nil, e
	}
	linfo, e := os.Lstat(name)
	if e != nil {
		return nil, e
	}
	if !linfo.Mode().IsRegular() || storage.IsRedirectedEntry(name, linfo) || linfo.Size() > int64(limit) {
		return nil, errors.New("区块文件无效或过大")
	}
	f, e := privatefile.OpenSnapshot(name)
	if e != nil {
		return nil, e
	}
	defer f.Close()
	st, e := f.Stat()
	if e != nil || !st.Mode().IsRegular() || !os.SameFile(linfo, st) || st.Size() > int64(limit) {
		return nil, errors.New("区块文件无效或过大")
	}
	b, e := io.ReadAll(io.LimitReader(f, int64(limit+1)))
	if e != nil || len(b) > limit {
		return nil, errors.New("区块文件读取不完整")
	}
	return b, nil
}
func opsReadModule(dir, ref string) (*opsModule, error) {
	var m opsModule
	bad := errors.New("区块文件缺失或摘要不符，保留原版本，请检查项目目录")
	meta, e := opsReadFile(filepath.Join(dir, "module.json"), 65536)
	if e != nil || opsDecode(meta, &m) != nil {
		return nil, bad
	}
	html, e := opsReadFile(filepath.Join(dir, "view.html"), 16384)
	if e != nil {
		return nil, bad
	}
	m.HTML = string(html)
	rows, e := opsReadFile(filepath.Join(dir, "data.json"), opsMaxData)
	if e != nil || opsDecode(rows, &m.Rows) != nil || opsHash(&m) != ref {
		return nil, bad
	}
	return &m, nil
}

// A failed write leaves the previous board authoritative. Never overwrite
// a published folder. Different edits, including data edits, get a new hash.
func opsPublishModule(dir string, m *opsModule) error {
	if _, e := os.Lstat(dir); e == nil {
		_, e = opsReadModule(dir, opsHash(m))
		return e
	} else if !os.IsNotExist(e) {
		return e
	}
	parent := filepath.Dir(dir)
	if e := os.MkdirAll(parent, 0700); e != nil {
		return e
	}
	if e := storage.CheckProfilePath(parent); e != nil {
		return e
	}
	stage, e := os.MkdirTemp(parent, ".draft-")
	if e != nil {
		return e
	}
	// Only our own unpublished files are removed on an interrupted save.
	defer func() {
		for _, name := range []string{"module.json", "view.html", "data.json"} {
			_ = os.Remove(filepath.Join(stage, name))
		}
		_ = os.Remove(stage)
	}()
	meta := *m
	meta.HTML = ""
	meta.Rows = nil
	spec, _ := json.MarshalIndent(meta, "", "  ")
	rows, _ := json.Marshal(m.Rows)
	for name, content := range map[string][]byte{"module.json": spec, "view.html": []byte(m.HTML), "data.json": rows} {
		if e = privatefile.WriteSnapshot(filepath.Join(stage, name), content); e != nil {
			return e
		}
	}
	if _, e = opsReadModule(stage, opsHash(m)); e != nil {
		return e
	}
	if e = os.Rename(stage, dir); e != nil {
		// Another concurrent save may have published the exact same content-addressed hash.
		if _, statErr := os.Lstat(dir); statErr == nil {
			if _, readErr := opsReadModule(dir, opsHash(m)); readErr == nil {
				return nil
			}
		}
		return e
	}
	return nil
}

func opsHydrate(root string, b *opsBoard) error {
	total := 0
	for i := range b.Projects {
		p := &b.Projects[i]
		for j := range p.Widgets {
			w := &p.Widgets[j]
			if w.Kind != "module" {
				continue
			}
			if w.Module != nil {
				return errors.New("区块文件必须按版本读取")
			}
			dir, e := opsVersionPath(root, p.ID, w.ID, w.Ref)
			if e != nil {
				return e
			}
			w.Module, e = opsReadModule(dir, w.Ref)
			if e != nil {
				return e
			}
			total += len(rawJSON(w.Module))
			if total > opsMaxBoard {
				return errors.New("区块总量超过上限")
			}
		}
	}
	return b.validate()
}

func opsPersist(root, sourceRoot string, b *opsBoard, check func() error) error {
	if len(rawJSON(b)) > opsMaxBoard {
		return errors.New("画布内容过多，请按业务拆分或先汇总数据")
	}
	if e := storage.CheckProfilePath(root); e != nil {
		return e
	}
	if e := os.MkdirAll(root, 0700); e != nil {
		return e
	}
	migrating := sourceRoot != "" && sourceRoot != root
	stored := opsBoard{Version: b.Version, Revision: b.Revision, Projects: make([]opsProject, len(b.Projects))}
	for i := range b.Projects {
		p := &b.Projects[i]
		projectDir := filepath.Join(root, "项目", "p-"+p.ID)
		if e := storage.CheckProfilePath(projectDir); e != nil {
			return e
		}
		if e := os.MkdirAll(projectDir, 0700); e != nil {
			return e
		}
		q := *p
		q.Widgets = make([]opsWidget, len(p.Widgets))
		for j := range p.Widgets {
			// Compute updated Ref/Previous on the copy first so failed check()/WriteSnapshot
			// never mutates the caller's in-memory board state.
			wCopy := p.Widgets[j]
			if wCopy.Module != nil {
				ref := opsHash(wCopy.Module)
				dir, e := opsVersionPath(root, p.ID, wCopy.ID, ref)
				if e != nil {
					return e
				}
				if e = opsPublishModule(dir, wCopy.Module); e != nil {
					return e
				}
				if ref != wCopy.Ref {
					wCopy.Previous, wCopy.Ref = wCopy.Ref, ref
				}
				if migrating && wCopy.Previous != "" {
					if prevSrc, e := opsVersionPath(sourceRoot, p.ID, wCopy.ID, wCopy.Previous); e == nil {
						if prevMod, e := opsReadModule(prevSrc, wCopy.Previous); e == nil {
							if prevDst, e := opsVersionPath(root, p.ID, wCopy.ID, wCopy.Previous); e != nil || opsPublishModule(prevDst, prevMod) != nil {
								wCopy.Previous = ""
							}
						} else {
							wCopy.Previous = ""
						}
					} else {
						wCopy.Previous = ""
					}
				}
			}
			wCopy.Module = nil
			q.Widgets[j] = wCopy
		}
		stored.Projects[i] = q
	}
	data, e := json.Marshal(stored)
	if e != nil || len(data) > opsMaxBoard {
		return errors.New("画布索引过大")
	}
	file := filepath.Join(root, opsCanvasFile)
	if e = storage.CheckProfilePath(file); e != nil {
		return e
	}
	if e = check(); e != nil {
		return e
	}
	if e = privatefile.WriteSnapshot(file, data); e != nil {
		return e
	}
	// Commit updated Ref/Previous back to in-memory board only after durable persist succeeded.
	for i := range b.Projects {
		for j := range b.Projects[i].Widgets {
			b.Projects[i].Widgets[j].Ref = stored.Projects[i].Widgets[j].Ref
			b.Projects[i].Widgets[j].Previous = stored.Projects[i].Widgets[j].Previous
		}
	}
	return nil
}

func opsLoadBoard(config, root, old string) (opsBoard, string, error) {
	sourceRoot := root
	file := filepath.Join(root, opsCanvasFile)
	if storage.CheckProfilePath(file) != nil {
		return opsBoard{}, "", errors.New("运营目录指向了其他位置")
	}
	if info, e := os.Lstat(file); os.IsNotExist(e) {
		// An old canvas is imported lazily on the first edit. Its original stays intact.
		sourceRoot = old
		file = filepath.Join(old, opsCanvasFile)
		if storage.CheckProfilePath(file) != nil {
			return opsBoard{}, "", errors.New("旧运营目录已重定向")
		}
		if oldInfo, e := os.Lstat(file); os.IsNotExist(e) {
			if storage.Bound(config).Unified && opsSummary(old) == nil {
				return opsBoard{Version: 1, Projects: []opsProject{}}, root, nil
			}
			return opsDefault(), root, nil
		} else if e != nil || !oldInfo.Mode().IsRegular() || storage.IsRedirectedEntry(file, oldInfo) {
			return opsBoard{}, "", errors.New("旧运营画布路径异常")
		}
	} else if e != nil || !info.Mode().IsRegular() || storage.IsRedirectedEntry(file, info) {
		return opsBoard{}, "", errors.New("运营画布路径异常")
	}
	var b opsBoard
	data, e := opsReadFile(file, opsMaxBoard)
	if e != nil || opsDecode(data, &b) != nil || len(b.Projects) > 32 {
		return opsBoard{}, "", errors.New("本机画布无法校验，已保留原文件")
	}
	for _, p := range b.Projects {
		if len(p.Widgets) > 32 || strings.TrimSpace(p.ID) == "" {
			return opsBoard{}, "", errors.New("画布区域无效")
		}
	}
	return b, sourceRoot, nil
}
