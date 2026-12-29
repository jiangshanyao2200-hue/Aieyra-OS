# Workspace 项目调研工具的实施与验收

`project_map` 把项目结构、按需检索、片段展开和结论复核分开处理。建议用一个临时样例项目实现首轮联调。只需一个入口模块、一个被引用模块、一份配置和一张带中文列名的表格。

## 最小读取流程

1. 选择项目并检查当前绑定。读取 `read_content`、`pending`、`limited`、`unread` 和 `stale`。仍有未完成扫描或不可读文件时，记录覆盖缺口。
2. 用 `survey` 更新结构，`find` 按查询查找结构。仅有结构权限时，检查返回结果不泄露配置值、文档片段和表格正文。
3. 用 `probe` 合并查询相关词。`terms` 最多容纳 12 个短词，也可用 `paths` 指向具体文件。`kinds` 可限定为代码、配置、文档或表格，对应 `code`、`config`、`document`、`table`。
4. 需要查看上下游时开启 `include_graph`。取得正文读取授权并需要片段时再开启 `include_snippets`。配置线索需要复查实际生效的调用方。
5. 每个文件只取一个代表命中。读取 `matches` 和 `coverage`，以 `next_cursor` 继续原查询。更改查询、排序或权限后重新开始。结果页为空时仍须检查覆盖范围。
6. 对选定命中使用 `expand`。每项包含 `path` 和 `expected_sha`，还可提供引用、行范围、页码、段落或工作表与单元格。发现文件版本变化，先更新结构并重新定位。

## 合成查询

下面展示参数结构。通过已获授权的工具调用入口传入，路径和摘要应取自本次样例的返回值。

```json
{
  "action": "probe",
  "terms": ["排序", "sort"],
  "kinds": ["code", "config"],
  "include_graph": true,
  "budget_bytes": 2048
}
```

调用 `ledger` 的 `record` 操作保存结论时，需提供本次请求标识、预期版本、结论和版本依据。结论最多 640 字节，依据为 1 至 8 项。`read` 可通过 `before_revision` 读取历史，`recheck` 用原请求标识复核。成员记录始终保留推断属性。

## 应当失败的样例

| 变更 | 检查 |
| --- | --- |
| 把旧游标用于另一组检索词 | 拒绝跨查询继续读取 |
| 收回正文读取授权后展开片段 | 拒绝读取，不能返回上次缓存的正文 |
| 文件已更新，继续用旧摘要展开 | 返回过期或失配，要求重新定位 |
| 原请求标识重复提交不同结论 | 冲突，不能覆盖原记录 |
| 同时提交否定检索和正向依据 | 拒绝混合存档 |

```powershell
go -C 核心/OS/Core test -run '^TestProjectResearch' .
```

源码入口为 [导航与授权](../核心/OS/Core/project_navigation.go)、[检索与展开](../核心/OS/Core/project_probe.go)、[排序与分页](../核心/OS/Core/project_retrieval.go)、[研究记录](../核心/OS/Core/project_evidence.go)。
