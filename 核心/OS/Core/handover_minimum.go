// AI-CHAIN: topbar.usage -> core.rpc | A bounded, read-only handover. Never write it as a checkpoint. | topbar | topbar.usage.switch
package CORE

import (
	"encoding/json"
	"regexp"
	"slices"
	"strings"
	"unicode"
)

const handoverReceiptName = "os_handover_receipt"

var explicitConstraint = regexp.MustCompile(`(?i)(?:不要|不准|不许|不能|不得|禁止|不再|无需|不允许|不联网|预算|不删除|只读|只用|只看|仅限|务必|保留|确保|必须|至少|最多|至多|上限|优先|限制|前提|约束|除非|绝不|切勿|\b(?:never|must|only|preserve|budget|without|do not|don't|avoid|unless|no more than|at most|at least)\b)`)
var handoverAsset = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9_-]{0,150}$`)
var handoverDelivery = regexp.MustCompile(`^[0-9a-f]{32}$`)
var handoverVersion = regexp.MustCompile(`^v[1-9][0-9]{0,8}$`)
var handoverHash = regexp.MustCompile(`^[0-9a-f]{64}$`)

// Keep a bounded excerpt around the original words. Do not synthesize a
// rule from a previous model reply, runtime observation, or tool output.
func constraintExcerpts(text string, limit, span int) []string {
	if limit <= 0 {
		return nil
	}
	sentences := strings.FieldsFunc(text, func(r rune) bool { return strings.ContainsRune("。！？!?\n；;", r) })
	var kept []string
	for i := len(sentences) - 1; i >= 0 && len(kept) < limit; i-- {
		sentence := strings.TrimSpace(sentences[i])
		match := explicitConstraint.FindStringIndex(sentence)
		if len(match) == 0 {
			continue
		}
		if len(sentence) > span {
			before := []rune(sentence[:match[0]])
			if len(before) > span/4 {
				sentence = "…" + string(before[len(before)-span/4:]) + sentence[match[0]:]
			}
		}
		fragment := clipRunes(sentence, span)
		if !slices.Contains(kept, fragment) {
			kept = append(kept, fragment)
		}
	}
	return kept
}

type handoverRef struct {
	Project   string `json:"project_id,omitempty"`
	Actor     string `json:"actor_id,omitempty"`
	Artifact  string `json:"artifact_id,omitempty"`
	Placement string `json:"placement_id,omitempty"`
	Version   string `json:"version_id,omitempty"`
	Coord     string `json:"readFromCoord"`
	SHA       string `json:"sha256,omitempty"`
}

// Parse only the read-only suffix emitted by the Workspace broker. These
// pointers are for lookup, never evidence of a grant or a paid operation.
func canvasExcerpt(text string) (string, []handoverRef) {
	const marker = "\n〔只读画布引用。需要像素时按编号使用 canvas 的 view 操作〕\n"
	idx := strings.LastIndex(text, marker)
	if idx < 0 {
		return text, nil
	}
	tail := text[idx+len(marker):]
	var reference struct {
		Project string        `json:"project_id"`
		Items   []handoverRef `json:"items"`
	}
	if len(tail) > 2<<20 || json.Unmarshal([]byte(tail), &reference) != nil || !canvasProjectID.MatchString(reference.Project) {
		return text, nil
	}
	var safe []handoverRef
	for _, r := range reference.Items {
		if !canvasCoordinate.MatchString(r.Coord) {
			continue
		}
		if r.Actor == canvasArtist {
			safe = append(safe, handoverRef{Project: reference.Project, Actor: r.Actor, Coord: r.Coord})
			continue
		}
		if handoverAsset.MatchString(r.Artifact) && handoverAsset.MatchString(r.Placement) && handoverVersion.MatchString(r.Version) && handoverHash.MatchString(r.SHA) {
			r.Project = reference.Project
			r.Actor = ""
			safe = append(safe, r)
		}
	}
	return text[:idx], safe
}

func handoverText(value any) string {
	s, _ := value.(string)
	if len(s) > 150 || strings.Contains(s, "://") || strings.IndexFunc(s, unicode.IsControl) >= 0 || internalLinkPrivate.MatchString(s) {
		return ""
	}
	return s
}

func typedHistoryFact(row Message) (string, []map[string]any) {
	var body string
	switch {
	case row.Role == RoleTool:
		body = switchRefs(row.Content)
	case row.Role == RoleAssistant && row.Provider == "" && row.Name == handoverReceiptName && strings.HasPrefix(row.Content, "〔历史工具回执 "):
		_, body, _ = strings.Cut(row.Content, "〕")
	default:
		return "", nil
	}
	var items []map[string]any
	if body == "" || json.Unmarshal([]byte(body), &items) != nil {
		return "", nil
	}
	return body, items
}

type minimumSize struct{ goals, goalSize, constraints, span, refs, orders, recent, receiptSize int }

var handoverSizes = []minimumSize{
	{4, 580, 12, 180, 12, 24, 5, 490},
	{2, 300, 8, 130, 6, 10, 2, 250},
	{1, 148, 5, 96, 3, 4, 0, 0},
}

func switchMinimum(history []Message) []Message { return minimumDialogue(history, handoverSizes[0]) }

func minimumDialogue(history []Message, size minimumSize) []Message {
	first, last := -1, -1
	for i, m := range history {
		if m.Role == RoleUser && !m.ContextObservation && m.Name == "" {
			if first < 0 {
				first = i
			}
			last = i
		}
	}
	if last < 1 {
		return history
	}
	var facts, goals, constraints, active, done, pending []string
	var refs []handoverRef
	seenOrders := map[string]bool{}
	for i := last - 1; i >= 0; i-- {
		m := history[i]
		if m.ContextObservation {
			continue
		}
		if m.Role == RoleUser && m.Name == "" {
			content, pins := canvasExcerpt(m.Content)
			for _, ref := range pins {
				if len(refs) >= size.refs {
					break
				}
				if !slices.Contains(refs, ref) {
					refs = append(refs, ref)
				}
			}
			if content != "" && (len(goals) < size.goals || i == first) {
				goals = append(goals, clipRunes(content, size.goalSize))
			}
			for _, s := range constraintExcerpts(content, size.constraints-len(constraints), size.span) {
				if !slices.Contains(constraints, s) {
					constraints = append(constraints, s)
				}
			}
			continue
		}
		text, items := typedHistoryFact(m)
		for _, item := range items {
			id := handoverText(item["request_id"])
			identity := id
			selected := map[string]any{"request_id": id}
			if d := handoverText(item["delivery_id"]); handoverDelivery.MatchString(d) && portableRequest.MatchString(id) {
				identity = "link/" + d
				selected["delivery_id"] = d
				for _, k := range []string{"from", "to", "task_id"} {
					if s := handoverText(item[k]); s != "" {
						selected[k] = s
					}
				}
			} else if !portableOrder.MatchString(id) {
				continue
			}
			if seenOrders[identity] {
				continue
			}
			seenOrders[identity] = true
			for _, key := range []string{"project_id", "actor_id", "coord", "coord_ref", "readFromCoord", "version_id", "source_version_id", "state", "status", "artifact_id", "placement_id", "model_id", "model"} {
				if v := handoverText(item[key]); v != "" {
					selected[key] = v
				}
			}
			switch submitted := item["submitted"].(type) {
			case bool:
				selected["submitted"] = submitted
			case float64:
				if submitted >= 0 && submitted <= 1<<53 && submitted == float64(int64(submitted)) {
					selected["submitted"] = int64(submitted)
				}
			}
			state := handoverText(selected["state"])
			if state == "" {
				state = handoverText(selected["status"])
			}
			switch state {
			case "completed", "succeeded", "cancelled", "canceled", "failed", "rejected":
				if len(done) < size.orders {
					done = append(done, string(rawJSON(selected)))
				}
			default:
				if len(active) < size.orders {
					active = append(active, string(rawJSON(selected)))
				} else {
					pending = append(pending, identity)
				}
			}
		}
		if text != "" && len(facts) < size.recent {
			facts = append(facts, clipRunes(text, size.receiptSize))
		}
	}
	slices.Reverse(facts)
	slices.Reverse(goals)
	slices.Reverse(constraints)
	goals = append([]string{"过往用户目标摘录。完整记录仍在本地，后续明确修订优先。"}, goals...)
	if len(constraints) > 0 {
		goals = append(goals, "此前要求摘录\n"+strings.Join(constraints, "\n"))
	}
	if len(refs) > 0 {
		goals = append(goals, "历史只读画布引用，使用前核对原项目和版本\n"+string(rawJSON(refs)))
	}
	result := []Message{{Role: RoleUser, Name: "switch_goals", Content: strings.Join(goals, "\n")}}
	orders := append(active, done[:min(len(done), size.orders-len(active))]...)
	if len(pending) > 0 {
		orders = append(orders, "另有待核对的原请求号 "+strings.Join(pending, " "))
	}
	facts = append(orders, facts...)
	if len(facts) > 0 {
		result = append(result, Message{Role: RoleAssistant, Content: "交接记录，先按原请求号查状态，不能再次扣费\n" + strings.Join(facts, "\n")})
	}
	// The current human request and subsequent tool/result pairs remain exact.
	return append(result, history[last:]...)
}

// Try successively smaller projections. Preserve the entire current user turn,
// provider-required pairs, and runtime instructions. If even that cannot fit,
// stop before the network rather than clipping an unfinished tool call.
func fitHandover(history []Message, limit int, assemble func([]Message) []Message, measure func([]Message) int) ([]Message, int, int) {
	for index, size := range handoverSizes {
		projected := minimumDialogue(history, size)
		if len(projected) == 0 {
			return nil, 0, 0
		}
		request := assemble(projected)
		if cost := measure(request); cost <= limit {
			return request, cost, index + 1
		}
	}
	return nil, 0, 0
}

// Recalculate the boundary using the current projection, whose length can
// differ from the pre-compaction transcript by thousands of messages.
func insertSealedReceipt(request []Message, dynamicCount int, receipt Message) []Message {
	if dynamicCount < 0 || dynamicCount > len(request) {
		return request
	}
	start := len(request) - dynamicCount
	result := make([]Message, 0, len(request)+1)
	result = append(result, request[:start]...)
	result = append(result, receipt)
	return append(result, request[start:]...)
}
