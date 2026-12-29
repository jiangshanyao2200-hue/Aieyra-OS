// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/protocol/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: AgentUsage; AgentRequestTiming
// Impact: python -B scripts/code-atlas.py show Contracts/protocol/accounting.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package protocol

// AdapterStamp is local provenance. It never enters an upstream request.
type AdapterStamp struct {
	Base        string `json:"base,omitempty"`
	Enhancement string `json:"enhancement,omitempty"`
	Package     string `json:"package,omitempty"`
}

// ServerToolUse records cumulative counters in one terminal receipt.
// Client-side tool discovery is unrelated to these web search counts.
type ServerToolUse struct {
	Search            int `json:"tool_search"`
	Fetch             int `json:"tool_fetch"`
	ImageSearch       int `json:"tool_image_search"`
	WebSearchRequests int `json:"web_search_requests,omitempty"`
	WebFetchRequests  int `json:"web_fetch_requests,omitempty"`
}

type AgentUsage struct {
	ContextWindow   int                 `json:"context_window,omitempty"`
	ContextTarget   int                 `json:"context_target,omitempty"`
	ServiceRequests int                 `json:"service_requests,omitempty"`
	Adapter         *AdapterStamp       `json:"adapter,omitempty"`
	ServerTools     *ServerToolUse      `json:"server_tool_use,omitempty"`
	Safety          *int                `json:"safety_tokens,omitempty"`
	Model           string              `json:"model,omitempty"`
	OutputLimit     int                 `json:"output_limit,omitempty"`
	FinishReason    string              `json:"finish_reason,omitempty"`
	SourceID        string              `json:"source_id,omitempty"`
	Kind            string              `json:"kind"`
	At            string              `json:"at,omitempty"`   // 请求完成时间（UTC），供本地请求记录
	Host          string              `json:"host,omitempty"` // 实际线路主机，不含路径与凭据
	Outcome       string              `json:"outcome,omitempty"`
	ErrorCategory string              `json:"error_category,omitempty"`
	Attempt       int                 `json:"attempt,omitempty"`
	PartialOutput bool                `json:"partial_output,omitempty"`
	UsageStatus   string              `json:"usage_status,omitempty"`
	HTTPStatus    int                 `json:"http_status,omitempty"`
	Reported      bool                `json:"usage_reported"`
	Estimated     bool                `json:"usage_estimated,omitempty"`
	Request         int                 `json:"request"`
	Input           int                 `json:"input_tokens"`
	Output          int                 `json:"output_tokens"`
	Cached          *int                `json:"cached_tokens"`
	Reasoning       *int                `json:"reasoning_tokens"`
	DurationMS      int64               `json:"duration_ms"`
	Timing          *AgentRequestTiming `json:"timing,omitempty"`
	CachePrefix     *CachePrefixTrace   `json:"cache_prefix,omitempty"`
}

type CachePrefixTrace struct {
	ToolsSHA256      string `json:"tools_sha256"`
	SystemSHA256     string `json:"system_sha256"`
	SharedHistorySHA string `json:"shared_history_sha256"`
	SharedMessages   int    `json:"shared_messages"`
	ChangedSection   string `json:"changed_section,omitempty"`
	TailTokens       int    `json:"estimated_tail_tokens"`
}

type AgentRequestTiming struct {
	QueueMS      int64  `json:"queue_ms"`
	PrepareMS    int64  `json:"prepare_ms"`
	ConnectionMS *int64 `json:"connection_ms,omitempty"`
	FirstByteMS  *int64 `json:"first_byte_ms,omitempty"`
	FirstEventMS *int64 `json:"first_event_ms,omitempty"`
	ReasoningMS  *int64 `json:"reasoning_ms,omitempty"`
	TextMS       *int64 `json:"text_ms,omitempty"`
}
