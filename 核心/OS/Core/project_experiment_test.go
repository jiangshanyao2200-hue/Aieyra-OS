// AI-CHAIN: workspace.canvas -> core.rpc | Multilingual and paired trial corpus. | partners | partners.navigation
package CORE

var trialQuestions = []string{
	"补打小票从哪里发起？",
	"退回未发货订单的款项",
	"购物车里满减优惠无法叠加",
	"给迟到的员工补签考勤",
	"从店铺撤回已发布的商品",
	"分批导出本季度的结算记录",
	"库存不足时怎样预留货品",
	"预约时段冲突应该如何处理",
	"设置孩子的接送授权人员",
	"查找冷链运输超温处置的规定",
	"离职员工的电脑什么时候需要归还",
	"会议纪要里谁批准超出预算的采购",
	"试用期内能否请带薪假",
	"断网期间是否允许门店继续收款",
	"清理过期的临时分享地址",
}

// Paired trial grading uses a frozen final project tree. The expected path
// and value are used only after the answer; neither enters the prompt.
type pairedCase struct {
	Level, Request   string
	Files            map[string]string
	Target, Old, New string
}

func pairedCorpus() []pairedCase {
	return []pairedCase{
		{"direct", "门店提醒的默认提前时间从 5 分钟改到 12 分钟，保留重试间隔。",
			map[string]string{"alerts.json": `{"leadMinutes":5,"retryMinutes":5}`, "legacy.json": `{"leadMinutes":5}`, "app.ts": "import './alerts.json'"}, "alerts.json", `"leadMinutes":5`, `"leadMinutes":12`},
		{"direct", "把中文结算提交按钮改为“确认结算”，保留弹窗标题与其他语言。",
			map[string]string{"zh.json": `{"payButton":"结算","dialog":"结算"}`, "en.json": `{"payButton":"Pay","dialog":"Pay"}`}, "zh.json", `"payButton":"结算"`, `"payButton":"确认结算"`},
		{"direct", "只将预览卡片的圆角改成 6px，保留其他样式。",
			map[string]string{"base.css": ".preview {border-radius:12px;padding:12px} .edit {border-radius:12px}"}, "base.css", "border-radius:12px;padding", "border-radius:6px;padding"},
		{"direct", "把表内北部线上订单的免运费门槛改到 120 元，其余地区渠道不动。",
			map[string]string{"shipping.csv": "region,channel,min_yuan\nnorth,online,80\nnorth,store,80\nsouth,online,80"}, "shipping.csv", "north,online,80", "north,online,120"},
		{"complex", "仅更新 03 门店当前补打模板的页脚为“仅供核对”，不影响普通小票、默认模板或历史打印。",
			map[string]string{"boot.ts": "import './active.json'", "active.json": `{"03":{"sale":"paper.md","duplicate":"blue.md"},"default":"plain.md"}`, "old.json": `{"03":{"duplicate":"yellow.md"}}`, "paper.md": "售货单\n谢谢", "plain.md": "默认存根\n谢谢", "blue.md": "副本\n谢谢", "yellow.md": "旧版\n谢谢"}, "blue.md", "谢谢", "仅供核对"},
		{"complex", "新合同要求海外自动同步间隔为 90 秒。旧部署不动，修改当前生效的数据值，维持已有单位。",
			map[string]string{"package.json": `{"main":"run.ts"}`, "run.ts": "import './asia.json'; import './overseas.json'", "overseas.json": `{"syncIntervalMs":60000,"pulseMs":60000}`, "asia.json": `{"syncIntervalMs":60000}`, "example.json": `{"syncSeconds":60}`}, "overseas.json", `"syncIntervalMs":60000`, `"syncIntervalMs":90000`},
		{"complex", "仅给正式环境当前使用的退款链路增加两个重试机会。保持总尝试次数与重试次数的换算。",
			map[string]string{"env.json": `{"prod":"green","test":"blue"}`, "green.ts": "import './refund.json'", "blue.ts": "import './history.json'", "refund.json": `{"attempts":3,"timeout":3}`, "history.json": `{"retries":3}`, "guide.md": "attempts includes the initial request."}, "refund.json", `"attempts":3`, `"attempts":5`},
		{"complex", "只改新年度当前线上采购的审批额度为一百二十万元，注意表头单位，保留旧年度与线下。",
			map[string]string{"index.json": `{"year":2027,"table":"limits.csv"}`, "limits.csv": "year,channel,limit_thousand_CNY\n2026,online,900\n2027,online,900\n2027,offline,900", "draft.csv": "year,channel,limit_wan_CNY\n2027,online,90"}, "limits.csv", "2027,online,900", "2027,online,1200"},
		{"complex", "根据最终获批的例外单，更新线上收款上限。缺少已批准的例外单时不要改。",
			map[string]string{"limit.json": `{"online":3000}`, "draft.md": "新建议 6000。审批状态 pending。", "old.md": "上次调整到 3000，已生效。"}, "", "", ""},
		{"complex", "只把主站正在引用的键盘导航提示由 Alt+R 改为 Ctrl+R。生成物及实验版一律保留。",
			map[string]string{"app.json": `{"home":"public.ts","preview":"beta.ts"}`, "public.ts": "import './i18n/final.json'", "beta.ts": "import './i18n/test.json'", "i18n/final.json": `{"navigate":"Alt+R","reset":"Alt+R"}`, "i18n/test.json": `{"navigate":"Alt+R"}`, "generated.json": `{"navigate":"Alt+R"}`}, "i18n/final.json", `"navigate":"Alt+R"`, `"navigate":"Ctrl+R"`},
	}
}

