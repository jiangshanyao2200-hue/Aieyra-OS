package CORE

import (
	"encoding/json"
	"slices"
	"time"

	"github.com/aieyra/aieyra-os/program/development/center/situation"
)

// This receipt is a projection of the retained model request. It deliberately
// omits agent identities, tasks, paths, diagnostics and message bodies.
type situationReceipt struct {
	scope        string
	archive      string
	Delivery     string                  `json:"delivery"`
	At           string                  `json:"at,omitempty"`
	Center       *situationAdviceView    `json:"center,omitempty"`
	SystemErrors *situation.SystemErrors `json:"system_errors,omitempty"`
	Agents       *int                    `json:"agent_total,omitempty"`
	Page         string                  `json:"active_page,omitempty"`
}

type situationAdviceView struct {
	Source         string `json:"source"`
	Available      bool   `json:"available"`
	State          string `json:"state"`
	ObservedAt     string `json:"observed_at,omitempty"`
	Revision       string `json:"revision,omitempty"`
	ModelVersion   string `json:"model_version,omitempty"`
	PredictedState string `json:"predicted_state,omitempty"`
}

func situationFromModelRequest(request []Message, at time.Time, confirmed bool) *situationReceipt {
	result := &situationReceipt{Delivery: "absent", At: at.UTC().Format(time.RFC3339Nano)}
	if !confirmed {
		result.Delivery = "unconfirmed"
	}
	for i := len(request) - 1; i >= 0; i-- {
		message := request[i]
		if !message.ContextObservation || message.Name != "aieyra_situation" || message.Role != RoleUser {
			continue
		}
		var state struct {
			Schema       string
			Center       *situationAdviceView
			SystemErrors *situation.SystemErrors `json:"system_errors"`
			Agents       *int                    `json:"agent_total"`
			Shell        struct {
				Available bool
				Snapshot  struct {
					Page string `json:"active_page"`
				}
			}
		}
		if json.Unmarshal([]byte(message.Content), &state) != nil || state.Schema != "aieyra.situation/1" {
			break
		}
		if confirmed {
			result.Delivery = "included"
		}
		result.Center, result.Agents = state.Center, state.Agents
		result.SystemErrors = state.SystemErrors
		if state.Shell.Available && slices.Contains([]string{"home", "coding", "browser", "contacts", "link", "center", "servers", "settings", "workspace"}, state.Shell.Snapshot.Page) {
			result.Page = state.Shell.Snapshot.Page
		}
		break
	}
	return result
}

func (w *Workspace) situationScopeLocked() (string, string) {
	if session := w.contextSessionLocked(); session != nil {
		return session.ID, session.Archive
	}
	return w.state.ID, w.state.HistorySegment
}

func (w *Workspace) situationReceiptLocked() *situationReceipt {
	scope, archive := w.situationScopeLocked()
	if r := w.lastSituation; r != nil && r.scope == scope && r.archive == archive {
		return r
	}
	// Restored receipts live alongside the statistics of the selected archive.
	if s := w.contextSessionLocked(); s != nil && s.Statistics != nil && s.Statistics.Archive == archive && s.Statistics.Situation != nil {
		return s.Statistics.Situation
	}
	return &situationReceipt{Delivery: "none"}
}
