package platform

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestWave105SplitProfileCommandEscapedQuotesAndExtendedPrefix(t *testing.T) {
	// Escaped quote inside command line must NOT cause splitProfileCommand to return nil.
	cmd := `"C:\Program Files\Aieyra\aieyra.exe" --note "say \"hello\"" --config "C:\Users\O'Brien\CoreData\Config\config.json"`
	args := splitProfileCommand(cmd)
	if len(args) != 5 {
		t.Fatalf("expected 5 parsed args, got %d: %q", len(args), args)
	}
	if args[2] != `say "hello"` {
		t.Fatalf("escaped quote misparsed: got %q", args[2])
	}
	if args[4] != `C:\Users\O'Brien\CoreData\Config\config.json` {
		t.Fatalf("config path misparsed: got %q", args[4])
	}

	// Unmatched trailing quote must still preserve preceding arguments rather than dropping the process.
	unclosed := `aieyra.exe --config C:\Data\config.json --tag "unterminated`
	uArgs := splitProfileCommand(unclosed)
	if len(uArgs) != 5 || uArgs[2] != `C:\Data\config.json` {
		t.Fatalf("unmatched quote dropped args: %q", uArgs)
	}

	// Extended-length \\?\ prefix from WMI must still match the target profile config.
	cfgPath := `C:\Users\Demo\CoreData\Config\config.json`
	rows := []profileProcess{
		{PID: 4242, Command: `aieyra.exe --note "escaped \"quote\"" --config "\\?\C:\Users\Demo\CoreData\Config\config.json"`},
	}
	pids := matchingProfileProcesses(rows, `C:\Users\Demo\App`, cfgPath, `C:\Users\Demo\CoreData\Data`)
	if len(pids) != 1 || pids[0] != 4242 {
		t.Fatalf("matchingProfileProcesses missed escaped-quote / extended-prefix process: %v", pids)
	}
}

func TestWave105DefaultShellIgnoresWritablePathHijackOnWindows(t *testing.T) {
	if runtime.GOOS != "windows" {
		t.Skip("Windows-only DefaultShell anchoring check")
	}
	rogueDir := t.TempDir()
	roguePwsh := filepath.Join(rogueDir, "pwsh.exe")
	if err := os.WriteFile(roguePwsh, []byte("not-a-real-shell"), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", rogueDir+string(os.PathListSeparator)+os.Getenv("PATH"))
	shell, err := DefaultShell()
	if err != nil {
		t.Fatalf("DefaultShell failed: %v", err)
	}
	if strings.EqualFold(filepath.Clean(shell), filepath.Clean(roguePwsh)) {
		t.Fatalf("DefaultShell was hijacked by writable PATH directory: %s", shell)
	}
}
