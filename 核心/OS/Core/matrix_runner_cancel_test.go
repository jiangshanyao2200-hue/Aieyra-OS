package CORE

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// Force cancellation in the two small gaps before the first attached process.
// A live engine cannot reliably reproduce either boundary on every machine.
type cancellingTestEngine struct {
	runner             matrixProject
	step               string
	cancel             context.CancelFunc
	inspected, removed int
}

func (e *cancellingTestEngine) binding() string         { return strings.Repeat("e", 64) }
func (e *cancellingTestEngine) argv(...string) []string { panic("cancelled tool was started") }
func (e *cancellingTestEngine) run(ctx context.Context, timeout time.Duration, args ...string) (string, error) {
	id := strings.Repeat("b", 64)
	if ctx.Err() != nil {
		return "", ctx.Err()
	}
	switch args[0] {
	case "create":
		if e.step != "inspect" {
			e.cancel()
		}
		if timeout <= 0 || ctx.Err() != nil {
			return "", errors.New("unsettled create")
		}
		return id, nil
	case "ps":
		return id, nil
	case "container":
		if args[1] == "inspect" {
			e.inspected++
			if e.step == "inspect" && e.inspected == 1 {
				e.cancel()
				return "", ctx.Err()
			}
			var entry matrixInstance
			entry.ID = id
			entry.Image = e.runner.Image
			entry.Name = "/" + e.runner.containerName()
			entry.Config.Labels = map[string]string{matrixOwnerLabel: e.runner.Owner, matrixHostLabel: e.binding(), "io.aieyra.project": e.runner.Name}
			if e.step == "foreign" {
				entry.Config.Labels["io.aieyra.project"] = matrixToken()
			}
			return string(rawJSON(entry)), nil
		}
		if args[1] == "rm" && len(args) == 3 && args[2] == id {
			e.removed++
			return id, nil
		}
	}
	return "", errors.New("unexpected operation")
}

func TestMatrixRunnerCancelledBeforeStart(t *testing.T) {
	for _, stage := range []string{"create", "inspect", "foreign"} {
		t.Run(stage, func(t *testing.T) {
			m := &matrixComputer{root: t.TempDir()}
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			r := matrixProject{Backend: "local", Owner: matrixToken(), Name: matrixToken(), Image: "sha256:" + strings.Repeat("a", 64)}
			e := &cancellingTestEngine{runner: r, step: stage, cancel: cancel}
			_, err := m.runToolContainer(ctx, e, r, "true", "", time.Second, nil)
			if !errors.Is(err, context.Canceled) {
				t.Fatal(err)
			}
			_, stat := os.Stat(filepath.Join(m.root, r.journal()))
			if stage == "foreign" {
				if e.removed != 0 || stat != nil || !strings.Contains(err.Error(), "重试凭据") {
					t.Fatal("foreign container or journal removed", e.removed, stat, err)
				}
			} else if e.removed != 1 || !os.IsNotExist(stat) {
				t.Fatal("runner not reclaimed", e.removed, stat, err)
			}
		})
	}
}
