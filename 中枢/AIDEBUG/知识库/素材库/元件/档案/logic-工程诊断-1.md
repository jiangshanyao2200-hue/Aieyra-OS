# 功能 · 工程诊断

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## appearance-review.cjs

`核心/OS/AIDEBUG/appearance-review.cjs`

工程工具 · 符号清单

```text
190.107　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
212.33　消息链路 slider.dispatchEvent　new Event('input',{bubbles:true})
232.32　消息链路 slider.dispatchEvent　new Event('input',{bubbles:true})
273.62　消息链路 node.dispatchEvent　new Event('input',{bubbles:true})
322.99　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
355.11　消息链路 slider.dispatchEvent　new KeyboardEvent('keydown',{key:'Home',bubbles:true})
357.11　消息链路 slider.dispatchEvent　new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})
360.30　消息链路 slider.dispatchEvent　new Event('input',{bubbles:true})
373.9　消息链路 select.dispatchEvent　new Event('change',{bubbles:true})
387.22　消息链路 shadow.dispatchEvent　new Event('input',{bubbles:true})
404.104　消息链路 input.dispatchEvent　new Event('input')
442.17　公共接口 run
```

## chat-layout-scoped.cjs

`核心/OS/AIDEBUG/chat-layout-scoped.cjs`

工程工具 · 符号清单

```text
152.17　公共接口 run
```

## contact-new-session.cjs

`核心/OS/AIDEBUG/contact-new-session.cjs`

工程工具 · 符号清单

```text
240.17　公共接口 run
252.3　消息链路 ipcMain.handle　channel
```

## desktop-wire.cjs

`核心/OS/AIDEBUG/desktop-wire.cjs`

工程工具 · 符号清单 · 直接引用 browser-hints.cjs、browser-portrait.cjs、capacity.cjs、choose-session-model.cjs、environment.cjs 等 65 处

```text
164.7　消息链路 text.dispatchEvent　new Event('input', {bubbles:true})
205.7　消息链路 field.dispatchEvent　new Event('input',{bubbles:true})
293.79　消息链路 field.dispatchEvent　new Event('input')
347.20　公共接口 run
347.25　公共接口 configureModel
347.41　公共接口 evaluate
347.51　公共接口 waitFor
347.60　公共接口 bounded
347.69　公共接口 receivedTail
```

## home-inbox-reading.cjs

`核心/OS/AIDEBUG/home-inbox-reading.cjs`

工程工具 · 符号清单 · 直接引用 home-inbox.cjs

```text
18.1　公共接口 module.exports
62.1　公共接口 module.exports.measureReading
```

## home-inbox.cjs

`核心/OS/AIDEBUG/home-inbox.cjs`

工程工具 · 符号清单

```text
161.31　消息链路 document.querySelector('.sd-picker [role=menuitem]').dispatchEvent　new KeyboardEvent('keydown',{key:'Escape',bubbles:true})
195.7　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
298.19　公共接口 run
```

## settings-background.cjs

`核心/OS/AIDEBUG/settings-background.cjs`

工程工具 · 符号清单

```text
78.38　消息链路 number.dispatchEvent　new Event('change',{bubbles:true})
80.36　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
103.40　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
151.19　公共接口 run
```

## settings-clearance.cjs

`核心/OS/AIDEBUG/settings-clearance.cjs`

工程工具 · 符号清单 · 直接引用 appearance-review.cjs、run.cjs

```text
7.1　公共接口 module.exports
106.27　消息链路 slider.dispatchEvent　new Event('input',{bubbles:true})
118.23　消息链路 slider.dispatchEvent　new Event('input',{bubbles:true})
```

## account.cjs

`核心/OS/AIDEBUG/settings-controls/account.cjs`

工程工具 · 符号清单

```text
7.1　公共接口 module.exports
```

## actions.cjs

`核心/OS/AIDEBUG/settings-controls/actions.cjs`

工程工具 · 符号清单

```text
3.1　公共接口 module.exports
5.95　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
```

## appearance.cjs

`核心/OS/AIDEBUG/settings-controls/appearance.cjs`

工程工具 · 符号清单

```text
4.1　公共接口 module.exports
14.54　消息链路 n.dispatchEvent　new Event(event,{bubbles:true})
24.35　消息链路 precise.dispatchEvent　new Event('change',{bubbles:true})
```

## artifact-preview.cjs

`核心/OS/AIDEBUG/settings-controls/artifact-preview.cjs`

工程工具 · 符号清单 · 直接引用 run.cjs

```text
7.1　公共接口 module.exports
```

## branches.cjs

`核心/OS/AIDEBUG/settings-controls/branches.cjs`

工程工具 · 符号清单

```text
4.1　公共接口 module.exports
8.96　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
14.24　消息链路 number.dispatchEvent　new Event('change',{bubbles:true})
```

## browser-link.cjs

`核心/OS/AIDEBUG/settings-controls/browser-link.cjs`

工程工具 · 符号清单 · 直接引用 run.cjs

```text
53.1　公共接口 module.exports
```

## browser-multiview.cjs

`核心/OS/AIDEBUG/settings-controls/browser-multiview.cjs`

工程工具 · 符号清单

```text
13.1　公共接口 module.exports
```

## browser-server-action.cjs

`核心/OS/AIDEBUG/settings-controls/browser-server-action.cjs`

工程工具 · 符号清单

```text
7.1　公共接口 module.exports
```

## catalog-fixture.cjs

`核心/OS/AIDEBUG/settings-controls/catalog-fixture.cjs`

工程工具 · 符号清单 · 直接引用 terminal-server.cjs

```text
1.1　模块 catalog-fixture.cjs
```

## center-bell.cjs

`核心/OS/AIDEBUG/settings-controls/center-bell.cjs`

工程工具 · 符号清单

```text
23.1　公共接口 module.exports
```

## center-browser-recovery.cjs

`核心/OS/AIDEBUG/settings-controls/center-browser-recovery.cjs`

工程工具 · 符号清单

```text
7.1　公共接口 module.exports
87.52　消息链路 window.aieyraApp.invoke　{action:'health'}
```

## coding-portrait.cjs

`核心/OS/AIDEBUG/settings-controls/coding-portrait.cjs`

工程工具 · 符号清单 · 直接引用 coding-team.cjs

```text
7.1　公共接口 module.exports
27.68　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
```

## coding-team.cjs

`核心/OS/AIDEBUG/settings-controls/coding-team.cjs`

工程工具 · 符号清单

