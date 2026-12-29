// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/host/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: updateFile; updatePlan; updateBackupName; errUpdateSuperseded; errUpdateTargetChanged; updateDeviceName; updateMediaPath; updatePublicPrompt; updateProductPath; updatePromptSidecar; updateDatabaseName; spreadsheetThemePath; updatePublicConfig; updatePath; updateDigest; inspectUpdateFile; checkUpdateFiles; inspectUpdateFiles; checkUpdateTarget; updateSnapshot; verifyUpdateTarget; removeUpdateFile; writeUpdateJSON; copyUpdateFile; loadUpdatePlan; updateNames; previousChangedFiles; checkUpdateHandoff; prepareUpdateBackup; updateBackupDir; applyUpdateFiles; rollbackUpdate; updateReceipt; finishUpdate; recoverTerminalUpdate; cleanUpdateEnv; launchUpdated; RunManagedUpdate; waitUpdatedHealth; ProbeManagedUpdate; RecoverManagedUpdate; startUpdateRecovery; recoverPendingUpdate; RecoverUpdatePlan
// Impact: python -B scripts/code-atlas.py show Core/host/managed_update.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package host

// The helper is a copy of the trusted installed executable, outside all files
// being replaced. A flushed journal makes partial multi-file replacement
// recoverable; it deliberately does not claim filesystem-wide atomicity.
import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/aieyra/aieyra-os/CORE/extensionhost"
	"github.com/aieyra/aieyra-os/contracts"
	"github.com/aieyra/aieyra-os/contracts/storage"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"time"
)

type updateFile struct {
	SHA256 string `json:"sha256"`
	Size   int64  `json:"size"`
}
type updatePlan struct {
	Schema    int                   `json:"schema"`
	Root      string                `json:"root"`
	Candidate string                `json:"candidate"`
	Release   string                `json:"release"`
	Version   string                `json:"version"`
	Sequence  int                   `json:"sequence"`
	Files     map[string]updateFile `json:"files"`
	Previous  map[string]updateFile `json:"previous"`
	Config    string                `json:"config"`
	Session   string                `json:"session"`
	Workdir   string                `json:"workdir"`
	Phase     string                `json:"phase"`
	Applied   []string              `json:"applied"`
	Reason    string                `json:"reason"`
	ReceiptAt time.Time             `json:"receiptAt,omitzero"`
	Backup    string                `json:"backup,omitempty"`
}

var updateBackupName = regexp.MustCompile("^backup-[a-z0-9]{1,32}$")
var updateHex64 = regexp.MustCompile("^[a-f0-9]{64}$")
var errUpdateSuperseded = errors.New("update handoff changed or recovery pending")
var errUpdateTargetChanged = errors.New("file changed during update")

func hasUpdateControlChar(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] < 0x20 || s[i] == 0x7f {
			return true
		}
	}
	return false
}

func isUnsafeUpdatePath(p string) bool {
	return storage.IsUnsafeLocalPath(p)
}

var updateDeviceName = regexp.MustCompile(`(?i)^(con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)(?:[1-9]|[\x{00b9}\x{00b2}\x{00b3}]))$`)

func isReservedUpdateDeviceName(segment string) bool {
	base := segment
	if idx := strings.IndexAny(base, ".:"); idx >= 0 {
		base = base[:idx]
	}
	base = strings.TrimRight(base, " ")
	return updateDeviceName.MatchString(base)
}
var updateMediaPath = regexp.MustCompile(`^(?:runtime/media/(?:runtime-manifest\.json|README\.txt|LICENSE|ffprobe\.exe|ffmpeg\.exe)|scripts/(?:provision-media\.py|media-runtime\.lock\.json))$`)
var updatePublicPrompt = regexp.MustCompile(`^Prompt/(?:Matrix/(?:默认|运行协定|工具说明|辅助指令|记忆|连接检测|问候)/.+\.txt|(?:Nova|莹|潜意识)/(?:[^/]+/)*[^/]+\.txt|子代/模板/(?:提示词|Eyra会话|对话|看图|工作|群聊|群主持|群工具|附件未观察)\.txt)$`)
var updateProductPath = regexp.MustCompile(`^(?:Core/|Desktop/|Client/Desktop/|Control/app/(?:service/|web/|scripts/|runtime/python/|config/release-public\.pem$|LICENSE$)|Link/app/(?:link-core/|runtime/link/aieyra-link\.exe$|LICENSE$)|runtime/search/|Aieyra (?:OS|CLI|Link|Browser|Settings|Contacts|Coding|Center|Servers|Workspace)\.exe$|README\.md$|LICENSE$|scripts/(?:build\-provenance\.py|development\-docs\.py|build\-cli\.py|build\-linux\.py|build\-macos\.py|build\-module\-launchers\.ps1|check\-modules\.py|CLI\-README\.md|create\-launchers\.ps1|sync\-cli\-entry\.ps1|create\-module\-shortcuts\.ps1|export\-source\.py|install\-cli\.sh|install\-linux\.sh|link_product\.py|LINUX\-README\.md|package\-link\.py|package\-release\.py|plugins\.py|PLUGINS\.md|provision\-search\.py|public\-privacy\-policy\.json|public\-privacy\.py|PUBLIC\-README\.md|release\-metadata\.json|resources\.py|runtime\-files\.py|search\-runtime\.lock\.json|sign\-link\.cjs|smoke\-macos\.cjs|update\-model\-reference\.py|winres\.py)$)`)
var updatePromptSidecar = regexp.MustCompile(`(?:^|/)prompts/.*\.(?:backup\.[a-f0-9]{64}|tmp\.[^/]+|write-lock|restore\.json)$`)
var updateDatabaseName = regexp.MustCompile(`(?i)\.(?:sqlite(?:3)?|db)(?:-(?:wal|shm|journal))?$`)

