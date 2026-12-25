package transport

import (
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestMessagesEndpointIsolation(t *testing.T) {
	const origin = "https://api.deepseek.com"
	for _, tc := range []struct{ base, path, want string }{
		{origin, "", origin + "/anthropic/v1/messages"},
		{origin + "/v1", "", origin + "/anthropic/v1/messages"},
		{origin + "/anthropic", "", origin + "/anthropic/v1/messages"},
		{origin + "/anthropic/v1", "", origin + "/anthropic/v1/messages"},
		{origin + "/v1", "/custom", origin + "/custom"},
		{origin + ".example/v1", "", origin + ".example/v1/messages"},
		{origin + "/gateway", "", origin + "/gateway/messages"},
	} {
		got, err := (Connection{Protocol: protocol.ProtocolMessages, BaseURL: tc.base, EndpointPath: tc.path}).Endpoint(true)
		if err != nil || got != tc.want {
			t.Fatalf("endpoint %q wanted %q, err=%v", got, tc.want, err)
		}
	}
}