```text
24.1　公共接口 module.exports
117.23　消息链路 window.aieyraApp.invoke　{action:'terminal'}
132.82　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
```

## computer-check.cjs

`核心/OS/AIDEBUG/settings-controls/computer-check.cjs`

工程工具 · 符号清单

```text
1.1　模块 computer-check.cjs
```

## computer_audit.py

`核心/OS/AIDEBUG/settings-controls/computer_audit.py`

工程工具 · 符号清单

```text
41.1　实现 make_guard　(scratch):
68.1　实现 private_environment　(go, scratch):
88.1　实现 isolated_build　():
104.1　实现 real_bridge　(folder, go):
146.1　实现 main　():
```

## computer_window.py

`核心/OS/AIDEBUG/settings-controls/computer_window.py`

工程工具 · 符号清单

```text
27.1　实现 exercise　(name, folder):
42.1　实现 receive　(hwnd, message, wp, lp):
58.1　实现 child　(kind, label, n, y, style=0):
110.1　实现 main　():
```

## contact-action.cjs

`核心/OS/AIDEBUG/settings-controls/contact-action.cjs`

工程工具 · 符号清单

```text
10.1　公共接口 module.exports
```

## desktop-review.cjs

`核心/OS/AIDEBUG/settings-controls/desktop-review.cjs`

工程工具 · 符号清单 · 直接引用 run.cjs

```text
8.1　公共接口 module.exports
49.28　消息链路 document.getElementById('account-status').dispatchEvent　new PointerEvent('pointerenter',{pointerType:'mouse'})
72.41　消息链路 document.dispatchEvent　new KeyboardEvent('keydown',{key:'Escape',bubbles:true})
78.29　消息链路 document.getElementById(id).dispatchEvent　new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'})
101.43　消息链路 [...document.querySelectorAll('[role=menuitemradio]')].at(-1).dispatchEvent　new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'})
110.43　消息链路 document.dispatchEvent　new KeyboardEvent('keydown',{key:'Escape',bubbles:true})
134.41　消息链路 document.dispatchEvent　new KeyboardEvent('keydown',{key:'Escape',bubbles:true})
168.3　消息链路 node.dispatchEvent　new MouseEvent('dblclick',{bubbles:true,detail:2})
244.93　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
```

## detached-programs.cjs

`核心/OS/AIDEBUG/settings-controls/detached-programs.cjs`

工程工具 · 符号清单 · 直接引用 run.cjs

```text
8.1　公共接口 module.exports
137.44　消息链路 input.dispatchEvent　new InputEvent('input',{bubbles:true})
```

## drawer-context.cjs

`核心/OS/AIDEBUG/settings-controls/drawer-context.cjs`

工程工具 · 符号清单

```text
29.1　公共接口 module.exports
43.82　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
```

## edition_smoke.py

`核心/OS/AIDEBUG/settings-controls/edition_smoke.py`

工程工具 · 符号清单

```text
26.1　实现 digest　(path):
31.1　实现 launch　(exe, env, folder, index, visit=None):
99.1　实现 smoke　(edition, out):
```

## gallery-pages.cjs

`核心/OS/AIDEBUG/settings-controls/gallery-pages.cjs`

工程工具 · 符号清单 · 直接引用 run.cjs

```text
55.1　公共接口 module.exports
```

## gallery.cjs

`核心/OS/AIDEBUG/settings-controls/gallery.cjs`

工程工具 · 符号清单

```text
6.1　公共接口 module.exports
12.88　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
```

## gateway-work.cjs

`核心/OS/AIDEBUG/settings-controls/gateway-work.cjs`

工程工具 · 符号清单 · 直接引用 run.cjs

```text
66.109　消息链路 field.dispatchEvent　new Event('input',{bubbles:true})
171.36　消息链路 window.aieyraApp.invoke　{action:'terminal'}
196.1　公共接口 module.exports
```

## gpu_intervals.py

`核心/OS/AIDEBUG/settings-controls/gpu_intervals.py`

工程工具 · 符号清单

```text
6.1　实现 EngineIntervals　:
9.1　实现 __init__　(self, counters=None, clock=time.monotonic_ns):
15.1　实现 __enter__　(self):
18.1　实现 __exit__　(self, *_):
21.1　实现 close　(self):
26.1　实现 sample　(self, pid, birth):
```

## keyboard.cjs

`核心/OS/AIDEBUG/settings-controls/keyboard.cjs`

工程工具 · 符号清单

```text
4.1　公共接口 module.exports
```

## launch.py

`核心/OS/AIDEBUG/settings-controls/launch.py`

工程工具 · 符号清单

```text
23.1　实现 start_replay　(command, env, cwd, info, scratch, isolated):
40.1　实现 main　():
```

## media.cjs

`核心/OS/AIDEBUG/settings-controls/media.cjs`

工程工具 · 符号清单

```text
6.1　公共接口 module.exports
54.5　消息链路 canvas.dispatchEvent　wheel
54.33　消息链路 canvas.dispatchEvent　key
```

## model-editor.cjs

`核心/OS/AIDEBUG/settings-controls/model-editor.cjs`

工程工具 · 符号清单

```text
43.1　公共接口 module.exports
50.145　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
```

## model-parameters.cjs

`核心/OS/AIDEBUG/settings-controls/model-parameters.cjs`

工程工具 · 符号清单 · 直接引用 models.cjs

```text
4.1　公共接口 module.exports
53.88　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
53.139　消息链路 n.dispatchEvent　new Event('change',{bubbles:true})
65.17　消息链路 document.querySelector(s).dispatchEvent　new KeyboardEvent('keydown',{key:'Home',bubbles:true})
68.17　消息链路 document.querySelector(s).dispatchEvent　new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})
```

## models.cjs

`核心/OS/AIDEBUG/settings-controls/models.cjs`

工程工具 · 符号清单

```text
5.1　公共接口 module.exports
20.82　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
27.87　消息链路 n.dispatchEvent　new Event('change',{bubbles:true})
47.190　消息链路 n.dispatchEvent　new Event('change',{bubbles:true})
```

## navi-lab-page.cjs

`核心/OS/AIDEBUG/settings-controls/navi-lab-page.cjs`

工程工具 · 符号清单 · 直接引用 navi-workbench.cjs

```text
57.17　公共接口 html
```

## navi-page.cjs

`核心/OS/AIDEBUG/settings-controls/navi-page.cjs`

工程工具 · 符号清单 · 直接引用 navi-plugins.cjs

```text
38.17　公共接口 fixture
38.25　公共接口 program
```

## navi-plugins.cjs

