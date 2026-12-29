// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: saveConversationResult; conversationResult
// Impact: python -B scripts/code-atlas.py show Core/conversation_results.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

// Agent records keep a bounded summary. A conversation's complete final result
// is a separate immutable artifact so group previews cannot lose its tail.
func (m *AgentManager) saveConversationResult(id string, generation int, text string) error {
	if len(text) <= 64<<10 {
		return nil
	}
	dir := filepath.Join(m.dir, "results", id)
	if err := storage.CheckProfilePath(dir); err != nil {
		return err
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	return atomicWorkspaceFile(dir, fmt.Sprintf("%d.txt", generation), []byte(text))
}
func (m *AgentManager) conversationResult(id string, generation int, fallback string) (string, error) {
	const maxResultBytes = 8 << 20
	if !sessionIDPattern.MatchString(id) || generation < 1 {
		return fallback, nil
	}
	file := filepath.Join(m.dir, "results", id, fmt.Sprintf("%d.txt", generation))
	if err := storage.CheckProfilePath(file); err != nil {
		return "", fmt.Errorf("完整结果文件路径异常")
	}
	linfo, err := os.Lstat(file)
	if os.IsNotExist(err) {
		return fallback, nil
	}
	if err != nil {
		return "", err
	}
	if !linfo.Mode().IsRegular() || storage.IsRedirectedEntry(file, linfo) {
		return "", fmt.Errorf("完整结果文件不是普通文件")
	}
	if linfo.Size() > maxResultBytes {
		return "", fmt.Errorf("完整结果超过单次展示的 8 MiB 上限")
	}
	f, err := privatefile.OpenSnapshot(file)
	if err != nil {
		if os.IsNotExist(err) {
			return fallback, nil
		}
		return "", err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return "", err
	}
	if !info.Mode().IsRegular() || !os.SameFile(linfo, info) {
		return "", fmt.Errorf("完整结果文件身份异常")
	}
	if info.Size() > maxResultBytes {
		return "", fmt.Errorf("完整结果超过单次展示的 8 MiB 上限")
	}
	data, err := io.ReadAll(io.LimitReader(f, maxResultBytes+1))
	if err != nil {
		return "", err
	}
	if len(data) > maxResultBytes {
		return "", fmt.Errorf("完整结果超过单次展示的 8 MiB 上限")
	}
	if !utf8.Valid(data) {
		return "", fmt.Errorf("完整结果不是有效 UTF-8，原文件保留")
	}
	return string(data), nil
}
