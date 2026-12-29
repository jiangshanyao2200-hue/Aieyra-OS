// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: packageRuntimeKey; packageRuntimeContext; program
// Impact: python -B scripts/code-atlas.py show Core/agent_package_program.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"

	"github.com/aieyra/aieyra-os/CORE/modules"
	agentcontract "github.com/aieyra/aieyra-os/agent/contract"
)

type packageRuntimeKey struct{}
type packageRuntimeContext struct {
	manager *AgentManager
	record  AgentRecord
}

// Package instances cannot use the primary user's module/settings facade.
// Their Program port admits only an explicitly pinned dependency and uses the
// existing Program host and operation receipts, including for delegated work.
func (r packageRuntimeContext) program(ctx context.Context, raw json.RawMessage) (json.RawMessage, error) {
	var p struct {
		Action    string                     `json:"action"`
		Operation string                     `json:"operation"`
		Arguments map[string]json.RawMessage `json:"arguments"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	if p.Action == "workflow" {
		return r.workflow(ctx, p.Operation, rawJSON(p.Arguments))
	}
	if p.Action != "program" || !slices.Contains([]string{"describe", "open", "snapshot", "invoke", "close"}, p.Operation) {
		return nil, fmt.Errorf("Agent software_api accepts only declared Program operations")
	}
	if r.manager.packageProgram == nil {
		return nil, fmt.Errorf("this client has no Program host; use a Desktop host for this dependency")
	}
	// Reject keys that collide under Go's json.Unmarshal EqualFold matching (e.g.
	// Unicode long-s U+017F folding onto ASCII 's'), which could otherwise shadow
	// host-injected expected_digest or request_id after map re-serialization.
	argKeys := make([]string, 0, len(p.Arguments))
	for k := range p.Arguments {
		for _, reserved := range []string{"id", "expected_digest", "request_id"} {
			if k != reserved && strings.EqualFold(k, reserved) {
				return nil, fmt.Errorf("ambiguous Program argument key")
			}
		}
		for _, prev := range argKeys {
			if strings.EqualFold(prev, k) {
				return nil, fmt.Errorf("duplicate folded Program argument key")
			}
		}
		argKeys = append(argKeys, k)
	}
	var id string
	if json.Unmarshal(p.Arguments["id"], &id) != nil || id == "" {
		return nil, fmt.Errorf("Program identity is required")
	}
	var i *agentcontract.Instance
	r.manager.mu.Lock()
	self := r.manager.jobs[r.record.ID]
	if self == nil || self.record.DeletionPending || self.record.LinkCancelled || !activeAgent(self.record.State) || self.record.State == "cancelling" || self.finishing || self.record.Generation != r.record.Generation {
		r.manager.mu.Unlock()
		return nil, fmt.Errorf("Agent is no longer active for Program access")
	}
	if self.record.Instance != nil {
		i = copyRecord(self.record).Instance
	} else if parent := r.manager.jobs[self.record.Parent]; parent != nil && activeAgent(parent.record.State) && !parent.record.DeletionPending && !parent.record.LinkCancelled && parent.record.State != "cancelling" && !parent.finishing {
		i = copyRecord(parent.record).Instance
	}
	r.manager.mu.Unlock()
	if i == nil || i.Disabled || i.Current.Definition.Runtime == nil || !slices.Contains(i.Current.Definition.Runtime.Programs, id) {
		return nil, fmt.Errorf("Program is not declared by this Agent")
	}
	digest := i.Current.Dependencies[id]
	resolved, err := r.manager.toolPackages().Call(ctx, modules.Request{Action: "resolve", ID: id})
	if err != nil {
		return nil, err
	}
	if digest == "" || resolved.Item == nil || resolved.Item.Digest != digest {
		return nil, fmt.Errorf("Program dependency changed; the Agent's existing binding is retained")
	}
	p.Arguments["expected_digest"] = rawJSON(digest)
	if p.Operation == "invoke" {
		var request string
		if json.Unmarshal(p.Arguments["request_id"], &request) != nil || request == "" || len(request) > 128 {
			return nil, fmt.Errorf("Program invocation needs a bounded stable request_id")
		}
		p.Arguments["request_id"] = rawJSON("agent-" + workflowHash(r.record.ID+"\x00"+request))
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return r.manager.packageProgram(ctx, rawJSON(p))
}