`核心/OS/AIDEBUG/settings-controls/navi-plugins.cjs`

工程工具 · 符号清单 · 直接引用 program-bars.cjs

```text
7.1　公共接口 module.exports
```

## navi-workbench.cjs

`核心/OS/AIDEBUG/settings-controls/navi-workbench.cjs`

工程工具 · 符号清单 · 直接引用 program-bars.cjs

```text
9.1　公共接口 module.exports
```

## options.cjs

`核心/OS/AIDEBUG/settings-controls/options.cjs`

工程工具 · 符号清单

```text
5.1　公共接口 module.exports
```

## program-bars.cjs

`核心/OS/AIDEBUG/settings-controls/program-bars.cjs`

工程工具 · 符号清单

```text
62.1　公共接口 module.exports
```

## program-launchers.cjs

`核心/OS/AIDEBUG/settings-controls/program-launchers.cjs`

工程工具 · 符号清单

```text
12.1　公共接口 module.exports
```

## program-switch.cjs

`核心/OS/AIDEBUG/settings-controls/program-switch.cjs`

工程工具 · 符号清单

```text
95.1　公共接口 module.exports
```

## project-navigation.cjs

`核心/OS/AIDEBUG/settings-controls/project-navigation.cjs`

工程工具 · 符号清单 · 直接引用 run.cjs

```text
8.1　公共接口 module.exports
145.92　消息链路 api.invoke　{action:'status'}
145.129　消息链路 api.invoke　{action:'canvas_read',project_key:binding.project_key}
```

## review.py

`核心/OS/AIDEBUG/settings-controls/review.py`

工程工具 · 符号清单

```text
11.1　实现 tested　(panel, item, results):
50.1　实现 main　():
```

## routing-states.cjs

`核心/OS/AIDEBUG/settings-controls/routing-states.cjs`

工程工具 · 符号清单 · 直接引用 models.cjs

```text
7.1　公共接口 module.exports
```

## run.cjs

`核心/OS/AIDEBUG/settings-controls/run.cjs`

工程工具 · 符号清单 · 直接引用 main.cjs

```text
184.17　公共接口 run
```

## sera.cjs

`核心/OS/AIDEBUG/settings-controls/sera.cjs`

工程工具 · 符号清单

```text
7.1　公共接口 module.exports
```

## snow.cjs

`核心/OS/AIDEBUG/settings-controls/snow.cjs`

工程工具 · 符号清单

```text
5.1　公共接口 module.exports
20.106　消息链路 el.dispatchEvent　new Event('input')
```

## titlebar-hit.py

`核心/OS/AIDEBUG/settings-controls/titlebar-hit.py`

工程工具 · 符号清单

```text
13.1　实现 measure　(hwnd, points):
```

## topbar-material.cjs

