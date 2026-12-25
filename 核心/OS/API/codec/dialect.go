// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/codec/AGENTS.md | ring 0
// Chains: protocol.unified
// Regions: DialectCompat; DefaultRelayDialect; ProtocolDialectError; Error; Unwrap
// Impact: python -B scripts/code-atlas.py show API/codec/dialect.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package codec

import (
	"fmt"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

const ProtocolResponses = protocol.ProtocolResponses

// AI-NODE: core.protocol | 统一协议与方言兼容层 | API/codec/dialect.go | eyra.model
// AI-CHAIN: core.codec -> core.protocol | 分层方言宽容与工具安全不变量 | eyra | eyra.model
// AI-SPEC: core.unified-protocol | 统一协议内核与中转方言自适应矩阵（Canonical IR + DialectCompat + Context Sanitizer） | 知识库/共识/统一协议层与中转方言自适应协约.md
// DialectCompat declares gateway-tolerance flags inspired by pi-ai's compat matrix.
// Safety invariants (tool name, call_id uniqueness, semantic JSON argument equivalence,
// and terminal completion before execution) are NEVER weakened by dialect flags.
type DialectCompat struct {
	AllowZeroOrRepeatedSeq  bool // Qwen / New-API / vLLM emit sequence_number=0 or repeated seq
	AllowRewrittenRespID    bool // Sub2 / New-API / CPA replace synthetic response.id at completion
	AllowRewrittenItemID    bool // Sub2 / Qwen4 / Gemini proxies rewrite item.id between added and done
	AllowMissingFinalRespID bool // Some proxies omit response.id on completed/chat replies
	AllowNonStandardFinish  bool // Map vendor finish reasons (function_call / tool_use / stop) cleanly
	AllowTrailingIDSwap     bool // Chat/Google tail usage or empty delta frame carries a different ID
}

// DefaultRelayDialect returns the production compatibility profile that tolerates
// non-fatal gateway metadata drift while preserving every tool-execution invariant.
func DefaultRelayDialect() DialectCompat {
	return DialectCompat{
		AllowZeroOrRepeatedSeq:  true,
		AllowRewrittenRespID:    true,
		AllowRewrittenItemID:    true,
		AllowMissingFinalRespID: true,
		AllowNonStandardFinish:  true,
		AllowTrailingIDSwap:     true,
	}
}

// ProtocolDialectError marks a wire-level incompatibility emitted by a proxy/relay
// (e.g. broken Responses translation) so failure classifiers can offer an actionable
// switch-to-Chat-Completions hint instead of an unclassified abort.
type ProtocolDialectError struct {
	Protocol string
	Code     string
	Message  string
	Cause    error
}

func (e *ProtocolDialectError) Error() string {
	if e.Message != "" {
		return e.Message
	}
	if e.Cause != nil {
		return e.Cause.Error()
	}
	return fmt.Sprintf("%s 协议方言不兼容", e.Protocol)
}

func (e *ProtocolDialectError) Unwrap() error { return e.Cause }
