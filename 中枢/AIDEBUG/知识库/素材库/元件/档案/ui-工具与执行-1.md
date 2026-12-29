# 界面 · 工具与执行

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## desktop.css

`核心/OS/Tool/base/official/apply_patch/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
2.1　样式 body :is(#stage,.team-exec) .patch-files
3.1　样式 body :is(#stage,.team-exec) .patch-sum
4.1　样式 body :is(#stage,.team-exec) .patch-gap
5.1　样式 body :is(#stage,.team-exec) .patch-gap:hover
6.1　样式 body :is(#stage,.team-exec) .patch-file
7.1　样式 body :is(#stage,.team-exec) .patch-file[data-current=true]
8.1　样式 body :is(#stage,.team-exec) .patch-diff
9.1　样式 body :is(#stage,.team-exec) .patch-line
10.1　样式 body :is(#stage,.team-exec) .patch-no
11.1　样式 body :is(#stage,.team-exec) .patch-mark
12.1　样式 body :is(#stage,.team-exec) .patch-line.add
13.1　样式 body :is(#stage,.team-exec) .patch-line.add .patch-mark
14.1　样式 body :is(#stage,.team-exec) .patch-line.del
15.1　样式 body :is(#stage,.team-exec) .patch-line.del .patch-mark
16.1　样式 body[data-form=work] #stage .patch-files
17.1　样式 body[data-form=work] #stage .patch-file
18.1　样式 body[data-form=work] #stage .patch-diff
19.1　样式 body[data-form=work] #stage .patch-line
20.1　样式 body :is(#stage,.team-exec) .patch-files
21.1　样式 body :is(#stage,.team-exec) .patch-file
22.1　样式 body :is(#stage,.team-exec) .patch-file[data-current=true]
23.1　样式 body :is(#stage,.team-exec) .patch-diff
24.1　样式 body :is(#stage,.team-exec) .patch-line.add
25.1　样式 body :is(#stage,.team-exec) .patch-line.del
```

## desktop.mjs

`核心/OS/Tool/base/official/apply_patch/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 brief-projection.mjs、stage.mjs、work-surface.mjs

```text
12.3　动态状态 p.node.dataset.state　group.state
15.15　界面构造 make　make('div','patch-files')
16.34　界面构造 make　make('span','patch-sum',(paths.length>1?paths.length+' 个文件 · ':'')+'+'+added+' −'+removed)
18.15　界面构造 make　make('button','patch-file',middleEllipsis(base(path),30))
18.129　动态状态 chip.dataset.current　'true'
19.4　创建或交互 chip.addEventListener　'click'
21.14　界面构造 make　make('div','patch-diff')
23.45　界面构造 make　make('div','patch-line'+(add?' add':del?' del':''))
25.16　界面构造 make　make('span','patch-no',String(number??''))
25.59　界面构造 make　make('span','patch-mark',add?'+':del?'−':'')
25.104　界面构造 make　make('span','patch-text',row.text||'')
34.59　界面构造 make　make('button','patch-gap','⋯ '+middle.length+' 行未改动')
35.6　创建或交互 gap.addEventListener　'click'
42.24　界面构造 make　make('p','stage-empty',['queued','running'].includes(item.state)?'正在读取补丁…':'没有可显示的差异')
43.23　界面构造 make　make('p','stage-error',activityOutcome(item))
46.32　界面构造 make　make('p','patch-omission','预览另省略 '+omitted.join('、')+'；实际修改以文件和完整回执为准。')
47.3　创建或交互 p.body.replaceChildren　...parts
```

## desktop.css

`核心/OS/Tool/base/official/terminal/presentation/desktop.css`

产品与共享层 · 原清单未列入

```text
1.1　样式 .desktop-terminal-view
2.1　样式 .desktop-terminal-view .terminal-view-toolbar
3.1　样式 .desktop-terminal-view .terminal-view-state
4.1　样式 .desktop-terminal-view .terminal-view-follow
5.1　样式 .desktop-terminal-view .terminal-view-follow:disabled
6.1　样式 .desktop-terminal-view .terminal-view-follow:focus-visible
7.1　样式 .desktop-terminal-view .terminal-view-screen
8.1　样式 .desktop-terminal-view .terminal-view-screen .xterm
9.1　样式 .desktop-terminal-view .terminal-view-screen .xterm-viewport
10.1　样式 .desktop-terminal-view .readonly-terminal
11.1　样式 .desktop-terminal-view .readonly-terminal pre
12.1　样式 .desktop-terminal-view .terminal-view-empty
13.1　样式 .desktop-terminal-view .terminal-view-error
14.1　样式 .desktop-terminal-view .terminal-view-running
15.1　样式 .desktop-terminal-view .terminal-run
16.1　样式 .desktop-terminal-view .run-label
17.1　样式 .desktop-terminal-view .terminal-view-running[data-single=true] .terminal-run
18.1　样式 .desktop-terminal-view .terminal-view-running[data-single=true] .run-label
19.1　样式 .desktop-terminal-view .run-time
20.1　样式 .desktop-terminal-view .run-bar
21.1　样式 .desktop-terminal-view .run-bar::after
22.1　条件或定义 @keyframes run-flow
22.21　样式 from
22.54　样式 to
23.1　样式 .desktop-terminal-view [hidden]
24.1　条件或定义 @media(max-width:640px)
24.25　样式 .desktop-terminal-view .terminal-view-screen
24.82　样式 .desktop-terminal-view .terminal-view-toolbar
25.1　条件或定义 @media(prefers-reduced-motion:reduce)
25.39　样式 .desktop-terminal-view *
26.1　样式 .reduce-motion .desktop-terminal-view .run-bar::after
```

## desktop.mjs

`核心/OS/Tool/base/official/terminal/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 terminal-view.mjs