`核心/OS/AIDEBUG/settings-controls/topbar-material.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs、desktop-review.cjs、drawer-context.cjs

```text
101.17　公共接口 checkMaterial
101.31　公共接口 checkTextBackdrop
```

## ui_console.py

`核心/OS/AIDEBUG/settings-controls/ui_console.py`

工程工具 · 符号清单

```text
22.1　实现 windows　(desktop, job):
54.1　实现 window_at　(rows, x, y, *, input_only=True):
61.1　实现 native　(q, desktop, job, folder, seq, capture_scope=None):
65.1　实现 matches　(r):
200.1　实现 gpu_sample　(request, job, engines):
236.1　实现 progress_deadline　(start, now, stall_limit, command, mode, completed_id=None):
249.1　实现 operate　(box, output, proc, desktop, job, steps, capture_scope):
252.1　实现 read　(file, timeout, replay=None, command=None):
324.1　实现 inputs　():
329.1　实现 lines　():
```

## window-resize.cjs

`核心/OS/AIDEBUG/settings-controls/window-resize.cjs`

工程工具 · 符号清单

```text
78.1　公共接口 module.exports
```

## workspace-canvas.cjs

`核心/OS/AIDEBUG/settings-controls/workspace-canvas.cjs`

工程工具 · 符号清单

```text
9.1　公共接口 module.exports
```

## workspace-mentions.cjs

`核心/OS/AIDEBUG/settings-controls/workspace-mentions.cjs`

工程工具 · 符号清单

```text
11.1　公共接口 module.exports
53.184　消息链路 input.dispatchEvent　new InputEvent('input',{bubbles:true,…)
```

## workspace-wires.cjs

`核心/OS/AIDEBUG/settings-controls/workspace-wires.cjs`

工程工具 · 符号清单 · 直接引用 run.cjs

```text
8.1　公共接口 module.exports
```

## workspace_boot.py

`核心/OS/AIDEBUG/settings-controls/workspace_boot.py`

工程工具 · 符号清单

```text
29.1　实现 visit　(row, desk, job, control, folder, index, *, expand=False):
34.1　实现 click　(x, y):
39.1　实现 capture　(seq):
89.1　实现 run　(exe, output, baseline):
104.1　实现 identity　():
113.1　实现 canvas　():
117.1　实现 read_scene　():
120.1　实现 check_scene　(expected, label):
131.1　实现 seed　(project, action):
137.1　实现 open_canvas　(*args):
```

## settings-form-alignment.cjs

`核心/OS/AIDEBUG/settings-form-alignment.cjs`

工程工具 · 符号清单 · 直接引用 appearance-review.cjs

```text
7.1　公共接口 module.exports
23.6　消息链路 node.dispatchEvent　new Event('change',{bubbles:true})
50.79　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
70.27　消息链路 name.dispatchEvent　new Event('input',{bubbles:true})
92.22　消息链路 slider.dispatchEvent　new Event('input',{bubbles:true})
```

## contacts-layout.cjs

`核心/OS/AIDEBUG/ui-probe/contacts-layout.cjs`

工程工具 · 符号清单 · 直接引用 run.cjs

```text
38.1　公共接口 module.exports
66.60　消息链路 n.dispatchEvent　new Event('input',{bubbles:true})
```

## dom.cjs

`核心/OS/AIDEBUG/ui-probe/dom.cjs`

工程工具 · 符号清单 · 直接引用 session.cjs

```text
4.1　公共接口 module.exports
```

## home-cold.cjs

`核心/OS/AIDEBUG/ui-probe/home-cold.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
6.1　公共接口 module.exports
125.1　公共接口 module.exports.recovery
```

## link-archive-test.py

`核心/OS/AIDEBUG/ui-probe/link-archive-test.py`

工程工具 · 符号清单

```text
14.1　实现 ArchiveTest　(unittest.TestCase):
15.1　实现 test_lino_progress　(self):
27.1　实现 setUp　(self):
31.1　实现 store　(name):
33.1　实现 db　():
65.1　实现 test_minimal_replay　(self):
82.1　实现 test_archive_releases_only_retired_binding_and_recovers_old_archives　(self):
85.1　实现 check　(version, native=""):
109.1　实现 test_claim_and_revision　(self):
120.1　实现 test_protection　(self):
```

## link-board-test.py

`核心/OS/AIDEBUG/ui-probe/link-board-test.py`

工程工具 · 符号清单

```text
29.1　实现 CodexPresenceTest　(unittest.TestCase):
30.1　实现 setUp　(self):
40.1　实现 status　(self, now, state="stale", **fields):
46.1　实现 test_failed_native_observation_is_not_a_work_event　(self):
61.1　实现 test_no_carryover_after_switch_disconnect_or_checkpoint　(self):
75.1　实现 test_unknown_heartbeat_does_not_extend_or_remove_the_paired_report　(self):
82.1　实现 row　():
96.1　实现 test_codex_activity_only_refreshes_its_current_live_worker　(self):
114.1　实现 ReferenceHelpTest　(unittest.TestCase):
115.1　实现 test_reference_help_matches_the_action　(self):
128.1　实现 BoardTest　(unittest.TestCase):
129.1　实现 setUp　(self):
139.1　实现 call　(self, actor, action, rid=None, **kwargs):
144.1　实现 rejected　(self, code, *args, **kw):
149.1　实现 test_followup_stays_with_open_issue　(self):
161.1　实现 test_parallel　(self):
163.1　实现 begin　(station):
176.1　实现 test_tasks　(self):
188.1　实现 test_sync　(self):
209.1　实现 test_native_without_adapter　(self):
213.1　实现 test_reports　(self):
225.1　实现 test_observe　(self):
244.1　实现 test_state　(self):
257.1　实现 test_attention_and_classification　(self):
276.1　实现 test_renew_only_same_expired_binding　(self):
310.1　实现 test_finished_turn_is_not_unreachable　(self):
319.1　实现 test_handoff_scope_and_local_changes　(self):
352.1　实现 test_target_receipts_and_completion　(self):
354.1　实现 store　():
372.1　实现 snapshot　(actor):
436.1　实现 test_seat_retries_only_a_single_unconfirmed_read　(self):
454.1　实现 test_window_receipt_and_fallback　(self):
456.1　实现 db　():
472.1　实现 invoke　(module,op,packet):
480.1　实现 send　(key,priority="urgent"):
511.1　实现 recheck　(request):
531.1　实现 timeout　(module,op,packet):
```

## link-board-window.cjs

`核心/OS/AIDEBUG/ui-probe/link-board-window.cjs`

工程工具 · 符号清单

```text
48.30　消息链路 picker.dispatchEvent　new Event('change')
58.23　消息链路 picker.dispatchEvent　new Event('change')
```

## link-fixture.py

`核心/OS/AIDEBUG/ui-probe/link-fixture.py`

工程工具 · 符号清单

```text
25.1　实现 read　(route):
41.1　实现 post　(route, **body):
46.1　实现 manage　(action, **payload):
50.1　实现 Peer　:
52.1　实现 __init__　(self, label, project, name, host="generic"):
65.1　实现 post　(self, route, **body):
68.1　实现 receive　(self, delivery):
100.1　实现 probe_detail　(client, args, message_id, deadline, reviews):
205.1　实现 replay_lead　():
282.1　实现 assign　(scope):
396.1　实现 office_cli　(peer,*opts,raw=None):
486.1　实现 dispatch　(title, brief):
525.1　实现 archive　(peer, project, relative, title, content, collection=None):
```

## link-join.test.py

`核心/OS/AIDEBUG/ui-probe/link-join.test.py`

工程工具 · 符号清单

```text
21.1　实现 LinkJoin　(unittest.TestCase):
22.1　实现 test_project_attention_uses_own_station　(self):
32.1　实现 setUp　(self):
47.1　实现 open_office　(self, project=None, *, os_only=True):
50.1　实现 registered　(self, office):
53.1　实现 test_rename_preserves_office_and_registers_once　(self):
65.1　实现 test_missing_registry_with_old_settings　(self):
69.1　实现 test_custom_registration_and_other_installations_are_untouched　(self):
79.1　实现 test_custom_project_name_is_preserved　(self):
83.1　实现 test_owner_revision_is_not_reinterpreted_as_a_default　(self):
89.1　实现 test_old_station_follows_only_the_registered_installation_without_rewriting　(self):
97.1　实现 register　(root):
107.1　实现 test_desktop_codex_uses_current_home_and_respects_explicit_selection　(self):
122.1　实现 test_rejoin_checks_existing_duty_without_writing_the_assignment_again　(self):
137.1　实现 join　():
```

## link-peer.py

`核心/OS/AIDEBUG/ui-probe/link-peer.py`

工程工具 · 符号清单

```text
19.1　实现 require　(ok, code):
24.1　实现 local　(path):
29.1　实现 read_json　(path):
33.1　实现 session　(scratch):
66.1　实现 Peer　:
67.1　实现 __init__　(self, scratch, peer, join=False):
91.1　实现 identity　(self, peer):
94.1　实现 call　(self, route, **payload):
97.1　实现 observe　(self):
121.1　实现 packet　(self, key, source):
128.1　实现 join　(self):
143.1　实现 follow　(self, key, step, proof=None):
150.1　实现 send　(self, args):
162.1　实现 inbox　(self, key, wait=0, acknowledge=False):
195.1　实现 run　(self, args):
212.1　实现 main　():
```

## link-peer.test.py

`核心/OS/AIDEBUG/ui-probe/link-peer.test.py`

工程工具 · 符号清单

```text
15.1　实现 DesktopScope　(unittest.TestCase):
16.1　实现 setUp　(self):
34.1　实现 write　(self, **changes):
38.1　实现 test_only_the_named_desktop_office　(self):
51.1　实现 test_foreign_paths_origins_and_stale_instances_fail_before_discovery　(self):
67.1　实现 test_wrong_credential_location_rejected_before_opening_station　(self):
81.1　实现 PeerProtocol　(unittest.TestCase):
82.1　实现 setUp　(self):
103.1　实现 test_observation_only_exposes_bound_participants　(self):
112.1　实现 test_foreign_or_unread_mail_cannot_be_acknowledged　(self):
121.1　实现 test_a_fixed_duty_cannot_be_a_peer　(self):
126.1　实现 test_read_and_ack_are_distinct_and_receipt_is_not_exported　(self):
138.1　实现 test_self_test_will_not_sign_another_message　(self):
146.1　实现 test_rejoin_does_not_repeat_a_receipt　(self):
152.1　实现 test_wait_reopens_only_its_own_expired_transport　(self):
162.1　实现 test_send_and_follow_reference_the_same_delivery　(self):
```

## link-plans-test.py

`核心/OS/AIDEBUG/ui-probe/link-plans-test.py`

工程工具 · 符号清单

```text
16.1　实现 Plans　(unittest.TestCase):
17.1　实现 setUp　(self):
29.1　实现 call　(self, op, actor="lead", **params):
32.1　实现 save　(self, actor="lead", **params):
35.1　实现 test_offline_read_confirm_and_revision　(self):
66.1　实现 test_team_check_counts_current_revision_across_pages_and_offline_members　(self):
90.1　实现 test_check_handles_empty_board_wildcards_owners_and_released_claims　(self):
109.1　实现 test_public_followups_are_independent_of_plan_reads　(self):
123.1　实现 test_busy_replay_and_last_build_are_separate　(self):
132.1　实现 test_concurrent_edits_leave_one_current_version　(self):
134.1　实现 revise　(i):
143.1　实现 test_unplanned_scope_and_active_tasks_follow_real_owner　(self):
158.1　实现 test_linked_scope_handoff_and_completion　(self):
175.1　实现 test_batch_swap_and_return_preserve_progress_and_quotes　(self):
199.1　实现 test_combined_custody_rejects_stale_restore_as_one_unit　(self):
210.1　实现 test_project_boundary_and_input　(self):
```

## link.cjs

`核心/OS/AIDEBUG/ui-probe/link.cjs`

工程工具 · 符号清单 · 直接引用 link-coordination.cjs

```text
18.1　公共接口 module.exports
419.19　消息链路 document.querySelector('.gr-room textarea').dispatchEvent　new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})
591.19　消息链路 document.dispatchEvent　new KeyboardEvent('keydown',{key:'Escape',bubbles:true})
604.22　消息链路 seat.dispatchEvent　new KeyboardEvent('keydown',{key:value,bubbles:true,cancelable:true})
611.5　消息链路 document.dispatchEvent　new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})
642.6　消息链路 seat.dispatchEvent　find
682.30　消息链路 surface.dispatchEvent　new WheelEvent('wheel',{clientX:x,clientY:y,deltaY,cancelable:true})
```

## lino-search.cjs

`核心/OS/AIDEBUG/ui-probe/lino-search.cjs`

工程工具 · 符号清单

```text
35.2　消息链路 isolated.protocol.handle　'https'
```

## matrix-vision-params.mjs

`核心/OS/AIDEBUG/ui-probe/matrix-vision-params.mjs`

工程工具 · 符号清单 · 直接引用 matrix-vision-replay.mjs

```text
11.1　导出 profileParameters　settings
18.1　导出 checkProfileEdit　before, after, edited
27.1　导出 requestParameters　body, protocol
39.1　导出 checkEffort　calls
54.1　导出 editSessionParams　menu
63.1　导出 followEyra　send, primary, evidence
```

## matrix-vision-replay.mjs

`核心/OS/AIDEBUG/ui-probe/matrix-vision-replay.mjs`

工程工具 · 符号清单

```text
141.39　消息链路 desk.invoke　'open'
143.25　消息链路 desk.invoke　'import'
148.26　消息链路 desk.invoke　'import'
155.11　消息链路 desk.invoke　'save'
```

## matrix-vision-switch.mjs

`核心/OS/AIDEBUG/ui-probe/matrix-vision-switch.mjs`

工程工具 · 符号清单 · 直接引用 matrix-vision-params.mjs、matrix-vision-replay.mjs

```text
7.1　导出 alternate
11.1　导出 switchScenario　primary, protocol, cross
23.1　导出 checkDefaults　settings, initial
34.1　导出 hasDialogue　items, tag, answers
39.1　导出 openSessionMenu　send
48.1　导出 selectSessionModel　send, target, edit
65.1　导出 usageStamp　sequence, model, responses, probe=false
73.1　导出 readUsage　dir
93.1　导出 checkUsage　records, expected
```

## matrix-vision-wire.mjs

`核心/OS/AIDEBUG/ui-probe/matrix-vision-wire.mjs`

工程工具 · 符号清单 · 直接引用 matrix-vision-replay.mjs

```text
6.1　导出 imageParts　items
25.1　导出 verifyImageBatch　protocol, items, expected
```

## office.cjs

`核心/OS/AIDEBUG/ui-probe/office.cjs`

工程工具 · 符号清单 · 直接引用 run.cjs

```text
10.1　公共接口 module.exports
```

## parity.cjs

`核心/OS/AIDEBUG/ui-probe/parity.cjs`

工程工具 · 符号清单 · 直接引用 office.cjs

```text
39.1　公共接口 module.exports
```

## session.cjs

`核心/OS/AIDEBUG/ui-probe/session.cjs`

工程工具 · 符号清单 · 直接引用 office.cjs

```text
21.1　公共接口 module.exports
```

## surfaces.cjs

`核心/OS/AIDEBUG/ui-probe/surfaces.cjs`

工程工具 · 符号清单 · 直接引用 program-bars.cjs、session.cjs

```text
49.17　公共接口 inventory
49.27　公共接口 surface
49.35　公共接口 hitLayer
```

## window-contrast.cjs

`核心/OS/AIDEBUG/window-contrast.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs、appearance-review.cjs、home-inbox.cjs、settings-clearance.cjs、browser-link.cjs 等 12 处

