// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/search/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: WebSearchRequest; WebSearchHit; WebSearchRound; WebSearchResult; Error
// Impact: python -B scripts/code-atlas.py show Contracts/search/result.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package search

import "github.com/aieyra/aieyra-os/contracts/protocol"

type WebSearchRequest struct {
	Operation   string `json:"operation,omitempty"`
	Query       string `json:"query"`
	Description string `json:"description,omitempty"`
}

type WebSearchHit struct {
	Title   string `json:"title"`
	URL     string `json:"url"`
	PageAge string `json:"page_age,omitempty"`
	Snippet string `json:"snippet,omitempty"`
}

type WebSearchRound struct {
	Query   string         `json:"query"`
	Results []WebSearchHit `json:"results"`
	Total   int            `json:"total"`
	Error   string         `json:"error,omitempty"`
}

// Citation offsets address Unicode code points in the unmodified answer.
type Citation struct {
	Type  string `json:"type"`
	URL   string `json:"url"`
	Title string `json:"title,omitempty"`
	Start int    `json:"start_index"`
	End   int    `json:"end_index"`
}
type WebSearchResult struct {
	Operation       string           `json:"operation,omitempty"`
	Citations       []Citation       `json:"citations,omitempty"`
	FailedCalls     int              `json:"failed_calls,omitempty"`
	ServiceRequests int              `json:"service_requests,omitempty"`
	Provider        string           `json:"provider,omitempty"`
	Model           string           `json:"model,omitempty"`
	Endpoint        string           `json:"endpoint,omitempty"`
	RetrievedAt     string           `json:"retrieved_at,omitempty"`
	FallbackReason  string           `json:"fallback_reason,omitempty"`
	OK              bool             `json:"ok"`
	State           string           `json:"state"`
	Query           string           `json:"query"`
	Description     string           `json:"description,omitempty"`
	Searches        []WebSearchRound `json:"searches,omitempty"`
	Answer          string           `json:"answer,omitempty"`
	Truncated       bool             `json:"truncated,omitempty"`
	Usage           *protocol.Usage  `json:"usage,omitempty"`
	Error           *Error           `json:"error,omitempty"`
}

type Error struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}