const spreadsheetThemePath = "Program/official/workspace/node_modules/exceljs/lib/doc/data/theme1.json"

var updatePublicConfig = map[string]bool{"默认设置.json": true, "模型目录.json": true, "模型资料.json": true, "OpenCode模型.json": true, "终端配色.json": true, "提示词索引.json": true, "运行参数.json": true, "official-baseline.json": true, "release.pub.pem": true, "release.json": true}

func isReparseOrLink(info os.FileInfo) bool {
	return info != nil && info.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0
}

func readUpdateJSONFile(file string, maxBytes int64, tooLargeMsg string) ([]byte, error) {
	linfo, err := os.Lstat(file)
	if err != nil {
		return nil, err
	}
	if isReparseOrLink(linfo) || !linfo.Mode().IsRegular() {
		return nil, fmt.Errorf("links are not update targets")
	}
	f, err := os.Open(file)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || !os.SameFile(linfo, info) {
		return nil, fmt.Errorf("links are not update targets")
	}
	if info.Size() > maxBytes {
		return nil, errors.New(tooLargeMsg)
	}
	data, err := io.ReadAll(io.LimitReader(f, maxBytes+1))
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > maxBytes {
		return nil, errors.New(tooLargeMsg)
	}
	return data, nil
}

func updatePath(root, name string) (string, error) {
	publicPrompt := updatePublicPrompt.MatchString(name)
	publicDocument := contracts.DevelopmentDocument(name)
	product := publicDocument || contracts.ModuleSource(name) || updateProductPath.MatchString(name)
	if strings.ContainsAny(name, "\\:\x00") || strings.HasPrefix(name, "/") || !(product || contracts.LegacyUpdateFile(name) || name == "Aieyra Together.exe" || updateMediaPath.MatchString(name) || publicPrompt || strings.HasPrefix(name, "Config/") && updatePublicConfig[strings.TrimPrefix(name, "Config/")]) {
		return "", fmt.Errorf("invalid product path")
	}
	if updateDatabaseName.MatchString(name) || updatePromptSidecar.MatchString(name) {
		return "", fmt.Errorf("personal database is protected")
	}
	parts := strings.Split(name, "/")
	for index, part := range parts {
		lower := strings.ToLower(part)
		if part == "" || part == "." || part == ".." || strings.TrimRight(part, ". ") != part || isReservedUpdateDeviceName(part) || strings.IndexFunc(part, func(r rune) bool { return r < 32 }) >= 0 {
			return "", fmt.Errorf("invalid path component")
		}
		switch lower {
		case "data":
			if name != spreadsheetThemePath {
				return "", fmt.Errorf("personal path is protected")
			}
		case "config.json", "auth.json", "companion-profile.json", "sessions", "memory", "workspace-desktop", ".aieyra-updates", ".git":
			return "", fmt.Errorf("personal path is protected")
		}
		// These names have reviewed public uses, but no blanket directory grant.
		if lower == "history" && strings.Join(parts[:index+1], "/") != "Agent/context/history" ||
			lower == "cloud" && !publicDocument && !(strings.Join(parts[:index+1], "/") == "Link/cloud" && (contracts.ModuleSource(name) || contracts.LegacyUpdateFile(name))) ||
			(lower == "docs" || lower == "aidebug") && !publicDocument {
			return "", fmt.Errorf("personal path is protected")
		}
		if lower == ".env" || strings.HasPrefix(lower, ".env.") {
			return "", fmt.Errorf("environment file is protected")
		}
	}
	current := root
	for _, part := range append([]string{""}, parts...) {
		current = filepath.Join(current, part)
		info, err := os.Lstat(current)
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return "", err
		}
		if isReparseOrLink(info) {
			return "", fmt.Errorf("links are not update targets")
		}
		if info.Mode().IsRegular() {
			if err := rejectUpdateHardlink(current); err != nil {
				return "", err
			}
		}
	}
	return filepath.Join(root, filepath.FromSlash(name)), nil
}
func updateDigest(file string) (updateFile, error) {
	got, _, err := inspectUpdateFile(file)
	return got, err
}

