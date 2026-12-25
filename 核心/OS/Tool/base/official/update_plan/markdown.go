package updateplan

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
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

// SyncPlanDocument writes the rendered Markdown plan to PlanDoc when set.
// Relative paths resolve against baseDir; errors are non-fatal to plan state.
func SyncPlanDocument(baseDir string, p *PlanState) error {
	if p == nil || strings.TrimSpace(p.PlanDoc) == "" {
		return nil
	}
	target := strings.TrimSpace(p.PlanDoc)
	if !strings.HasSuffix(strings.ToLower(target), ".md") {
		target += ".md"
	}
	if !filepath.IsAbs(target) {
		if strings.TrimSpace(baseDir) == "" {
			return nil
		}
		target = filepath.Join(baseDir, target)
	}
	if err := os.MkdirAll(filepath.Dir(target), 0755); err != nil {
		return err
	}
	return os.WriteFile(target, []byte(RenderMarkdown(p)), 0644)
}