```text
35.17　公共接口 captureWindow
35.31　公共接口 contrastSampler
```

## code-atlas.py

`核心/OS/scripts/code-atlas.py`

工程工具 · 符号清单

```text
17.1　实现 inventory　():
29.1　实现 old_name　(header):
36.1　实现 declarations　(name, raw, symbols):
51.1　实现 relations　(rows):
66.1　实现 collect　(*, landmarks=False):
85.1　实现 resolve　(name, rows, aliases):
99.1　实现 main　():
```

## link-archive-compat.test.py

`核心/OS/scripts/link-archive-compat.test.py`

工程工具 · 符号清单

```text
23.1　实现 ArchiveContract　(unittest.TestCase):
24.1　实现 setUp　(self):
40.1　实现 event　(db, action, project):
54.1　实现 station　(self, name, project="os"):
73.1　实现 test_registered_project_conversation_is_not_os_development　(self):
100.1　实现 archive　(self):
103.1　实现 snapshot　(self, result):
109.1　实现 test_guide_includes_current_transport_session　(self):
115.1　实现 test_request_id_alone_reports_missing_session_before_reading_center　(self):
125.1　实现 test_session_credential_liveness_and_native_binding_still_required　(self):
143.1　实现 test_empty_project_counts_one_page_and_other_station_cannot_verify　(self):
152.1　实现 test_real_pages_include_retired_tasks_and_preserve_ledgers_on_replay　(self):
176.1　实现 evidence　():
215.1　实现 test_inconsistent_pages_never_publish_partial_backups　(self):
```