func inspectUpdateFile(file string) (updateFile, os.FileInfo, error) {
	const maxUpdateFileBytes = 1 << 30
	linfo, err := os.Lstat(file)
	if err != nil {
		return updateFile{}, nil, err
	}
	if isReparseOrLink(linfo) || !linfo.Mode().IsRegular() {
		return updateFile{}, nil, fmt.Errorf("expected regular file")
	}
	if linfo.Size() > maxUpdateFileBytes {
		return updateFile{}, nil, fmt.Errorf("update file exceeds size limit")
	}
	f, err := os.Open(file)
	if err != nil {
		return updateFile{}, nil, err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() || !os.SameFile(linfo, info) {
		return updateFile{}, nil, fmt.Errorf("expected regular file")
	}
	if info.Size() > maxUpdateFileBytes {
		return updateFile{}, nil, fmt.Errorf("update file exceeds size limit")
	}
	h := sha256.New()
	n, err := io.Copy(h, io.LimitReader(f, maxUpdateFileBytes+1))
	if err == nil && n > maxUpdateFileBytes {
		return updateFile{}, nil, fmt.Errorf("update file exceeds size limit")
	}
	return updateFile{hex.EncodeToString(h.Sum(nil)), n}, info, err
}
func checkUpdateFiles(root string, files map[string]updateFile) error {
	return inspectUpdateFiles(root, files, nil)
}
func inspectUpdateFiles(root string, files map[string]updateFile, seen map[string]os.FileInfo) error {
	for name, want := range files {
		file, err := updatePath(root, name)
		if err != nil {
			return err
		}
		got, info, err := inspectUpdateFile(file)
		if err != nil || got != want {
			return fmt.Errorf("file changed: %s", name)
		}
		if seen != nil {
			seen[name] = info
		}
	}
	return nil
}

// Match the open file that was hashed, not just its path. A missing snapshot
// means even a new file with identical bytes belongs to somebody else.
func checkUpdateTarget(target string, before os.FileInfo) error {
	now, err := os.Lstat(target)
	if before == nil && os.IsNotExist(err) {
		return nil
	}
	if err != nil || before == nil || !now.Mode().IsRegular() || before.Size() != now.Size() ||
		!before.ModTime().Equal(now.ModTime()) || !os.SameFile(before, now) {
		return fmt.Errorf("%w: %s", errUpdateTargetChanged, filepath.Base(target))
	}
	return rejectUpdateHardlink(target)
}

type updateSnapshot struct {
	info   os.FileInfo
	digest updateFile
}

// Some editors preserve both the size and the modification time. Verify the
// bytes after staging, and the same file identity again after this final read.
func verifyUpdateTarget(target string, before updateSnapshot) error {
	if err := checkUpdateTarget(target, before.info); err != nil || before.info == nil {
		return err
	}
	if got, err := updateDigest(target); err != nil || got != before.digest {
		return fmt.Errorf("%w: %s", errUpdateTargetChanged, filepath.Base(target))
	}
	return checkUpdateTarget(target, before.info)
}

func removeUpdateFile(target string, before updateSnapshot) error {
	if err := verifyUpdateTarget(target, before); err != nil {
		return err
	}
	return os.Remove(target)
}
func writeUpdateJSON(file string, value any) error {
	data, err := json.MarshalIndent(value, "", "  ")
	if err != nil {
		return err
	}
	dir := filepath.Dir(file)
	if dirInfo, err := os.Lstat(dir); err == nil && isReparseOrLink(dirInfo) {
		return fmt.Errorf("links are not update targets")
	}
	if info, err := os.Lstat(file); err == nil {
		if isReparseOrLink(info) || !info.Mode().IsRegular() {
			return fmt.Errorf("links are not update targets")
		}
		if err := rejectUpdateHardlink(file); err != nil {
			return err
		}
	} else if !os.IsNotExist(err) {
		return err
	}
	temp := file + ".next"
	if info, err := os.Lstat(temp); err == nil {
		if isReparseOrLink(info) || !info.Mode().IsRegular() {
			return fmt.Errorf("cannot stage update file: %s", filepath.Base(temp))
		}
		if err := rejectUpdateHardlink(temp); err != nil {
			return fmt.Errorf("%w: %s", err, filepath.Base(temp))
		}
		if err := os.Remove(temp); err != nil {
			return err
		}
	} else if !os.IsNotExist(err) {
		return err
	}
	f, err := os.OpenFile(temp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	_, err = f.Write(data)
	if err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err == nil {
		err = closeErr
	}
	if err != nil {
		_ = os.Remove(temp)
		return err
	}
	if err := os.Rename(temp, file); err != nil {
		_ = os.Remove(temp)
		return err
	}
	return nil
}
func copyUpdateFile(source, target string, want updateFile, before updateSnapshot) error {
	srcPre, err := os.Lstat(source)
	if err != nil {
		return err
	}
	if isReparseOrLink(srcPre) || !srcPre.Mode().IsRegular() {
		return fmt.Errorf("links are not update sources")
	}
	if err := os.MkdirAll(filepath.Dir(target), 0700); err != nil {
		return err
	}
	in, err := os.Open(source)
	if err != nil {
		return err
	}
	defer in.Close()
	srcInfo, err := in.Stat()
	if err != nil || !srcInfo.Mode().IsRegular() || !os.SameFile(srcPre, srcInfo) {
		return fmt.Errorf("links are not update sources")
	}
	tempFile, err := os.CreateTemp(filepath.Dir(target), ".aieyra-next-*")
	if err != nil {
		return err
	}
	temp := tempFile.Name()
	defer os.Remove(temp)
	_ = tempFile.Chmod(0700)
	maxBytes := want.Size
	if maxBytes < 0 {
		_ = tempFile.Close()
		return fmt.Errorf("invalid file inventory")
	}
	copied, err := io.Copy(tempFile, io.LimitReader(in, maxBytes+1))
	if err == nil && copied != want.Size {
		err = fmt.Errorf("copy verification failed")
	}
	if err == nil {
		err = tempFile.Sync()
	}
	closeErr := tempFile.Close()
	if err == nil {
		err = closeErr
	}
	if err != nil {
		os.Remove(temp)
		return err
	}
	got, err := updateDigest(temp)
	if err != nil || got != want {
		os.Remove(temp)
		return fmt.Errorf("copy verification failed")
	}
	if err := verifyUpdateTarget(target, before); err != nil {
		return err
	}
	err = os.Rename(temp, target)
	if err != nil {
		os.Remove(temp)
	}
	return err
}
func loadUpdatePlan(file string) (updatePlan, error) {
	var p updatePlan
	if isUnsafeUpdatePath(file) {
		return p, fmt.Errorf("invalid update plan scope")
	}
	for _, dir := range []string{filepath.Dir(file), filepath.Dir(filepath.Dir(file))} {
		if info, err := os.Lstat(dir); err == nil && isReparseOrLink(info) {
			return p, fmt.Errorf("links are not update targets")
		}
	}
	data, err := readUpdateJSONFile(file, 8<<20, "update plan too large")
	if err != nil {
		return p, err
	}
	if err = json.Unmarshal(data, &p); err != nil {
		return p, err
	}
	if p.Backup != "" && (p.Phase == "ready" || !updateBackupName.MatchString(p.Backup)) {
		return p, fmt.Errorf("invalid update backup")
	}
	if isUnsafeUpdatePath(p.Root) || isUnsafeUpdatePath(p.Config) || isUnsafeUpdatePath(p.Workdir) || hasUpdateControlChar(p.Release) {
		return p, fmt.Errorf("invalid update plan scope")
	}
	p.Root, err = filepath.Abs(p.Root)
	if err != nil {
		return p, err
	}
	expected := filepath.Join(p.Root, ".aieyra-updates", p.Release, "apply.json")
	absolute, _ := filepath.Abs(file)
	if p.Schema != 1 || p.Release == "" || strings.ContainsAny(p.Release, "/\\:") || p.Release == "." || p.Release == ".." || absolute != expected || p.Candidate != filepath.Join(p.Root, ".aieyra-updates", p.Release, "candidate") || len(p.Files) == 0 || len(p.Files) > 10000 || len(p.Previous) > 10000 || !filepath.IsAbs(p.Config) || !filepath.IsAbs(p.Workdir) {
		return p, fmt.Errorf("invalid update plan scope")
	}
	for _, files := range []map[string]updateFile{p.Files, p.Previous} {
		seen := map[string]bool{}
		for name, meta := range files {
			if _, err = updatePath(p.Root, name); err != nil {
				return p, err
			}
			lower := strings.ToLower(name)
			if seen[lower] || !updateHex64.MatchString(meta.SHA256) || meta.Size < 0 || meta.Size > 1<<30 {
				return p, fmt.Errorf("invalid file inventory")
			}
			seen[lower] = true
		}
	}
	return p, nil
}
func updateNames(p updatePlan) []string {
	seen := map[string]bool{}
	for n := range p.Files {
		seen[n] = true
	}
	for n := range p.Previous {
		seen[n] = true
	}
	names := make([]string, 0, len(seen))
	for n := range seen {
		names = append(names, n)
	}
	sort.Strings(names)
	return names
}

func previousChangedFiles(p updatePlan) map[string]updateFile {
	files := make(map[string]updateFile)
	for name, old := range p.Previous {
		if next, exists := p.Files[name]; !exists || next != old {
			files[name] = old
		}
	}
	return files
}

func checkUpdateHandoff(p updatePlan) error {
	if p.Phase != "ready" || len(p.Applied) != 0 || p.Backup != "" {
		return errUpdateSuperseded
	}
	if _, err := os.Lstat(filepath.Join(p.Root, ".aieyra-updates", "pending.json")); !os.IsNotExist(err) {
		return errUpdateSuperseded
	}
	return nil
}

func prepareUpdateBackup(p *updatePlan, planFile string) error {
	// The helper may have waited for a parent while another attempt finished.
	if err := checkUpdateHandoff(*p); err != nil {
		return err
	}
	if active, err := loadUpdatePlan(planFile); err != nil || !reflect.DeepEqual(*p, active) {
		return errUpdateSuperseded
	}
	if err := checkUpdateFiles(p.Root, p.Previous); err != nil {
		return err
	}
	if err := checkUpdateFiles(p.Candidate, p.Files); err != nil {
		return err
	}
	backup := filepath.Join(filepath.Dir(planFile), "backup")
	for _, name := range updateNames(*p) {
		target, err := updatePath(p.Root, name)
		if err != nil {
			return err
		}
		if _, exists := p.Previous[name]; !exists {
			if _, err = os.Lstat(target); !os.IsNotExist(err) {
				return fmt.Errorf("new target already exists: %s", name)
			}
		}
	}
	changed := previousChangedFiles(*p)
	// A retry reuses the release directory. Never merge with a completed or
	// interrupted backup. Older journals without "backup" still use backup/.
	if len(changed) != 0 {
		if err := os.Mkdir(backup, 0700); err != nil {
			if !os.IsExist(err) {
				return err
			}
			backup, err = os.MkdirTemp(filepath.Dir(planFile), "backup-")
			if err != nil {
				return err
			}
			p.Backup = filepath.Base(backup)
		}
	}
	for name, meta := range changed {
		source, err := updatePath(p.Root, name)
		if err != nil {
			return err
		}
		target, err := updatePath(backup, name)
		if err != nil {
			return err
		}
		if err := copyUpdateFile(source, target, meta, updateSnapshot{}); err != nil {
			return err
		}
	}
	if err := checkUpdateFiles(backup, changed); err != nil {
		return err
	}
	p.Phase = "prepared"
	return writeUpdateJSON(planFile, p)
}
func updateBackupDir(p *updatePlan, planFile string) string {
	if p.Backup != "" {
		return filepath.Join(filepath.Dir(planFile), p.Backup)
	}
	return filepath.Join(filepath.Dir(planFile), "backup")
}
func applyUpdateFiles(p *updatePlan, planFile string) error {
	seen := make(map[string]os.FileInfo, len(p.Previous))
	if err := inspectUpdateFiles(p.Root, p.Previous, seen); err != nil {
		return err
	}
	if err := checkUpdateFiles(p.Candidate, p.Files); err != nil {
		return err
	}
	// A prepared backup may have been edited since it was first verified.
	if err := checkUpdateFiles(updateBackupDir(p, planFile), previousChangedFiles(*p)); err != nil {
		return err
	}
	for name := range p.Files {
		if _, old := p.Previous[name]; !old {
			target, err := updatePath(p.Root, name)
			if err != nil {
				return err
			}
			if _, err = os.Lstat(target); !os.IsNotExist(err) {
				return fmt.Errorf("new target appeared: %s", name)
			}
		}
	}
	p.Phase = "applying"
	if err := writeUpdateJSON(planFile, p); err != nil {
		return err
	}
	for _, name := range updateNames(*p) {
		if old, ok := p.Previous[name]; ok {
			if next, exists := p.Files[name]; exists && old == next {
				continue
			}
		}
		target, err := updatePath(p.Root, name)
		if err != nil {
			return err
		}
		if err := checkUpdateTarget(target, seen[name]); err != nil {
			return err
		}
		// Persist intent before the replace. Recovery is idempotent even if power
		// loss occurs after rename and before the following journal update.
		p.Applied = append(p.Applied, name)
		if err := writeUpdateJSON(planFile, p); err != nil {
			return err
		}
		before := updateSnapshot{seen[name], p.Previous[name]}
		if next, exists := p.Files[name]; exists {
			var source string
			source, err = updatePath(p.Candidate, name)
			if err == nil {
				err = copyUpdateFile(source, target, next, before)
			}
		} else {
			err = removeUpdateFile(target, before)
		}
		if err != nil {
			// The guarded operation did not happen. A user-created file must
			// not be mistaken for this attempt's output during recovery.
			p.Applied = p.Applied[:len(p.Applied)-1]
			return errors.Join(err, writeUpdateJSON(planFile, p))
		}
	}
	if err := checkUpdateFiles(p.Root, p.Files); err != nil {
		return err
	}
	p.Phase = "starting"
	return writeUpdateJSON(planFile, p)
}
func rollbackUpdate(p *updatePlan, planFile string) error {
	backup := updateBackupDir(p, planFile)
	// 崩溃后用户可能已经修过文件。保留新修改，同时还原其他可安全回退的原件。
	var conflict error
	seen := make(map[string]os.FileInfo, len(p.Applied))
	needed := make(map[string]updateFile)
	var restore []string
	for _, name := range p.Applied {
		target, err := updatePath(p.Root, name)
		if err != nil {
			return err
		}
		got, info, err := inspectUpdateFile(target)
		old, hadOld := p.Previous[name]
		next, hasNext := p.Files[name]
		switch {
		case os.IsNotExist(err) && !hadOld, err == nil && hadOld && got == old:
			// 意图已落盘但还没执行，或上次回退已经还原了此文件。
			continue
		case os.IsNotExist(err) && !hasNext, err == nil && hasNext && got == next:
			restore = append(restore, name)
			seen[name] = info
			if hadOld {
				needed[name] = old
			}
		default:
			if conflict == nil {
				conflict = fmt.Errorf("recovery stopped to preserve later local changes: %s", name)
			}
		}
	}
	if err := checkUpdateFiles(backup, needed); err != nil {
		return err
	}
	for i := len(restore) - 1; i >= 0; i-- {
		name := restore[i]
		target, err := updatePath(p.Root, name)
		if err != nil {
			return err
		}
		before := updateSnapshot{seen[name], p.Files[name]}
		if old, exists := p.Previous[name]; exists {
			source, pathErr := updatePath(backup, name)
			if pathErr != nil {
				return pathErr
			}
			err = copyUpdateFile(source, target, old, before)
		} else {
			err = removeUpdateFile(target, before)
		}
		if errors.Is(err, errUpdateTargetChanged) {
			if conflict == nil {
				conflict = err
			}
		} else if err != nil {
			return err
		}
	}
	if conflict != nil {
		return conflict
	}
	if err := checkUpdateFiles(p.Root, p.Previous); err != nil {
		return err
	}
	p.Phase = "rolled_back"
	p.ReceiptAt = time.Now().UTC()
	return writeUpdateJSON(planFile, p)
}
func updateReceipt(p updatePlan) error {
	if p.ReceiptAt.IsZero() {
		p.ReceiptAt = time.Now().UTC()
	}
	return writeUpdateJSON(filepath.Join(p.Root, ".aieyra-updates", "transaction.json"), map[string]any{"phase": p.Phase, "release": p.Release, "reason": p.Reason, "at": p.ReceiptAt})
}

func finishUpdate(p updatePlan, marker string) error {
	if err := updateReceipt(p); err != nil {
		return err
	}
	return os.Remove(marker)
}

// The desktop includes "at" in the receipt identity. Reuse this attempt's
// receipt after a crash, without replaying the previous try of the same release.
func recoverTerminalUpdate(p updatePlan, planFile, marker string) error {
	if p.Phase == "rolled_back" && p.Reason == "" {
		p.Reason = "中断的更新已从本地完整备份恢复"
	}
	txPath := filepath.Join(filepath.Dir(marker), "transaction.json")
	data, err := readUpdateJSONFile(txPath, 1<<20, "update transaction receipt too large")
	if err != nil && !os.IsNotExist(err) {
		return err
	}
	if err == nil {
		var got struct {
			Phase, Release, Reason string
			At                     time.Time
		}
		if json.Unmarshal(data, &got) == nil && got.Phase == p.Phase && got.Release == p.Release && got.Reason == p.Reason && !got.At.IsZero() {
			match := got.At.Equal(p.ReceiptAt)
			if p.ReceiptAt.IsZero() {
				// Older plans did not record a receipt time.
				info, err := os.Lstat(planFile)
				if err != nil {
					return err
				}
				if isReparseOrLink(info) || !info.Mode().IsRegular() {
					return fmt.Errorf("links are not update targets")
				}
				match = !got.At.Before(info.ModTime())
			}
			if match {
				return os.Remove(marker)
			}
		}
	}
	return finishUpdate(p, marker)
}
func cleanUpdateEnv(root string) []string {
	return filterUpdateEnv(os.Environ(), root)
}

func filterUpdateEnv(environ []string, root string) []string {
	var result []string
	for _, v := range environ {
		k, _, ok := strings.Cut(v, "=")
		if ok {
			upper := strings.ToUpper(k)
			if strings.HasPrefix(upper, "AIEYRA_UPDATE_") ||
				upper == "AIEYRA_WORKSPACE_BRIDGE" ||
				upper == "AIEYRA_ROOT" ||
				upper == "AIEYRA_SHADOW_LAUNCHED" ||
				upper == "AIEYRA_INSTALL_EXE" ||
				upper == "ELECTRON_RUN_AS_NODE" ||
				upper == "ELECTRON_NO_ASAR" ||
				upper == "ELECTRON_FORCE_IS_PACKAGED" ||
				upper == "ELECTRON_OVERRIDE_DIST_PATH" ||
				upper == "ELECTRON_ENABLE_LOGGING" ||
				upper == "NODE_OPTIONS" ||
				upper == "NODE_EXTRA_CA_CERTS" ||
				upper == "NODE_TLS_REJECT_UNAUTHORIZED" ||
				upper == "NODE_PATH" ||
				upper == "NODE_V8_COVERAGE" ||
				upper == "NODE_DEBUG" ||
				upper == "NODE_REDIRECT_WARNINGS" {
				continue
			}
		}
		result = append(result, v)
	}
	return append(result, "AIEYRA_ROOT="+root)
}
func assertRegularUpdateExecutable(path string) error {
	if isUnsafeUpdatePath(path) {
		return fmt.Errorf("invalid update executable path")
	}
	info, err := os.Lstat(path)
	if err != nil {
		return err
	}
	if isReparseOrLink(info) || !info.Mode().IsRegular() {
		return fmt.Errorf("links are not update targets")
	}
	return rejectUpdateHardlink(path)
}
func launchUpdated(p updatePlan, health string) (*exec.Cmd, error) {
	exe := filepath.Join(p.Root, "Aieyra OS.exe")
	if err := assertRegularUpdateExecutable(exe); err != nil {
		return nil, err
	}
	command := exec.Command(exe, "-config", p.Config, "-workdir", p.Workdir)
	command.Dir = p.Root
	command.Env = cleanUpdateEnv(p.Root)
	if health != "" {
		command.Env = append(command.Env, "AIEYRA_UPDATE_HEALTH="+health)
	}
	hideUpdateProcess(command)
	return command, command.Start()
}

func RunManagedUpdate(planFile string, parent int) error {
	p, err := loadUpdatePlan(planFile)
	if err != nil {
		return err
	}
	if err = checkUpdateHandoff(p); err != nil {
		return err
	}
	wait, release, err := waitUpdateParent(parent, planFile)
	if err != nil {
		return err
	}
	defer release()
	if err = writeUpdateJSON(filepath.Join(filepath.Dir(planFile), "helper-ready.json"), map[string]any{"pid": os.Getpid(), "parent": parent, "release": p.Release}); err != nil {
		return err
	}
	if err = wait(60 * time.Second); err != nil {
		return err
	}
	// The parent has exited. Until the recovery marker is durable no installed
	// file has changed. A failed marker write needs the same restart as a
	// failed backup, even when recording the failure is also impossible.
	marker := filepath.Join(p.Root, ".aieyra-updates", "pending.json")
	if err = prepareUpdateBackup(&p, planFile); err == nil {
		err = writeUpdateJSON(marker, map[string]string{"plan": planFile})
	}
	if err != nil {
		if errors.Is(err, errUpdateSuperseded) {
			return err
		}
		p.Phase = "rolled_back"
		p.Reason = "交接未完成，原版本保留：" + err.Error()
		receiptErr := updateReceipt(p)
		_, restartErr := launchUpdated(p, "")
		return errors.Join(err, receiptErr, restartErr)
	}
	err = applyUpdateFiles(&p, planFile)
	if err == nil {
		err = waitUpdatedHealth(p)
	}
	if err != nil {
		p.Reason = "新版未通过启动验证，已恢复旧版本：" + err.Error()
		if rollbackErr := rollbackUpdate(&p, planFile); rollbackErr != nil {
			p.Reason = "更新恢复未完成：" + rollbackErr.Error()
			_ = updateReceipt(p)
			return rollbackErr
		}
		finishErr := finishUpdate(p, marker)
		_, _ = launchUpdated(p, "")
		return errors.Join(err, finishErr)
	}
	p.Phase = "committed"
	p.Reason = "新版已启动，运行状态验证通过"
	p.ReceiptAt = time.Now().UTC()
	// The new release is already live and healthy. Retry transient commit-journal
	// writes (e.g. AV sharing violation) and still finish/clear pending.json so
	// the next startup does not falsely roll back a healthy update.
	var writeErr error
	for attempt := 0; attempt < 5; attempt++ {
		writeErr = writeUpdateJSON(planFile, p)
		if writeErr == nil {
			break
		}
		time.Sleep(150 * time.Millisecond)
	}
	finishErr := finishUpdate(p, marker)
	return errors.Join(writeErr, finishErr)
}
func waitUpdatedHealth(p updatePlan) error {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return err
	}
	var random [32]byte
	if _, err = rand.Read(random[:]); err != nil {
		listener.Close()
		return err
	}
	token := hex.EncodeToString(random[:])
	ready := make(chan struct{}, 1)
	server := &http.Server{ReadHeaderTimeout: 3 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "POST" || r.URL.Path != "/"+token {
			http.NotFound(w, r)
			return
		}
		select {
		case ready <- struct{}{}:
		default:
		}
		w.WriteHeader(204)
	})}
	defer server.Close()
	go func() { _ = server.Serve(listener) }()
	command, err := launchUpdated(p, "http://"+listener.Addr().String()+"/"+token)
	if err != nil {
		return err
	}
	done := make(chan error, 1)
	go func() { done <- command.Wait() }()
	timer := time.NewTimer(60 * time.Second)
	defer timer.Stop()
	select {
	case <-ready:
		select {
		case <-time.After(3 * time.Second):
			return nil
		case err = <-done:
			return fmt.Errorf("new application exited after handshake: %v", err)
		}
	case err = <-done:
		return fmt.Errorf("new application exited: %v", err)
	case <-timer.C:
		_ = command.Process.Kill()
		<-done
		time.Sleep(2 * time.Second)
		return fmt.Errorf("new interface did not become ready")
	}
}