```text
190.45　创建或交互 doc.createElement　tag
190.68　动态状态 e.className　className
191.17　界面构造 make　make('section','desktop-terminal-view')
191.65　界面构造 make　make('div','terminal-view-toolbar')
191.107　界面构造 make　make('span','terminal-view-state','等待回执')
192.16　界面构造 make　make('div','terminal-view-screen')
192.57　界面构造 make　make('div','terminal-view-empty',emptyText||'等待 '+name+' 的命令。')
192.127　界面构造 make　make('p','terminal-view-error')
193.3　动态状态 error.hidden　true
193.21　创建或交互 screen.setAttribute　'aria-label'
195.17　界面构造 make　make('div','terminal-view-running')
195.53　动态状态 running.hidden　true
195.73　创建或交互 running.setAttribute　'role'
197.7　创建或交互 doc.querySelector　'link[data-terminal-view-style]'
197.70　创建或交互 doc.createElement　'link'
197.172　动态状态 css.dataset.terminalViewStyle　''
198.31　创建或交互 doc.querySelector　'link[data-terminal-view-xterm-style],link[href$="vendor/xterm.css"]'
198.131　创建或交互 doc.createElement　'link'
198.199　动态状态 css.dataset.terminalViewXtermStyle　''
216.21　创建或交互 doc.body.classList.contains　'reduce-motion'
217.66　动态状态 error.hidden　!message
273.25　界面构造 make　make('div','terminal-run')
273.58　界面构造 make　make('span','run-label')
273.88　界面构造 make　make('span','run-time')
273.116　界面构造 make　make('i','run-bar')
277.66　动态状态 row.time.hidden　!phase
280.5　动态状态 running.hidden　!live.length
280.33　动态状态 running.dataset.single　String(live.length===1)
286.5　动态状态 empty.hidden　!!text
305.76　创建或交互 screen.querySelector?.('textarea')?.setAttribute　'readonly'
305.76　创建或交互 screen.querySelector　'textarea'
350.85　创建或交互 doc.addEventListener　'pointerdown'
352.3　创建或交互 screen.addEventListener　'wheel'
361.3　创建或交互 doc.addEventListener　'workspace-view-change'
361.61　创建或交互 doc.addEventListener　'visibilitychange'
383.571　创建或交互 screen.replaceChildren
```

## readonly.mjs

`核心/OS/Tool/base/official/terminal/presentation/readonly.mjs`

产品与共享层 · 原清单未列入 · 直接引用 desktop.mjs

```text
7.49　创建或交互 doc.createElement　'div'
7.78　创建或交互 doc.createElement　'pre'
8.2　动态状态 viewport.className　'readonly-terminal'
8.41　动态状态 viewport.tabIndex　0
8.61　创建或交互 viewport.setAttribute　'role'
8.97　创建或交互 viewport.setAttribute　'aria-live'
28.2　创建或交互 doc.addEventListener　'selectionchange'
34.12　创建或交互 doc.createTextNode　text
35.24　创建或交互 doc.createElement　'span'
35.50　动态状态 span.style.color　color
80.45　创建或交互 pre.replaceChildren
```

## card.css

`核心/OS/Tool/base/official/update_plan/presentation/card.css`

产品与共享层 · 原清单未列入 · 直接引用 workspace.css

```text
2.1　样式 .plan-steps
3.1　样式 .plan-steps li
4.1　样式 .plan-steps .completed
5.1　样式 .plan-steps .in_progress
6.1　样式 .task-progress
7.1　样式 .task-progress summary
8.1　样式 .task-progress .message-card
9.1　样式 .plan-heading
10.1　样式 .plan-count
11.1　样式 .plan-objective
12.1　样式 .task-progress .plan-steps
13.1　样式 .task-progress .plan-steps li
14.1　样式 .task-progress .plan-steps li.in_progress
15.1　样式 .task-progress .plan-steps li.blocked
16.1　样式 .plan-all
17.1　样式 .step-mark
18.1　样式 .in_progress .step-mark
19.1　条件或定义 @keyframes step-breathe
20.3　样式 50%
22.1　条件或定义 @media (max-width: 900px)
23.1　样式 .task-progress .plan-steps
25.1　条件或定义 @media (max-height: 620px)
26.1　样式 .plan-objective
28.1　样式 .plan-phase h4
29.1　样式 .step-content
30.1　样式 .plan-prior, .step-reason, .step-evidence
31.1　样式 .plan-prior
32.1　样式 .plan-feedback
33.1　样式 .task-progress .plan-steps li.completed
34.1　样式 .plan-heading::-webkit-details-marker
35.1　样式 .plan-current
```

## desktop.css

`核心/OS/Tool/base/official/update_plan/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 desktop-shell.css

```text
1.1　样式 .peek-steps
2.1　样式 .peek-steps li
3.1　样式 .peek-steps li::before
4.1　样式 .peek-steps li[data-state=completed]
5.1　样式 .peek-steps li[data-state=completed]::before
6.1　样式 .peek-steps li[data-state=in_progress]
7.1　样式 .peek-steps li[data-state=in_progress]::before
8.1　样式 .peek-steps li[data-state=blocked]::before
9.1　样式 .plan-head h2
10.1　样式 .plan-meter
11.1　样式 .plan-meter span
12.1　样式 .plan-progress-text
13.1　样式 .plan-phase
14.1　样式 .plan-phase h3
15.1　样式 .plan-steps
16.1　样式 .plan-step
17.1　样式 .plan-step:not(:last-child)::before
18.1　样式 .plan-dot
19.1　样式 .plan-step[data-state=completed] .plan-dot
20.1　样式 .plan-step[data-state=in_progress] .plan-dot
21.1　样式 .plan-step[data-state=blocked] .plan-dot
22.1　样式 .plan-step[data-state=deferred] .plan-dot
23.1　样式 .plan-step:is([data-state=cancelled],[data-state=superseded]) .plan-step-body strong
24.1　样式 .plan-step-body
25.1　样式 .plan-step-body strong
26.1　样式 .plan-step[data-state=completed] .plan-step-body strong
27.1　样式 .plan-step[data-state=pending] .plan-step-body strong
28.1　样式 .plan-step-body small
29.1　样式 .plan-step[data-state=in_progress] .plan-step-body small
30.1　样式 .plan-result
```

## desktop.mjs

`核心/OS/Tool/base/official/update_plan/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 plan-view.mjs、views.mjs

