package imagegen

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"github.com/aieyra/aieyra-os/tool/toolbox/official/imagegen/contract"
	imagetext "github.com/aieyra/aieyra-os/tool/toolbox/official/imagegen/presentation/text"
	"image"
	"image/color"
	"image/png"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestAttemptAccountingFailurePreservesImageAndStopsTheGroup(t *testing.T) {
	writes, calls, saves := 0, 0, 0
	host := Host{InvocationID: "fixture-call", TaskID: "fixture-task", Resolve: func(string) (Choice, error) {
		return Choice{Model: "image", Name: "fixture", ProfileID: "fixture-profile"}, nil
	}, Prepare: func() error { return nil }, Recovery: func(state string) string { return "recovery:" + state }}
	host.WriteUsage = func(row protocol.AgentUsage) error {
		writes++
		if row.SourceID != "fixture-call:image:1" {
			t.Error(row.SourceID)
		}
		if writes == 2 {
			return errors.New("accounting unavailable")
		}
		return nil
	}
	host.Generate = func(ctx context.Context, r protocol.ImageRequest, observe func(*protocol.AgentUsage) error) ([]byte, error) {
		calls++
		if r.Quality != "high" || r.OutputFormat != "png" {
			t.Error(r)
		}
		if err := observe(nil); err != nil {
			return nil, err
		}
		_ = observe(&protocol.AgentUsage{Kind: "image_gen", Reported: true, Input: 39, Output: 515})
		return []byte("fixture"), nil
	}
	host.Save = func(data []byte, item contract.Image) (contract.Image, error) {
		saves++
		if item.TaskID != "fixture-task" || item.QualityReview != "pending_visual_review" {
			t.Error(item)
		}
		item.Path = "fixture.png"
		return item, nil
	}
	out, err := Execute(context.Background(), []byte(`{"prompt":"fixture","count":4}`), host)
	if err != nil || out.State != "accounting_failed" || out.Completed != 1 || out.Submitted != 1 || out.Unsubmitted != 3 || calls != 1 || saves != 1 {
		t.Fatal(out, err, calls, saves)
	}
	raw, _ := json.Marshal(out)
	text, ok := imagetext.Preview(raw)
	if !ok || !strings.Contains(text, "1 / 4") || !strings.Contains(text, "用量保存待核对") || !strings.Contains(text, `"quality_review": "pending_visual_review"`) {
		t.Fatal(text, ok)
	}
}
func TestUncertainProviderOutcomeNeverBecomesACompletedImage(t *testing.T) {
	calls, saves := 0, 0
	host := Host{Resolve: func(string) (Choice, error) { return Choice{Model: "image"}, nil }, Prepare: func() error { return nil }, Recovery: func(state string) string { return state },
		Generate: func(ctx context.Context, r protocol.ImageRequest, observe func(*protocol.AgentUsage) error) ([]byte, error) {
			calls++
			if err := observe(nil); err != nil {
				return nil, err
			}
			return nil, &protocol.ImageProviderError{Message: "unknown", Unknown: true}
		},
		Save: func(data []byte, item contract.Image) (contract.Image, error) { saves++; return item, nil }}
	out, err := Execute(context.Background(), []byte(`{"prompt":"fixture","count":4}`), host)
	if err == nil || out.State != "unknown" || !out.Unknown || out.Completed != 0 || out.Submitted != 1 || out.Unsubmitted != 3 || calls != 1 || saves != 0 {
		t.Fatal(out, err, calls, saves)
	}
	raw, _ := json.Marshal(out)
	text, ok := imagetext.Preview(raw)
	if !ok || !strings.Contains(text, "请勿重复提交") {
		t.Fatal(text, ok)
	}
}
func TestImageTextProjectionDoesNotClaimOtherReceipts(t *testing.T) {
	for _, raw := range []string{`{"images":[]}`, `{"requested":2,"submitted":0,"completed":0,"images":[]}`, `{"output":"keep original"}`} {
		if _, ok := imagetext.Preview([]byte(raw)); ok {
			t.Fatal(raw)
		}
	}
}

func TestReadEditInputRejectsUNCControlCharsAndRedirectedAncestors(t *testing.T) {
	for _, bad := range []string{
		"",
		"relative.png",
		`\\127.0.0.1\share\evil.png`,
		`//127.0.0.1/share/evil.png`,
		filepath.Join(t.TempDir(), "bad\n.png"),
	} {
		if _, err := ReadEditInput(bad); err == nil {
			t.Fatalf("ReadEditInput accepted unsafe path %q", bad)
		}
	}
	root := t.TempDir()
	realDir := filepath.Join(root, "real")
	if err := os.MkdirAll(realDir, 0700); err != nil {
		t.Fatal(err)
	}
	var pngBuf bytes.Buffer
	img := image.NewNRGBA(image.Rect(0, 0, 2, 2))
	img.Set(0, 0, color.NRGBA{R: 255, A: 255})
	if err := png.Encode(&pngBuf, img); err != nil {
		t.Fatal(err)
	}
	realFile := filepath.Join(realDir, "ok.png")
	if err := os.WriteFile(realFile, pngBuf.Bytes(), 0600); err != nil {
		t.Fatal(err)
	}
	linkDir := filepath.Join(root, "link")
	if runtime.GOOS == "windows" {
		if out, err := exec.Command("cmd.exe", "/C", "mklink", "/J", linkDir, realDir).CombinedOutput(); err != nil {
			t.Fatalf("mklink /J failed: %v (%s)", err, out)
		}
	} else if err := os.Symlink(realDir, linkDir); err != nil {
		t.Skipf("symlink unavailable: %v", err)
	}
	if _, err := ReadEditInput(filepath.Join(linkDir, "ok.png")); err == nil {
		t.Fatal("ReadEditInput traversed redirected ancestor")
	}
	// Counterexample: real local PNG succeeds.
	got, err := ReadEditInput(realFile)
	if err != nil || got.Width != 2 || got.Height != 2 {
		t.Fatalf("valid local PNG rejected: got=%+v err=%v", got, err)
	}
}

func TestExecuteRejectsCaseInsensitiveDuplicateUnknownAndTrailingArgs(t *testing.T) {
	calls := 0
	host := Host{
		Resolve:  func(string) (Choice, error) { calls++; return Choice{Model: "image"}, nil },
		Prepare:  func() error { return nil },
		Generate: func(context.Context, protocol.ImageRequest, func(*protocol.AgentUsage) error) ([]byte, error) { return []byte("x"), nil },
		Save:     func([]byte, contract.Image) (contract.Image, error) { return contract.Image{Path: "a.png"}, nil },
	}
	for _, raw := range []string{
		`{"Prompt":"uppercase bypass"}`,
		`{"prompt":"dup","quality":"high","Quality":"low"}`,
		`{"prompt":"dup","count":1,"count":4}`,
		`{"prompt":"unknown","extra_field":true}`,
		`{"prompt":"trailing"} {}`,
		`null`,
	} {
		if _, err := Execute(context.Background(), []byte(raw), host); err == nil {
			t.Fatalf("Execute accepted unsafe args: %s", raw)
		}
	}
	if calls != 0 {
		t.Fatalf("rejected args reached Resolve %d times", calls)
	}
}
