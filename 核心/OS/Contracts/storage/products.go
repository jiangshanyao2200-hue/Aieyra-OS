package storage

// GeneratedRoot separates user-created work from the installed code and
// private profile. Launchers resolve AIEYRA_ROOT before starting the host,
// including shadow EXEs. Test and legacy profiles never share a live root.
import (
	"fmt"
	"os"
	"path/filepath"
)

func GeneratedRoot(config string) (string, error) {
	p := Bound(config)
	root := filepath.Join(p.Root, "数据")
	if app := os.Getenv("AIEYRA_ROOT"); p.Unified && app != "" && os.Getenv("AIEYRA_FOREGROUND_DEMO") == "" {
		app = filepath.Clean(app)
		if !filepath.IsAbs(app) || filepath.Base(app) != "OS" || filepath.Base(filepath.Dir(app)) != "核心" || !profileID.MatchString(p.ID) {
			return "", fmt.Errorf("无法确认工作成果的安装目录或资料归属")
		}
		root = filepath.Join(filepath.Dir(filepath.Dir(app)), "数据", p.ID)
	}
	if err := CheckProfilePath(root); err != nil {
		return "", err
	}
	return root, nil
}