## link-codex-window.test.py

`核心/OS/scripts/link-codex-window.test.py`

工程工具 · 符号清单

```text
28.1　实现 Window　(unittest.TestCase):
31.1　实现 setUp　(self):
43.1　实现 exchange　(route, *args, **kwargs):
70.1　实现 listening　(self, age=0, thread=None):
73.1　实现 action　(self, name, key=None):
76.1　实现 expire_again　(self):
81.1　实现 deliver　(self, packet):
85.1　实现 window_message　(self, response="accepted"):
89.1　实现 invoke　(module, operation, packet):
103.1　实现 test_window_acceptance_is_not_a_read_or_an_ack　(self):
119.1　实现 test_only_owner_ack_not_callback_acceptance_counts_as_contact　(self):
133.1　实现 test_adapter_direct_and_routed_mail_count_only_new_peer_deliveries　(self):
155.1　实现 test_unconfirmed_ack_keeps_the_read_receipt　(self):
159.1　实现 lost　(route, *args, **kwargs):
169.1　实现 test_rejected_or_lost_window_preserves_one_inbox_original　(self):
176.1　实现 test_listener_times_out_without_submitting_to_the_native_daemon　(self):
197.1　实现 test_binding_exchange_prevents_reading_or_signing_a_stale_envelope　(self):
209.1　实现 test_old_adapter_configuration_cannot_redirect_a_packet　(self):
218.1　实现 test_wrong_listener_or_unrelated_receipt_cannot_receive_the_envelope　(self):
231.1　实现 test_old_acceptance_cannot_confirm_another_attempt_with_the_same_id　(self):
245.1　实现 test_expired_claim_cannot_write_a_late_acceptance　(self):
256.1　实现 test_observing_a_callback_never_claims_an_executing_turn　(self):
257.1　实现 observe　():
269.1　实现 command　(self, *args):
276.1　实现 test_cli_inbox_ack_and_send_restore_only_the_owner　(self):
302.1　实现 test_window_rejoin_preserves_the_original_work_report_and_timestamp　(self):
324.1　实现 test_window_first_join_renews_transport_without_reporting_execution　(self):
332.1　实现 enroll　(name, project, output, **kwargs):
352.1　实现 test_native_join_still_uses_confirmed_execution_state　(self):
369.1　实现 test_join_requires_live_owner_callback_and_checks_saved_configuration　(self):
377.1　实现 call　(route, *args, **kwargs):
```

## link-delivery-consistency.test.py

`核心/OS/scripts/link-delivery-consistency.test.py`

工程工具 · 符号清单

```text
24.1　实现 LocalStore　(unittest.TestCase):
25.1　实现 setUp　(self):
31.1　实现 Notifications　(LocalStore):
32.1　实现 setUp　(self):
56.1　实现 remote　(self, identity, route, body=None):
66.1　实现 wake　(self, target, prompt, nid, before_send):
71.1　实现 submit　(self, request, **kw):
74.1　实现 get　(self, nid):
77.1　实现 ack　(self, nid, state="read"):
80.1　实现 batch　(self, **kw):
85.1　实现 test_local_read_while_sending_previous_does_not_notify_again　(self):
89.1　实现 send　(peer, binding, value, check, **kw):
103.1　实现 test_read_during_resource_check_leaves_one_unread_to_wake　(self):
115.1　实现 test_mixed_sender_revocation_excludes_only_the_revoked_request　(self):
122.1　实现 revoke_sender　():
134.1　实现 test_combined_wake_and_cooldown_do_not_implicitly_ack　(self):
146.1　实现 test_all_read_before_dispatch_uses_no_wake_quota　(self):
157.1　实现 test_change_at_native_boundary_does_not_quarantine_unrelated_item　(self):
160.1　实现 late_read　(*args):
174.1　实现 test_publication_retry_keeps_original_id_and_does_not_block_other_rows　(self):
191.1　实现 test_quiet_local_row_does_not_wake_when_transport_changes　(self):
201.1　实现 test_uncertain_turn_is_never_replayed_or_auto_read　(self):
205.1　实现 lost_receipt　(*args):
216.1　实现 test_binding_change_blocks_both_delivery_and_ordinary_ack　(self):
219.1　实现 rebind　():
234.1　实现 Followups　(LocalStore):
235.1　实现 setUp　(self):
247.1　实现 advance　(self, action, proof=None):
251.1　实现 test_canvas_clearance_checks_mail_and_reservations_without_disclosing_them　(self):
256.1　实现 check　():
285.1　实现 test_completed_request_is_not_actionable_in_detail_or_updates　(self):
306.1　实现 test_recall_does_not_create_a_read_receipt　(self):
313.1　实现 ReportPairing　(unittest.TestCase):
316.1　实现 runtime　(self, offset):
322.1　实现 test_new_state_without_new_summary_does_not_revive_an_old_report　(self):
333.1　实现 test_native_turn_uses_its_own_start_evidence　(self):
340.1　实现 test_legacy_inbox_requires_the_same_report_pair　(self):
```

## link-lease.test.py

`核心/OS/scripts/link-lease.test.py`

工程工具 · 符号清单

