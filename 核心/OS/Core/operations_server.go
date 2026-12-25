package CORE

// AI-CHAIN: operations.canvas -> core.rpc | Plan status blocks without granting access to the SSH host.
import (
	"errors"
	"slices"
)

const opsSampleLimit = 48

func (p *opsProject) setupServer() error {
	probe := -1
	for i, w := range p.Widgets {
		if w.Kind == "server" && (probe < 0 || w.Pending != nil) {
			probe = i
		}
	}
	if probe < 0 {
		probe = len(p.Widgets)
		p.Widgets = append(p.Widgets, opsWidget{ID: opsID(), Kind: "server", Title: "服务器状态"})
	}
	action := "attach"
	if p.Server != "" {
		action = "sample"
	}
	p.Widgets[probe].Pending = &opsPending{Action: action}
	for _, k := range []struct{ key, title, color string }{{"cpu", "CPU 使用率", "blue"}, {"memory", "内存使用率", "mint"}, {"disk", "磁盘使用率", "amber"}} {
		if !slices.ContainsFunc(p.Widgets, func(w opsWidget) bool { return w.Kind == "metric" && w.Source == k.key }) {
			p.Widgets = append(p.Widgets, opsWidget{ID: opsID(), Kind: "metric", Title: k.title, Source: k.key, Accent: k.color})
		}
	}
	if len(p.Widgets) > 32 {
		return errors.New("项目区块不足以容纳服务器状态，请为缺少的指标腾出位置")
	}
	return nil
}

func (p *opsProject) recordSample(next *opsSample) error {
	if p.Sample != nil && next.At <= p.Sample.At {
		return errors.New("采样时间早于或等于当前读数，请重新采样")
	}
	if next.CPU == nil && next.Memory == nil && next.Disk == nil {
		return errors.New("没有取得可用的服务器读数")
	}
	if len(p.History) == 0 && p.Sample != nil {
		p.History = append(p.History, *p.Sample)
	}
	p.Sample = next
	p.History = append(p.History, *next)
	if len(p.History) > opsSampleLimit {
		p.History = p.History[len(p.History)-opsSampleLimit:]
	}
	for i := range p.Widgets {
		if p.Widgets[i].Kind == "server" {
			p.Widgets[i].Pending = nil
		}
	}
	return nil
}

func (p *opsProject) checkSamples() error {
	if len(p.History) == 0 {
		return nil
	}
	bad := errors.New("采样历史与当前服务器不一致")
	if len(p.History) > opsSampleLimit || p.Server == "" || p.Sample == nil {
		return bad
	}
	var last int64
	for _, s := range p.History {
		if s.At <= last {
			return bad
		}
		for _, v := range []*float64{s.CPU, s.Memory, s.Disk} {
			if v != nil && (*v < 0 || *v > 100) {
				return bad
			}
		}
		last = s.At
	}
	if string(rawJSON(p.History[len(p.History)-1])) != string(rawJSON(p.Sample)) {
		return bad
	}
	return nil
}
