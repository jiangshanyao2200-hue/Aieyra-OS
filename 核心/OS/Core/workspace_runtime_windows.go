// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: ordinaryRuntimeDirectory
// Impact: python -B scripts/code-atlas.py show Core/workspace_runtime_windows.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"os"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

// Never traverse junctions, mount points or other Windows name-surrogate
// reparse points, while still permitting ordinary directories and cloud
// placeholders accepted by Contracts/storage (including long paths).
func ordinaryRuntimeDirectory(path string) bool {
	info, err := os.Lstat(path)
	return err == nil && info.IsDir() && !storage.IsRedirectedEntry(path, info)
}
