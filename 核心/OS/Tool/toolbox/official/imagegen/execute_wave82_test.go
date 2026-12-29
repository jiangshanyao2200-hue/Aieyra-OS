package imagegen

import (
	"context"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
	"github.com/aieyra/aieyra-os/tool/toolbox/official/imagegen/contract"
)

func TestWave82ExecuteCountsMaskBytesTowardImageEditByteLimit(t *testing.T) {
	generated := false
	host := Host{
		InvocationID: "w82-call",
		TaskID:       "w82-task",
		Resolve: func(string) (Choice, error) {
			return Choice{Model: "image", Name: "fixture", ProfileID: "fixture-profile"}, nil
		},
		Prepare:  func() error { return nil },
		Recovery: func(state string) string { return state },
		ReadInput: func(path string) (protocol.ImageEditInput, error) {
			if path == "mask.png" {
				return protocol.ImageEditInput{Data: make([]byte, 1024), Width: 1, Height: 1}, nil
			}
			// 8 reference images totaling exactly ImageEditByteLimit (96 MiB)
			return protocol.ImageEditInput{Data: make([]byte, protocol.ImageEditByteLimit/8), Width: 1, Height: 1}, nil
		},
		Generate: func(ctx context.Context, r protocol.ImageRequest, observe func(*protocol.AgentUsage) error) ([]byte, error) {
			generated = true
			return []byte("unexpected"), nil
		},
		Save: func(data []byte, item contract.Image) (contract.Image, error) {
			return item, nil
		},
	}
	args := []byte(`{"operation":"edit","prompt":"test","images":["1.png","2.png","3.png","4.png","5.png","6.png","7.png","8.png"],"mask":"mask.png"}`)
	_, err := Execute(context.Background(), args, host)
	if err == nil || !strings.Contains(err.Error(), "96 MiB") {
		t.Fatalf("expected 96 MiB budget error including mask, got err=%v", err)
	}
	if generated {
		t.Fatal("Generate was called despite exceeding 96 MiB with mask")
	}
}
