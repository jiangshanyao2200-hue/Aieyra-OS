package updateplan

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

// RenderMarkdown renders a clean, comprehensive Markdown checklist for a plan
// (especially Goal-loop mode with Phase A/B/C/D/E), preserving revisions,
// evidence, and acceptance criteria.
func RenderMarkdown(p *PlanState) string {
	if p == nil {
		return ""
	}
	var b strings.Builder
	modeLabel := "Plan"
	switch p.Mode {
	case "goal":
		modeLabel = "Goal Loop"
	case "todo":
		modeLabel = "Todo"
	}
	done, total, _ := p.Counts("")
	fmt.Fprintf(&b, "# %s\n\n", p.Objective)
	fmt.Fprintf(&b, "- **模式**: `%s` (`%s`)\n", modeLabel, p.Mode)
	fmt.Fprintf(&b, "- **状态**: `%s` · **修订**: `r%d` · **进度**: `%d/%d`\n\n", p.Status, p.Revision, done, total)
	if len(p.Acceptance) > 0 {
		b.WriteString("## 验收标准\n\n")
		for i, crit := range p.Acceptance {
			mark := " "
			if p.Status == "complete" {
				mark = "x"
			}
			fmt.Fprintf(&b, "- [%s] %d. %s\n", mark, i+1, crit)
		}
		b.WriteString("\n")
	}
	for _, ph := range p.Phases {
		fmt.Fprintf(&b, "## Phase %s · %s\n\n", ph.ID, ph.Title)
		for _, s := range ph.Steps {
			mark := " "
			tag := ""
			switch s.Status {
			case PlanCompleted:
				mark = "x"
			case PlanRunning:
				mark = "~"
				tag = " *(进行中)*"
			case PlanBlocked:
				mark = "!"
				tag = " *(受阻)*"
			case PlanDeferred:
				mark = "-"
				tag = " *(暂缓)*"
			case PlanCancelled:
				mark = "-"
				tag = " *(已取消)*"
			case PlanSuperseded:
				mark = "-"
				tag = " *(已替换)*"
			}
			fmt.Fprintf(&b, "- [%s] `%s` %s%s\n", mark, s.ID, s.Text, tag)
			if len(s.Evidence) > 0 {
				fmt.Fprintf(&b, "  - 证据: %s\n", strings.Join(s.Evidence, "；"))
			}
			if s.Reason != "" && (s.Status == PlanBlocked || s.Status == PlanDeferred || s.Status == PlanCancelled || s.Status == PlanSuperseded) {
				fmt.Fprintf(&b, "  - 说明: %s\n", s.Reason)
			}
		}
		b.WriteString("\n")
	}
	return b.String()
}

func isReservedPlanSegment(seg string) bool {
	base := seg
	if dot := strings.IndexByte(base, '.'); dot >= 0 {
		base = base[:dot]
	}
	base = strings.TrimRight(base, " .")
	switch strings.ToUpper(base) {
	case "CON", "CONIN$", "CONOUT$", "PRN", "AUX", "NUL",
		"COM0", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
		"LPT0", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9":
		return true
	}
	return false
}

func validPlanDocPath(raw string) bool {
	if !planText(raw, 400) || storage.IsUnsafeLocalPath(raw) {
		return false
	}
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || storage.IsUnsafeLocalPath(trimmed) {
		return false
	}
	rest := trimmed
	if len(rest) >= 2 && ((rest[0] >= 'A' && rest[0] <= 'Z') || (rest[0] >= 'a' && rest[0] <= 'z')) && rest[1] == ':' {
		if len(rest) == 2 || (rest[2] != '\\' && rest[2] != '/') {
			return false
		}
		rest = rest[2:]
	}
	if strings.ContainsRune(rest, ':') {
		return false
	}
	norm := strings.ReplaceAll(rest, "\\", "/")
	for _, seg := range strings.Split(norm, "/") {
		if seg == ".." || (seg != "" && isReservedPlanSegment(seg)) {
			return false
		}
	}
	return true
}

func verifyNoSymlinkSegments(absBase, rel string) error {
	cur := absBase
	for _, seg := range strings.Split(rel, string(filepath.Separator)) {
		if seg == "" || seg == "." {
			continue
		}
		cur = filepath.Join(cur, seg)
		info, err := os.Lstat(cur)
		if os.IsNotExist(err) {
			return nil
		}
		if err != nil {
			return err
		}
		if storage.IsRedirectedEntry(cur, info) || info.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0 {
			return fmt.Errorf("plan_doc 路径不允许经过符号链接或重解析点: %s", cur)
		}
	}
	return nil
}

// SyncPlanDocument writes the rendered Markdown plan to PlanDoc when set.
// Target paths must resolve strictly within baseDir and must not traverse symlinks.
func SyncPlanDocument(baseDir string, p *PlanState) error {
	if p == nil || strings.TrimSpace(p.PlanDoc) == "" {
		return nil
	}
	target := strings.TrimSpace(p.PlanDoc)
	if !validPlanDocPath(target) {
		return fmt.Errorf("plan_doc 路径无效或包含越界片段")
	}
	if strings.TrimSpace(baseDir) == "" || storage.IsUnsafeLocalPath(baseDir) || storage.IsUnsafeLocalPath(strings.TrimSpace(baseDir)) {
		return fmt.Errorf("plan_doc 需要有效的工作区根目录")
	}
	if !strings.HasSuffix(strings.ToLower(target), ".md") {
		target += ".md"
	}
	absBase, err := filepath.Abs(strings.TrimSpace(baseDir))
	if err != nil {
		return err
	}
	if err := storage.CheckProfilePath(absBase); err != nil {
		return fmt.Errorf("plan_doc 工作区根目录无效或包含重定向: %w", err)
	}
	candidate := target
	if !filepath.IsAbs(candidate) {
		candidate = filepath.Join(absBase, candidate)
	}
	absTarget, err := filepath.Abs(candidate)
	if err != nil {
		return err
	}
	rel, err := filepath.Rel(absBase, absTarget)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) || filepath.IsAbs(rel) {
		return fmt.Errorf("plan_doc 路径超出工作区范围: %s", p.PlanDoc)
	}
	if err := verifyNoSymlinkSegments(absBase, rel); err != nil {
		return err
	}
	if st, err := os.Lstat(absTarget); err == nil {
		if storage.IsRedirectedEntry(absTarget, st) || st.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0 {
			return fmt.Errorf("plan_doc 目标不允许为符号链接: %s", absTarget)
		}
		if st.IsDir() || !st.Mode().IsRegular() {
			return fmt.Errorf("plan_doc 目标不是普通文件: %s", absTarget)
		}
	} else if !os.IsNotExist(err) {
		return err
	}
	parentDir := filepath.Dir(absTarget)
	if err := os.MkdirAll(parentDir, 0700); err != nil {
		return err
	}
	if err := verifyNoSymlinkSegments(absBase, rel); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(parentDir, ".plan-doc-*.tmp")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	cleanup := true
	defer func() {
		if cleanup {
			_ = os.Remove(tmpName)
		}
	}()
	if _, err := tmp.WriteString(RenderMarkdown(p)); err != nil {
		_ = tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		_ = tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	if err := os.Chmod(tmpName, 0600); err != nil {
		return err
	}
	if err := verifyNoSymlinkSegments(absBase, rel); err != nil {
		return err
	}
	if err := os.Rename(tmpName, absTarget); err != nil {
		return err
	}
	cleanup = false
	return nil
}
