// Protocol safety is applied after adapter defaults and retry observations. Keep
// user configuration, the saved conversation and provider-native tool data intact.
package transport

import (
	"encoding/json"
	"errors"
	"net/netip"
	"net/url"
	"strings"

	"github.com/aieyra/aieyra-os/contracts"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

// Use an encrypted connection to remote model services. A literal loopback
// address is also allowed for a user's on-device inference server.
func checkModelDestination(endpoint string) error {
	u, err := url.Parse(strings.TrimSpace(endpoint))
	if err == nil && u.User == nil && u.Hostname() != "" && u.Fragment == "" {
		switch u.Scheme {
		case "https", "wss":
			return nil
		case "http", "ws":
			addr, parseErr := netip.ParseAddr(u.Hostname())
			if strings.EqualFold(u.Hostname(), "localhost") || (parseErr == nil && addr.IsLoopback()) {
				return nil
			}
		}
	}
	return errors.New("公开版远程模型连接须使用 HTTPS 或 WSS，且地址不得包含凭据")
}

type policyObject = map[string]json.RawMessage

var errPolicyPayload = errors.New("模型请求无法附加内置安全规则，已停止发送")

// Never look for a marker in user text. Only the full, exact, leading trusted
// policy in an instruction field is idempotent.
func withPolicyText(s string) string {
	p := contracts.ModelSafety()
	if s == p || strings.HasPrefix(s, p+"\n\n") {
		return s
	}
	if s == "" {
		return p
	}
	return p + "\n\n" + s
}

func policyJSON(v any) json.RawMessage {
	b, err := json.Marshal(v)
	if err != nil {
		panic("unexpected invalid internally generated model payload")
	}
	return b
}

func addPolicyBlock(obj policyObject, field string, google bool) error {
	var blocks []json.RawMessage
	if raw := obj[field]; len(raw) != 0 {
		if !google && raw[0] == '"' {
			var s string
			if json.Unmarshal(raw, &s) != nil {
				return errPolicyPayload
			}
			obj[field] = policyJSON(withPolicyText(s))
			return nil
		}
		if json.Unmarshal(raw, &blocks) != nil {
			return errPolicyPayload
		}
	}
	if len(blocks) > 0 {
		var first policyObject
		if json.Unmarshal(blocks[0], &first) != nil || first == nil {
			return errPolicyPayload
		}
		var t string
		if raw := first["text"]; len(raw) > 0 && (google || string(first["type"]) == "\"text\"") {
			if json.Unmarshal(raw, &t) != nil {
				return errPolicyPayload
			}
			first["text"] = policyJSON(withPolicyText(t))
			blocks[0] = policyJSON(first)
			obj[field] = policyJSON(blocks)
			return nil
		}
	}
	block := map[string]string{"text": contracts.ModelSafety()}
	if !google {
		block["type"] = "text"
	}
	obj[field] = policyJSON(append([]json.RawMessage{policyJSON(block)}, blocks...))
	return nil
}

func secureResponses(m policyObject) error {
	var instructions string
	if raw := m["instructions"]; len(raw) > 0 && json.Unmarshal(raw, &instructions) != nil {
		return errPolicyPayload
	}
	m["instructions"] = policyJSON(withPolicyText(instructions))
	return nil
}

// Keep provider IDs, inline media, JSON numbers and native tool payloads raw.
func protectModelBody(kind string, data []byte) ([]byte, error) {
	var m policyObject
	if json.Unmarshal(data, &m) != nil || m == nil {
		return nil, errPolicyPayload
	}
	switch kind {
	case protocol.ProtocolChat:
		var turns []json.RawMessage
		if raw := m["messages"]; len(raw) > 0 && json.Unmarshal(raw, &turns) != nil {
			return nil, errPolicyPayload
		}
		var first policyObject
		if len(turns) > 0 && (json.Unmarshal(turns[0], &first) != nil || first == nil) {
			return nil, errPolicyPayload
		}
		if string(first["role"]) == "\"system\"" {
			if err := addPolicyBlock(first, "content", false); err != nil {
				return nil, err
			}
			turns[0] = policyJSON(first)
		} else {
			head := policyJSON(map[string]string{"role": "system", "content": contracts.ModelSafety()})
			turns = append([]json.RawMessage{head}, turns...)
		}
		m["messages"] = policyJSON(turns)
	case protocol.ProtocolResponses:
		if err := secureResponses(m); err != nil {
			return nil, err
		}
	case protocol.ProtocolMessages:
		if err := addPolicyBlock(m, "system", false); err != nil {
			return nil, err
		}
	case protocol.ProtocolGoogle:
		var sys = policyObject{}
		if _, exists := m["system_instruction"]; exists {
			return nil, errPolicyPayload
		}
		if raw := m["systemInstruction"]; len(raw) > 0 && (json.Unmarshal(raw, &sys) != nil || sys == nil) {
			return nil, errPolicyPayload
		}
		if err := addPolicyBlock(sys, "parts", true); err != nil {
			return nil, err
		}
		m["systemInstruction"] = policyJSON(sys)
	default:
		return nil, errPolicyPayload
	}
	return json.Marshal(m)
}
