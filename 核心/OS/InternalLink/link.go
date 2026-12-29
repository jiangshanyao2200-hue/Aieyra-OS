// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: InternalLink/AGENTS.md | ring 3
// Chains: module-local; query impact before editing
// Regions: Binding; Origin; Mailbox; Call; LogID; MessageRequest; maxHops; ValidateMessage; Valid; Stopped
// Impact: python -B scripts/code-atlas.py show InternalLink/link.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package internallink

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strings"
	"unicode/utf8"
)

type Binding struct {
	Scope  string `json:"scope"`
	Parent string `json:"parent"`
}

type Origin struct {
	Scope            string `json:"scope"`
	From             string `json:"from"`
	Generation       int    `json:"generation"`
	Kind             string `json:"kind"`
	Hops             int    `json:"hops"`
	TargetGeneration int    `json:"target_generation,omitempty"`
	ReplyGeneration  int    `json:"reply_generation,omitempty"`
}

type Mailbox struct {
	Actor           string `json:"actor"`
	ActorGeneration int    `json:"actor_generation"`
	Generation      int    `json:"generation"`
	StoppedThrough  int    `json:"stopped_through,omitempty"`
	Cursor          int64  `json:"cursor,omitempty"`
	Workdir         string `json:"workdir"`
	Name            string `json:"name"`
	State           string `json:"state,omitempty"`
}

type Call struct {
	Action, ID, Message, Cause, Brief string
	Contact                           string `json:"contact_id"`
	Request                           string `json:"request_id"`
	Generation                        int    `json:"generation"`
	After                             int64  `json:"after"`
}

func LogID(scope string) string {
	sum := sha256.Sum256([]byte("aieyra.core-link/" + scope))
	return hex.EncodeToString(sum[:16])
}

func MessageRequest(sender, request string) string {
	sum := sha256.Sum256([]byte(sender + "\x00" + request))
	return "core-link-" + hex.EncodeToString(sum[:])
}

const maxHops = 12

func hasControlChars(s string) bool {
	for _, r := range s {
		if r < 0x20 || r == 0x7f {
			return true
		}
	}
	return false
}

func ValidateMessage(request, text string, hops, textLimit int) error {
	switch {
	case strings.TrimSpace(request) == "" || len(request) > 128 || !utf8.ValidString(request) || hasControlChars(request):
		return errors.New("协作需要非空且不超过 128 字节的有效 request_id")
	case textLimit <= 0 || strings.TrimSpace(text) == "" || len(text) > textLimit || !utf8.ValidString(text):
		return errors.New("协作消息为空、包含无效字符或超过长度上限")
	case hops < 0 || hops > maxHops:
		return errors.New("本轮协作接力次数无效或已达上限，请交回会话主角")
	default:
		return nil
	}
}

func (o Origin) Valid(validID func(string) bool, generation int) bool {
	return validID != nil && validID(o.Scope) && validID(o.From) && o.Generation >= 0 &&
		o.TargetGeneration >= 0 && o.ReplyGeneration >= 0 &&
		o.Hops >= 0 && o.Hops <= maxHops && generation >= 1 &&
		(o.Kind == "message" || o.Kind == "result" || o.Kind == "intervention")
}

func (b Mailbox) Stopped(o Origin) bool {
	if o.TargetGeneration < 0 {
		return true
	}
	if o.Kind == "result" && o.ReplyGeneration < 0 {
		return true
	}
	if b.StoppedThrough <= 0 {
		return false
	}
	generation := o.TargetGeneration
	if o.Kind == "result" && o.ReplyGeneration > 0 {
		generation = o.ReplyGeneration
	}
	return generation <= b.StoppedThrough
}