// Probe with an isolated profile and no provider calls. Electron itself parses
// and loads the candidate backend, renderer entrypoints and native runtime.
func ProbeManagedUpdate(root string) error {
	if isUnsafeUpdatePath(root) {
		return fmt.Errorf("invalid probe root")
	}
	if _, err := extensionhost.OfficialPackages(); err != nil {
		return fmt.Errorf("candidate official packages: %w", err)
	}
	root, err := filepath.Abs(root)
	if err != nil {
		return err
	}
	if err := storage.CheckProfilePath(root); err != nil {
		return fmt.Errorf("candidate probe root invalid: %w", err)
	}
	electronExe := filepath.Join(root, "Client/Desktop", "node_modules", "electron", "dist", "electron.exe")
	probeScript := filepath.Join(root, "Client/Desktop", "src", "update-probe.cjs")
	if err := storage.CheckProfilePath(electronExe); err != nil {
		return fmt.Errorf("candidate probe electron path invalid: %w", err)
	}
	if err := storage.CheckProfilePath(probeScript); err != nil {
		return fmt.Errorf("candidate probe script path invalid: %w", err)
	}
	if err := assertRegularUpdateExecutable(electronExe); err != nil {
		return fmt.Errorf("candidate probe electron invalid: %w", err)
	}
	if err := assertRegularUpdateExecutable(probeScript); err != nil {
		return fmt.Errorf("candidate probe script invalid: %w", err)
	}
	temp, err := os.MkdirTemp("", "aieyra-update-probe-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(temp)
	ctx, cancel := context.WithTimeout(context.Background(), 40*time.Second)
	defer cancel()
	command := exec.CommandContext(ctx, electronExe, probeScript, temp)
	command.Dir = root
	command.Env = append(cleanUpdateEnv(root), "ELECTRON_RUN_AS_NODE=1")
	hideUpdateProcess(command)
	out, err := command.CombinedOutput()
	if err != nil {
		return fmt.Errorf("candidate probe: %w: %.2000s", err, out)
	}
	fmt.Print(string(out))
	return nil
}

// If the machine stopped during replacement, normal startup invokes the same
// journal recovery before loading any of the replaced desktop code.
func RecoverManagedUpdate(root string) (bool, error) {
	marker := filepath.Join(root, ".aieyra-updates", "pending.json")
	if _, err := os.Lstat(marker); os.IsNotExist(err) {
		return false, nil
	} else if err != nil {
		return false, err
	}
	// Health-monitored starts belong to the still-running helper.
	if os.Getenv("AIEYRA_UPDATE_HEALTH") != "" {
		return false, nil
	}
	unlock, err := claimUpdateStore(filepath.Dir(marker))
	if err != nil {
		return false, err
	}
	planFile, err := recoverPendingUpdate(marker)
	unlock() // A partial update is claimed again by the detached helper.
	if err != nil || planFile == "" {
		return false, err
	}
	helper := filepath.Join(filepath.Dir(planFile), "update-helper.exe")
	if err := assertRegularUpdateExecutable(helper); err != nil {
		return false, fmt.Errorf("update helper invalid: %w", err)
	}
	command := exec.Command(helper, "-recover-update", planFile, "-update-parent", fmt.Sprint(os.Getpid()))
	command.Dir = root
	command.Env = append(cleanUpdateEnv(root), "AIEYRA_UPDATE_RECOVERY_ACK=1")
	hideUpdateProcess(command)
	if err = startUpdateRecovery(command, 10*time.Second); err != nil {
		return false, err
	}
	return true, nil
}

// Do not exit before the recovery helper has opened our process handle and
// claimed the store. A successful Start alone can leave a stale parent PID.
func startUpdateRecovery(command *exec.Cmd, timeout time.Duration) error {
	r, w, err := os.Pipe()
	if err != nil {
		return err
	}
	command.Stdout = w
	if err = command.Start(); err != nil {
		_ = w.Close()
		_ = r.Close()
		return err
	}
	_ = w.Close()
	ready := make(chan error, 1)
	go func() {
		var signal [1]byte
		_, readErr := io.ReadFull(r, signal[:])
		if readErr == nil && signal[0] != 1 {
			readErr = errors.New("invalid recovery acknowledgement")
		}
		ready <- readErr
	}()
	timedOut := false
	select {
	case err = <-ready:
		if err == nil {
			_ = r.Close()
			return command.Process.Release()
		}
	case <-time.After(timeout):
		timedOut = true
		err = errors.New("recovery acknowledgement timeout")
	}
	// Only this unconfirmed child is ours. It cannot begin writing while
	// its parent is still alive. Keep the journal for the next launch.
	_ = command.Process.Kill()
	_ = r.Close()
	if timedOut {
		<-ready
	}
	_ = command.Wait()
	return fmt.Errorf("update helper was not ready: %w", err)
}
func recoverPendingUpdate(marker string) (string, error) {
	if storeInfo, err := os.Lstat(filepath.Dir(marker)); err == nil && isReparseOrLink(storeInfo) {
		return "", fmt.Errorf("links are not update targets")
	}
	data, err := readUpdateJSONFile(marker, 64<<10, "recovery marker too large")
	if os.IsNotExist(err) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	var value map[string]string
	if json.Unmarshal(data, &value) != nil {
		return "", fmt.Errorf("invalid recovery marker")
	}
	rawPlan := strings.TrimSpace(value["plan"])
	if rawPlan == "" {
		return "", fmt.Errorf("invalid recovery marker")
	}
	planFile, err := filepath.Abs(rawPlan)
	if err != nil {
		return "", err
	}
	baseName := filepath.Base(planFile)
	if (runtime.GOOS == "windows" && !strings.EqualFold(baseName, "apply.json")) || (runtime.GOOS != "windows" && baseName != "apply.json") {
		return "", fmt.Errorf("invalid recovery marker")
	}
	store, err := filepath.Abs(filepath.Dir(marker))
	if err != nil {
		return "", err
	}
	planParent := filepath.Clean(filepath.Dir(filepath.Dir(planFile)))
	sameInstall := filepath.Clean(store) == planParent
	if runtime.GOOS == "windows" {
		sameInstall = strings.EqualFold(filepath.Clean(store), planParent)
	}
	if !sameInstall {
		return "", fmt.Errorf("recovery marker belongs to a different installation")
	}
	p, err := loadUpdatePlan(planFile)
	if err != nil {
		return "", err
	}
	if p.Phase == "committed" || p.Phase == "rolled_back" {
		return "", recoverTerminalUpdate(p, planFile, marker)
	}
	return planFile, nil
}
func RecoverUpdatePlan(file string, parent int) error {
	// Validate plan path & readability BEFORE opening parent process or claiming
	// the update store so unvalidated CLI paths (including UNC) are never probed.
	if isUnsafeUpdatePath(file) {
		return fmt.Errorf("invalid update plan path")
	}
	if _, err := loadUpdatePlan(file); err != nil {
		return err
	}
	wait, release, err := waitUpdateParent(parent, file)
	if err != nil {
		return err
	}
	defer release()
	if os.Getenv("AIEYRA_UPDATE_RECOVERY_ACK") == "1" {
		if _, err = os.Stdout.Write([]byte{1}); err != nil {
			return err
		}
	}
	if err = wait(60 * time.Second); err != nil {
		return err
	}
	p, err := loadUpdatePlan(file)
	if err != nil {
		return err
	}
	marker := filepath.Join(p.Root, ".aieyra-updates", "pending.json")
	if p.Phase == "committed" || p.Phase == "rolled_back" {
		// Another recovery helper finished while we waited on parent exit. Clear
		// any stale marker and still relaunch so the user's start is never dropped.
		_ = recoverTerminalUpdate(p, file, marker)
		_, err = launchUpdated(p, "")
		return err
	}
	if p.Phase != "applying" && p.Phase != "starting" && p.Phase != "prepared" {
		return fmt.Errorf("no partial update to recover")
	}
	p.Reason = "中断的更新已从本地完整备份恢复"
	if err = rollbackUpdate(&p, file); err != nil {
		return err
	}
	if err = finishUpdate(p, marker); err != nil {
		return err
	}
	_, err = launchUpdated(p, "")
	return err
}