```text
26.47　创建或交互 doc.createElement　tag
26.135　动态状态 n.className　className
30.16　界面构造 node　node(doc,'details',undefined,'plan-result')
30.75　界面构造 node　node(doc,'summary','修订记录')
32.15　界面构造 node　node(doc,'div')
33.16　界面构造 node　node(doc,'p')
33.44　界面构造 node　node(doc,'span','修订前：')
33.68　界面构造 node　node(doc,'del',revision.before,'plan-prior')
34.23　界面构造 node　node(doc,'p','修订后：'+revision.after)
34.59　界面构造 node　node(doc,'p','修订原因：'+revision.reason)
42.2　创建或交互 root.replaceChildren
43.13　界面构造 node　node(doc,'div',undefined,'peek-head')
44.14　界面构造 node　node(doc,'strong',model.objective||'当前计划')
44.57　界面构造 node　node(doc,'small',model.done+' / '+model.total)
46.13　界面构造 node　node(doc,'ol',undefined,'peek-steps')
48.84　界面构造 node　node(doc,'li',s.text)
48.106　动态状态 li.dataset.state　s.state
50.14　界面构造 node　node(doc,'small','点击查看完整计划','peek-hint')
55.2　创建或交互 root.replaceChildren
56.13　界面构造 node　node(doc,'article',undefined,'plan-page')
57.13　界面构造 node　node(doc,'header',undefined,'plan-head')
58.33　界面构造 node　node(doc,'h2',model.objective)
59.14　界面构造 node　node(doc,'div',undefined,'plan-meter')
59.53　创建或交互 meter.setAttribute　'role'
59.94　创建或交互 meter.setAttribute　'aria-valuemin'
59.134　创建或交互 meter.setAttribute　'aria-valuemax'
59.190　创建或交互 meter.setAttribute　'aria-valuenow'
60.13　界面构造 node　node(doc,'span')
60.30　动态状态 fill.style.width　(model.total?Math.round(model.done/model.total*100):0)+'%'
61.20　界面构造 node　node(doc,'p',model.complete?'全部 '+model.total+' 步已完成':model.status&&model.status!=='active'?model.summary:'已完成 '+model.done+' /…
62.30　界面构造 node　node(doc,'p',model.reason,'plan-result')
65.18　界面构造 node　node(doc,'section',undefined,'plan-phase')
65.66　界面构造 node　node(doc,'ul',undefined,'plan-result')
66.19　界面构造 node　node(doc,'h3','验收标准')
67.55　界面构造 node　node(doc,'li',criterion)
71.17　界面构造 node　node(doc,'section',undefined,'plan-phase')
71.60　动态状态 section.dataset.phaseId　phase.id
72.83　界面构造 node　node(doc,'h3',phase.title)
74.14　界面构造 node　node(doc,'ol',undefined,'plan-steps')
76.13　界面构造 node　node(doc,'li',undefined,'plan-step')
76.50　动态状态 li.dataset.state　s.state
76.75　动态状态 li.dataset.stepId　s.id
77.15　界面构造 node　node(doc,'div',undefined,'plan-step-body')
78.16　界面构造 node　node(doc,'strong',s.text)
78.42　界面构造 node　node(doc,'small',label[s.state])
80.28　界面构造 node　node(doc,'p',s.result,'plan-result')
81.28　界面构造 node　node(doc,'p','原因：'+s.reason,'plan-result')
82.49　界面构造 node　node(doc,'p','证据：'+evidence,'plan-result')
83.28　界面构造 node　node(doc,'p','恢复条件：'+[s.resume.step_id,s.resume.status,s.resume.detail].filter(Boolean).join(' · '),'plan-result')
84.44　界面构造 node　node(doc,'small',s.replacedBy?'由 '+s.replacedBy+' 接替':'接替 '+s.replaces)
85.14　界面构造 node　node(doc,'span',undefined,'plan-dot')
89.52　界面构造 node　node(doc,'section',undefined,'plan-phase')
89.108　界面构造 node　node(doc,'h3',result.criterion)
89.196　界面构造 node　node(doc,'p',evidence,'plan-result')
95.95　创建或交互 el　'details'
96.3　动态状态 root.dataset.tool　'update_plan'
96.35　动态状态 root.dataset.callId　item.id
97.3　动态状态 root.dataset.mode　mode||'plan'
97.34　动态状态 root.dataset.status　status||'active'
98.155　创建或交互 el　'summary'
101.18　创建或交互 el　'span'
101.53　创建或交互 el　'span'
101.110　创建或交互 el　'span'
102.47　创建或交互 el　'span'
103.16　创建或交互 el　'div'
104.3　动态状态 scroll.tabIndex　0
104.21　创建或交互 scroll.setAttribute　'aria-label'
105.30　创建或交互 el　'p'
106.27　创建或交互 el　'small'
108.20　创建或交互 el　'section'
108.67　创建或交互 el　'ul'
109.21　创建或交互 el　'h4'
110.51　创建或交互 el　'li'
114.19　创建或交互 el　'section'
114.76　创建或交互 el　'h4'
116.19　创建或交互 el　'div'
116.69　创建或交互 el　'strong'
117.22　创建或交互 el　'ul'
117.85　创建或交互 el　'li'
123.17　创建或交互 el　'section'
123.54　动态状态 section.dataset.phaseId　phase.id
124.95　创建或交互 el　'del'
124.150　创建或交互 el　'h4'
125.14　创建或交互 el　'ol'
127.15　创建或交互 el　'li'
128.5　动态状态 row.dataset.stepId　step.id
129.36　创建或交互 row.setAttribute　'aria-current'
130.19　创建或交互 el　'div'
131.59　创建或交互 el　'del'
132.17　创建或交互 el　['cancelled','superseded','deferred'].includes(step.status)?'del':'span'
133.37　动态状态 label.dataset.text　text
133.61　创建或交互 label.setAttribute　'aria-label'
135.35　创建或交互 el　'small'
136.145　创建或交互 el　'small'
137.45　创建或交互 el　'small'
139.39　创建或交互 el　'small'
140.16　创建或交互 el　'span'
152.13　创建或交互 el　'ol'
154.13　创建或交互 el　'li'
155.14　创建或交互 el　'span'
155.98　创建或交互 el　'span'
```

## desktop.css

