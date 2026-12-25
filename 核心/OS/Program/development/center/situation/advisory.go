package situation

import (
	"encoding/hex"
	"encoding/json"
	"slices"
	"time"
)

const MaxSampleBytes = 8192

type ReadStatus uint8

const (
	Missing ReadStatus = iota
	Read
	Unavailable
	Invalid
)

// Sample holds the last profile-local publisher read. Core owns the filesystem
// and supplies its read status; this package owns the public advisory schema.
type Sample struct {
	Status ReadStatus
	Data   []byte
}

func (s Sample) advisory(now time.Time) map[string]any {
	result := map[string]any{"source": "aieyra.central", "available": false, "state": "invalid"}
	switch s.Status {
	case Missing:
		result["state"] = "missing"
		return result
	case Unavailable:
		result["state"] = "unavailable"
		return result
	case Read:
	default:
		return result
	}
	var sample struct {
		Schema, Source, State, Tone, Program, ModelVersion, Revision, PredictedState string
		Available                                                                    bool
		ObservedAt                                                                   float64
		Body                                                                         json.RawMessage
		RecoveryReflection                                                           struct {
			Epistemic string
			Themes    []struct {
				Node           string
				Occurrences    int
				LastObservedAt float64
			}
		}
	}
	if len(s.Data) > MaxSampleBytes || json.Unmarshal(s.Data, &sample) != nil ||
		sample.Schema != "aieyra.center-advisory/1" || sample.Source != "aieyra.central" {
		return result
	}
	if !sample.Available {
		result["state"] = "unavailable"
		return result
	}
	if sample.ObservedAt > 0 && sample.ObservedAt < 253402300799 {
		result["observed_at"] = time.UnixMilli(int64(sample.ObservedAt * 1000)).UTC().Format(time.RFC3339Nano)
	}
	age := float64(now.UnixMilli())/1000 - sample.ObservedAt
	if age < -0.001 || age > 90 {
		result["state"] = "stale"
		return result
	}
	if !slices.Contains([]string{"nominal", "degraded", "unknown"}, sample.State) ||
		len(sample.Tone) > 64 || len(sample.Program) > 96 || len(sample.ModelVersion) > 64 || len(sample.Revision) > 64 {
		return result
	}
	advice := map[string]any{"source": sample.Source, "available": true, "state": sample.State,
		"tone": sample.Tone, "program": sample.Program, "model_version": sample.ModelVersion, "revision": sample.Revision}
	advice["observed_at"] = result["observed_at"]
	if body := centerBody(sample.Body, sample.ObservedAt); body != nil {
		advice["body"] = body
	}
	if slices.Contains([]string{"nominal", "degraded", "unknown"}, sample.PredictedState) {
		advice["predicted_state"] = sample.PredictedState
	}
	if reflection := sample.RecoveryReflection; reflection.Epistemic == "non-factual" {
		themes := []map[string]any{}
		for _, theme := range reflection.Themes {
			if !slices.Contains([]string{"integrity", "browser", "updates", "external_link", "internal_link", "core"}, theme.Node) ||
				theme.Occurrences < 1 || theme.Occurrences > 32 || theme.LastObservedAt > sample.ObservedAt || theme.LastObservedAt < sample.ObservedAt-7*86400 {
				continue
			}
			themes = append(themes, map[string]any{"node": theme.Node, "occurrences": theme.Occurrences, "last_observed_at": theme.LastObservedAt})
			if len(themes) == 3 {
				break
			}
		}
		if len(themes) != 0 {
			advice["recovery_reflection"] = map[string]any{"epistemic": "non-factual", "themes": themes}
		}
	}
	return advice
}

func centerBody(raw json.RawMessage, observedAt float64) map[string]any {
	var body struct {
		Schema, Core, CoreClock, Power string
		ObservedAt                     float64
		CoreAt, PowerAt                *float64
		WaitingAgents                  *int
		UICheck                        json.RawMessage
	}
	if len(raw) == 0 || json.Unmarshal(raw, &body) != nil || body.Schema != "aieyra.body/1" ||
		body.ObservedAt != observedAt || !slices.Contains([]string{"ready", "model_pending", "unknown"}, body.Core) ||
		!slices.Contains([]string{"sampled", "received", "unknown"}, body.CoreClock) ||
		!slices.Contains([]string{"ac", "battery", "unknown"}, body.Power) ||
		(body.WaitingAgents != nil && *body.WaitingAgents < 0) {
		return nil
	}
	for _, timestamp := range []*float64{body.CoreAt, body.PowerAt} {
		if timestamp != nil && *timestamp <= 0 {
			return nil
		}
	}
	result := map[string]any{"schema": body.Schema, "observedAt": observedAt, "core": body.Core,
		"coreClock": body.CoreClock, "coreAt": body.CoreAt, "power": body.Power,
		"powerAt": body.PowerAt, "waitingAgents": body.WaitingAgents}
	var check struct {
		Source, Scene, Revision, State string
		Job                            int
		Targets, Failed                *int
		ObservedAt                     float64
	}
	if json.Unmarshal(body.UICheck, &check) == nil && check.Source == "aidebug.headless" &&
		check.Scene == "center-perception" && check.Job > 0 && check.ObservedAt > 0 &&
		check.Targets != nil && check.Failed != nil && *check.Failed >= 0 && *check.Targets >= *check.Failed &&
		len(check.Revision) == 64 && slices.Contains([]string{"passed", "failed"}, check.State) {
		if _, err := hex.DecodeString(check.Revision); err == nil {
			result["uiCheck"] = map[string]any{"source": check.Source, "scene": check.Scene, "revision": check.Revision,
				"state": check.State, "job": check.Job, "observedAt": check.ObservedAt,
				"targets": *check.Targets, "failed": *check.Failed}
		}
	}
	return result
}