```text
31.1　实现 OfficeStatus　(unittest.TestCase):
32.1　实现 test_shared_folders_are_compatible_across_windows_interpreters　(self):
38.1　实现 test_expiry_is_not_an_explicit_disconnect　(self):
52.1　实现 wait　(delta):
56.1　实现 exchange　(route, value=None):
72.1　实现 test_report_activity_does_not_revive_a_closed_or_unrelated_session　(self):
81.1　实现 send　(replay=False):
103.1　实现 test_later_checkpoint_does_not_freeze_the_join_idle_badge　(self):
116.1　实现 observe　(state, report=None, transport='connected'):
131.1　实现 test_same_turn_progress_does_not_replace_the_heartbeat_or_extend_it　(self):
144.1　实现 observe　(t,task='job',at=1000,session='connected'):
165.1　实现 test_pending_self_check_can_be_paused_without_reviving_an_accepted_task　(self):
178.1　实现 read　():
192.1　实现 test_only_an_active_turn_can_publish_a_deadline　(self):
205.1　实现 test_resume_projects_only_the_owners_binding_revision_and_rejects_retired_fallback　(self):
232.1　实现 view　():return ProjectContext.status(ctx,canvas,me,
282.1　实现 test_old_runtime_cannot_follow_a_seat_or_window_change　(self):
296.1　实现 test_multiple_tickets_and_an_unrelated_report_do_not_cross_project_boundaries　(self):
299.1　实现 view　(task):
314.1　实现 test_deadline_is_visible_during_the_turn_and_does_not_prove_execution　(self):
328.1　实现 test_project_board_never_labels_an_expired_inbox_with_an_open_ticket_as_current_idle　(self):
339.1　实现 inspect_station　():
351.1　实现 test_expired_idle_only_becomes_pending_for_an_unfinished_inbox_ticket　(self):
367.1　实现 test_project_and_leader_receive_the_same_public_state　(self):
394.1　实现 Inbox　(unittest.TestCase):
395.1　实现 setUp　(self):
431.1　实现 send　(self, request='dispatch', probe=False, **fields):
435.1　实现 test_deferred_mail_once_without_receipt_or_wakeup　(self):
449.1　实现 test_waiter_hint_targets_the_recipient_once_without_starting_a_window　(self):
458.1　实现 test_expiration_does_not_allow_probes_or_wrong_channels　(self):
470.1　实现 test_refuse_handoff_explicit_exit_revocation_and_changed_projects　(self):
492.1　实现 CodexLease　(unittest.TestCase):
494.1　实现 setUp　(self):
513.1　实现 registry　():
519.1　实现 remote　(actor,route,body=None):
535.1　实现 join　(self,actor):
539.1　实现 call　(route,value=None,query=None):
564.1　实现 test_requirement_receipt_uses_current_session_when_no_session_id_was_sent　(self):
587.1　实现 submit　(value):
609.1　实现 worker_call　(self,route,**body):
612.1　实现 expire　(self,verified=False):
623.1　实现 send　(self,priority='urgent'):
626.1　实现 resume　(self,thread='native-worker',communication=True):
630.1　实现 project_fixture　(self):
643.1　实现 test_committed_work_refreshes_contact_once_without_new_runtime　(self):
663.1　实现 test_only_new_plan_save_refreshes_contact　(self):
666.1　实现 route　(path, *args, **kwargs):
682.1　实现 test_expired_owner_write_resumes_but_never_reports_an_idle_turn　(self):
700.1　实现 test_expired_replay_checks_in_once_without_refreshing_work　(self):
713.1　实现 test_delayed_receipt_does_not_extend_another_window_or_session　(self):
727.1　实现 test_send_and_batch_ack_extend_contact_only_on_first_commit　(self):
734.1　实现 send　():
759.1　实现 test_delivery_does_not_credit_legacy_incomplete_or_unrelated_receipts　(self):
782.1　实现 test_owner_only_read_original_and_sign　(self):
796.1　实现 test_verified_window_has_one_chance_then_retains_original　(self):
806.1　实现 test_failed_window_falls_back　(self):
812.1　实现 test_normal_priority_stays_in_inbox　(self):
817.1　实现 test_owner_may_ack_real_window_after_natural_expiry　(self):
826.1　实现 test_changed_window_revision_requires_another_receipt　(self):
832.1　实现 test_watch_observing_expiry_can_resume_only_its_own_session　(self):
842.1　实现 test_finish_after_expiry_stops_both_resume_and_mail　(self):
852.1　实现 test_resume_rechecks_the_original_expired_transport_in_the_write_transaction　(self):
856.1　实现 change　(route,value=None,query=None):
868.1　实现 reject_old_office_resume　(self):
873.1　实现 legacy　(route,value=None,query=None):
888.1　实现 test_pre_upgrade_rejection_is_not_replayed_and_keeps_owner_resume_possible　(self):
892.1　实现 test_legacy_office_can_still_accept_an_explicit_owner_join　(self):
900.1　实现 followups　(self,actor,binding):
917.1　实现 test_historical_followups_are_distinct_from_window_and_inbox_without_transferring_access　(self):
948.1　实现 test_mentions_and_read_requests_count_all_items_without_resetting_the_ledger　(self):
```

## link-native-probe.test.py

`核心/OS/scripts/link-native-probe.test.py`

工程工具 · 符号清单

```text
16.1　实现 NativeProbes　(unittest.TestCase):
19.1　实现 host　(self, *, kind="active", status=None, turns=None, identity=None, include_turn=True, archived=False):
30.1　实现 cycle　(self, probe, *, observer=None, actor="worker"):
43.1　实现 test_live_window_knows_reachability_only　(self):
46.1　实现 probe　(*args):
59.1　实现 test_long_active_turn_uses_most_recent_turn_start　(self):
68.1　实现 test_unavailable_optional_metadata_keeps_confirmed_activity_only　(self):
77.1　实现 test_invalid_start_time_is_not_used_as_work_evidence　(self):
83.1　实现 test_dead_listener_cannot_confirm_an_old_finish　(self):
100.1　实现 test_not_loaded_never_promoted_to_running　(self):
106.1　实现 test_mismatch_archive_and_wait_flags_still_take_precedence　(self):
115.1　实现 test_bad_probe_does_not_break_the_next_binding　(self):
```

## link-office-cache.test.py

`核心/OS/scripts/link-office-cache.test.py`

工程工具 · 符号清单

```text
16.1　实现 AdapterCache　(unittest.TestCase):
17.1　实现 setUp　(self):
43.1　实现 status　(self):
46.1　实现 test_interrupted_write_allows_clean_retry　(self):
49.1　实现 interrupt　(path, data):
63.1　实现 test_concurrent_status_never_sees_a_partial_revision　(self):
67.1　实现 pause　(path, data):
89.1　实现 test_publish_failure_removes_only_staging_and_can_retry　(self):
95.1　实现 test_conflicting_winner_is_not_accepted_or_replaced　(self):
96.1　实现 publish_other　(staged, target):
110.1　实现 test_reuse_verified_bytes_and_reject_changed_cache　(self):
124.1　实现 test_source_change_keeps_prior_revision_separate　(self):
```