`核心/OS/Tool/base/official/view_image/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 forms.css

```text
2.1　样式 body :is(#stage,.team-exec) .image-view
3.1　样式 body :is(#stage,.team-exec) .image-frame
4.1　样式 body :is(#stage,.team-exec) .image-frame img
5.1　样式 body :is(#stage,.team-exec) .image-frame img[src]
6.1　样式 body :is(#stage,.team-exec) .image-view.arrived .image-frame::after
7.1　条件或定义 @keyframes image-scan
7.25　样式 from
7.62　样式 to
8.1　样式 body :is(#stage,.team-exec) .image-caption
9.1　样式 body :is(#stage,.team-exec) .image-eye
10.1　样式 body :is(#stage,.team-exec) .image-eye svg, body :is(#stage,.team-exec) .image-lens svg
11.1　样式 body :is(#stage,.team-exec) .image-view[data-state=looking] .image-frame
12.1　样式 body :is(#stage,.team-exec) .image-view[data-state=looking] .image-eye
13.1　条件或定义 @keyframes eye-look
13.23　样式 0%,100%
13.57　样式 50%
14.1　样式 body :is(#stage,.team-exec) .image-lens
15.1　样式 body :is(#stage,.team-exec) .image-view.compact .image-frame
16.1　样式 body :is(#stage,.team-exec) .image-view.compact
17.1　样式 body :is(#stage,.team-exec) .image-view.compact:not([data-state=looking]):not([data-state=failed]) .image-lens
18.1　样式 body :is(#stage,.team-exec) .image-view.compact .image-caption
19.1　样式 body :is(#stage,.team-exec) .image-view.compact[data-state=failed] .image-caption
20.1　样式 body :is(#stage,.team-exec) .image-view.compact .image-lens span
21.1　条件或定义 @keyframes lens-pan
21.23　样式 0%
21.57　样式 33%
21.95　样式 66%
21.133　样式 100%
22.1　样式 body.reduce-motion #stage :is(.image-lens,.image-eye,.image-frame::after)
```

## desktop.mjs

`核心/OS/Tool/base/official/view_image/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 stage-tools.mjs

```text
7.32　创建或交互 doc.createElementNS　'svg'
7.70　创建或交互 doc.createElementNS　'path'
7.104　创建或交互 svg.setAttribute　'viewBox'
7.144　创建或交互 svg.setAttribute　'aria-hidden'
7.183　创建或交互 path.setAttribute　'd'
23.16　界面构造 make　make('div','image-view')
23.47　界面构造 make　make('div','image-frame')
23.77　创建或交互 doc.createElement　'img'
23.107　界面构造 make　make('div','image-lens')
23.136　界面构造 make　make('span','image-eye')
23.169　界面构造 make　make('p','image-caption')
24.66　创建或交互 icon　doc
25.5　创建或交互 p.body.replaceChildren　view
35.9　创建或交互 view.classList.toggle　'compact'
55.5　动态状态 p.node.dataset.state　live(item)?'running':failed?'failed':'completed'
57.92　创建或交互 v.lens.style.setProperty　'--src'
57.133　创建或交互 v.view.classList.remove　'arrived'
58.5　动态状态 v.view.dataset.state　live(item)?'looking':failed?'failed':'seen'
64.53　创建或交互 v.lens.style.setProperty　'--src'
65.7　创建或交互 v.view.classList.remove　'arrived'
65.66　创建或交互 v.view.classList.add　'arrived'
72.76　创建或交互 p.view.lens.style.setProperty　'--src'
72.122　创建或交互 p.view.view.classList.remove　'arrived'
```

## desktop.css

`核心/OS/Tool/base/official/web_search/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 forms.css

```text
1.1　样式 body :is(#stage,.team-exec) .search-query
2.1　样式 body :is(#stage,.team-exec) .search-results
3.1　样式 body :is(#stage,.team-exec) .search-results li
4.1　样式 body :is(#stage,.team-exec) .search-results small
5.1　样式 body[data-form=work] #stage .search-query
6.1　样式 body[data-form=work] #stage .search-results
7.1　样式 body[data-form=work] #stage .search-results li, body[data-form=work] #stage .search-results small
9.1　样式 body :is(#stage,.team-exec) .search-pane
10.1　样式 body :is(#stage,.team-exec) .search-pane::-webkit-scrollbar
11.1　样式 body :is(#stage,.team-exec) .search-group + .search-group
12.1　样式 body :is(#stage,.team-exec) .search-box
13.1　样式 body :is(#stage,.team-exec) .search-box svg
14.1　样式 body :is(#stage,.team-exec) .search-text
15.1　样式 body :is(#stage,.team-exec) .search-caret
16.1　样式 body :is(#stage,.team-exec) .search-group:not([data-state=running]) .search-caret
17.1　条件或定义 @keyframes caret-blink
17.26　样式 50%
18.1　样式 body :is(#stage,.team-exec) .search-meta
19.1　样式 body :is(#stage,.team-exec) .search-group[data-state=failed] .search-meta
20.1　样式 body :is(#stage,.team-exec) .search-pane .search-results
21.1　样式 body :is(#stage,.team-exec) .search-hit, body :is(#stage,.team-exec) .search-divider
22.1　条件或定义 @keyframes hit-in
22.21　样式 from
23.1　样式 body :is(#stage,.team-exec) .search-hit
24.1　样式 body :is(#stage,.team-exec) .hit-title
25.1　样式 body :is(#stage,.team-exec) .hit-site
26.1　样式 body :is(#stage,.team-exec) .hit-dot
27.1　样式 body :is(#stage,.team-exec) .search-divider
28.1　样式 body :is(#stage,.team-exec) .search-skeleton
29.1　条件或定义 @keyframes skeleton
29.23　样式 from
29.60　样式 to
30.1　样式 body :is(#stage,.team-exec) .search-hit
31.1　样式 body :is(#stage,.team-exec) .search-hit:not([data-rank=top]) .hit-title
32.1　样式 body :is(#stage,.team-exec) .search-hit.open :is(.hit-title,.hit-snippet)
33.1　样式 body :is(#stage,.team-exec) .search-answer
34.1　样式 body :is(#stage,.team-exec) .search-answer.open
35.1　样式 body :is(#stage,.team-exec) .search-answer
36.1　样式 body.reduce-motion #stage :is(.search-hit,.search-divider,.search-skeleton,.search-caret)
39.1　样式 body :is(#stage,.team-exec) .hit-url
40.1　样式 body :is(#stage,.team-exec) .search-hit:not(.open) .hit-url
43.1　样式 body :is(#stage,.team-exec) .search-pane.compact
44.1　样式 body :is(#stage,.team-exec) .search-pane.compact .search-box
45.1　样式 body :is(#stage,.team-exec) .search-pane.compact .search-meta
46.1　样式 body :is(#stage,.team-exec) .search-pane.compact .search-hit:not(.open) .hit-snippet
```

## desktop.mjs

`核心/OS/Tool/base/official/web_search/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 brief-projection.mjs、stage-tools.mjs、work-surface.mjs

```text
8.42　创建或交互 doc.createElementNS　'svg'
8.80　创建或交互 doc.createElementNS　'path'
8.114　创建或交互 svg.setAttribute　'viewBox'
8.154　创建或交互 svg.setAttribute　'aria-hidden'
8.206　创建或交互 svg.setAttribute　'class'
8.242　创建或交互 path.setAttribute　'd'
15.3　动态状态 node.dataset.text　text
30.16　界面构造 make　make('section','search-group')
30.51　界面构造 make　make('div','search-box')
30.81　界面构造 make　make('span','search-text')
30.114　界面构造 make　make('i','search-caret')
30.144　界面构造 make　make('p','search-meta')
30.173　界面构造 make　make('ol','search-results')
30.208　界面构造 make　make('p','search-answer')
31.16　创建或交互 icon　doc
31.43　动态状态 answer.hidden　true
35.14　界面构造 make　make('li','search-hit')
35.44　界面构造 make　make('b','hit-title',h.title||h.url)
35.86　界面构造 make　make('small','hit-site')
36.5　创建或交互 li.style.setProperty　'--i'
36.65　动态状态 li.dataset.rank　'top'
37.5　动态状态 li.tabIndex　0
37.19　创建或交互 li.setAttribute　'role'
37.52　创建或交互 li.setAttribute　'aria-expanded'
38.22　创建或交互 li.setAttribute　'aria-expanded'
38.61　创建或交互 li.classList.toggle　'open'
39.5　创建或交互 li.addEventListener　'click'
39.41　创建或交互 li.addEventListener　'keydown'
40.17　界面构造 make　make('span','hit-dot',(name[0]||'·').toUpperCase())
40.69　创建或交互 doc.createTextNode　name+(h.page_age?' · '+h.page_age:'')
41.26　界面构造 make　make('small','hit-url',h.url)
41.80　界面构造 make　make('small','hit-snippet',h.snippet)
49.20　界面构造 make　make('div','search-pane')
49.46　创建或交互 p.body.replaceChildren　p.searchList
57.11　创建或交互 p.searchList.classList.toggle　'compact'
73.5　动态状态 p.node.dataset.state　running?'running':failed===items.length&&failed?'failed':'completed'
80.7　动态状态 g.root.dataset.state　live(item)?'running':bad?'failed':'completed'
82.49　创建或交互 g.list.replaceChildren　...[0,1,2].map(i=>{const li=make('li','search-skeleton');li.style.setProperty('--i',String(i));return li;})
82.100　界面构造 make　make('li','search-skeleton')
82.129　创建或交互 li.style.setProperty　'--i'
82.181　动态状态 g.answer.hidden　true
88.50　界面构造 make　make('li','search-divider',(r?'改搜：':'先搜：')+round.query)
88.106　创建或交互 d.style.setProperty　'--i'
91.7　创建或交互 g.list.replaceChildren　...rows
94.34　动态状态 g.answer.hidden　!brief
94.57　动态状态 g.answer.onclick　()=>g.answer.classList.toggle('open')
94.78　创建或交互 g.answer.classList.toggle　'open'
102.42　动态状态 g.answer.onclick　null
```

## desktop.css

`核心/OS/Tool/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 ui-system.css、workspace.css

```text
12.1　样式 body .tool-receipts
13.1　样式 body .tool-receipt
14.1　样式 body .tool-receipt summary
15.1　样式 body .tool-receipt[data-state=failed]>summary
16.1　样式 body .tool-digest
17.1　样式 body .tool-digest .digest-error
18.1　样式 body .tool-digest .digest-lead
19.1　样式 body .tool-digest .digest-facts
20.1　样式 body .tool-digest .digest-facts div
21.1　样式 body .tool-digest .digest-facts dt
22.1　样式 body .tool-digest .digest-facts dd
23.1　样式 body .tool-digest .digest-section
24.1　样式 body .tool-digest .digest-section h4
25.1　样式 body .tool-digest .digest-text
26.1　样式 body .tool-digest .digest-tail
27.1　样式 body .tool-digest .digest-gap
28.1　样式 body .tool-digest .digest-gap:hover
29.1　样式 body .tool-digest .digest-note
30.1　样式 body .tool-digest .digest-open
31.1　样式 body .tool-digest .digest-open:hover
32.1　样式 body .tool-receipt-body
```

## desktop.mjs

`核心/OS/Tool/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 tool-digest.mjs

```text
31.38　创建或交互 doc.createElement　tag
31.68　动态状态 n.className　cls
32.13　界面构造 make　make('div','tool-digest package-tool-digest')
33.2　动态状态 root.dataset.state　state
33.27　动态状态 root.dataset.package　receipt.package
33.64　动态状态 root.dataset.view　view?.kind||'text'
35.23　界面构造 make　make('p','digest-lead',view?.title||item.description||'工具结果')
36.23　界面构造 make　make('p','digest-note',Object.hasOwn(states,state)?states[state]:state)
38.32　界面构造 make　make('p','digest-error',object(error)?error.message||display(error):String(error))
39.41　界面构造 make　make('pre','digest-text',display(value))
47.15　界面构造 make　make('dl','digest-facts package-tool-cards')
48.58　界面构造 make　make('div')
48.81　界面构造 make　make('dt','',key)
48.99　界面构造 make　make('dd','',display(val))
49.37　界面构造 make　make('p','digest-note','此处显示部分字段；完整内容见原始回执。')
50.41　界面构造 make　make('details','digest-section package-tool-extra')
50.106　界面构造 make　make('summary','','附加输出')
53.44　界面构造 make　make('p','digest-note','此处显示部分输出块；完整内容见原始回执。')
55.52　界面构造 make　make('p','digest-note','此处为部分预览；完整输出保留在历史回执。')
56.40　界面构造 make　make('p','digest-note','还有输出待读取。')
57.66　界面构造 make　make('p','digest-note',['running','starting','queued'].includes(state)?'等待工具输出…':'本次没有输出。')
60.12　界面构造 make　make('details','digest-section')
60.53　界面构造 make　make('summary','','预览记录')
60.79　动态状态 raw.dataset.detail　'record'
60.126　界面构造 make　make('pre','digest-text',display(receipt))
```

## frame.mjs

`核心/OS/Tool/presentation/frame.mjs`

产品与共享层 · 原清单未列入 · 直接引用 tool-digest.mjs、desktop.mjs、desktop.mjs

```text
13.86　创建或交互 doc.createElement　'div'
13.111　动态状态 node.style.display　'contents'
```

## projection.css

`核心/OS/Tool/presentation/projection.css`

产品与共享层 · 原清单未列入 · 直接引用 work-surface.css

```text
12.1　样式 .tool-work-surface
12.20　变量 --projection-ink　var(--ui-text,#e6e9f0)
12.60　变量 --projection-cyan　var(--ui-accent,#a9c0ec)
12.103　变量 --projection-edge　var(--glass-line,#ffffff24)
12.149　变量 --projection-mat　var(--glass-sheen,linear-gradient(145deg,#ffffff09,transparent 55%)),color-mix(in srgb,#17191f 88%,transparent)
13.1　样式 .tool-work-surface .projection-toolbar
14.1　样式 .tool-work-surface :is(.projection-overview,.projection-restore,.projection-control,.projection-decision)
15.1　样式 .tool-work-surface button:focus-visible
16.1　样式 .tool-work-surface button:hover
17.1　样式 .tool-work-surface .projection-control
18.1　样式 .tool-work-surface .projection-grid
19.1　样式 .tool-work-surface .projection-grid[data-count="1"]
20.1　样式 .tool-work-surface[data-overview=true] .projection-grid
21.1　样式 .tool-work-surface[data-focused=true] .projection-grid
22.1　样式 .tool-work-surface .projection-pane
22.37　变量 --projection-radius　4px
23.1　样式 .tool-work-surface .projection-pane:is([data-state=failed],[data-state=timed_out],[data-state=interrupted_unknown])
24.1　样式 .tool-work-surface .stage-head
25.1　样式 .tool-work-surface .projection-brief
26.1　样式 .tool-work-surface .projection-glyph
27.1　样式 .tool-work-surface .stage-title
28.1　样式 .tool-work-surface .projection-title
29.1　样式 .tool-work-surface .stage-state
30.1　样式 .tool-work-surface .projection-body
33.1　样式 .tool-work-surface[data-overview=true][data-focused=false] .projection-pane :where(*)
34.1　样式 .tool-work-surface .projection-visual
35.1　样式 .tool-work-surface .projection-pane[data-kind=terminal] .projection-visual
36.1　样式 .tool-work-surface .projection-receipt
37.1　样式 .projection-receipt>summary
38.1　样式 .tool-projection
39.1　样式 .projection-content
40.1　样式 .projection-content:empty
41.1　样式 .projection-list
42.1　样式 .projection-card
43.1　样式 .projection-card>strong
44.1　样式 .projection-card>span
45.1　样式 .projection-card>p
46.1　样式 .projection-note
47.1　样式 .projection-error
48.1　样式 .projection-question
49.1　样式 .projection-decision
50.1　样式 .projection-capability
51.1　样式 .projection-symbol
52.1　样式 .projection-capability[data-action=close] .projection-symbol
53.1　样式 .projection-capability>strong
53.86　样式 .projection-capability>span:last-child
54.1　样式 .projection-flow
55.1　样式 .projection-flow>li
56.1　样式 .projection-flow>li:not(:last-child)::after
57.1　样式 .projection-flow-dot
58.1　样式 .projection-flow>li:is([data-state=running],[data-state=in_progress],[data-state=in_flight]) .projection-flow-dot
59.1　样式 .projection-flow>li[data-state=completed] .projection-flow-dot
60.1　样式 .projection-flow strong
60.80　样式 .projection-flow li>span
60.135　样式 .projection-flow li>p
61.1　样式 .projection-media
62.1　样式 .projection-media:has(.projection-image:nth-child(2))
63.1　样式 .projection-image
64.1　样式 .projection-image .projection-note,.projection-image .projection-error
65.1　样式 .projection-media img
66.1　样式 .tool-projection progress
67.1　样式 .tool-work-surface .desktop-terminal-view
67.43　变量 --terminal-text　#d9f5ff
67.67　变量 --terminal-glow　0 0 14px #9ce7ff26,0 1px 2px #0008
68.1　样式 .tool-work-surface .desktop-terminal-view :is(.terminal-view-toolbar,.terminal-view-empty,.run-time)
69.1　样式 .tool-work-surface .desktop-terminal-view .terminal-view-running
69.81　样式 .tool-work-surface .run-bar
70.1　样式 .tool-work-surface :is(.digest-note,.digest-label,.digest-facts dt,.digest-facts dd,.hx-state,.hx-more,.search-meta,.hit-site,.hit-url,.hit-snippet)
71.1　样式 .tool-work-surface .search-pane
71.47　样式 .tool-work-surface .search-hit
71.141　样式 .tool-work-surface .search-box
72.1　样式 .tool-work-surface .patch-diff
72.47　样式 .tool-work-surface .patch-line.add
72.118　样式 .tool-work-surface .patch-line.del
73.1　样式 .tool-work-surface .patch-no
73.45　样式 .tool-work-surface .patch-file
74.1　样式 .tool-work-surface [hidden]
75.1　条件或定义 @media(max-width:620px)
75.25　样式 .tool-work-surface .projection-grid
75.70　样式 .tool-work-surface .stage-head
75.128　样式 .projection-content
76.1　条件或定义 @media(prefers-reduced-motion:reduce)
76.39　样式 .tool-work-surface *
78.1　样式 .projection-program
79.1　样式 .projection-program-content
80.1　样式 .projection-browser-bar
81.1　样式 .projection-browser-bar>span
82.1　样式 .projection-browser-image
83.1　样式 .projection-contact
83.55　样式 .projection-contact small
84.1　样式 .tool-work-surface .projection-pane
85.1　样式 .tool-work-surface .stage-head
86.1　样式 .tool-work-surface .projection-glyph
87.1　条件或定义 @keyframes brief-signal
87.25　样式 0%,100%
87.55　样式 45%
88.1　样式 .brief-journal
89.1　样式 .brief-journal section[data-writing=true] pre::after
90.1　条件或定义 @keyframes brief-caret
90.24　样式 50%
91.1　样式 .brief-journal section
92.1　样式 .brief-journal small
93.1　样式 .brief-journal pre
94.1　样式 .tool-work-surface .projection-visual:empty
95.1　样式 body.reduce-motion .tool-work-surface .projection-glyph
```

## projection.mjs

`核心/OS/Tool/presentation/projection.mjs`

产品与共享层 · 原清单未列入 · 直接引用 brief-projection.mjs、work-surface.mjs

```text
44.38　创建或交互 doc.createElement　tag
44.68　动态状态 n.className　cls
45.13　界面构造 make　make('div','tool-projection')
45.49　界面构造 make　make('div','projection-media')
45.80　动态状态 root.dataset.view　kind
47.20　界面构造 make　make('div','projection-program')
47.53　创建或交互 programBody.setAttribute　'aria-live'
48.54　界面构造 make　make('section','projection-card')
48.88　动态状态 n.dataset.digestKey　key
48.121　界面构造 make　make('strong','',label)
48.188　界面构造 make　make('span','',value)
48.230　界面构造 make　make('p','',detail)
49.38　界面构造 make　make('div','projection-list')
51.130　界面构造 make　make('div','projection-content')
52.32　界面构造 make　make('p','projection-note',text)
69.12　界面构造 make　make('section','projection-capability')
69.52　动态状态 n.dataset.action　action
69.85　界面构造 make　make('span','projection-symbol',action==='open'?'＋':action==='close'?'−':'◇')
69.163　界面构造 make　make('strong','',ownValue(toolNames,name)||name||'Toolbox')
69.223　界面构造 make　make('span','',action==='open'?'开启能力':action==='close'?'关闭能力':'能力目录')
73.16　界面构造 make　make('h3','projection-question',q.question||input.question||item.title||'等待你的决定')
76.30　界面构造 make　make('button','projection-decision','在输入框回答')
76.92　动态状态 b.onclick　()=>onDecision(item.decision.key)
79.283　创建或交互 n.classList.add　'projection-file'
85.25　界面构造 make　make('h3','projection-report-title',title)
86.54　界面构造 make　make('div','projection-report-text',content)
90.38　界面构造 make　make('ol','projection-flow')
90.166　界面构造 make　make('li')
90.177　动态状态 n.dataset.digestKey　row.id||'step'+i
90.214　动态状态 n.dataset.state　row.state||row.status||'pending'
90.272　界面构造 make　make('i','projection-flow-dot')
90.304　界面构造 make　make('strong','',row.title||row.step||row.text||row.description||row.id||String(i+1))
90.390　界面构造 make　make('span','',projectionState(row.state||row.status||'pending'))
90.479　界面构造 make　make('p','',row.error)
94.265　动态状态 n.dataset.state　row.state||''
99.47　界面构造 make　make('progress')
99.122　创建或交互 progress.setAttribute　'aria-label'
104.58　界面构造 make　make('p','projection-error',typeof error==='string'?error:error.message||'操作未完成')
112.29　创建或交互 root.querySelector　'.projection-content'
128.72　创建或交互 media.replaceChildren
129.43　界面构造 make　make('div','projection-image')
129.81　界面构造 make　make('p','projection-note','正在读取影像…')
134.15　界面构造 make　make('img')
135.5　创建或交互 img.addEventListener　'load'
135.38　动态状态 img.dataset.orientation　img.naturalHeight>img.naturalWidth?'portrait':'landscape'
136.115　创建或交互 tile.replaceChildren　img
137.57　创建或交互 tile.replaceChildren　make('p','projection-error',error.message)
137.78　界面构造 make　make('p','projection-error',error.message)
147.26　创建或交互 programBody.replaceChildren　make('p','projection-note',kind==='browser'?'等待当前网页画面…':'等待联系人回执…')
147.54　界面构造 make　make('p','projection-note',kind==='browser'?'等待当前网页画面…':'等待联系人回执…')
148.18　界面构造 make　make('div','projection-program-content')
150.15　界面构造 make　make('div','projection-browser-bar')
150.63　界面构造 make　make('span','',frame.profile==='default'?'默认身份':frame.profile||'浏览器')
150.133　界面构造 make　make('span','',frame.control==='human'?'由你操作':(item.name||'Agent')+' 操作')
151.100　界面构造 make　make('img','projection-browser-image')
151.226　动态状态 content.dataset.identity　frame.identity||''
153.300　创建或交互 n.classList.add　'projection-contact'
153.399　界面构造 make　make('small','',row.sessions.map(s=>projectionState(s?.state)).join(' · '))
155.122　创建或交互 programBody.replaceChildren　content
156.15　创建或交互 root.querySelector　'.projection-content'
156.65　动态状态 note.hidden　true
157.84　创建或交互 programBody.replaceChildren　make('p','projection-error',e.message)
157.112　界面构造 make　make('p','projection-error',e.message)
161.212　创建或交互 programBody.replaceChildren
161.254　创建或交互 media.replaceChildren
161.457　创建或交互 programBody.replaceChildren
161.487　创建或交互 media.replaceChildren
```

## receipt-reader.css

`核心/OS/Tool/presentation/receipt-reader.css`

产品与共享层 · 原清单未列入 · 直接引用 folded-overlay.html、desktop.css

```text
11.1　样式 body .hx-receipt-body
12.1　样式 body .hx-receipt-body small
13.1　样式 body .hx-io
14.1　样式 body .hx-more
15.1　样式 body .hx-pages
16.1　样式 body .hx-receipt
17.1　样式 body .hx-receipt-body
18.1　样式 body .hx-pages
19.1　样式 body .hx-receipt-body .hx-state
20.1　样式 body .hx-receipt > summary:focus-visible
21.1　样式 body :is(.hx,.hx-receipt) :is(.hx-retry,.hx-page)
22.1　样式 body :is(.hx,.hx-receipt) :is(.hx-retry,.hx-page):hover:not(:disabled)
23.1　样式 body :is(.hx,.hx-receipt) .hx-page:disabled
24.1　样式 body .hx-receipt .hx-page:focus-visible
```

## receipt-reader.mjs

`核心/OS/Tool/presentation/receipt-reader.mjs`

产品与共享层 · 原清单未列入 · 直接引用 agent-dock.mjs、brief-projection.mjs、history.mjs、operation-terminal.mjs、tool-digest.mjs

```text
28.87　动态状态 this.onChange　onChange
64.41　创建或交互 doc.createElement　tag
64.71　动态状态 node.className　cls
65.16　界面构造 make　make('details','hx-receipt')
65.62　界面构造 make　make('summary','hx-more','阅读完整记录')
65.102　界面构造 make　make('div','hx-receipt-body')
65.132　动态状态 body.tabIndex　0
66.15　界面构造 make　make('p','hx-state')
66.44　界面构造 make　make('div')
66.67　界面构造 make　make('nav','hx-pages')
67.13　界面构造 make　make('button','hx-page','上一段')
67.49　界面构造 make　make('button','hx-page','下一段')
67.86　界面构造 make　make('button','hx-page','重新读取')
67.125　界面构造 make　make('button','hx-page','读取最新回执')
71.153　动态状态 status.hidden　!status.textContent
76.54　界面构造 make　make('pre','hx-io',result.input)
76.94　界面构造 make　make('pre','hx-io',result.output)
76.128　创建或交互 content.replaceChildren　make('small','',result.compaction?'压缩前的原文':'输入')
76.152　界面构造 make　make('small','',result.compaction?'压缩前的原文':'输入')
76.207　界面构造 make　make('small','',result.compaction?'压缩后的内容与状态':'输出')
77.21　界面构造 make　make('div','chat-text')
77.124　创建或交互 content.replaceChildren　text
81.3　动态状态 back.disabled　pages.busy||!pages.canBack
81.44　动态状态 next.disabled　pages.busy||!pages.canNext||pages.changed
81.100　动态状态 navigation.hidden　!pages.canBack&&!pages.canNext
82.3　动态状态 retry.hidden　!pages.error||pages.changed
82.44　动态状态 retry.disabled　pages.busy
82.70　动态状态 reload.hidden　!pages.pending&&!pages.changed
82.115　动态状态 reload.disabled　pages.busy
84.3　创建或交互 element.setAttribute　'aria-busy'
89.2　动态状态 back.onclick　()=>void request('back')
89.40　动态状态 next.onclick　()=>void request('next')
89.78　动态状态 retry.onclick　()=>void request('retry')
89.118　动态状态 reload.onclick　()=>void request('reload')
90.2　动态状态 element.ontoggle　()=>{pages.setVisible(hostVisible&&element.open);if(hostVisible&&element.open&&!pages.current)void pages.load();}
92.198　动态状态 element.ontoggle　null
92.265　动态状态 button.onclick　null
```

## retained-dom.mjs

`核心/OS/Tool/presentation/retained-dom.mjs`

产品与共享层 · 原清单未列入 · 直接引用 chat-tool-stream.mjs、tool-digest.mjs、projection.mjs

```text
32.141　创建或交互 target.setAttribute　key
34.3　动态状态 target.className　source.className
40.25　动态状态 target.disabled　source.disabled
41.23　动态状态 target.hidden　source.hidden
```

## value.mjs

`核心/OS/Tool/presentation/value.mjs`

产品与共享层 · 原清单未列入 · 直接引用 desktop.mjs、desktop.mjs

```text
16.38　创建或交互 doc.createElement　tag
16.68　动态状态 n.className　cls
19.17　界面构造 make　make('p','digest-note','此处显示部分内容；完整内容见原始回执。')
20.21　界面构造 make　make('pre','digest-text',display(value))
22.14　界面构造 make　make('div','tool-values')
23.30　界面构造 make　make('p','digest-error',display(value.error))
26.53　界面构造 make　make('p','digest-note','本次没有输出。')
30.38　界面构造 make　make('div','package-tool-table-wrap')
34.16　界面构造 make　make('table','package-tool-table')
34.56　界面构造 make　make('thead')
34.73　界面构造 make　make('tr')
34.89　界面构造 make　make('tbody')
35.34　界面构造 make　make('th','',c.label||c.key)
36.36　界面构造 make　make('tr')
36.77　界面构造 make　make('td','',object(row)&&Object.hasOwn(row,c.key)?display(row[c.key]):'')
37.20　界面构造 make　make('ul','tool-values')
37.75　界面构造 make　make('li')
39.32　界面构造 make　make('p','digest-note','没有结果。')
43.14　界面构造 make　make('dl','digest-facts package-tool-cards')
45.14　界面构造 make　make('div')
45.31　界面构造 make　make('dt','',labels&&Object.hasOwn(labels,key)?labels[key]:key)
45.103　界面构造 make　make('dd')
46.38　界面构造 make　make('details','digest-section')
46.86　界面构造 make　make('summary','','查看目录')
51.9　界面构造 make　make('pre','digest-text',display(value))
```

## desktop.css

`核心/OS/Tool/workbox/presentation/desktop.css`

产品与共享层 · 原清单未列入

```text
11.1　样式 .workbox-digest
12.1　样式 .workbox-digest ol
13.1　样式 .workbox-digest li
14.1　样式 .workbox-digest pre
15.1　样式 .workbox-digest .digest-error
16.1　样式 .workbox-digest summary
17.1　样式 .workflow-form,.workflow-field
18.1　样式 .workflow-form
19.1　样式 .workflow-list
20.1　样式 .workflow-create > summary
21.1　样式 .workflow-create[open] > summary
22.1　样式 .workflow-pager
23.1　样式 .workflow-dialog
24.1　样式 .workflow-dialog .workflow-panel
25.1　样式 .workflow-content
26.1　样式 .workflow-panel > h2,.workflow-panel > button,.workflow-panel > footer
```

## desktop.mjs

`核心/OS/Tool/workbox/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 desktop.mjs

```text
20.38　创建或交互 doc.createElement　tag
20.68　动态状态 n.className　cls
22.13　界面构造 make　make('div','tool-digest package-tool-digest workbox-digest')
22.74　动态状态 root.dataset.state　i.state
22.101　动态状态 root.dataset.package　receipt.package
22.138　动态状态 root.dataset.view　'workflow'
22.167　动态状态 root.dataset.workflow　i.id
24.23　界面构造 make　make('p','digest-lead',i.title||receipt.description||'工作流')
24.83　界面构造 make　make('p','digest-note',labelOf(i.state))
25.49　界面构造 make　make('p','digest-error',receipt.error?.message||i.error)
26.52　界面构造 make　make('p','digest-note','此处为部分预览；完整内容保留在原始回执。')
34.24　界面构造 make　make('p','digest-note','图片用量：输入 '+inputTokens+' · 输出 '+outputTokens+(unknown?' · '+unknown+' 次未报告':''))
36.13　界面构造 make　make('ol','digest-sections')
39.14　界面构造 make　make('li','digest-section')
40.3　动态状态 item.dataset.step　step.id
40.29　动态状态 item.dataset.state　step.state
41.15　界面构造 make　make('p','digest-label',(definition?.title||step.id)+' · '+labelOf(step.state))
42.29　界面构造 make　make('p','digest-error',step.error)
43.59　界面构造 make　make('details')
43.83　界面构造 make　make('summary','','查看步骤结果')
43.111　动态状态 details.dataset.detail　'step/'+step.id
43.303　界面构造 make　make('p','digest-note','回执：'+step.receipt)
47.117　界面构造 make　make('details','digest-section')
47.150　动态状态 outputs.dataset.detail　'outputs'
47.216　界面构造 make　make('summary','','产物')
48.12　界面构造 make　make('details','digest-section')
48.45　动态状态 raw.dataset.detail　'record'
48.84　界面构造 make　make('summary','','预览记录')
48.110　界面构造 make　make('pre','digest-text',show(receipt))
```