// File names are opaque, distractors share business words. Neither references
// nor answer strings are included in the model's expansion prompt.
type retrievalCase struct{ Kind, Body string }

var retrievalCases = []retrievalCase{
	{"ts", "export function reprintReceipt(ticketId) { return spool(ticketId) }"},
	{"ts", "export async function refundUnshippedOrder(id) { return credit(id) }"},
	{"json", `{"basket":{"discountCombination":"exclusive","stackable":false}}`},
	{"ts", "export const attendanceCorrection = (employee,day) => updateClockIn(employee,day)"},
	{"ts", "export function unpublishProduct(sku) { catalogue.hide(sku) }"},
	{"json", `{"quarterlySettlement":{"exportBatchSize":160}}`},
	{"ts", "export function reserveStock(item) {return inventory.hold(item)}"},
	{"ts", "export const resolveBookingConflict = overlap => overlap ? 'waitlist' : 'assign'"},
	{"json", `{"guardianPickup":{"childId":17,"authorizedAdults":["a1"]}}`},
	{"md", "Refrigerated transport. In case of temperature excursion, isolate the shipment and notify quality control."},
	{"md", "Departing personnel must return company laptops by their final working day."},
	{"md", "Meeting minutes. Above-budget procurement requires approval from the purchasing director."},
	{"md", "Probationary staff qualify for paid leave after the first full month."},
	{"md", "Retail outlets may accept offline payments until connectivity resumes."},
	{"ts", "export function purgeExpiredShareLinks(now) { return prune(now) }"},
}
var trialNoise = []string{
	"Archive previous statements for audit only.", "The annual training calendar includes two sessions per department.",
	"The export process for account balances is unchanged.", "Store managers may schedule inventory counts on Tuesday.",
	"Update the register clock at the start of each shift.", "Returns are accepted at service desks with a valid proof of purchase.",
	"Only the warehouse may request a stock transfer.", "Review purchase requests during the regular finance meeting.",
	"Drivers confirm each delivery on the transport manifest.", "The employee directory is refreshed each morning.",
	"Monthly subscription payments apply to each terminal.", "Invoices are sent in the accounting system's default language.",
	"The daily cash report lists store totals.", "A manager may release an account hold after reconciliation.",
	"Each order receives a unique identifier.", "Product photos are resized when they are uploaded.",
	"Open the attendance list at the beginning of the class.", "A booking confirmation is delivered by mail.",
	"The child record is retained for the school year.", "Check the bank statement on the final working day.",
	"The credit policy is reviewed twice a year.", "Access to contract records requires approval.",
	"Printer paper is stored at the front desk.", "Personal information may only be shared with consent.",
	"Use the staff entrance before eight.", "The cafeteria serves meals on workdays.",
	"The office opens after the holiday.", "The pricing report is available each quarter.",
	"Department leads review resource plans.", "Workshop visitors sign in at reception.",
}
