//go:build !aieyra_no_official_programs

package official

import "embed"

// Compile only the payloads explicitly owned by the official program module.
// The native host checks every loaded file against this embedded manifest.
//
//go:embed catalog.json
var catalog []byte

//go:embed compatibility.json browser
var resources embed.FS
