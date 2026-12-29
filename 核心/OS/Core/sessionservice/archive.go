// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/sessionservice/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: IDExpression; MaxArchiveBytes; idPattern; Record; Recovery; Path; NewPath; Encode; Append; Replay; ReplayMemory; replay
// Impact: python -B scripts/code-atlas.py show Core/sessionservice/archive.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Package sessionservice owns archive framing, durable append/recovery, and identity.
// Hosts own authorization, typed replay, attachment leases, and execution state.
package sessionservice

import (
	"bufio"
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"time"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

const IDExpression = `^[a-f0-9]{32}$`
const MaxArchiveBytes = 256 << 20

var idPattern = regexp.MustCompile(IDExpression)

type Record struct {
	Offset int64           `json:"-"`
	Kind   string          `json:"kind"`
	Value  json.RawMessage `json:"value"`
	At     json.RawMessage `json:"at,omitempty"`
}
type Recovery struct {
	Truncated bool `json:"truncated"`
	Records   int  `json:"records"`
}

func Path(dir, id string) (string, error) {
	if isUnsafeDirPath(dir) || !idPattern.MatchString(id) {
		return "", fmt.Errorf("会话编号无效")
	}
	if err := storage.CheckProfilePath(dir); err != nil {
		return "", fmt.Errorf("会话目录无效: %w", err)
	}
	return filepath.Join(dir, id+".jsonl"), nil
}
func NewPath(dir string) (string, error) {
	if isUnsafeDirPath(dir) {
		return "", fmt.Errorf("缺少会话保存位置")
	}
	if err := storage.CheckProfilePath(dir); err != nil {
		return "", fmt.Errorf("会话目录无效: %w", err)
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return "", err
	}
	var id [16]byte
	if _, err := rand.Read(id[:]); err != nil {
		return "", err
	}
	return Path(dir, hex.EncodeToString(id[:]))
}
func Encode(kind string, value any) ([]byte, error) {
	return json.Marshal(struct {
		Kind  string `json:"kind"`
		Value any    `json:"value"`
		At    string `json:"at"`
	}{kind, value, time.Now().UTC().Format(time.RFC3339Nano)})
}

func ensureArchiveRegularFileInRoot(dirRoot *os.Root, base string, allowMissing bool) (os.FileInfo, error) {
	st, err := dirRoot.Lstat(base)
	if os.IsNotExist(err) {
		if allowMissing {
			return nil, nil
		}
		return nil, err
	}
	if err != nil {
		return nil, err
	}
	if !st.Mode().IsRegular() {
		return nil, fmt.Errorf("会话归档路径不是普通文件，原文件已保留")
	}
	return st, nil
}

func ensureArchiveRegularFile(path string, allowMissing bool) (os.FileInfo, error) {
	if isUnsafeDirPath(path) {
		return nil, fmt.Errorf("会话归档路径无效")
	}
	if err := storage.CheckProfilePath(path); err != nil {
		return nil, fmt.Errorf("会话归档路径受重解析限制: %w", err)
	}
	st, err := os.Lstat(path)
	if os.IsNotExist(err) {
		if allowMissing {
			return nil, nil
		}
		return nil, err
	}
	if err != nil {
		return nil, err
	}
	if !st.Mode().IsRegular() || storage.IsRedirectedEntry(path, st) {
		return nil, fmt.Errorf("会话归档路径不是普通文件，原文件已保留")
	}
	return st, nil
}

// Append is serialized by the owning archive lease. A failed append rolls back
// to the previous length; a caller must not publish a receipt before success.
func Append(path string, data []byte) error {
	if !json.Valid(data) || bytes.ContainsAny(data, "\r\n") {
		return fmt.Errorf("会话记录不是单行完整JSON")
	}
	if isUnsafeDirPath(path) {
		return fmt.Errorf("会话归档路径无效")
	}
	if err := storage.CheckProfilePath(path); err != nil {
		return fmt.Errorf("会话归档路径受重解析限制: %w", err)
	}
	dirRoot, err := os.OpenRoot(filepath.Dir(path))
	if err != nil {
		return err
	}
	defer dirRoot.Close()
	base := filepath.Base(path)
	var f *os.File
	var lstatInfo os.FileInfo
	for attempt := 0; attempt < 2; attempt++ {
		lstatInfo, err = ensureArchiveRegularFileInRoot(dirRoot, base, true)
		if err != nil {
			return err
		}
		if lstatInfo == nil {
			// Use O_EXCL inside pinned os.Root so a concurrently planted symlink
			// cannot be silently followed.
			f, err = dirRoot.OpenFile(base, os.O_CREATE|os.O_EXCL|os.O_WRONLY|os.O_APPEND, 0600)
			if os.IsExist(err) && attempt == 0 {
				continue
			}
		} else {
			f, err = dirRoot.OpenFile(base, os.O_WRONLY|os.O_APPEND, 0600)
			if os.IsNotExist(err) && attempt == 0 {
				continue
			}
		}
		break
	}
	if err != nil {
		return err
	}
	stat, err := f.Stat()
	if err != nil {
		f.Close()
		return err
	}
	if !stat.Mode().IsRegular() || (lstatInfo != nil && !os.SameFile(lstatInfo, stat)) {
		_ = f.Close()
		return fmt.Errorf("会话归档路径不是普通文件，原文件已保留")
	}
	line := append(append([]byte(nil), data...), '\n')
	if stat.Size()+int64(len(line)) > MaxArchiveBytes {
		_ = f.Close()
		return fmt.Errorf("会话归档超过单文件大小上限 (%d bytes)", MaxArchiveBytes)
	}
	n, err := f.Write(line)
	if err == nil && n != len(line) {
		err = io.ErrShortWrite
	}
	if err == nil {
		err = f.Sync()
	}
	if err != nil {
		if rollback := f.Truncate(stat.Size()); rollback != nil {
			err = fmt.Errorf("%w; 会话回退失败: %v", err, rollback)
		}
		_ = f.Sync()
	}
	closed := f.Close()
	if err != nil {
		return err
	}
	return closed
}

// Replay validates each typed record before repairing a missing final delimiter.
// Only malformed unterminated tails may be backed up and removed; corruption in
// the middle or a typed-record rejection preserves the original bytes.
func Replay(path string, visit func(Record) error) (Recovery, error) {
	if isUnsafeDirPath(path) {
		return Recovery{}, fmt.Errorf("会话归档路径无效")
	}
	if err := storage.CheckProfilePath(path); err != nil {
		return Recovery{}, fmt.Errorf("会话归档路径受重解析限制: %w", err)
	}
	dirRoot, err := os.OpenRoot(filepath.Dir(path))
	if err != nil {
		return Recovery{}, err
	}
	defer dirRoot.Close()
	base := filepath.Base(path)
	lstatInfo, err := ensureArchiveRegularFileInRoot(dirRoot, base, false)
	if err != nil {
		return Recovery{}, err
	}
	f, err := dirRoot.OpenFile(base, os.O_RDWR, 0600)
	if err != nil {
		return Recovery{}, err
	}
	defer f.Close()
	stat, err := f.Stat()
	if err != nil {
		return Recovery{}, err
	}
	if !stat.Mode().IsRegular() || !os.SameFile(lstatInfo, stat) {
		return Recovery{}, fmt.Errorf("会话归档路径不是普通文件，原文件已保留")
	}
	if stat.Size() > MaxArchiveBytes {
		return Recovery{}, fmt.Errorf("会话超过 256 MiB，暂不支持直接恢复")
	}
	return replay(io.LimitReader(f, MaxArchiveBytes+1), f, path, stat.Size(), visit)
}
func ReplayMemory(data []byte, visit func(Record) error) (Recovery, error) {
	return replay(bytes.NewReader(data), nil, "", int64(len(data)), visit)
}
func replay(input io.Reader, file *os.File, path string, size int64, visit func(Record) error) (out Recovery, err error) {
	reader := bufio.NewReaderSize(input, int(min(size, 64<<10)))
	var offset int64
	for lineNo := 1; ; lineNo++ {
		// Decode in place. json.Unmarshal owns the raw fields retained by
		// visit. Only a record spanning multiple buffers needs a line copy.
		line, readErr := reader.ReadSlice('\n')
		if readErr == bufio.ErrBufferFull {
			head := bytes.Clone(line)
			line, readErr = reader.ReadBytes('\n')
			line = append(head, line...)
		}
		if len(line) == 0 && readErr == io.EOF {
			return out, nil
		}
		if offset+int64(len(line)) > MaxArchiveBytes {
			return out, fmt.Errorf("会话超过 256 MiB，暂不支持直接恢复")
		}
		if readErr != nil && readErr != io.EOF {
			return out, readErr
		}
		var record Record
		if json.Unmarshal(line, &record) != nil {
			if readErr == io.EOF && file != nil {
				tailPath := path + ".interrupted-tail"
				if _, err = ensureArchiveRegularFile(tailPath, true); err != nil {
					return out, err
				}
				if err = privatefile.Write(tailPath, line); err != nil {
					return out, err
				}
				if err = file.Truncate(offset); err != nil {
					return out, err
				}
				if err = file.Sync(); err != nil {
					return out, err
				}
				out.Truncated = true
				return out, nil
			}
			return out, fmt.Errorf("会话第 %d 行损坏，原文件已保留", lineNo)
		}
		record.Offset = offset
		if err = visit(record); err != nil {
			return out, fmt.Errorf("会话第 %d 行无法恢复: %w", lineNo, err)
		}
		out.Records++
		offset += int64(len(line))
		if readErr == io.EOF {
			if file != nil && offset < MaxArchiveBytes {
				if _, err = file.WriteAt([]byte{'\n'}, offset); err == nil {
					err = file.Sync()
				}
			}
			return out, err
		}
	}
}