## link-office-focus.test.py

`核心/OS/scripts/link-office-focus.test.py`

工程工具 · 符号清单

```text
18.1　实现 sample　():
37.1　实现 render　(row, since=None):
41.1　实现 Focus　(unittest.TestCase):
42.1　实现 test_exact_path_map_is_recovered_from_pre_upgrade_office_without_zipping　(self):
53.1　实现 test_partial_group_never_discards_unmapped_paths　(self):
58.1　实现 test_finished_scope_keeps_both_owners_and_original_reference　(self):
66.1　实现 test_no_private_body_or_identity_and_no_false_classification　(self):
77.1　实现 test_repeat_drops_only_unchanged_data_without_claiming_completion　(self):
91.1　实现 test_scope_job_station_and_original_changes_invalidate_cursor　(self):
106.1　实现 test_binding_review_is_not_an_inbox_or_permission_to_ack　(self):
115.1　实现 test_incomplete_observations_are_not_cacheable　(self):
126.1　实现 test_focus_surfaces_unresolved_work_and_public_peer_changes　(self):
142.1　实现 test_single_claim_keeps_state_without_a_second_copy_of_the_path　(self):
150.1　实现 test_explicitly_offline_peer_never_promises_realtime_or_busy　(self):
159.1　实现 test_archive_uses_live_binding_for_both_actions　(self):
174.1　实现 test_focus_reads_fresh_status_without_forwarding_a_local_cursor　(self):
182.1　实现 test_full_and_direct_receipts_stay_in_their_original_modes　(self):
191.1　实现 test_turn_sync_counts_real_tasks_and_quotes_without_sending_ack　(self):
```

## link-onboarding.test.py

`核心/OS/scripts/link-onboarding.test.py`

工程工具 · 符号清单

```text
15.1　实现 StationChoice　(unittest.TestCase):
16.1　实现 test_consent_survives_compact_join_and_resume　(self):
23.1　实现 test_native_hosts_forward_their_own_invitation_on_start　(self):
43.1　实现 AgentOnboarding　(unittest.TestCase):
44.1　实现 setUp　(self):
54.1　实现 guide　(self):
57.1　实现 test_matching_checkpoint_only_once_and_never_disclose_native_id　(self):
65.1　实现 test_legacy_foreign_or_invalid_references_never_trigger_a_private_read　(self):
77.1　实现 test_changed_during_read_never_offers_the_old_step　(self):
88.1　实现 test_delivered_needs_self_check_paused_needs_review　(self):
96.1　实现 test_mixed_status_and_large_lists_use_a_bounded_read　(self):
101.1　实现 test_turn_sync_retains_own_invitation_with_compact_board　(self):
109.1　实现 test_explicit_turn_sync_reuses_the_authorized_read_without_acknowledging　(self):
120.1　实现 turn　(self,tid='local'):
126.1　实现 test_conflicting_public_rows_never_open_a_private_checkpoint　(self):
136.1　实现 test_task_parameter_does_not_reveal_rebound_or_unrelated_progress　(self):
145.1　实现 test_explicit_task_is_prioritized_and_pause_is_read_only　(self):
```

## link-presence-continuity.test.py

`核心/OS/scripts/link-presence-continuity.test.py`

工程工具 · 符号清单

```text
15.1　实现 Continuity　(unittest.TestCase):
16.1　实现 setUp　(self):
27.1　实现 observe　(self, state="stale", reason="codex_window_listener_unavailable"):
33.1　实现 test_connected_sample_without_work_stays_reachable_no_busy_or_eta　(self):
48.1　实现 test_connection_alone_never_recovers_a_stale_observation　(self):
56.1　实现 test_native_mismatch_persists_across_the_public_projection　(self):
68.1　实现 test_proven_native_states_do_not_fall_back_to_transport　(self):
74.1　实现 test_report_expires_independently_of_transport_and_window　(self):
89.1　实现 test_confirmed_pause_is_preserved　(self):
```

## link-shared-handoff.test.py

`核心/OS/scripts/link-shared-handoff.test.py`

工程工具 · 符号清单

```text
20.1　实现 SharedHandoff　(unittest.TestCase):
21.1　实现 setUp　(self):
32.1　实现 write　(self, actor, action, rid, **fields):
37.1　实现 test_same_source_preserves_each_scope_and_only_leader_or_owner_can_release　(self):
59.1　实现 test_finish_links_to_original_reservation_after_rename　(self):
79.1　实现 test_recent_handoffs_remain_current_beyond_the_first_unread_page　(self):
99.1　实现 test_blocked_formal_task_retains_its_scope_and_uses_separate_counts　(self):
123.1　实现 test_blocked_count_is_complete_but_preview_bounded　(self):
131.1　实现 test_resolving_an_issue_or_confirming_a_plan_never_releases_files　(self):
157.1　实现 test_failed_batch_preserves_owner_and_old_restore_cannot_override_later_handoffs　(self):
176.1　实现 test_task_identifier_and_quotes_survive_plan_handoff_without_transferring_scope　(self):
207.1　实现 test_simultaneous_claims_and_formal_interlock　(self):
222.1　实现 ArchivedRequirement　(unittest.TestCase):
223.1　实现 setUp　(self):
244.1　实现 divide　(self, state="done"):
253.1　实现 test_peer_cannot_review_other_projects　(self):
259.1　实现 test_peer_may_finish_only_their_part_after_archive　(self):
273.1　实现 test_archived_actor_cannot_receive_or_change_assignments　(self):
287.1　实现 test_retired_pending_work_still_needs_manual_reassignment　(self):
```

## link-task-activity.test.py

`核心/OS/scripts/link-task-activity.test.py`

工程工具 · 符号清单

```text
26.1　实现 TaskActivity　(unittest.TestCase):
29.1　实现 setUp　(self):
62.1　实现 exchange　(route, value=None, query=None):
74.1　实现 advance　(self, seconds):
83.1　实现 runtime　(self):
86.1　实现 call　(self, *args, success=True):
102.1　实现 check_write　(self, args):
120.1　实现 test_checkpoint　(self):
123.1　实现 test_report　(self):
127.1　实现 test_verify　(self):
138.1　实现 test_expired_read_is_passive_then_checkpoint_resumes_without_a_turn　(self):
145.1　实现 test_expired_report_resumes_without_a_turn　(self):
149.1　实现 check_resume　(self, args):
```

## neural-load.mjs

`核心/OS/scripts/neural-load.mjs`

工程工具 · 符号清单

```text
1.1　模块 neural-load.mjs
```
