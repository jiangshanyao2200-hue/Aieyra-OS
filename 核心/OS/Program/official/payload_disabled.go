//go:build aieyra_no_official_programs

package official

import "embed"

// Do not register or provision research-only native programs in a lightweight build.
var catalog = []byte("[]")

//go:embed compatibility.json
var resources embed.FS
