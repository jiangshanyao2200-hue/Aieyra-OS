package terminal

import (
	"encoding/json"
	"fmt"
	"github.com/aieyra/aieyra-os/tool/base/official/terminal/contract"
	"io"
	"strings"
)

// decodeStrictObject parses a single JSON object and rejects duplicate,
// case-colliding, or non-lowercase top-level keys so case-insensitive struct
// decoding cannot bypass CanonicalCall safety guards (e.g. "Terminate": true).
func decodeStrictObject(data string) (map[string]json.RawMessage, error) {
	d := json.NewDecoder(strings.NewReader(data))
	tok, err := d.Token()
	if err != nil {
		return nil, fmt.Errorf("终端参数必须是对象：%w", err)
	}
	delim, ok := tok.(json.Delim)
	if !ok || delim != '{' {
		return nil, fmt.Errorf("终端参数必须是 JSON 对象")
	}
	fields := make(map[string]json.RawMessage)
	seenLower := make(map[string]string)
	for d.More() {
		keyTok, err := d.Token()
		if err != nil {
			return nil, fmt.Errorf("终端参数键无效：%w", err)
		}
		key, ok := keyTok.(string)
		if !ok {
			return nil, fmt.Errorf("终端参数键必须是字符串")
		}
		lower := strings.ToLower(key)
		if prev, dup := seenLower[lower]; dup {
			return nil, fmt.Errorf("终端参数包含重复字段：%s / %s", prev, key)
		}
		if key != lower {
			return nil, fmt.Errorf("终端参数字段名必须使用小写：%s", key)
		}
		seenLower[lower] = key
		var raw json.RawMessage
		if err := d.Decode(&raw); err != nil {
			return nil, fmt.Errorf("终端参数字段 %s 无效：%w", key, err)
		}
		fields[key] = raw
	}
	endTok, err := d.Token()
	if err != nil {
		return nil, fmt.Errorf("终端参数对象未正常结束：%w", err)
	}
	if endDelim, ok := endTok.(json.Delim); !ok || endDelim != '}' {
		return nil, fmt.Errorf("终端参数对象格式错误")
	}
	if _, err := d.Token(); err != io.EOF {
		return nil, fmt.Errorf("Shell 参数只能有一个 JSON 对象")
	}
	return fields, nil
}

func DecodeArguments(data string, out any) error {
	if _, err := decodeStrictObject(data); err != nil {
		return err
	}
	d := json.NewDecoder(strings.NewReader(data))
	d.DisallowUnknownFields()
	if err := d.Decode(out); err != nil {
		if _, input := out.(*contract.Input); input && err.Error() == `json: unknown field "timeout_ms"` {
			return fmt.Errorf("Shell 参数无效：%w。write_stdin 等待已有进程请改用 yield_time_ms（0–30000 毫秒）；timeout_ms 仅用于 exec_command 启动时设置进程期限。本次未发送输入或停止进程，请保留 session_id 修正参数继续等待，不要重新执行命令", err)
		}
		return fmt.Errorf("Shell 参数无效：%w", err)
	}
	if err := d.Decode(new(any)); err != io.EOF {
		return fmt.Errorf("Shell 参数只能有一个 JSON 对象")
	}
	return nil
}
