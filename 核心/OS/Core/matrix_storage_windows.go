//go:build windows

package CORE

import (
	"errors"
	"strings"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

func matrixFreeSpace(dirname string) (uint64, bool) {
	p, err := windows.UTF16PtrFromString(dirname)
	if err != nil {
		return 0, false
	}
	var bytes uint64
	if windows.GetDiskFreeSpaceEx(p, &bytes, nil, nil) != nil {
		return 0, false
	}
	return bytes, true
}

// The registration is a second binding in addition to the private
// in-guest owner marker. A copied state file cannot operate on the
// distribution at the original path. Never enumerate or boot guests
// via wsl.exe just to render the environment card.
func matrixRegistered(name, dir string) error {
	root, err := registry.OpenKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Lxss`, registry.ENUMERATE_SUB_KEYS)
	if err != nil {
		return errors.New("无法读取当前 Windows 用户的 WSL 登记")
	}
	defer root.Close()
	keys, err := root.ReadSubKeyNames(-1)
	if err != nil {
		return errors.New("无法核验专用系统的 WSL 登记")
	}
	for _, s := range keys {
		k, err := registry.OpenKey(root, s, registry.QUERY_VALUE)
		if err != nil {
			continue
		}
		n, _, err := k.GetStringValue("DistributionName")
		if err != nil || !strings.EqualFold(n, name) {
			k.Close()
			continue
		}
		p, _, readErr := k.GetStringValue("BasePath")
		v, _, versionErr := k.GetIntegerValue("Version")
		k.Close()
		if readErr == nil && versionErr == nil && v == 2 && matrixBoundDirectory(dir, strings.TrimPrefix(p, `\\?\`)) {
			return nil
		}
		return errors.New("专用 Debian 的登记位置或 WSL 版本不匹配，已保留现场")
	}
	return errors.New("未找到该电脑原有的专用 Debian 登记，未接入其它系统")
}
