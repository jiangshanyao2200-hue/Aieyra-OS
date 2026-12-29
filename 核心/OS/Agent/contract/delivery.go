// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Agent/contract/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: AgentContract; AgentArtifact; AgentDelivery; AgentReceiptRef; AgentCriterionCheck; AgentReview; AgentOutcome; CloneContract
// Impact: python -B scripts/code-atlas.py show Agent/contract/delivery.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package contract

import (
	"encoding/json"
	"fmt"
	"path/filepath"
	"strings"
	"unicode/utf8"
)

// Contracts name obligations, not a promise that the framework proves semantics.
type AgentContract struct {
	Acceptance   []string `json:"acceptance"`
	Deliverables []string `json:"deliverables,omitempty"`
	Constraints  []string `json:"constraints,omitempty"`
}
type AgentArtifact struct {
	Path   string `json:"path"`
	SHA256 string `json:"sha256,omitempty"`
	Bytes  int64  `json:"bytes"`
	Error  string `json:"error,omitempty"`
}
type AgentDelivery struct {
	Generation int             `json:"generation"`
	CapturedAt string          `json:"captured_at"`
	Artifacts  []AgentArtifact `json:"artifacts"`
}
type AgentReceiptRef struct {
	AgentID      string `json:"agent_id,omitempty"`
	SessionID    int    `json:"session_id"`
	ExpectedExit int    `json:"expected_exit"`
}
type AgentCriterionCheck struct {
	Criterion int               `json:"criterion"`
	Verdict   string            `json:"verdict"`
	Evidence  string            `json:"evidence"`
	Receipts  []AgentReceiptRef `json:"receipts"`
}
type AgentReview struct {
	RequestID  string                `json:"request_id"`
	Generation int                   `json:"generation"`
	Verdict    string                `json:"verdict"`
	Evidence   string                `json:"evidence"`
	Checks     []AgentCriterionCheck `json:"checks,omitempty"`
	Created    string                `json:"created_at"`
}
type AgentOutcome struct {
	SubmittedAt string         `json:"submitted_at,omitempty"`
	CompletedAt string         `json:"completed_at,omitempty"`
	RunTime     *AgentRunTime  `json:"run_time,omitempty"`
	Generation  int            `json:"generation"`
	State       string         `json:"state"`
	Result      string         `json:"result,omitempty"`
	Error       string         `json:"error,omitempty"`
	Acceptance  string         `json:"acceptance"`
	Evidence    string         `json:"evidence,omitempty"`
	Delivery    *AgentDelivery `json:"delivery,omitempty"`
}

// CloneContract validates and returns an independent normalized contract.
func CloneContract(contract *AgentContract) (*AgentContract, error) {
	if contract == nil {
		return nil, nil
	}
	for _, list := range [][]string{contract.Acceptance, contract.Constraints, contract.Deliverables} {
		for _, text := range list {
			if !utf8.ValidString(text) {
				return nil, fmt.Errorf("contract fields must be valid UTF-8")
			}
		}
	}
	data, err := json.Marshal(contract)
	if err != nil || len(data) > 32<<10 || len(contract.Acceptance) < 1 || len(contract.Acceptance) > 24 || len(contract.Deliverables) > 32 || len(contract.Constraints) > 24 {
		return nil, fmt.Errorf("contract requires 1..24 acceptance criteria, at most32 deliverables,24 constraints and32 KiB total")
	}
	var c AgentContract
	if err := json.Unmarshal(data, &c); err != nil {
		return nil, err
	}
	for _, list := range [][]string{c.Acceptance, c.Constraints} {
		for i, text := range list {
			if !utf8.ValidString(text) || hasMultilineContractControlChar(text) || strings.TrimSpace(text) == "" || len(text) > 2048 {
				return nil, fmt.Errorf("empty or oversized contract criterion")
			}
			list[i] = strings.TrimSpace(text)
		}
	}
	seen := map[string]bool{}
	for i, raw := range c.Deliverables {
		// Disallow invalid UTF-8, control chars, platform aliases, reserved Windows
		// device names, and NTFS alternate streams as well as traversal.
		if !utf8.ValidString(raw) || strings.ContainsRune(raw, ':') || hasDeliverableControlChar(raw) {
			return nil, fmt.Errorf("deliverables must be relative files inside workdir")
		}
		p := strings.TrimSpace(raw)
		if p == "" || len(p) > 500 || filepath.IsAbs(p) || strings.HasPrefix(p, "\\") || strings.HasPrefix(p, "/") {
			return nil, fmt.Errorf("deliverables must be relative files inside workdir")
		}
		for _, rawSeg := range strings.Split(strings.ReplaceAll(p, "\\", "/"), "/") {
			if rawSeg == ".." {
				return nil, fmt.Errorf("deliverable escapes workdir")
			}
		}
		p = filepath.Clean(strings.ReplaceAll(p, "\\", "/"))
		if p == "." || p == ".." || strings.HasPrefix(p, ".."+string(filepath.Separator)) {
			return nil, fmt.Errorf("deliverable escapes workdir")
		}
		slashed := filepath.ToSlash(p)
		for _, seg := range strings.Split(slashed, "/") {
			if seg == "" || strings.HasSuffix(seg, ".") || strings.HasSuffix(seg, " ") || isReservedDeliverableSegment(seg) {
				return nil, fmt.Errorf("deliverable contains invalid or reserved path segment")
			}
		}
		key := strings.ToLower(slashed)
		if seen[key] {
			return nil, fmt.Errorf("duplicate deliverable")
		}
		seen[key] = true
		c.Deliverables[i] = slashed
	}
	return &c, nil
}

func hasDeliverableControlChar(s string) bool {
	for _, r := range s {
		if r < 0x20 || r == 0x7f {
			return true
		}
	}
	return false
}

func hasMultilineContractControlChar(s string) bool {
	for _, r := range s {
		if (r < 0x20 && r != '\n' && r != '\r' && r != '\t') || r == 0x7f {
			return true
		}
	}
	return false
}

func isReservedDeliverableSegment(seg string) bool {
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
