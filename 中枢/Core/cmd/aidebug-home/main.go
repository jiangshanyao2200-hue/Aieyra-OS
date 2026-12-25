// Command aidebug-home checks or resets only the active offline desktop test context.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	core "github.com/aieyra/aieyra-os/CORE"
	"github.com/aieyra/aieyra-os/CORE/assembly/editions"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

func inspect(id string, apply bool, dismiss string) (core.HomeTestStatus, error) {
	var result core.HomeTestStatus
	edition, err := editions.Resolve(id)
	if err != nil {
		return result, err
	}
	local := os.Getenv("LOCALAPPDATA")
	if !filepath.IsAbs(local) {
		return result, fmt.Errorf("未找到 Windows 本机资料目录")
	}
	profile := edition.Recipe.Profile
	dir := filepath.Join(local, profile.Installation, profile.CoreData)
	marker, err := storage.ReadMarker(dir)
	if err != nil || marker == nil || marker.State != "ready" {
		return result, fmt.Errorf("%s 资料未就绪", id)
	}
	return core.PrepareHomeTest(filepath.Join(dir, marker.Config), apply, strings.Split(dismiss, ","))
}

func main() {
	edition := flag.String("edition", "research", "installed product")
	apply := flag.Bool("apply", false, "start an empty context and reset its usage, retaining history")
	dismiss := flag.String("dismiss", "", "reviewed, unpinned system error IDs, comma separated")
	flag.Parse()
	if flag.NArg() != 0 || *edition != "research" || (*dismiss != "" && !*apply) {
		flag.Usage()
		os.Exit(2)
	}
	status, err := inspect(*edition, *apply, *dismiss)
	if err != nil {
		fmt.Fprintln(os.Stderr, *edition, err)
		os.Exit(1)
	}
	_ = json.NewEncoder(os.Stdout).Encode(map[string]any{"edition": *edition, "status": status})
}
