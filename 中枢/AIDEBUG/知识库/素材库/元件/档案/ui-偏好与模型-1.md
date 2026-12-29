# 界面 · 偏好与模型

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## appearance.css

`核心/OS/Client/Desktop/ui/appearance.css`

产品与共享层 · 原清单未列入

```text
14.1　条件或定义 @keyframes st-in
14.20　样式 from
14.107　样式 to
15.1　条件或定义 @keyframes st-out
15.21　样式 to
16.1　条件或定义 @keyframes link-state-breathe
16.33　样式 0%,100%
16.79　样式 50%
17.1　条件或定义 @keyframes link-state-in
17.28　样式 from
21.1　条件或定义 @layer selection
22.2　样式 body, body *
23.2　样式 body :is(input:not([type=button],[type=submit],[type=range],[type=checkbox],[type=radio]),textarea,[contenteditable]:not([contenteditable=false]),.chat-text,.chat-entry .work-transcript-text,.hx-message …
25.2　样式 body :is(button,[role=button],nav,[role=toolbar],.chat-name,.markdown-code-caption), body :is(button,[role=button],.markdown-code-caption) *
```

## appearance.mjs

`核心/OS/Client/Desktop/ui/appearance.mjs`

产品与共享层 · 原清单未列入 · 直接引用 extension-rail.mjs、eyra-presence.mjs、folded-overlay.mjs、program-agent-overlay.mjs、surface-menu.mjs 等 10 处

```text
1.1　界面模块 appearance.mjs
```

## model-card.mjs

`核心/OS/Client/Desktop/ui/model-card.mjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs、tip-window.cjs、model-ui.mjs、tooltip-window.mjs、tooltip.mjs

```text
32.43　创建或交互 doc.createElement　tag
32.66　动态状态 n.className　cls
35.34　创建或交互 el　'div'
35.66　创建或交互 el　'strong'
35.125　创建或交互 el　'small'
39.108　创建或交互 el　'p'
40.14　创建或交互 el　'div'
41.67　创建或交互 el　'b'
41.99　创建或交互 el　'small'
42.50　创建或交互 el　'span'
43.158　创建或交互 el　'div'
43.179　创建或交互 el　'span'
43.199　创建或交互 el　'b'
43.263　创建或交互 el　'small'
44.7　创建或交互 price.classList.add　'mh-price-none'
44.57　创建或交互 el　'span'
45.14　创建或交互 el　'div'
46.128　创建或交互 el　'span'
46.150　创建或交互 doc.createTextNode　label+' '
46.180　创建或交互 el　'b'
47.13　创建或交互 el　'div'
47.189　创建或交互 el　'span'
47.215　动态状态 cap.dataset.on　String(value)
49.13　创建或交互 el　'small'
50.14　创建或交互 el　'span'
50.34　创建或交互 el　'b'
54.49　创建或交互 el　'small'
55.2　创建或交互 host.replaceChildren　...nodes
```

## model-context.mjs

`核心/OS/Client/Desktop/ui/model-context.mjs`

产品与共享层 · 原清单未列入 · 直接引用 model-parameters.cjs、connection.mjs、session-status.mjs、surface-menu.mjs、contacts.mjs 等 6 处

```text
1.1　界面模块 model-context.mjs
```

## model-editor.mjs

`核心/OS/Client/Desktop/ui/model-editor.mjs`

产品与共享层 · 原登记消费 box.dialog、ctrl.control-icon · 直接引用 connection.mjs

```text
11.28　创建或交互 el　'label'
11.58　创建或交互 el　'span'
14.15　创建或交互 el　'output'
15.14　创建或交互 el　'input'
18.52　创建或交互 range.setAttribute　'aria-valuetext'
19.3　创建或交互 range.style.setProperty　'--me-fill'
24.2　动态状态 range.oninput　()=>{moved=true;choose();}
25.2　动态状态 range.onpointerdown　()=>{moved=false;}
26.2　动态状态 range.onpointerup　()=>{if(!moved&&!range.disabled)choose();}
27.9　创建或交互 el　'section'
27.43　创建或交互 el　'div'
27.78　创建或交互 svg　icon
27.88　创建或交互 el　'h3'
28.3　创建或交互 el　'div'
28.69　创建或交互 el　'span'
32.9　创建或交互 el　'dl'
32.65　创建或交互 el　'dt'
32.85　创建或交互 el　'dd'
38.14　创建或交互 el　'div'
38.44　创建或交互 el　'h3'
49.14　创建或交互 el　'section'
49.47　创建或交互 el　'div'
49.82　创建或交互 el　'h3'
49.109　创建或交互 el　'small'
50.44　创建或交互 el　'p'
53.56　创建或交互 el　'tr'
54.4　创建或交互 el　'th'
55.46　创建或交互 el　'td'
56.16　创建或交互 el　'small'
57.4　创建或交互 el　'table'
57.18　创建或交互 el　'thead'
57.32　创建或交互 el　'tr'
57.80　创建或交互 el　'th'
57.101　创建或交互 el　'tbody'
58.21　创建或交互 el　'p'
59.6　创建或交互 panel.querySelector　'dd'
59.45　创建或交互 el　'p'
66.13　创建或交互 document.querySelector　'#onboarding'
67.5　创建或交互 host.querySelector　'.model-editor[open]'
68.2　创建或交互 host.querySelector　'.model-editor:not([open])'
70.15　创建或交互 el　'dialog'
71.14　创建或交互 el　'h2'
72.35　创建或交互 el　'button'
73.14　创建或交互 el　'div'
74.15　创建或交互 el　'span'
75.15　创建或交互 el　'button'
76.13　创建或交互 el　'button'
77.15　创建或交互 el　'button'
78.30　创建或交互 el　'button'
79.18　创建或交互 el　'input'
80.13　创建或交互 el　'form'
80.41　创建或交互 el　'header'
80.71　创建或交互 el　'div'
81.3　创建或交互 el　'div'
81.75　创建或交互 el　'footer'
85.2　动态状态 closeButton.onclick　cancel.onclick=()=>life.close()
85.22　动态状态 cancel.onclick　()=>life.close()
87.21　动态状态 save.disabled　conflict||saving||loading||!editor||!dirty()
87.80　动态状态 cancel.disabled　closeButton.disabled=saving
87.96　动态状态 closeButton.disabled　saving
87.124　动态状态 reload.hidden　!conflict
87.148　动态状态 reload.disabled　loading
88.2　动态状态 rename.onclick　()=>{if(!editor)return;title.hidden=rename.hidden=true;nameInput.hidden=false;nameInput.focus();nameInput.select();}
88.40　动态状态 title.hidden　rename.hidden=true
88.53　动态状态 rename.hidden　true
88.72　动态状态 nameInput.hidden　false
89.2　动态状态 nameInput.oninput　()=>set('name',nameInput.value)
93.10　创建或交互 el　'section'
93.44　创建或交互 el　'h3'
93.66　创建或交互 el　'div'
98.62　创建或交互 el　'output'
157.15　创建或交互 el　'input'
158.15　创建或交互 el　'input'
164.23　创建或交互 exact.setAttribute　'aria-description'
165.23　创建或交互 range.setAttribute　'aria-description'
166.4　创建或交互 range.setAttribute　'aria-valuetext'
167.4　创建或交互 range.style.setProperty　'--me-fill'
169.3　动态状态 range.oninput　()=>{const v=snap(range.valueAsNumber);range.value=String(v);exact.setCustomValidity('');set('context',v);paint(true);}
170.3　动态状态 exact.oninput　()=>{ const parsed=parseContextLength(exact.value); if(parsed===null||parsed<min||parsed>max){exact.setCustomValidity( 请输入 ${fo…
176.3　动态状态 exact.onblur　()=>{ // The formatted view can be lossy. Focusing it is not an edit. if(exact.value===formatContextLength(range.valueAsNumber)…
185.3　动态状态 exact.onkeydown　event=>{if(event.key==='Enter'){event.preventDefault();exact.blur();}}
187.10　创建或交互 el　'section'
187.44　创建或交互 el　'div'
187.79　创建或交互 svg　'messages'
187.95　创建或交互 el　'h3'
188.4　创建或交互 el　'div'
188.52　创建或交互 el　'span'
188.95　创建或交互 el　'span'
202.16　创建或交互 el　'select'
205.28　动态状态 select.onchange　()=>setParam(f.key,select.value||null)
209.10　创建或交互 el　'details'
209.59　创建或交互 el　'summary'
209.75　创建或交互 svg　icon
209.85　创建或交互 el　'span'
209.109　创建或交互 svg　'chevron'
210.4　创建或交互 el　'div'
214.17　创建或交互 el　'code'
216.15　创建或交互 el　'input'
221.4　动态状态 path.oninput　()=>{set('path',path.value);updateURL();}
224.54　创建或交互 el　'section'
224.88　创建或交互 el　'h3'
229.51　创建或交互 panel.querySelectorAll　'details[open]'
234.3　创建或交互 panel.replaceChildren　...settings.filter(Boolean)
237.17　创建或交互 panel.querySelector　'[aria-label="'+CSS.escape(focusLabel)+'"]'
255.2　动态状态 form.onsubmit　async event=>{ event.preventDefault();if(save.disabled||!form.reportValidity())return; saving=true;buttons();notice.textContent…
269.2　动态状态 reload.onclick　async()=>{ reload.disabled=true; try{ const latest=await call({op:'config_preview',id:model.id},false,false); if(closed)return;…
270.3　动态状态 reload.disabled　true
```

## model-endpoint.mjs

`核心/OS/Client/Desktop/ui/model-endpoint.mjs`

产品与共享层 · 原清单未列入 · 直接引用 image-capabilities.cjs、provider-url.cjs、model-editor.mjs

```text
1.1　界面模块 model-endpoint.mjs
```

## model-filter.mjs

`核心/OS/Client/Desktop/ui/model-filter.mjs`

产品与共享层 · 原清单未列入 · 直接引用 surface-menu.mjs、model-picker.mjs

```text
5.15　创建或交互 doc.createElement　'label'
5.52　创建或交互 doc.createElement　'input'
6.3　动态状态 field.className　'surface-model-filter'
7.3　动态状态 field.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/></svg>'
7.20　标记 svg
7.64　标记 circle
7.97　标记 path
9.3　动态状态 searchBox.className　'surface-model-search'
11.3　创建或交互 searchBox.setAttribute　'aria-label'
12.13　创建或交互 searchBox.setAttribute　'aria-controls'
```

## model-picker.css

`核心/OS/Client/Desktop/ui/model-picker.css`

产品与共享层 · 原清单未列入 · 直接引用 surface-menu.css、workspace.css

```text
2.1　样式 .surface-model-head
3.1　样式 .surface-model-title
4.1　样式 .surface-model-title strong,.surface-model-title span
5.1　样式 .surface-model-title span
6.1　样式 .surface-model-title strong
7.1　样式 .surface-model-filter
8.1　样式 .surface-model-filter svg
9.1　样式 .surface-model-filter .surface-model-search
10.1　样式 .surface-model-search::placeholder
11.1　样式 .surface-model-filter .surface-model-search:focus
12.1　样式 .surface-model-list
13.1　样式 .surface-model-list>.surface-model-item
14.1　样式 .surface-model-list .surface-model-empty
15.1　样式 .surface-model-name
16.1　样式 .surface-model-meta>span+span
17.1　样式 .surface-model-meta
```

## model-ui.mjs

`核心/OS/Client/Desktop/ui/model-ui.mjs`

产品与共享层 · 原登记消费 ctrl.switch、box.dialog、box.native-tip · 直接引用 account.mjs、model-editor.mjs、providers-page.mjs、session-status.mjs、model-picker.mjs 等 6 处

```text
19.26　创建或交互 document.createElementNS　'svg'
19.87　创建或交互 svg.setAttribute　'viewBox'
19.127　创建或交互 svg.setAttribute　'aria-hidden'
19.177　创建或交互 document.createElementNS　'path'
19.239　创建或交互 path.setAttribute　'd'
37.24　创建或交互 icon　ICONS[name]
40.15　创建或交互 el　'button'
40.126　创建或交互 svg　'eye'
41.2　动态状态 toggle.onclick　()=>{ const show=input.type==='password'; input.type=show?'text':'password'; toggle.setAttribute('aria-pressed',String(show)); …
44.3　创建或交互 toggle.setAttribute　'aria-pressed'
45.3　创建或交互 toggle.setAttribute　'aria-label'
46.3　创建或交互 toggle.replaceChildren　svg(show?'eyeOff':'eye')
46.26　创建或交互 svg　show?'eyeOff':'eye'
49.9　创建或交互 el　'span'
59.20　创建或交互 el　'div'
60.3　创建或交互 el　'span'
61.3　创建或交互 el　'span'
62.15　创建或交互 el　'button'
62.223　创建或交互 el　'span'
63.9　创建或交互 el　'div'
64.3　创建或交互 el　'span'
65.3　创建或交互 el　'code'
66.8　创建或交互 el　'span'
66.53　创建或交互 el　'span'
68.3　创建或交互 el　'button'
68.149　创建或交互 svg　'list'
68.161　创建或交互 el　'span'
69.12　创建或交互 el　'button'
69.194　创建或交互 svg　'close'
69.213　创建或交互 el　'span'
78.13　创建或交互 document.getElementById　'onboarding'
79.14　创建或交互 host.querySelector　'dialog.model-picker'
80.15　创建或交互 el　'dialog'
89.14　创建或交互 el　'input'
90.15　创建或交互 el　'label'
90.50　创建或交互 svg　'search'
91.14　创建或交互 el　'span'
92.44　创建或交互 el　'button'
92.110　创建或交互 svg　iconName
92.124　创建或交互 el　'span'
96.84　动态状态 addBtn.disabled　removeBtn.disabled=true
96.100　动态状态 removeBtn.disabled　true
96.247　动态状态 addBtn.disabled　removeBtn.disabled=false
96.263　动态状态 removeBtn.disabled　false
97.90　动态状态 addBtn.disabled　removeBtn.disabled=true
97.106　动态状态 removeBtn.disabled　true
97.255　动态状态 addBtn.disabled　removeBtn.disabled=false
97.271　动态状态 removeBtn.disabled　false
98.13　创建或交互 el　'div'
99.15　创建或交互 el　'span'
103.13　创建或交互 el　'button'
104.32　动态状态 save.disabled　true
115.36　动态状态 save.disabled　false
118.57　创建或交互 status.classList.toggle　'error'
155.15　创建或交互 el　'button'
155.222　创建或交互 svg　'check'
156.24　创建或交互 el　'span'
160.5　创建或交互 el　'span'
160.50　创建或交互 el　'i'
160.202　创建或交互 el　'i'
161.5　创建或交互 el　'span'
161.105　创建或交互 el　'span'
161.158　创建或交互 el　'i'
161.166　创建或交互 el　'i'
161.174　创建或交互 el　'i'
161.188　创建或交互 el　'span'
162.14　创建或交互 el　'button'
162.159　创建或交互 svg　'test'
162.171　创建或交互 el　'span'
163.16　创建或交互 el　'button'
163.293　创建或交互 svg　st.busy?'dots':m.in_pool?'check':'add'
164.14　创建或交互 el　'div'
164.144　创建或交互 el　'span'
170.19　创建或交互 stable.querySelector　'.picker-check'
170.57　动态状态 oldCheck.disabled　saving
170.82　创建或交互 oldCheck.setAttribute　'aria-checked'
172.15　创建或交互 stable.querySelector　'.'+cls
172.50　创建或交互 line.querySelector　'.'+cls
173.39　创建或交互 old.setAttribute　attr.name
174.5　动态状态 old.disabled　next.disabled
174.32　创建或交互 old.replaceChildren　...next.childNodes
176.4　创建或交互 stable.querySelector　'.picker-tags,.picker-result'
184.14　创建或交互 el　'time'
185.23　创建或交互 el　'span'
185.52　创建或交互 el　'span'
185.105　创建或交互 el　'i'
185.113　创建或交互 el　'i'
185.121　创建或交互 el　'i'
185.130　创建或交互 el　'span'
186.5　创建或交互 el　'span'
188.10　创建或交互 el　'div'
189.4　创建或交互 el　'p'
189.30　创建或交互 el　'i'
189.49　创建或交互 el　'span'
190.4　创建或交互 el　'p'
190.31　创建或交互 el　'i'
195.16　创建或交互 list.querySelectorAll　'time[data-started]'
198.17　创建或交互 list.querySelectorAll　'time[data-started]'
206.3　创建或交互 allBtn.setAttribute　'aria-pressed'
206.53　创建或交互 allBtn.querySelector　'span'
207.45　动态状态 b.disabled　saving||!n
208.3　动态状态 allBtn.disabled　saving
208.26　动态状态 input.disabled　saving
209.18　创建或交互 dialog.querySelectorAll　'.picker-test,.picker-toggle'
209.83　动态状态 b.disabled　true
210.21　创建或交互 dialog.querySelector　'.picker-x'
210.70　动态状态 closeButton.disabled　saving
216.30　创建或交互 el　'p'
217.35　创建或交互 el　'button'
223.3　创建或交互 el　'header'
223.37　创建或交互 el　'h2'
223.65　创建或交互 el　'button'
223.142　创建或交互 svg　'close'
224.3　创建或交互 el　'div'
224.42　创建或交互 el　'div'
226.3　创建或交互 el　'footer'
```

## model.mjs

`核心/OS/Client/Desktop/ui/model.mjs`

产品与共享层 · 原清单未列入 · 直接引用 observation.cjs、update-probe.cjs、ask-user.mjs、companion.mjs、conversation.mjs 等 18 处

```text
1.1　界面模块 model.mjs
```

## pool-ui.mjs

`核心/OS/Client/Desktop/ui/pool-ui.mjs`

产品与共享层 · 原清单未列入 · 直接引用 account.mjs、connection.mjs、model-editor.mjs、model-ui.mjs、providers-page.mjs

```text
13.13　创建或交互 document.createElement　tag
16.18　动态状态 node.className　v
17.30　创建或交互 node.addEventListener　k.slice(2)
17.120　创建或交互 node.setAttribute　k
24.15　创建或交互 el　'select'
50.20　创建或交互 el　'button'
50.152　创建或交互 el　'span'
51.13　创建或交互 el　'span'
51.152　创建或交互 el　'small'
51.215　创建或交互 el　'small'
52.26　创建或交互 el　'button'
57.13　创建或交互 el　'div'
57.42　创建或交互 el　'h3'
57.64　创建或交互 el　'span'
59.4　创建或交互 el　'div'
60.4　创建或交互 el　'p'
61.9　创建或交互 el　'section'
67.13　创建或交互 el　'div'
68.14　创建或交互 el　'span'
69.15　创建或交互 el　'input'
73.3　创建或交互 list.replaceChildren　...rows.slice(0,300).map(m=>{ const busy=pending?.has(m.id),added=m.in_pool; const button=el('button',{type:'button',class:'cat…
75.17　创建或交互 el　'button'
76.11　创建或交互 el　'div'
76.80　创建或交互 el　'span'
76.137　创建或交互 el　'span'
76.195　创建或交互 el　'span'
78.31　创建或交互 el　'p'
81.9　创建或交互 el　'div'
81.42　创建或交互 el　'div'
85.15　创建或交互 el　'select'
87.65　动态状态 o.disabled　true
95.15　创建或交互 document.createElement　'optgroup'
96.90　动态状态 o.dataset.note　m.provider_name
99.64　动态状态 o.disabled　true
101.2　创建或交互 select.addEventListener　'change'
```

## profile-media.mjs

`核心/OS/Client/Desktop/ui/profile-media.mjs`

产品与共享层 · 原登记消费 ctrl.range、id.image-crop、fb.busy-control · 直接引用 chat-layout.mjs、settings-controller.mjs

```text
23.2　创建或交互 input.style.setProperty　'--fill'
28.14　创建或交互 document.getElementById　id
39.4　动态状态 img.hidden　!src
39.20　动态状态 card.dataset.empty　String(!src)
41.22　创建或交互 $(id).style.setProperty　'--identity-color'
42.9　创建或交互 $(id).style.setProperty　'--eyra-inner-color'
45.44　创建或交互 button.setAttribute　'aria-pressed'
49.3　动态状态 preview.dataset.empty　String(!bgUrl)
50.3　创建或交互 preview.style.setProperty　'--bg-image'
52.3　创建或交互 preview.style.setProperty　'--bg-blur'
53.3　创建或交互 preview.style.setProperty　'--bg-veil'
54.3　创建或交互 preview.style.setProperty　'--bg-chat-blur'
54.71　创建或交互 preview.style.setProperty　'--bg-chat-veil'
58.4　创建或交互 $('background-'+action).setAttribute　'aria-pressed'
60.3　动态状态 $('background-random-time').hidden　source!=='random'
61.3　动态状态 $('background-clear').disabled　!state.background&&source!=='random'&&!pending.background
62.3　创建或交互 $('background-random').setAttribute　'aria-busy'
63.30　创建或交互 $(id+'-source')?.setAttribute　'aria-busy'
90.3　创建或交互 $(nameId).addEventListener　'input'
92.3　创建或交互 $(nameId).addEventListener　'keydown'
94.2　动态状态 $('background-choose').onclick　()=>fromTheme('background').catch(e=>notice(e.message,true))
95.2　动态状态 $('background-random').onclick　()=>randomize('background').catch(e=>notice(e.message,true))
96.2　动态状态 $('background-custom').onclick　()=>pick('background')
97.2　动态状态 $('background-clear').onclick　()=>resetMedia('background')
103.3　动态状态 input.oninput　()=>update({[key]:Number((Number(input.value)/scale).toFixed(scale===100?4:2))})
108.4　创建或交互 host.replaceChildren
110.18　创建或交互 document.createElement　'button'
111.26　动态状态 button.dataset.color　color
112.5　创建或交互 button.style.setProperty　'--swatch'
113.5　创建或交互 button.setAttribute　'aria-label'
114.5　动态状态 button.onclick　()=>update({[field]:color})
```

## prompt-library.css

`核心/OS/Client/Desktop/ui/prompt-library.css`

产品与共享层 · 原清单未列入

```text
2.1　样式 .ce-profile .ce-prompt-head,.ce-profile .ce-prompt-tools
5.1　样式 .ce-profile .ce-prompt-head
6.1　样式 .ce-profile .ce-prompt-head .ce-prompt-layer
7.1　样式 .ce-profile .ce-prompt-tools
8.1　样式 body #onboarding #prompt-settings .prompt-actions button
12.1　样式 body #onboarding #prompt-settings .prompt-actions [role=status]:empty
13.1　样式 body :is(.ce-profile .ce-prompt-tools,#onboarding #prompt-settings .prompt-actions)>button[aria-haspopup=dialog]
21.1　样式 body :is(.ce-profile .ce-prompt-tools,#onboarding #prompt-settings .prompt-actions)>button[aria-haspopup=dialog]::before
25.1　样式 .ce-prompt-tools .ce-prompt-history,#prompt-settings [id^=history-]
26.3　变量 --pl-icon　url("… xmlns='…' viewBox='0 0 20 20' fill='none' stroke='black' stroke-width='1.65' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2.6 3.6v4.2h4.2M3 7.6a7.25 7.25 0 1 1 .65 6.15M10 5.8v4.45l2.9 1.8'/%3…
28.1　样式 .ce-prompt-tools .ce-prompt-templates,#prompt-settings [id^=templates-]
29.3　变量 --pl-icon　url("… xmlns='…' viewBox='0 0 20 20' fill='none' stroke='black' stroke-width='1.55' stroke-linejoin='round'%3E%3Crect x='2.75' y='2.75' width='14.5' height='14.5' rx='2.25'/%3E%3Cpath d='M3 7.6h14M8.1 7.6V17'/%3E%3C…
31.1　样式 body :is(.ce-profile .ce-prompt-tools,#onboarding #prompt-settings .prompt-actions)>button[aria-haspopup=dialog]:enabled:is(:hover,:focus-visible)
34.1　样式 body :is(.ce-profile .ce-prompt-tools,#onboarding #prompt-settings .prompt-actions)>button[aria-haspopup=dialog]:focus-visible
39.1　样式 body dialog.prompt-library
40.3　变量 --pl-accent　var(--ui-accent,#a2cfe0)
41.3　变量 --pl-line　color-mix(in srgb,var(--ui-text) 12%,transparent)
42.3　变量 --pl-soft　color-mix(in srgb,var(--ui-text) 6%,transparent)
43.3　变量 --pl-muted　color-mix(in srgb,var(--ui-text) 72%,transparent)
44.3　变量 --pl-pad　22px
54.1　样式 body dialog.prompt-library[open]
55.1　样式 .prompt-library::backdrop
56.1　样式 .prompt-library [hidden]
57.1　样式 .prompt-library *
58.1　样式 .prompt-library :is(.pl-header,.pl-footer,.pl-info,.pl-buttons,.pl-confirm)
59.1　样式 .prompt-library .pl-header
60.1　样式 .prompt-library h2
61.1　样式 .prompt-library .pl-section
62.1　样式 .prompt-library .pl-section:not(:empty)::before
63.1　样式 body .prompt-library button
70.1　样式 body .prompt-library button:disabled
71.1　样式 body .prompt-library .pl-header button
72.1　样式 body .prompt-library button.pl-close
73.1　样式 body .prompt-library button:is(.pl-save,.pl-back)
74.1　样式 body .prompt-library button:is(.pl-use,.pl-ok)
77.1　样式 body .prompt-library button:enabled:hover
78.1　样式 body .prompt-library button:is(.pl-use,.pl-ok):enabled:hover
79.1　样式 body .prompt-library button.pl-delete:enabled:hover
80.1　样式 body .prompt-library button:enabled:active
81.1　样式 body .prompt-library button:focus-visible
82.1　样式 .prompt-library .pl-main
83.1　样式 .prompt-library .pl-side
84.1　样式 body .prompt-library .pl-side :is(.pl-prev,.pl-next)
85.1　样式 .prompt-library .pl-list
86.1　样式 body .prompt-library button.pl-item
90.1　样式 body .prompt-library button.pl-item[aria-pressed=true]
91.1　样式 body .prompt-library button.pl-item[aria-pressed=true]::before
95.1　样式 .prompt-library .pl-item :is(strong,span)
96.1　样式 .prompt-library .pl-item strong
97.1　样式 .prompt-library .pl-item span,.prompt-library .pl-info
98.1　样式 .prompt-library .pl-content
99.1　样式 .prompt-library .pl-main:has(.pl-list:empty)
100.1　样式 .prompt-library .pl-side:has(.pl-list:empty)
101.1　样式 .prompt-library .pl-version
102.1　样式 body .prompt-library :is(.pl-name,.pl-text)
107.1　样式 body .prompt-library .pl-name
111.1　样式 body .prompt-library .pl-name:focus-visible
112.1　样式 body .prompt-library :is(.pl-text,.pl-name)::placeholder
113.1　样式 body .prompt-library .pl-text
117.1　样式 body .prompt-library .pl-text:focus-visible
118.1　样式 .prompt-library .pl-info
119.1　样式 .prompt-library .pl-count
120.1　样式 .prompt-library .pl-footer
121.1　样式 .prompt-library .pl-message
122.1　样式 .prompt-library .pl-message:empty
123.1　样式 .prompt-library .pl-message[data-error=true]
124.1　样式 .prompt-library .pl-buttons,.prompt-library .pl-confirm
126.1　条件或定义 @media(max-width:630px)
127.3　样式 body dialog.prompt-library
127.30　变量 --pl-pad　14px
128.3　样式 .prompt-library .pl-header,.prompt-library .pl-footer
129.3　样式 .prompt-library .pl-main
130.3　样式 .prompt-library .pl-side
131.3　样式 body .prompt-library .pl-side:has(.pl-item:nth-child(3)) :is(.pl-prev,.pl-next)
132.3　样式 .prompt-library .pl-list
133.3　样式 body .prompt-library button.pl-item
134.3　样式 body .prompt-library button.pl-item:only-child
135.3　样式 body .prompt-library button
136.3　样式 .prompt-library .pl-content
137.3　样式 body #onboarding #prompt-settings .prompt-actions
138.3　样式 body #onboarding #prompt-settings .prompt-actions button
140.1　条件或定义 @media(max-height:460px)
141.3　样式 body dialog.prompt-library
142.3　样式 .prompt-library .pl-header,.prompt-library .pl-footer,.prompt-library .pl-side,.prompt-library .pl-content
143.3　样式 body .prompt-library .pl-name
145.1　条件或定义 @media(max-height:320px)
146.3　样式 body dialog.prompt-library[open]
148.1　条件或定义 @media(max-width:420px)
149.3　样式 .prompt-library .pl-buttons,.prompt-library .pl-confirm
150.3　样式 .prompt-library .pl-info
151.3　样式 .prompt-library .pl-tip
152.3　样式 body .prompt-library button
153.3　样式 body :is(.ce-profile .ce-prompt-tools,#onboarding #prompt-settings .prompt-actions)>button[aria-haspopup=dialog]
157.1　条件或定义 @media(prefers-reduced-motion:reduce)
157.39　样式 body .prompt-library button
160.1　样式 body.settings-extension #onboarding #settings-body #prompt-settings:not([hidden]), body.settings-extension #onboarding #settings-body #prompt-settings .prompt-panel:not([hidden])
164.1　样式 body.settings-extension #onboarding #settings-body #prompt-settings .prompt-panel textarea[id$="prompt-editor"]
167.1　样式 body.settings-extension #onboarding #settings-body #prompt-settings .prompt-actions
170.1　样式 body.settings-extension #onboarding #prompt-settings .prompt-panel > :not(textarea)
171.1　条件或定义 @media(max-width:380px)
172.3　样式 body.settings-extension #onboarding #prompt-settings .prompt-actions [role=status]:not(:empty)
```

## prompt-library.mjs

`核心/OS/Client/Desktop/ui/prompt-library.mjs`

产品与共享层 · 原清单未列入 · 直接引用 prompts.mjs、contacts.mjs

```text
29.18　创建或交互 doc.createElement　'dialog'
30.3　动态状态 dialog.className　'prompt-library'
31.3　动态状态 dialog.dataset.kind　kind
32.3　创建或交互 dialog.setAttribute　'aria-label'
33.3　动态状态 dialog.innerHTML　  <header class="pl-header"> <h2></h2><span class="pl-section"></span> <button type="button" class="pl-new" hidden> <svg viewBo…
34.5　标记 header.pl-header
35.7　标记 h2
35.16　标记 span.pl-section
36.7　标记 button.pl-new　button
37.9　标记 svg
37.152　标记 path
40.7　标记 button.pl-close　关闭 · 关闭 · button
41.9　标记 svg
41.152　标记 path
44.5　标记 div.pl-main
45.7　标记 aside.pl-side
46.9　标记 button.pl-prev　上一项 · button
47.11　标记 svg
47.178　标记 path
49.9　标记 div.pl-list.soft-scroll　group
50.9　标记 button.pl-next　下一项 · button
51.11　标记 svg
51.178　标记 path
54.7　标记 div.pl-content
55.9　标记 input.pl-name　模板名称 · text
56.9　标记 div.pl-version
57.9　标记 textarea.pl-text.soft-scroll　编辑提示词
60.5　标记 footer.pl-footer
61.7　标记 div.pl-info
61.28　标记 output.pl-count
61.78　标记 span.pl-tip
62.7　标记 div.pl-message　status
63.7　标记 div.pl-buttons
64.9　标记 button.pl-delete　button
65.9　标记 button.pl-save　button
66.9　标记 button.pl-use　button
68.7　标记 div.pl-confirm
69.9　标记 button.pl-back　button
70.9　标记 button.pl-ok　button
73.24　创建或交互 dialog.querySelector　'.pl-' + name
79.3　创建或交互 dialog.querySelector　'h2'
82.3　创建或交互 list.setAttribute　'aria-label'
85.3　创建或交互 use.setAttribute　'aria-description'
92.5　动态状态 message.dataset.error　String(error)
94.5　动态状态 find('info').hidden　!!text
98.5　动态状态 find('main').inert　locked
99.5　动态状态 find('close').disabled　busy
100.5　动态状态 buttons.hidden　!!decision
101.5　动态状态 confirm.hidden　!decision
102.5　动态状态 add.disabled　locked
103.5　动态状态 remove.disabled　locked
104.5　动态状态 body.disabled　name.disabled = !chosen || locked
104.21　动态状态 name.disabled　!chosen || locked
105.5　动态状态 use.disabled　!chosen || locked
106.5　动态状态 remove.hidden　!templates || !chosen?.id || !!chosen.builtin
107.5　动态状态 save.hidden　!templates || !chosen || !!chosen.builtin
108.5　动态状态 save.disabled　locked || !name.value.trim() || !body.value.trim() || (!!chosen?.id && !changed())
128.22　创建或交互 list.querySelector　'[aria-pressed=true]'
142.5　动态状态 name.hidden　!editableName
144.5　动态状态 version.hidden　!!row
146.5　动态状态 body.hidden　!row
147.5　创建或交互 body.setAttribute　'aria-description'
152.5　动态状态 prev.disabled　selected<=0
153.5　动态状态 next.disabled　selected>=items.length-1
155.7　创建或交互 button.setAttribute　'aria-pressed'
156.7　动态状态 button.tabIndex　i===Math.max(0,selected) ? 0 : -1
165.3　动态状态 prev.onclick　() => list.children[items.indexOf(chosen)-1]?.click()
166.3　动态状态 next.onclick　() => list.children[items.indexOf(chosen)+1]?.click()
169.3　创建或交互 list.addEventListener　'keydown'
183.5　创建或交互 list.replaceChildren　...items.map(row => { const button = doc.createElement('button'); button.type = 'button'; button.className = 'pl-item'; const l…
184.22　创建或交互 doc.createElement　'button'
186.7　动态状态 button.className　'pl-item'
187.21　创建或交互 doc.createElement　'strong'
187.58　创建或交互 doc.createElement　'span'
192.7　动态状态 button.onclick　() => { if (row !== chosen) leave(() => { select(row); focusRow(button); }); }
198.5　动态状态 add.hidden　!templates
222.26　创建或交互 list.querySelector　'[aria-pressed=true]'
231.3　动态状态 add.onclick　() => { if (chosen?.builtin) startNew(); else leave(startNew); }
235.3　动态状态 save.onclick　() => run('正在保存模板…', async () => { const title = name.value.trim(); const result = await request('put', { ...(chosen.id ? {id:c…
246.3　动态状态 remove.onclick　() => decide('删除模板“' + chosen.name + '”？', '确认删除', () => run('正在删除…', async () => { const result = await request('delete', {id:…
262.3　动态状态 use.onclick　() => { if (normal(initial) !== normal(saved) && body.value !== normal(initial)) { decide('替换当前分区尚未保存的草稿？','替换草稿',applyText); }…
267.3　动态状态 body.oninput　name.oninput = () => { feedback(); controls(); }
267.18　动态状态 name.oninput　() => { feedback(); controls(); }
268.3　动态状态 find('ok').onclick　() => answer(true)
269.3　动态状态 find('back').onclick　() => answer(false)
271.3　动态状态 find('close').onclick　dismiss
272.3　创建或交互 dialog.addEventListener　'cancel'
273.3　创建或交互 dialog.addEventListener　'keydown'
284.3　创建或交互 dialog.addEventListener　'close'
286.3　创建或交互 dialog.showModal
```

## prompt-sections.mjs

`核心/OS/Client/Desktop/ui/prompt-sections.mjs`

产品与共享层 · 原清单未列入 · 直接引用 prompt-library.cjs、prompt-sections.cjs、role-profile.cjs、contacts.mjs

```text
1.1　界面模块 prompt-sections.mjs
```

## prompts.mjs

`核心/OS/Client/Desktop/ui/prompts.mjs`

产品与共享层 · 原登记消费 ctrl.tabs、fb.inline-feedback · 直接引用 settings-controller.mjs

```text
15.19　创建或交互 doc.getElementById　id
43.7　动态状态 el.hidden　base?.original===undefined
44.7　创建或交互 el.querySelector　'pre'
48.15　动态状态 save.disabled　busy||conflict||!base||!dirty()&&!base.migration
49.57　动态状态 button.disabled　busy||conflict||!base
59.17　动态状态 field.disabled　true
63.64　动态状态 $(conflictId).hidden　true
69.26　动态状态 field.disabled　!base
96.42　动态状态 $(conflictId).hidden　false
102.20　动态状态 $(rebaseId).onclick　async()=>{ if(busy||!conflict)return; if(!inspected){busy=true;try{await inspect();}finally{busy=false;}return;} base=inspected…
105.69　动态状态 $(conflictId).hidden　true
108.16　动态状态 history.onclick　()=>openLibrary('history')
109.18　动态状态 templates.onclick　()=>openLibrary('templates')
110.14　动态状态 field.oninput　()=>{if(status)status.textContent=dirty()?'尚未保存':'';controls();}
111.13　动态状态 save.onclick　()=>commit()
129.28　动态状态 $(key+'-tab').onclick　()=>{ activeMode=key; for(const [name] of modes){ const tab=$(name+'-tab'),active=key===name; $(name+'-prompts').hidden=!active…
133.7　动态状态 $(name+'-prompts').hidden　!active
134.7　创建或交互 tab.setAttribute　'aria-selected'
134.56　动态状态 tab.tabIndex　active?0:-1
```

## settings-controller.mjs

`核心/OS/Client/Desktop/ui/settings-controller.mjs`

产品与共享层 · 原清单未列入 · 直接引用 settings.mjs

```text
1.1　界面模块 settings-controller.mjs
```

## settings-extension.css

`核心/OS/Client/Desktop/ui/settings-extension.css`

产品与共享层 · 原清单未列入

```text
13.1　样式 #settings-view
15.1　样式 #settings-surface
16.1　样式 body.settings-extension[data-placement=attached] #status-anchor
17.1　样式 body.settings-extension[data-placement=attached] :is(#minimize-window,#maximize-window,#settings-extension-home,#brand-title)
19.1　样式 html:has(> body.settings-extension[data-placement]), body.settings-extension[data-placement]
21.1　样式 body.settings-extension[data-placement]::before, body.settings-extension[data-placement]::after
25.1　样式 body.settings-extension .settings-workspace-backdrop
28.1　样式 body.settings-extension[data-placement=attached] .settings-workspace-backdrop:not([hidden])
29.1　样式 body.settings-extension .settings-workspace-backdrop::before
30.1　样式 body.settings-extension
30.27　变量 --rail-width　0px
31.1　样式 body.settings-extension #status-anchor
32.1　样式 body.settings-extension #view-surface
33.1　样式 body.settings-extension #view-content
34.1　样式 body.settings-extension:not(.has-space-background) #view-surface::before
38.1　样式 body.settings-extension #view-content > #onboarding
39.1　样式 body.settings-extension #onboarding #settings-body
41.1　样式 body.settings-extension #onboarding #settings-body:has(#prompt-settings:not([hidden]))
44.1　样式 body.settings-extension #onboarding #prompt-settings:not([hidden])
45.1　样式 body.settings-extension #onboarding #prompt-settings .settings-head,body.settings-extension #onboarding #prompt-layers,body.settings-extension #onboarding .prompt-actions
46.1　样式 body.settings-extension #onboarding #prompt-settings .prompt-area
48.1　样式 body.settings-extension #onboarding #prompt-settings #prompt-editor
51.1　样式 body.settings-extension #onboarding #prompt-settings #prompt-editor:focus
52.1　样式 body.settings-extension #onboarding .prompt-actions
53.1　样式 body.settings-extension #close-onboarding
55.1　样式 body.settings-extension #close-window
56.1　样式 body.settings-extension #settings-extension-actions
57.1　样式 body.settings-extension #status-anchor .window-controls
58.1　样式 body.settings-extension #settings-extension-actions button
59.1　样式 body.settings-extension #settings-extension-position
60.1　样式 #settings-extension-status:empty
61.1　样式 #settings-extension-status[data-error=true]
62.1　样式 body.settings-extension[data-visible=false] *
68.1　条件或定义 @property --settings-overlay-space
69.1　样式 body.settings-extension[data-overlay-wide=true] #onboarding #settings-body:not(:has(#prompt-settings:not([hidden])))
70.1　样式 body.settings-extension[data-overlay-wide=true] #onboarding #settings-body:not(:has(#prompt-settings:not([hidden])))::after
70.126　变量 --settings-overlay-space　inherit
72.1　条件或定义 @media(min-width:761px)
73.2　样式 body.settings-extension[data-overlay-nav=true] #onboarding .onboard-header
75.1　条件或定义 @media(max-width:760px)
76.2　样式 body.settings-extension #view-content > #onboarding
77.2　样式 body.settings-extension #onboarding .settings-tabs
78.2　样式 body.settings-extension #onboarding .onboard-header .settings-tabs
81.2　样式 body.settings-extension #onboarding .onboard-header .settings-tabs button
85.1　条件或定义 @media(max-width:500px)
86.2　样式 body.settings-extension #onboarding .onboard-header .settings-tabs button
88.1　条件或定义 @media(max-width:760px)
90.2　样式 body.settings-extension #onboarding #prompt-settings:not([hidden]), body.settings-extension #onboarding #prompt-settings .prompt-panel:not([hidden])
94.2　样式 body.settings-extension #onboarding .settings-tabs button[aria-selected=true]::before
95.2　样式 body.settings-extension #onboarding #settings-body
97.2　样式 body.settings-extension #onboarding .profile-card + .profile-card
98.2　样式 body.settings-extension #settings-extension-position
99.2　样式 body.settings-extension #onboarding .settings-actions [role=status]
101.1　条件或定义 @media(max-height:560px) and (min-width:560px) and (max-width:860px)
102.2　样式 body.settings-extension #onboarding .profile-card + .profile-card
106.1　条件或定义 @media(max-height:340px)
107.2　样式 body.settings-extension #view-content > #onboarding
108.2　样式 body.settings-extension #onboarding #settings-body
109.2　样式 body.settings-extension #onboarding .settings-tabs button
110.2　样式 body.settings-extension #onboarding .settings-head
111.2　样式 body.settings-extension #onboarding .settings-head h2
112.2　样式 body.settings-extension #onboarding #prompt-layers
113.2　样式 body.settings-extension #onboarding #prompt-layers button
114.2　样式 body.settings-extension #onboarding #prompt-settings .prompt-area
115.2　样式 body.settings-extension #onboarding #prompt-settings #prompt-editor
116.2　样式 body.settings-extension #onboarding #settings-body .prompt-actions
119.1　样式 .update-actions
124.1　样式 body.settings-extension[data-placement=attached] #onboarding :is(.settings-area,.catalog-panel,.appearance-preview)
125.1　样式 body.settings-extension #onboarding #prompt-settings .settings-head
127.1　样式 body.settings-extension #onboarding #prompt-settings .prompt-panel:not([hidden])
128.1　样式 body.settings-extension #onboarding #prompt-settings .prompt-panel[hidden]
129.1　样式 body.settings-extension #onboarding #prompt-settings .prompt-panel textarea
134.1　样式 body.settings-extension #onboarding #prompt-settings .prompt-panel textarea:focus-visible
135.1　样式 body.settings-extension #onboarding .prompt-actions
136.1　样式 body.settings-extension #onboarding #prompt-latest
139.1　样式 body.settings-extension #view-content #onboarding
139.52　变量 --settings-surface　var(--s-glass-face)
139.91　变量 --settings-edge　var(--s-glass-edge)
139.127　变量 --settings-shadow　var(--s-glass-depth)
140.1　样式 body.settings-extension #onboarding .prompt-panel textarea, body.settings-extension #onboarding :is(input:not([type]),input[type=text],input[type=password],input[type=url],input[type=search]):not(.range-…
147.1　样式 body.settings-extension #onboarding :is(input:not([type]),input[type=text],input[type=password],input[type=url],input[type=email],input[type=search],input[type=tel]):not(.range-number,.identity-controls …
150.1　样式 body.settings-extension #onboarding #provider-add-area .provider-add
153.1　样式 body.settings-extension #onboarding #provider-add-area :is(.glass-select,input:not(.glass-select-native))
156.1　样式 body.settings-extension #onboarding #provider-add-area :is(.glass-select,input):hover:not(:disabled)
159.1　样式 body.settings-extension #onboarding #provider-add-area :is(.glass-select,input):is(:focus-visible,[aria-expanded=true])
162.1　样式 body.settings-extension #onboarding #provider-add-area .add-line
163.1　样式 body.settings-extension #onboarding #provider-add-submit
164.1　样式 body.settings-extension #onboarding .glass-select,body.settings-extension #onboarding #look-fields .glass-select
165.1　样式 body.settings-extension #onboarding .role-box .glass-select
166.1　样式 body.settings-extension #onboarding .role-box .glass-select:hover:not(:disabled)
167.1　样式 body.settings-extension #onboarding .role-box .glass-select:is(:focus-visible,[aria-expanded=true])
168.1　样式 body.settings-extension #onboarding #prompt-settings .prompt-panel textarea[id$=prompt-editor]
173.1　样式 body.settings-extension .glass-select-option
174.1　样式 body.settings-extension .glass-select-option[aria-selected=true]
175.1　条件或定义 @media(prefers-reduced-motion:reduce)
175.39　样式 body.settings-extension #onboarding .settings-head .ui-tabs button
177.1　样式 body.settings-extension #onboarding .settings-tabs
178.1　样式 body.settings-extension #updates-tab[data-available=true] span::after
179.1　样式 body.settings-extension #onboarding #updates-settings .settings-head
180.1　条件或定义 @media(max-width:370px)
181.2　样式 body.settings-extension #onboarding .onboard-header .settings-tabs button
182.2　样式 body.settings-extension #onboarding .onboard-header .settings-tabs button span
184.1　样式 body.settings-extension #onboarding .settings-head :is(#look-tabs,#prompt-modes)
185.1　样式 body.settings-extension #onboarding .add-line>label:not([hidden])
186.1　样式 body.settings-extension #onboarding .add-line :is(input:not([type=hidden]),button.glass-select,#provider-add-submit)
188.1　样式 body.settings-extension #onboarding .model-editor input[type=text].me-length, body #onboarding .model-editor input[type=text].me-length
195.1　样式 body.settings-extension #onboarding .model-editor input[type=text].me-length:hover:not(:focus), body #onboarding .model-editor input[type=text].me-length:hover:not(:focus)
200.1　样式 body.settings-extension #onboarding .model-editor input[type=text].me-length:focus, body #onboarding .model-editor input[type=text].me-length:focus
206.1　样式 body.settings-extension #onboarding #links-body[data-busy=true]
207.1　样式 body.settings-extension #onboarding [data-loading=true] #request-rows, body.settings-extension #onboarding [data-loading=true] #request-summary
209.1　样式 body.settings-extension #onboarding .me-detail-body
210.1　样式 body.settings-extension #onboarding .me-facts
211.1　样式 body.settings-extension #onboarding .me-facts dd
212.1　样式 body.settings-extension #onboarding .me-foot button
213.1　样式 body.settings-extension #onboarding .glass-select:not(.role-box .glass-select):not(:hover):not(:focus-visible):not([aria-expanded=true]):not([aria-invalid=true])
214.1　样式 body.settings-extension #onboarding :is(input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]),textarea,.glass-select)[aria-invalid=true], body.settings-extension #onboarding #l…
218.1　样式 body.settings-extension #onboarding :is(.media-source,.primary-pill,.glass-pill,.role-tab,.look-tab,.settings-save)
219.1　条件或定义 @media(prefers-reduced-motion:no-preference)
220.2　样式 body.settings-extension:not(.reduce-motion) #onboarding :is(.media-source,.primary-pill,.glass-pill,.role-tab,.look-tab,.settings-save):active:not(:disabled)
221.2　样式 body.settings-extension:not(.reduce-motion) .me-details[open] .me-detail-body
223.1　条件或定义 @keyframes settings-reveal
223.28　样式 from
223.60　样式 to
```

## settings-page.mjs

`核心/OS/Client/Desktop/ui/settings-page.mjs`

产品与共享层 · 原清单未列入 · 直接引用 browser.mjs、conversation-surface.mjs、module-container.mjs、module-page.mjs、app.mjs

```text
33.33　创建或交互 doc.getElementById　'settings-surface'
33.78　创建或交互 doc.getElementById　'api-bubble'
74.33　动态状态 host.style.height　'100%'
147.3　创建或交互 entry.setAttribute　'aria-expanded'
148.3　动态状态 entry.hidden　detached
149.59　动态状态 entry.parentElement.hidden　detached
162.2　创建或交互 doc.addEventListener　'workspace-view-request'
164.2　创建或交互 doc.addEventListener　'visibilitychange'
165.2　创建或交互 doc.addEventListener　'workspace-view-change'
165.57　创建或交互 doc.addEventListener　'workspace-modal-change'
165.113　创建或交互 doc.addEventListener　'workspace-overlay-bounds'
165.172　创建或交互 win.addEventListener　'resize'
165.213　创建或交互 win.addEventListener　'focus'
```

## settings-sync.mjs

`核心/OS/Client/Desktop/ui/settings-sync.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
38.3　创建或交互 doc?.addEventListener　'workspace-view-change'
```

## settings-window.html

`核心/OS/Client/Desktop/ui/settings-window.html`

产品与共享层 · 原清单未列入

```text
5.1　标记 body
6.1　标记 header#status-anchor.module-bar.topbar
7.1　标记 div.module-brand
8.3　标记 button.module-mark.topbar-icon　button
9.3　标记 strong#module-title
11.1　标记 div#window-drag-region.module-spacer
12.7　标记 div#session-indicators.session-indicators　当前会话
14.9　标记 span.model-slot
14.34　标记 button#model-display.topbar-icon.model-readout　切换当前会话模型 · button
14.154　标记 svg
14.198　标记 path.model-orbit
14.304　标记 span#model-name
15.9　标记 button#usage-anchor.topbar-icon.usage-readout　当前会话用量 · button
15.103　标记 svg
15.147　标记 path.usage-meter
15.209　标记 span#usage-total.usage-total
15.259　标记 span#usage-current.usage-current
15.313　标记 span.status-readout
15.349　标记 span#input-count
15.379　标记 span#output-count
15.410　标记 span#cache-count
15.440　标记 span#compression-count
17.1　标记 button#module-bell.topbar-icon　系统信息 · 系统信息 · button
17.98　标记 svg
17.142　标记 path
17.244　标记 path
18.1　标记 button#account-status.account-status　Aieyra 账号 · button
18.96　标记 span.account-status-avatar
19.1　标记 nav.window-controls　窗口
20.1　标记 button#module-dock　放回 OS · 放回 OS · button
20.73　标记 svg
20.117　标记 path
21.1　标记 button#minimize-window　最小化 · button
21.61　标记 svg
21.105　标记 path
22.1　标记 button#maximize-window　最大化 · button
22.61　标记 svg
22.105　标记 rect
23.1　标记 button#close-window　关闭 · button
23.57　标记 svg
23.101　标记 path
24.16　标记 p#module-notice　status
```

## settings-window.mjs

`核心/OS/Client/Desktop/ui/settings-window.mjs`

产品与共享层 · 原清单未列入

```text
15.40　创建或交互 document.getElementById　id
28.3　动态状态 button.hidden　!value.total
29.3　创建或交互 button.classList.toggle　'unread'
31.3　创建或交互 button.setAttribute　'aria-label'
37.2　动态状态 button.onclick　()=>void open()
42.4　动态状态 button.hidden　false
53.3　创建或交互 document.addEventListener　'keydown'
64.2　动态状态 $(id).onclick　async()=>{try{const result=await api[method]();if(result?.ok===false)throw Error(result.error);}catch(error){notice(error.messa…
66.1　创建或交互 window.addEventListener　'beforeunload'
```

## settings.css

`核心/OS/Client/Desktop/ui/settings.css`

产品与共享层 · 原登记消费 token.glass

```text
15.1　样式 body #view-content > #onboarding
15.36　变量 --s-face　#ffffff0b
15.56　变量 --s-face-2　#ffffff12
15.78　变量 --s-line　#ffffff19
15.98　变量 --s-line-2　#ffffff29
15.120　变量 --s-accent　#b1d0e0
16.3　变量 --settings-surface　linear-gradient(120deg,#d4ebff12,#d4ebff06),rgba(39,59,73,.54)
17.3　变量 --settings-edge　inset 0 0 0 1px var(--s-line)
18.3　变量 --settings-shadow　none
22.1　样式 body #onboarding #settings-body
23.3　变量 --text　#fff
23.15　变量 --text-2　#eff7ff
23.32　变量 --text-3　#d6edff
24.3　变量 --ui-text　var(--text)
24.25　变量 --ui-text-2　var(--text-2)
24.51　变量 --ui-text-3　var(--text-3)
26.1　样式 #model-sync-summary
27.1　样式 body.settings-extension.has-space-background #view-content > #onboarding
33.1　样式 body #onboarding .settings-tabs
34.1　样式 body #onboarding .settings-tabs button
35.1　样式 body #onboarding .settings-tabs button svg
36.1　样式 body #onboarding .settings-tabs button:hover
37.1　样式 body #onboarding .settings-tabs button:hover svg
38.1　样式 body #onboarding .settings-tabs button:active:not(:disabled)
39.1　样式 body #onboarding .settings-tabs button[aria-selected=true]
40.1　样式 body #onboarding .settings-tabs button[aria-selected=true]::before
41.1　样式 body.settings-extension #onboarding .settings-head h2
42.1　样式 body #onboarding :is(input,textarea)::placeholder
43.1　样式 body #onboarding button:disabled
44.1　样式 body #onboarding button:disabled:not([aria-busy=true])
45.1　样式 body #onboarding button[aria-busy=true]
46.1　样式 body #onboarding :is(.settings-actions button:not(.quiet,.text-button),.primary-pill,.picker-save,.picker-toggle[data-added=true],.picker-check[aria-checked=true]):not([data-saved=true],[data-saved=false…
47.1　样式 body #onboarding :is(.settings-actions button:not(.quiet,.text-button),.primary-pill,.picker-save,.picker-toggle[data-added=true],.picker-check[aria-checked=true]):not([data-saved=true],[data-saved=false…
48.1　样式 body #onboarding :is(.settings-actions button:not(.quiet,.text-button),.primary-pill,.picker-save):active:not(:disabled)
49.1　样式 body #onboarding #provider-add-submit
50.1　样式 body #onboarding #provider-add-submit:hover:not(:disabled)
51.1　样式 body #onboarding dialog.model-picker .picker-check:not([aria-checked=true]) > svg
52.1　样式 body #onboarding :is([data-error=true],[role=alert],.error)
53.1　样式 body.settings-extension .glass-select-option[aria-disabled=true]
54.1　样式 body.settings-extension .glass-select-desc:empty::before
56.1　样式 body #onboarding .settings-tabs #control-slot
57.1　样式 body #onboarding .settings-tabs > :not(.settings-tool-entry) + .settings-tool-entry
59.1　样式 body #onboarding button:focus-visible
60.1　样式 body:not([data-input-mode=keys]) #onboarding .settings-tabs button:focus-visible
63.1　样式 body #onboarding #settings-body
64.1　样式 body #onboarding .memory-row
65.1　样式 body #onboarding .memory-row :is(input,select)
66.1　样式 body #onboarding #memory-settings textarea
67.1　样式 body #onboarding #memory-settings :is(#memory-context,#memory-clean-preview)
68.1　样式 body #onboarding .memory-hint,body #onboarding #memory-overview
69.1　样式 body #onboarding #memory-settings .memory-option
70.1　样式 body #onboarding #memory-settings .memory-option input
71.1　样式 body #onboarding .memory-actions
72.1　样式 body #onboarding #memory-status
73.1　样式 body #onboarding #memory-status[data-error=true]
74.1　样式 body #onboarding .memory-record-list
75.1　样式 body #onboarding .memory-record-list button
76.1　样式 body #onboarding .memory-record-detail
77.1　样式 body #onboarding .runtime-prompts :is(select,textarea)
78.1　样式 body #onboarding #prompt-settings .runtime-prompts textarea
79.1　样式 body #onboarding .runtime-prompt-path
80.1　样式 body #onboarding #settings-body > :is(section,form)
81.1　样式 body #onboarding .settings-area
82.1　样式 body #onboarding .area-head h3
83.1　样式 body #onboarding .area-head p
86.1　样式 body #onboarding label
87.1　样式 body #onboarding :is(input:not([type=checkbox]):not([type=color]):not([type=range]),select)
88.1　样式 body #onboarding input[type=number]:is(input,:hover,:focus)
89.1　样式 body #onboarding select
90.1　样式 body #onboarding select option
91.1　样式 body #onboarding :is(input:not([type=checkbox]):not([type=color]):not([type=range]),select):hover:not(:disabled)
92.1　样式 body #onboarding :is(input:not([type=checkbox]):not([type=color]):not([type=range]),select):focus
95.1　样式 body #onboarding .slider-field
96.1　样式 body #onboarding .slider-field input[type=range]
97.1　样式 body #onboarding .slider-field > span:first-of-type
98.1　样式 body #onboarding .slider-field output
99.1　样式 body #onboarding .range-recommended
100.1　样式 body #onboarding .range-recommended:hover,body #onboarding .range-recommended:focus-visible
101.1　样式 body #onboarding .slider-field .range-recommended
102.1　样式 body #onboarding .look-grid .slider-field > span:first-of-type
103.1　样式 body #onboarding .range-recommended[aria-pressed=true]
106.1　样式 body #onboarding :is(.secondary,.quiet):not(.settings-tabs button,.settings-actions button,.settings-head-actions button)
107.1　样式 body #onboarding :is(.secondary,.quiet):not(.settings-tabs button,.settings-actions button,.settings-head-actions button):hover:not(:disabled)
108.1　样式 body #onboarding .text-button:not(.settings-actions button)
109.1　样式 body #onboarding .text-button:not(.settings-actions button):hover:not(:disabled)
110.1　样式 body #onboarding .button-row
111.1　样式 body #onboarding .button-row > button
112.1　样式 body #onboarding .settings-actions
113.1　样式 body #onboarding .settings-actions [role=status]
114.1　样式 body #onboarding :is(.settings-actions,.settings-head-actions,[id$="prompt-conflict"]):not(.ui-pages) > button:not([hidden],.icon-button,.ui-icon-button)
120.1　样式 body #onboarding .profile-pair
121.1　样式 body #onboarding .profile-card
122.1　样式 body #onboarding .profile-card + .profile-card
123.1　样式 body #onboarding .profile-card .field
124.1　样式 body #onboarding .profile-card .text-button
125.1　样式 body #onboarding .profile-card[data-empty=true] .text-button
126.1　样式 body #onboarding .avatar-slot
127.1　样式 body #onboarding .avatar-slot img
128.1　样式 body #onboarding .avatar-initial
129.1　样式 body #onboarding .avatar-slot img:not([hidden]) + .avatar-initial
131.1　样式 body #onboarding .profile-card.eyra[data-empty=true] .avatar-slot
132.1　样式 body #onboarding .profile-card.eyra[data-empty=true] .avatar-initial
133.1　样式 body #onboarding .avatar-slot:focus-visible
135.1　样式 body #onboarding .background-grid
136.1　样式 body #onboarding .background-preview
137.1　样式 body #onboarding .background-preview .bg-image
138.1　样式 body #onboarding .background-preview .bg-veil
139.1　样式 body #onboarding .background-preview[data-empty=true] :is(.bg-image,.bg-veil)
140.1　样式 body #onboarding .background-preview .bg-ball
141.1　样式 body #onboarding .background-preview .bg-empty
142.1　样式 body #onboarding .background-preview:not([data-empty=true]) .bg-empty
143.1　样式 body #onboarding .background-controls
145.1　条件或定义 @media (max-width:860px)
146.3　样式 body #onboarding .profile-pair
147.3　样式 body #onboarding .profile-card + .profile-card
153.1　样式 body #onboarding #appearance-settings .appearance-preview
154.1　样式 body #onboarding #appearance-settings .appearance-preview #appearance-sample-text > :first-child
155.1　样式 body #onboarding .region-chips
156.1　样式 body #onboarding .region-chips .region-chip
157.1　样式 body #onboarding .region-chips .region-chip:hover
158.1　样式 body #onboarding .region-chips .region-chip[aria-selected=true]
159.1　样式 body #onboarding .group-grid
160.1　样式 body #onboarding .appearance-group .select-field
161.1　样式 body #onboarding .color-field
162.1　样式 body #onboarding .color-field input[type=color]
163.1　样式 body #onboarding .color-field input[type=color]::-webkit-color-swatch
164.1　条件或定义 @media (max-width:860px)
164.28　样式 body #onboarding .group-grid
167.1　样式 body #onboarding #prompt-layers .layer-state
168.1　样式 body #onboarding .prompt-area
169.1　样式 body #onboarding .prompt-editor-frame
171.1　样式 body #onboarding .prompt-editor-frame:focus-within
172.1　样式 body #onboarding #prompt-editor
173.1　样式 body #onboarding #prompt-editor:focus
176.1　样式 body #onboarding #connect-form
177.1　样式 body #onboarding #connect-form .settings-area:not(:has(label:not([hidden]),section:not([hidden])))
178.1　样式 body #onboarding #connect-form #account-pane
179.1　样式 body #onboarding #connect-form .model-controls
180.1　样式 body #onboarding #connect-form #model-parameters
181.1　样式 body #onboarding #connect-form .catalog-line
182.1　样式 body #onboarding #connect-form :is(#onboard-status,#response-observation)
183.1　样式 body #onboarding #connect-form :is(#onboard-status,#response-observation):empty
186.1　样式 body #view-content > #onboarding
187.1　样式 body #onboarding #appearance-fields
188.1　样式 body #onboarding #appearance-settings .appearance-window
189.1　样式 body #onboarding .appearance-group .group-grid, body #onboarding .appearance-window .group-grid
190.1　样式 body #onboarding .appearance-group:first-child .group-grid
191.1　样式 body #onboarding .slider-field
192.1　条件或定义 @media (max-width:980px)
192.28　样式 body #onboarding .appearance-group .group-grid, body #onboarding .appearance-window .group-grid
194.1　样式 body #onboarding .appearance-group:nth-child(3) .group-grid
195.1　样式 body #onboarding .color-field
198.1　样式 body #onboarding .settings-head p
199.1　样式 body #onboarding .settings-area
200.1　样式 body #onboarding .area-head
201.1　样式 body #onboarding .area-head p
202.1　样式 body #onboarding .settings-tabs > :not(.settings-tool-entry) + .settings-tool-entry
205.1　样式 body #onboarding .profile-pair
206.1　样式 body #onboarding .profile-card
207.1　样式 body #onboarding .profile-card + .profile-card
208.1　样式 body #onboarding .profile-card .text-button
209.1　样式 body #onboarding .avatar-slot
210.1　样式 body #onboarding .avatar-slot:focus-visible
211.1　样式 body #onboarding :is(#display-name,#eyra-display-name)
212.1　样式 body #onboarding :is(#display-name,#eyra-display-name):hover:not(:focus)
213.1　样式 body #onboarding :is(#display-name,#eyra-display-name):focus
214.1　条件或定义 @media (max-width:860px)
214.28　样式 body #onboarding .profile-pair
214.75　样式 body #onboarding .profile-card + .profile-card
217.1　样式 body #onboarding .group-grid
218.1　样式 body #onboarding .color-field
219.1　样式 body #onboarding .color-field input[type=color]
220.1　样式 body #onboarding .color-field input[type=color]::-webkit-color-swatch-wrapper
223.1　样式 body #onboarding #prompt-layers
224.1　样式 body #onboarding .prompt-actions
227.1　样式 body #onboarding .settings-head .account-chip
228.1　样式 body #onboarding .account-chip .account-avatar
229.1　样式 body #onboarding .account-chip[data-signed-in=true] .account-avatar
230.1　样式 body #onboarding .account-chip .account-text
231.1　样式 body #onboarding .account-chip #account-identity
232.1　样式 body #onboarding .account-chip #account-balance
233.1　样式 body #onboarding .account-chip #account-balance:empty
234.1　样式 body #onboarding .account-chip button
235.1　样式 body #onboarding .account-chip #account-login
236.1　样式 body #onboarding .account-chip #account-logout
237.1　样式 body #onboarding .account-chip #account-logout:hover
238.1　样式 body #onboarding #connect-form #account-pane:not([hidden])
239.1　样式 body #onboarding #connect-form #account-status
240.1　样式 body #onboarding #connect-form #account-status:empty
241.1　样式 body #onboarding #connect-form .model-controls
242.1　样式 body #onboarding #connect-form #model-field
243.1　样式 body #onboarding #connect-form .catalog-line
244.1　样式 body #onboarding #connect-form #model-parameters
245.1　样式 body #onboarding #connect-form #model-parameters[hidden]
246.1　样式 body #onboarding #connect-form #parameter-fields
247.1　样式 body #onboarding #connect-form #parameter-fields > *
250.1　样式 .glass-select-native
251.1　样式 body #onboarding .glass-select .glass-select-value
252.1　样式 .glass-select-list[data-side=up]
253.1　样式 .glass-select-list.shown
254.1　样式 .glass-select-option[aria-disabled=true]
255.1　样式 body.reduce-motion .glass-select-list
258.1　样式 body #onboarding #settings-body :is(.settings-actions,.connection-actions,.profile-actions,.prompt-actions,.appearance-actions)
259.1　样式 body #onboarding .appearance-group .group-grid
260.1　样式 body #onboarding .appearance-group .color-field
266.1　样式 body #onboarding .settings-head .account-menu
267.1　样式 body #onboarding .account-menu .account-avatar
268.1　样式 body #onboarding .account-menu[data-signed-in=true] .account-avatar
269.1　样式 body #onboarding .account-menu .account-avatar:focus-visible
270.1　样式 body #onboarding .account-pop
271.1　样式 body #onboarding .account-pop::before
272.1　样式 body #onboarding .account-menu:is(:hover,:focus-within) .account-pop
273.1　样式 body #onboarding .account-who
274.1　样式 body #onboarding .account-pop-avatar
275.1　样式 body #onboarding .account-menu[data-signed-in=false] .account-pop-avatar
276.1　样式 body #onboarding .account-names
277.1　样式 body #onboarding .account-names strong
278.1　样式 body #onboarding .account-names small
279.1　样式 body #onboarding .account-stats
280.1　样式 body #onboarding .account-stats[hidden]
281.1　样式 body #onboarding .account-stats div
282.1　样式 body #onboarding .account-stats dt
283.1　样式 body #onboarding .account-stats dd
284.1　样式 body #onboarding .account-pop button:not(.account-avatar)
285.1　样式 body #onboarding .account-pop #account-login
286.1　样式 body #onboarding .account-pop #account-logout
287.1　样式 body #onboarding .account-pop #account-logout:hover
288.1　样式 body #onboarding .account-pop [hidden]
290.1　样式 body #onboarding .chat-layout-area .area-head
291.1　样式 body #onboarding .chat-layout-area .area-head .text-button
292.1　样式 body #onboarding .chat-layout-area .area-head .text-button:hover
293.1　样式 body #onboarding .chat-layout-preview
294.1　样式 body #onboarding .chat-layout-fields h4
295.1　样式 body #onboarding .chat-layout-fields .group-grid
296.1　条件或定义 @media (max-width:980px)
296.28　样式 body #onboarding .chat-layout-fields .group-grid
299.1　样式 .glass-select-list:is(.rich,.searchable)
300.1　样式 .glass-select-list:is(.rich,.searchable) .glass-select-body
301.1　样式 .glass-select-search
302.1　样式 .glass-select-search:focus
303.1　样式 .glass-select-group
304.1　样式 .glass-select-group[hidden], .glass-select-option[hidden]
305.1　样式 .glass-select-option
306.1　样式 .glass-select-name
307.1　样式 .glass-select-note
308.1　样式 .glass-select-option.muted:not(:hover,.active,[aria-selected=true])
309.1　样式 .glass-select-desc
310.1　样式 .glass-select-desc:empty
314.1　样式 .glass-select-list.catalog
315.1　样式 .glass-select-list.catalog .glass-select-search
316.1　样式 .glass-select-list.catalog .glass-select-search:focus-visible
317.1　样式 .glass-select-content
318.1　样式 .glass-select-list.catalog .glass-select-body
319.1　样式 .glass-select-list.catalog .glass-select-option
320.1　样式 .glass-select-list.catalog .glass-select-name
321.1　样式 .glass-select-capabilities
322.1　样式 .glass-select-capability
323.1　样式 .glass-select-capability svg
324.1　样式 .glass-select-list.catalog .glass-select-option[aria-disabled=true]
325.1　样式 .glass-select-list.catalog .glass-select-option:not([aria-disabled=true]):is(:hover,.active)
326.1　样式 .glass-select-list.catalog .glass-select-option[aria-selected=true]
327.1　样式 .glass-select-list.catalog .glass-select-group
328.1　样式 .glass-select-list.catalog button.glass-select-group
329.1　样式 .glass-select-list.catalog button.glass-select-group::after
330.1　样式 .glass-select-list.catalog button.glass-select-group[aria-expanded=true]::after
331.1　样式 .glass-select-list.catalog button.glass-select-group:hover
332.1　样式 .glass-select-body:focus-visible, .glass-select-details:focus-visible, .glass-select-group:focus-visible
333.1　样式 .glass-select-details
334.1　样式 .glass-detail-name
335.1　样式 .glass-detail-id
336.1　样式 .glass-detail-note, .glass-detail-summary
337.1　样式 .glass-detail-section
338.1　样式 .glass-detail-section h5
339.1　样式 .glass-detail-section dl
340.1　样式 .glass-detail-section dt
341.1　样式 .glass-detail-section dd
342.1　样式 .glass-select-empty
343.1　样式 .glass-select-list.catalog[data-detail=dock] .glass-select-content
344.1　样式 .glass-select-list.catalog[data-detail=dock] .glass-select-body
345.1　样式 .glass-select-list.catalog[data-detail=dock] .glass-select-details
346.1　样式 .glass-select-list.catalog[data-detail=dock] .glass-select-option
347.1　样式 .glass-select-list.catalog [hidden]
348.1　条件或定义 @media (max-width:980px)
349.2　样式 body #onboarding #connect-form .model-controls
350.2　样式 body #onboarding #connect-form #model-field
351.2　样式 body #onboarding #connect-form .catalog-line
352.2　样式 body #onboarding #connect-form #model-parameters
353.2　样式 body #onboarding #connect-form #parameter-fields
357.1　样式 body #onboarding #connect-form #model-info
358.1　样式 body #onboarding #connect-form #model-info[hidden], body #onboarding #connect-form .model-context[hidden], body #onboarding #connect-form #model-roles[hidden]
359.1　样式 body #onboarding #connect-form .model-context
360.1　样式 body #onboarding #connect-form .model-context-grid
361.1　样式 body #onboarding #connect-form .model-context-hint
362.1　样式 body #onboarding #connect-form #role-rows
363.1　样式 body #onboarding #connect-form .role-row
364.1　样式 body #onboarding #connect-form .role-name
365.1　样式 body #onboarding #connect-form .role-pick
366.1　样式 body #onboarding #connect-form .role-pick:hover:not(:disabled)
367.1　样式 body #onboarding #connect-form .role-pick[aria-pressed=true]
368.1　样式 body #onboarding #connect-form .role-now
```

## settings.css

`核心/OS/Client/Desktop/ui/settings.css`

产品与共享层 · 原登记消费 token.glass

```text
372.1　样式 body #onboarding .model-page
373.1　样式 body #onboarding .primary-pill
374.1　样式 body #onboarding .model-status
375.1　样式 body #onboarding .model-status.error
376.1　样式 body #onboarding .model-status:empty
379.1　样式 body #onboarding .aieyra-account
380.1　样式 body #onboarding .aieyra-avatar
381.1　样式 body #onboarding .aieyra-account[data-signed-in=true] .aieyra-avatar
382.1　样式 body #onboarding .aieyra-who
383.1　样式 body #onboarding .aieyra-who strong
384.1　样式 body #onboarding .aieyra-who small
385.1　样式 body #onboarding .aieyra-who small span
386.1　样式 body #onboarding .aieyra-stats
387.1　样式 body #onboarding .aieyra-stats[hidden]
388.1　样式 body #onboarding .aieyra-stats div
389.1　样式 body #onboarding .aieyra-stats dt
390.1　样式 body #onboarding .aieyra-stats dd
391.1　样式 body #onboarding .aieyra-account > button
392.1　样式 body #onboarding .aieyra-account > button[hidden]
393.1　样式 body #onboarding #aieyra-sync
394.1　样式 body #onboarding #aieyra-sync[hidden]
395.1　样式 body #onboarding #aieyra-sync svg
396.1　样式 body #onboarding #aieyra-sync[aria-busy=true] svg
397.1　条件或定义 @keyframes account-sync-turn
397.32　样式 to
398.1　条件或定义 @media (prefers-reduced-motion:reduce)
398.42　样式 body #onboarding #aieyra-sync[aria-busy=true] svg
399.1　样式 body #onboarding .aieyra-key
400.1　样式 body #onboarding .aieyra-key[hidden]
401.1　样式 body #onboarding #aieyra-catalog[hidden]
402.1　样式 body #onboarding #aieyra-catalog .catalog-panel
405.1　样式 body #onboarding .catalog-panel
406.1　样式 body #onboarding .catalog-tools
407.1　样式 body #onboarding #settings-body .catalog-tools .catalog-search
408.1　样式 body #onboarding #settings-body .catalog-tools .catalog-search:focus
409.1　样式 body #onboarding .catalog-count
410.1　样式 body #onboarding .catalog-rows
411.1　样式 body #onboarding .catalog-row
412.1　样式 body #onboarding .catalog-row:hover
413.1　样式 body #onboarding .catalog-name
414.1　样式 body #onboarding .catalog-note
415.1　样式 body #onboarding .catalog-add
416.1　样式 body #onboarding .catalog-add:hover:not(:disabled)
417.1　样式 body #onboarding .catalog-add[data-state=added]
418.1　样式 body #onboarding .catalog-add[data-state=busy]
419.1　条件或定义 @keyframes catalog-spin
419.27　样式 to
420.1　样式 body.reduce-motion #onboarding .catalog-add[data-state=busy]
421.1　样式 body #onboarding .catalog-empty
424.1　样式 body #onboarding .model-pool
425.1　样式 body #onboarding .pool-head
426.1　样式 body #onboarding .pool-head h3
427.1　样式 body #onboarding .pool-count
428.1　样式 body #onboarding .pool-head .pool-fetch
429.1　样式 body #onboarding .pool-chips
430.1　样式 body #onboarding .pool-chip
431.1　样式 body #onboarding .pool-chip:hover
432.1　样式 body #onboarding .pool-chip-name
433.1　样式 body #onboarding .pool-chip-label
434.1　样式 body #onboarding .pool-chip-x
435.1　样式 body #onboarding .pool-chip-x:hover:not(:disabled)
436.1　样式 body #onboarding .pool-chip-x:active:not(:disabled)
437.1　样式 body #onboarding .pool-empty
440.1　样式 body #onboarding .provider-head
441.1　样式 body #onboarding .provider-head h3
442.1　样式 body #onboarding .provider-host
443.1　样式 body #onboarding .provider-head > button:first-of-type
444.1　样式 body #onboarding .key-row
445.1　样式 body #onboarding .key-hint
446.1　样式 body #onboarding .key-meta
447.1　样式 body #onboarding .key-x
448.1　样式 body #onboarding .key-x:hover:not(:disabled)
449.1　样式 body #onboarding :is(.key-x,.text-button)[data-armed=true]
450.1　样式 body #onboarding .key-new .key-input
451.1　样式 body #onboarding .add-line
452.1　样式 body #onboarding .add-line > label
453.1　样式 body #onboarding .add-line > label[hidden]
454.1　样式 body #onboarding .add-line > button
457.1　样式 body #onboarding .links-area
458.1　样式 body #onboarding .link-row
459.1　样式 body #onboarding .link-row.link-list
460.1　样式 body #onboarding .link-name
461.1　样式 body #onboarding .link-control, body #onboarding .link-param
462.1　样式 body #onboarding .link-chips
464.1　样式 body #onboarding .link-add-wrap
465.1　样式 body #onboarding .link-add-wrap .glass-select
466.1　样式 body #onboarding .link-param .glass-select
467.1　样式 body #onboarding .link-switch-line
468.1　样式 body #onboarding .link-switch
469.1　样式 body #onboarding .link-switch-knob
470.1　样式 body #onboarding .link-switch[aria-checked=true]
471.1　样式 body #onboarding .link-switch[aria-checked=true] .link-switch-knob
472.1　样式 body #onboarding .link-hint
473.1　样式 body #onboarding .link-row > .link-switch-line
474.1　样式 body #onboarding .pool-chip-tag
476.1　条件或定义 @media (max-height:560px)
477.2　样式 body #onboarding .settings-tabs
478.2　样式 body #onboarding .settings-tabs button
479.2　样式 body #onboarding .settings-tabs button[aria-selected=true]::before
481.1　条件或定义 @media (max-width:980px)
482.2　样式 body #onboarding .link-row
483.2　样式 body #onboarding .link-row.link-list
484.2　样式 body #onboarding .aieyra-account
485.2　样式 body #onboarding .aieyra-stats
490.1　样式 body #onboarding .key-list
491.1　样式 body #onboarding .key-line
492.1　样式 body #onboarding .key-line:last-child
493.1　样式 body #onboarding .key-line[data-enabled=false] :is(.key-line-name,.key-line-mask,.key-line-meta)
494.1　样式 body #onboarding #aieyra-keys .key-line[data-enabled=false] .key-line-meta
495.1　样式 body #onboarding .key-line-name
496.1　样式 body #onboarding .key-line-mask
497.1　样式 body #onboarding .key-line-meta
498.1　样式 body #onboarding .key-line-fetch
499.1　样式 body #onboarding .key-line-fetch:hover:not(:disabled)
500.1　样式 body #onboarding .key-line-fetch svg, body #onboarding .key-line-x svg
501.1　样式 body #onboarding .key-line-x
502.1　样式 body #onboarding .key-line-x:hover:not(:disabled)
503.1　样式 body #onboarding .key-empty
505.1　样式 body #onboarding .provider-list
506.1　样式 body #onboarding .provider-card
507.1　样式 body #onboarding .provider-card:last-child
508.1　样式 body #onboarding .provider-row
509.1　样式 body #onboarding .provider-row:hover
510.1　样式 body #onboarding .provider-row strong
511.1　样式 body #onboarding :is(.catalog-note,.provider-sum)
512.1　样式 body #onboarding .provider-sum>span
513.1　样式 body #onboarding :is(.catalog-note,.provider-sum)>span+span
514.1　样式 body #onboarding .provider-sum
515.1　样式 body #onboarding .provider-chevron
516.1　样式 body #onboarding .provider-chevron svg
517.1　样式 body #onboarding .provider-row[aria-expanded=true] .provider-chevron
518.1　样式 body #onboarding .provider-keys
519.1　条件或定义 @keyframes keys-in
519.22　样式 from
520.1　样式 body #onboarding .provider-actions
521.1　样式 body #onboarding .text-button.danger[data-armed=true], body #onboarding .text-button.danger:hover
522.1　样式 body #onboarding .key-new
523.1　样式 body #onboarding .add-line
524.1　样式 body #onboarding .add-line > label.add-preset
525.1　样式 body #onboarding .add-line > label.add-name
526.1　样式 body #onboarding .add-line > label.add-url
527.1　样式 body #onboarding .add-line > label.add-key
528.1　样式 body #onboarding .provider-badge-local
533.1　样式 body #onboarding .key-line[data-local=true] .key-line-mask
534.1　样式 body #onboarding .manual-model-form
535.1　条件或定义 @media (max-width:760px)
535.28　样式 body #onboarding .add-line
535.75　样式 body #onboarding .key-line
535.153　样式 body #onboarding .key-line :is(.key-line-mask,.key-line-meta)
537.1　样式 body #onboarding .key-line[data-editable=true]
538.1　样式 body #onboarding .provider-edit
539.1　样式 body #onboarding .provider-edit [hidden]
540.1　样式 body #onboarding .provider-edit .add-line
541.1　样式 body #onboarding .provider-edit .add-line > label
542.1　样式 body #onboarding .provider-edit-confirm:not([hidden]), body #onboarding .provider-edit-actions
543.1　样式 body #onboarding .provider-edit-confirm, body #onboarding .provider-edit-note
544.1　样式 body #onboarding .provider-edit-note
545.1　条件或定义 @media (max-width:760px)
545.28　样式 body #onboarding .key-line[data-editable=true]
547.1　样式 body #onboarding #links-body
548.1　样式 body #onboarding .link-pool-empty
549.1　样式 body #onboarding .role-box
550.1　样式 body #onboarding .role-box:hover
551.1　样式 body #onboarding .role-box :is(.link-row,.param-row)
552.1　样式 body #onboarding .role-box .link-row
553.1　样式 body #onboarding .role-box :is(.link-name,.param-name)
554.1　样式 body #onboarding .role-box .link-name
555.1　样式 body #onboarding .role-box .param-name
556.1　样式 body #onboarding .role-box .param-row > .glass-select
557.1　样式 body #onboarding .role-box .link-control
558.1　样式 body #onboarding .role-box .link-control > :first-child
559.1　样式 body #onboarding .role-inline
560.1　样式 body #onboarding .role-inline > .link-control
561.1　样式 body #onboarding .model-role-controls
562.1　样式 body #onboarding .model-template
563.1　样式 body #onboarding .model-template[data-open=true]
564.1　样式 body #onboarding .model-template[hidden]
565.1　样式 body #onboarding .model-template-inner
566.1　样式 body #onboarding .model-template-inner > .glass-select
567.1　样式 body #onboarding .model-template-inner > select
568.1　样式 body #onboarding .model-role-controls .template-toggle
569.1　样式 body #onboarding .model-role-controls .template-toggle:hover:not(:disabled)
570.1　样式 body #onboarding .model-role-controls .template-toggle:active:not(:disabled)
571.1　样式 body #onboarding .model-role-controls .template-toggle[aria-checked=true]
572.1　样式 body #onboarding .model-role-controls .template-toggle[aria-checked=true]:hover:not(:disabled)
573.1　样式 body #onboarding .model-role-controls .template-toggle:focus-visible
574.1　样式 body #onboarding .template-toggle-label
575.1　样式 body #onboarding .template-switch-track
576.1　样式 body #onboarding .template-switch-thumb
577.1　样式 body #onboarding .template-toggle:active:not(:disabled) .template-switch-thumb
578.1　样式 body #onboarding .template-toggle[aria-checked=true]:active:not(:disabled) .template-switch-thumb
579.1　样式 body #onboarding .template-toggle[aria-checked=true] .template-switch-track
580.1　样式 body #onboarding .template-toggle[aria-checked=true] .template-switch-thumb
581.1　条件或定义 @container (max-width:700px)
582.2　样式 body #onboarding .role-inline
583.2　样式 body #onboarding .role-inline > .link-control,body #onboarding .role-box .link-row > .link-control
584.2　样式 body #onboarding .model-role-controls
585.2　样式 body #onboarding .model-template
586.2　样式 body #onboarding .model-template[data-open=true]
587.2　样式 body #onboarding .model-template-inner
588.2　样式 body #onboarding .model-template-inner > .glass-select
590.1　条件或定义 @container (max-width:440px)
591.2　样式 body #onboarding .role-box
592.2　样式 body #onboarding .role-box :is(.link-row,.param-row)
593.2　样式 body #onboarding .model-role-controls
594.2　样式 body #onboarding .model-template
595.2　样式 body #onboarding .model-template[data-open=true]
596.2　样式 body #onboarding .model-template-inner
597.2　样式 body #onboarding .model-template-inner > .glass-select
599.1　样式 body.reduce-motion #onboarding .model-template, body.reduce-motion #onboarding .template-toggle, body.reduce-motion #onboarding .template-switch-track, body.reduce-motion #onboarding .template-switch-thu…
603.1　条件或定义 @media(prefers-reduced-motion:reduce)
604.2　样式 body #onboarding .model-template, body #onboarding .template-toggle, body #onboarding .template-switch-track, body #onboarding .template-switch-thumb
609.1　样式 body #onboarding .link-unavailable
610.1　样式 body #onboarding .link-params
611.1　样式 body #onboarding .link-param-field
612.1　样式 body #onboarding .link-param-field :is(select,input)
613.1　样式 body #onboarding .link-param-field .glass-select
616.1　样式 body #onboarding #prompt-settings:not([hidden])
617.1　样式 body #onboarding #prompt-settings .prompt-area
618.1　样式 body #onboarding #prompt-settings .prompt-editor-frame
621.1　样式 body dialog.model-picker
622.1　样式 body dialog.model-picker:not([open])
623.1　样式 body dialog.model-picker[open]
624.1　样式 body dialog.model-picker::backdrop
625.1　条件或定义 @keyframes picker-in
625.24　样式 from
626.1　条件或定义 @keyframes picker-fade
626.26　样式 from
627.1　样式 body .model-picker button
628.1　样式 body .model-picker svg
629.1　样式 body .picker-head
630.1　样式 body .picker-head h2
631.1　样式 body .picker-count
632.1　样式 body .picker-x
633.1　样式 body .picker-x:hover
634.1　样式 body .picker-all
635.1　样式 body .picker-search
636.1　样式 body .picker-search:focus
637.1　样式 body .picker-selected
638.1　样式 body .picker-bulk
639.1　样式 body .picker-bulk:hover:not(:disabled)
640.1　样式 body .picker-bulk:disabled
641.1　样式 body .picker-check
642.1　样式 body .picker-rows
643.1　样式 body .picker-row
644.1　样式 body .picker-name
645.1　样式 body .picker-name:focus-visible
646.1　样式 body .picker-source
647.1　样式 body .picker-note
648.1　样式 body .picker-note[data-state=ok]
649.1　样式 body .picker-note[data-state=fail]
650.1　样式 body .picker-note[data-state=testing]
651.1　样式 body .picker-icon
652.1　样式 body .picker-icon:hover:not(:disabled)
653.1　样式 body .picker-icon[data-state=testing]
654.1　样式 body .picker-icon[data-state=ok]
655.1　样式 body .picker-icon[data-state=fail]
656.1　样式 body .picker-toggle[data-added=false]
657.1　样式 body .picker-toggle[data-added=false]:hover:not(:disabled)
658.1　样式 body .picker-toggle[data-added=true]
659.1　样式 body .picker-toggle[data-added=true]:hover:not(:disabled)
660.1　样式 body .picker-toggle[data-busy=true]
661.1　条件或定义 @keyframes picker-spin
661.26　样式 to
662.1　样式 body.reduce-motion .picker-icon[data-state=testing]
663.1　样式 body .picker-empty
664.1　样式 body .picker-foot
665.1　样式 body .picker-status
666.1　样式 body .picker-status.error
667.1　样式 body .picker-close
668.1　样式 body .picker-close:hover
669.1　样式 body .picker-save
670.1　样式 body .picker-save:hover:not(:disabled)
673.1　样式 body #onboarding dialog.model-picker label.picker-all
674.1　样式 body #onboarding dialog.model-picker input.picker-check
675.1　样式 body #onboarding dialog.model-picker input.picker-search
676.1　样式 body #onboarding dialog.model-picker input.picker-search:focus
677.1　样式 body #onboarding dialog.model-picker label.picker-all
678.1　样式 body #onboarding .role-box .link-control.link-switch-line
679.1　样式 body #onboarding .role-box .link-control.link-switch-line > .link-switch
680.1　样式 body #onboarding dialog.model-picker .picker-tools > label.picker-all
681.1　样式 body #onboarding .model-page > #aieyra-pool, body #onboarding .model-page > #providers-pool
684.1　样式 body #onboarding .link-params
685.1　样式 body #onboarding .param-row
686.1　样式 body #onboarding .param-name
687.1　样式 body #onboarding .param-seg
688.1　样式 body #onboarding .param-seg .param-seg-item
689.1　样式 body #onboarding .param-seg .param-seg-item:hover:not(:disabled)
690.1　样式 body #onboarding .param-seg .param-seg-item:active:not(:disabled)
691.1　样式 body #onboarding .param-seg .param-seg-item:is([aria-checked=true],[aria-pressed=true])
692.1　样式 body #onboarding .param-seg .param-seg-item:disabled
693.1　样式 body #onboarding .param-slider
694.1　样式 body #onboarding .param-slider input[type=range]
694.52　变量 --s-accent　#e6e9f0
695.1　样式 body #onboarding .param-slider[data-set=false] input[type=range]
695.68　变量 --s-accent　#ffffff40
696.1　样式 body #onboarding .param-budget
697.1　样式 body #onboarding .param-budget input[type=number]
698.1　样式 body #onboarding .param-value
699.1　样式 body #onboarding .param-context
```

## settings.css

`核心/OS/Client/Desktop/ui/settings.css`

产品与共享层 · 原登记消费 token.glass

```text
700.1　样式 body #onboarding .param-context-controls
701.1　样式 body #onboarding .param-context-controls input[type=number]
702.1　样式 body #onboarding .param-context-hint
703.1　样式 body #onboarding .context-slider
704.1　样式 body #onboarding .context-slider input[type=range]
705.1　样式 body #onboarding .context-slider .range-value, body #onboarding .context-slider .range-value-btn
707.1　样式 body #onboarding .context-slider .range-value-btn:hover:not(:disabled)
708.1　样式 body #onboarding .context-slider .range-inline-edit
709.1　样式 body #onboarding .context-slider .range-inline-edit[hidden], body #onboarding .context-slider .range-value-btn[hidden]
711.1　样式 body #onboarding .context-slider .context-max-badge
712.1　样式 body #onboarding .param-slider[data-set=false] .param-value:not([data-set])
713.1　样式 body #onboarding .param-reset
714.1　样式 body #onboarding .param-reset:hover
718.1　样式 body dialog.model-picker
719.1　样式 body dialog.model-picker::backdrop
720.1　样式 body .picker-head
721.1　样式 body .picker-head h2
722.1　样式 body .picker-tools
723.1　样式 body #onboarding dialog.model-picker label.picker-search, body dialog.model-picker label.picker-search
724.1　样式 body dialog.model-picker label.picker-search:focus-within
725.1　样式 body dialog.model-picker label.picker-search svg
726.1　样式 body #onboarding dialog.model-picker label.picker-search input
727.1　样式 body dialog.model-picker label.picker-search input::-webkit-search-cancel-button
728.1　样式 body .picker-actions
729.1　样式 body dialog.model-picker .picker-tool
730.1　样式 body dialog.model-picker .picker-tool svg
731.1　样式 body dialog.model-picker .picker-tool:hover:not(:disabled)
732.1　样式 body dialog.model-picker .picker-tool:disabled
733.1　样式 body dialog.model-picker .picker-tool.picker-all[aria-pressed=true]
734.1　样式 body dialog.model-picker .picker-tool.picker-danger:hover:not(:disabled)
735.1　样式 body .picker-rows
736.1　样式 body .picker-row, body .picker-row:has(.picker-source)
737.1　样式 body .picker-row:has(.picker-source)
738.1　样式 body .picker-row:hover
739.1　样式 body .picker-row[data-selected=true]
740.1　样式 body dialog.model-picker .picker-check
741.1　样式 body dialog.model-picker .picker-check svg
742.1　样式 body dialog.model-picker .picker-check:hover
743.1　样式 body dialog.model-picker .picker-check[aria-checked=true]
744.1　样式 body .picker-name
745.1　样式 body .picker-row[data-added=true] .picker-name
746.1　样式 body .picker-tags
747.1　样式 body .picker-tags i
748.1　样式 body .picker-result
749.1　样式 body .picker-result-text
750.1　样式 body .picker-result[data-state=ok]
751.1　样式 body .picker-result[data-state=fail]
752.1　样式 body .picker-dots
753.1　样式 body .picker-dots i
754.1　样式 body .picker-dots i:nth-child(2)
755.1　样式 body .picker-dots i:nth-child(3)
756.1　条件或定义 @keyframes picker-dot
756.25　样式 40%
757.1　样式 body dialog.model-picker .picker-icon
758.1　样式 body dialog.model-picker .picker-icon svg
759.1　样式 body dialog.model-picker .picker-icon.picker-test
760.1　样式 body dialog.model-picker .picker-icon:hover:not(:disabled)
761.1　样式 body dialog.model-picker .picker-icon:disabled
762.1　样式 body dialog.model-picker .picker-toggle[data-added=false]
763.1　样式 body dialog.model-picker .picker-toggle[data-added=false]:hover:not(:disabled)
764.1　样式 body dialog.model-picker .picker-toggle[data-added=true]
765.1　样式 body dialog.model-picker .picker-toggle[data-added=true]:hover:not(:disabled)
766.1　样式 body dialog.model-picker .picker-toggle[data-busy=true]
767.1　样式 body .picker-foot
768.1　样式 body .picker-status
769.1　样式 body dialog.model-picker .picker-save
770.1　样式 body dialog.model-picker .picker-x
771.1　样式 body.reduce-motion .picker-dots i
772.1　条件或定义 @media (max-width:620px)
772.28　样式 body .picker-tools
772.67　样式 body dialog.model-picker .picker-tool span
772.128　样式 body dialog.model-picker .picker-tool
774.1　样式 body #onboarding .glass-pill
775.1　样式 body #onboarding .glass-pill:hover:not(:disabled)
777.1　样式 body #onboarding .key-line-fetch
778.1　样式 body #onboarding .key-line-fetch:hover:not(:disabled)
779.1　样式 body #onboarding dialog.model-picker .picker-tools > label.picker-search
786.1　样式 body #onboarding #prompt-settings .prompt-editor-frame
787.1　样式 body #onboarding #prompt-settings .prompt-area
788.1　样式 body #onboarding #prompt-settings #prompt-editor, body #onboarding #prompt-settings .prompt-panel textarea
790.1　样式 body #onboarding #prompt-settings .prompt-panel textarea:focus
791.1　样式 body #onboarding #release-facts div
792.1　样式 body #onboarding #release-facts dt
793.1　样式 body #onboarding #release-facts dd
794.1　样式 body #onboarding #updates-settings .settings-actions
795.1　样式 body #onboarding #prompt-settings .prompt-actions
796.1　样式 body #onboarding #prompt-settings .prompt-actions [role=status]
797.1　样式 body #onboarding #prompt-settings details
798.1　样式 body #onboarding #prompt-settings summary
799.1　样式 body #onboarding #prompt-settings pre
800.1　样式 body #onboarding .key-input-wrap
801.1　样式 body #onboarding .key-input-wrap > input
802.1　样式 body #onboarding .key-eye-btn
803.1　样式 body #onboarding .key-eye-btn:hover:not(:disabled)
804.1　样式 body #onboarding .key-eye-btn[aria-pressed=true]
805.1　样式 body #onboarding .key-eye-btn svg
807.1　样式 body #onboarding .key-line-x[data-armed=true]
808.1　样式 body #onboarding .key-line-x[data-armed=true]
809.1　样式 body #onboarding .key-line-x[data-armed=true] svg
810.1　样式 body #onboarding .key-line-x[data-armed=true] span
811.1　样式 body #onboarding .key-line-x[data-armed=true]::after, body #onboarding .provider-remove[data-armed=true]::after
812.1　样式 body #onboarding .provider-remove
813.1　样式 body #onboarding .provider-remove[data-armed=true]
814.1　条件或定义 @keyframes arm-pop
814.22　样式 0%
814.40　样式 60%
814.60　样式 100%
815.1　条件或定义 @keyframes arm-countdown
815.28　样式 from
815.58　样式 to
818.1　样式 body .picker-log
819.1　样式 body .picker-log p
820.1　样式 body .picker-log i
821.1　样式 body .picker-log .log-text
822.1　样式 body .picker-log .log-sent .log-text
823.1　样式 body .picker-log .log-reply .log-text
824.1　样式 body .picker-log[data-state=fail] .log-reply .log-text, body .picker-log[data-state=fail] .log-reply i
825.1　样式 body .picker-log .log-time
826.1　样式 body .picker-log[data-state=ok] .log-time
827.1　样式 body .picker-log .log-wait
828.1　样式 body .picker-log[data-fresh=true]
829.1　样式 body .picker-log[data-fresh=true] .log-sent .log-text
830.1　样式 body .picker-log[data-fresh=true][data-state=ok] .log-reply, body .picker-log[data-fresh=true][data-state=fail] .log-reply
831.1　条件或定义 @keyframes log-in
831.21　样式 from
832.1　条件或定义 @keyframes log-type
832.23　样式 from
832.61　样式 to
833.1　条件或定义 @keyframes log-reply
833.24　样式 0%
833.60　样式 100%
834.1　样式 body .picker-mark
835.1　样式 body .picker-mark[data-state=ok]
836.1　样式 body .picker-mark[data-state=fail]
837.1　样式 body .picker-mark[data-state=testing]
838.1　条件或定义 @keyframes mark-beat
838.24　样式 0%,100%
838.57　样式 12%
838.87　样式 24%
838.104　样式 36%
838.123　样式 50%
841.1　样式 body #onboarding .request-summary
842.1　样式 .request-summary-row
843.1　样式 .context-controls
844.1　样式 .context-presets
845.1　样式 .context-presets [aria-pressed=true]
846.1　样式 body #onboarding .request-summary:empty
847.1　样式 body #onboarding .request-summary div
848.1　样式 body #onboarding .request-summary dt
849.1　样式 body #onboarding .request-summary dd
850.1　样式 body #onboarding .request-summary dd small
851.1　样式 body #onboarding .request-area
852.1　样式 body #onboarding .request-table
853.1　样式 body #onboarding .request-table th
854.1　样式 body #onboarding .request-table th:nth-child(-n+2)
855.1　样式 body #onboarding .request-table td
856.1　样式 body #onboarding .request-table tbody tr:hover td
857.1　样式 body #onboarding .request-table td.time
858.1　样式 body #onboarding .request-table td.model
859.1　样式 body #onboarding .request-table td.host
860.1　样式 body #onboarding .request-table tr[title] td.num
861.1　样式 body #onboarding .request-empty
862.1　样式 body #onboarding .request-actions
863.1　样式 body #onboarding .request-actions #request-status
865.1　样式 body #onboarding .request-breakdown
866.1　样式 body #onboarding .request-breakdown[hidden]
867.1　样式 body #onboarding .request-chip
868.1　样式 body #onboarding .request-chip:hover
869.1　样式 body #onboarding .request-chip[aria-pressed=true]
870.1　样式 body #onboarding .request-chip strong
871.1　样式 body #onboarding .request-chip small
872.1　样式 body #onboarding .request-table td.role
873.1　样式 body #onboarding .request-table th:nth-child(3)
877.1　样式 body #onboarding .aieyra-avatar img
880.1　样式 .update-feed
881.1　样式 .update-post
882.1　样式 body #onboarding .update-post-title
883.1　样式 .update-post p
884.1　样式 #update-integrity-modules
886.1　样式 body #onboarding .range-value
887.1　样式 body #onboarding .range-value input[type=number].range-number
888.1　样式 body #onboarding .range-number::-webkit-inner-spin-button,body #onboarding .range-number::-webkit-outer-spin-button
889.1　样式 body #onboarding .range-number:is(:hover,:focus)
890.1　样式 body #onboarding .range-unit
891.1　样式 body #onboarding .media-effects-title
892.1　样式 body #onboarding .background-preview .bg-veil::after
893.1　样式 body #onboarding .background-preview .bg-chat
894.1　样式 body #onboarding .settings-area.profile-pair
895.1　样式 body #onboarding .prompt-area:focus-within
896.1　样式 body #onboarding #prompt-editor:focus
898.1　样式 body #onboarding .request-summary dd.metric-unreported
900.1　样式 body #onboarding .pool-chip button.pool-edit
901.1　样式 body #onboarding .pool-edit:hover
902.1　样式 body #onboarding dialog.model-editor
908.1　样式 body #onboarding .model-editor::backdrop
909.1　样式 .model-editor form
910.1　样式 .model-editor .me-head,.model-editor .me-title,.model-editor .me-foot,.model-editor .me-section-head,.model-editor .me-setting-head
911.1　样式 .model-editor .me-head
912.1　样式 .model-editor .me-head>div,.model-editor .me-title
913.1　样式 .model-editor .me-prices small
914.1　样式 .model-editor h2
915.1　样式 .model-editor .me-panel
916.1　样式 .model-editor .me-panel::-webkit-scrollbar
917.1　样式 body #onboarding .model-editor :is(.me-x,.me-icon)
918.1　样式 body #onboarding .model-editor :is(.me-x,.me-icon):hover
919.1　样式 .model-editor svg
920.1　样式 body #onboarding .model-editor [hidden]
921.1　样式 .model-editor .me-setting
922.1　样式 .model-editor .me-setting-head h3,.model-editor .me-detail-body h3
923.1　样式 .model-editor .me-setting-head svg,.model-editor summary svg
924.1　样式 .model-editor .me-setting-head output
925.1　样式 body #onboarding .model-editor input[type=range]
929.1　样式 .model-editor input[type=range]::-webkit-slider-runnable-track
930.1　样式 .model-editor input[type=range]::-webkit-slider-thumb
931.1　样式 .model-editor .me-ends
932.1　样式 .model-editor .me-details
933.1　样式 .model-editor summary
934.1　样式 .model-editor summary:hover,.model-editor details[open]>summary
935.1　样式 .model-editor summary::-webkit-details-marker
936.1　样式 .model-editor summary svg:last-child
937.1　样式 .model-editor details[open]>summary svg:last-child
938.1　样式 .model-editor .me-detail-body
939.1　样式 .model-editor .me-fields
940.1　样式 body #onboarding .model-editor .me-field
941.1　样式 body #onboarding .model-editor :is(input[type=text],.me-field select,.me-field .glass-select)
942.1　样式 .model-editor :is(input,summary,button):focus-visible
943.1　样式 .model-editor .me-url
944.1　样式 .model-editor .me-facts
945.1　样式 .model-editor dt,.model-editor thead
945.62　样式 .model-editor dd
946.1　样式 .model-editor table
947.1　样式 .model-editor :is(td,th)
947.74　样式 .model-editor :is(td,th):first-child
948.1　样式 .model-editor .me-foot
949.1　样式 .model-editor .me-notice
950.1　样式 body #onboarding .model-editor button:disabled
951.1　条件或定义 @media(max-width:500px)
952.2　样式 .model-editor .me-panel,.model-editor .me-head,.model-editor .me-foot
955.1　样式 body #onboarding #aieyra-keys .key-line.key-workbench
956.1　样式 body #onboarding #aieyra-keys .key-workbench .key-line-meta
960.1　条件或定义 @media (max-width:480px),(max-height:360px)
961.2　样式 body dialog.model-picker
962.2　样式 body .picker-head
963.2　样式 body .picker-head h2
964.2　样式 body .picker-count
965.2　样式 body dialog.model-picker .picker-x
966.2　样式 body .picker-tools
967.2　样式 body #onboarding dialog.model-picker label.picker-search, body dialog.model-picker label.picker-search
969.2　样式 body #onboarding dialog.model-picker label.picker-search input
970.2　样式 body .picker-actions
971.2　样式 body dialog.model-picker .picker-tool
972.2　样式 body .picker-rows
973.2　样式 body .picker-row, body .picker-row:has(.picker-source)
975.2　样式 body .picker-row :is(.picker-source,.picker-tags,.picker-result)
976.2　样式 body dialog.model-picker .picker-icon.picker-test span
977.2　样式 body dialog.model-picker .picker-icon
978.2　样式 body dialog.model-picker .picker-icon.picker-test
979.2　样式 body .picker-foot
980.2　样式 body .picker-status
981.2　样式 body dialog.model-picker .picker-save
982.2　样式 body #onboarding dialog.model-editor
983.2　样式 .model-editor form
984.2　样式 .model-editor .me-head
985.2　样式 .model-editor .me-head > div
986.2　样式 .model-editor .me-title
987.2　样式 .model-editor h2
988.2　样式 body #onboarding dialog.model-editor :is(.me-x,.me-icon)
989.2　样式 body #onboarding dialog.model-editor .me-title input[type=text]
990.2　样式 .model-editor .me-panel
991.2　样式 .model-editor .me-setting
992.2　样式 .model-editor .me-foot
993.2　样式 body #onboarding dialog.model-editor .me-foot button
995.1　条件或定义 @media (max-height:260px)
996.2　样式 body .picker-head
997.2　样式 body .picker-tools
998.2　样式 body .picker-actions
999.2　样式 body dialog.model-picker .picker-tool
1000.2　样式 body #onboarding dialog.model-picker label.picker-search, body dialog.model-picker label.picker-search
1002.2　样式 body dialog.model-picker label.picker-search svg
1003.2　样式 body .picker-row, body .picker-row:has(.picker-source)
1005.2　样式 body .picker-foot
1006.2　样式 body dialog.model-picker .picker-save
1007.2　样式 .model-editor .me-head
1008.2　样式 .model-editor .me-foot
1009.2　样式 body #onboarding dialog.model-editor .me-foot button
1013.1　样式 body #onboarding #updates-settings
1014.2　变量 --up-line　color-mix(in srgb,currentColor 14%,transparent)
1015.2　变量 --up-tint　color-mix(in srgb,currentColor 5%,transparent)
1016.2　变量 --up-accent　color-mix(in srgb,#62bcae 62%,currentColor)
1019.1　样式 body #onboarding #updates-settings [hidden]
1020.1　样式 body #onboarding #updates-settings :is(.settings-head,.repo-head,.release-brand,.release-controls,.release-options)
1023.1　样式 body #onboarding #updates-settings :is(.settings-head,.repo-head)
1024.1　样式 body #onboarding #release-account
1025.1　样式 body #onboarding #release-account::before
1026.1　样式 body #onboarding #release-account[data-signed-in=true]::before
1027.1　样式 body #onboarding #updates-settings .release-sheet
1031.1　样式 body #onboarding .release-mark
1032.1　样式 body #onboarding .release-brand h3
1033.1　样式 body #onboarding #release-phase
1034.1　样式 body #onboarding .release-versions
```

## settings.css

`核心/OS/Client/Desktop/ui/settings.css`

产品与共享层 · 原登记消费 token.glass

```text
1035.1　样式 body #onboarding .release-versions div+div
1036.1　样式 body #onboarding .release-versions dt
1037.1　样式 body #onboarding .release-versions dd
1038.1　样式 body #onboarding .release-news
1039.1　样式 body #onboarding .release-news p
1040.1　样式 body #onboarding .release-news p:empty
1041.1　样式 body #onboarding #updates-settings :is(.release-controls,.release-options,#rollback-confirm,.repo-head,.settings-actions) button
1044.1　样式 body #onboarding #updates-settings :is(.quiet,.glass-pill)
1047.1　样式 body #onboarding #updates-settings :is(.quiet,.glass-pill):hover:not(:disabled)
1048.1　样式 body #onboarding #updates-settings button:disabled
1049.1　样式 body #onboarding #updates-settings #update-rollback
1050.1　样式 body #onboarding #rollback-note
1051.1　样式 body #onboarding #rollback-note:empty
1052.1　样式 body #onboarding #rollback-confirm
1053.1　样式 body #onboarding #update-advanced
1054.1　样式 body #onboarding #update-advanced summary
1055.1　样式 body #onboarding #update-advanced>summary
1056.1　样式 body #onboarding #update-advanced>summary span
1057.1　样式 body #onboarding #update-advanced .release-options
1058.1　样式 body #onboarding #update-advanced .release-details
1059.1　样式 body #onboarding #release-facts div
1060.1　样式 body #onboarding #updates-settings #repo-files input[type=checkbox]
1064.1　样式 body #onboarding #updates-settings #repo-files input[type=checkbox]:disabled
1065.1　样式 body #onboarding #repository-update #repo-files>details
1066.1　样式 body #onboarding #repository-update #repo-files>details small
1067.1　样式 body #onboarding #repo-files>details summary
1068.1　样式 body #onboarding #repo-files>details[open] summary
1069.1　样式 body #onboarding #updates-settings .release-details summary,body #onboarding #repo-branches summary
1070.1　样式 body #onboarding #repo-files>details summary
1071.1　样式 body #onboarding #repo-files>details pre
1072.1　样式 body #onboarding #repo-files pre [data-change]
1073.1　样式 body #onboarding #repo-files pre [data-change=add]
1074.1　样式 body #onboarding #repo-files pre [data-change=delete]
1075.1　样式 body #onboarding #update-advanced>summary::before
1076.1　样式 body #onboarding #update-advanced[open]>summary::before
1077.1　样式 body #onboarding #update-advanced>summary
1078.1　样式 body #onboarding #updates-settings .repo-head h3
1079.1　样式 body #onboarding #updates-settings #repo-files :is(label,details)
1080.1　样式 body #onboarding #updates-settings .settings-actions:not(:has(button:not([hidden])))
1081.1　样式 body #onboarding #repository-update
1082.1　样式 body #onboarding #repository-update h3
1083.1　样式 body #onboarding #repository-update :is(p,details,#repo-version)
1084.1　样式 body #onboarding #repository-update summary
1085.1　样式 body #onboarding #repository-update .repo-bar
1086.1　样式 body #onboarding #repository-update :is(input[type=search],#repo-filter)
1087.1　样式 body #onboarding #repository-update #repo-query
1088.1　样式 body #onboarding #repository-update #repo-range
1089.1　样式 body #onboarding #repo-files
1090.1　样式 body #onboarding #repo-files label
1091.1　样式 body #onboarding #repo-files label span
1092.1　样式 body #onboarding #repo-files label small
1093.1　样式 body #onboarding #repo-files label[data-status=conflict] b
1094.1　样式 body #onboarding #repo-files label b
1095.1　样式 body #onboarding #repository-update #repo-version
1096.1　样式 body #onboarding #repo-summary
1097.1　样式 body #onboarding #repo-summary button
1098.1　样式 body #onboarding #repo-summary button:is(:hover,[aria-pressed=true])
1099.1　样式 body #onboarding #repo-summary strong
1100.1　样式 body #onboarding #repo-summary span
1101.1　样式 body #onboarding #repository-update .repo-bar
1102.1　样式 body #onboarding #repository-update #repo-files
1103.1　样式 body #onboarding #repo-files label
1104.1　样式 body #onboarding #repo-files label:not(:has(input:disabled))
1105.1　样式 body #onboarding #repo-files label:has(input:checked)
1106.1　样式 body #onboarding #repo-files label small
1107.1　样式 body #onboarding #repo-files label b
1108.1　样式 body #onboarding #repo-files label:is([data-status=update],[data-status=new]) b
1109.1　样式 body #onboarding #repo-files label[data-status=conflict] b
1110.1　条件或定义 @container (max-width:520px)
1111.2　样式 body #onboarding #repo-summary
1113.1　条件或定义 @container (max-width:460px)
1114.2　样式 body #onboarding .release-versions
1115.2　样式 body #onboarding .release-versions div
1116.2　样式 body #onboarding .release-versions div+div
1117.2　样式 body #onboarding .release-versions dd
1118.2　样式 body #onboarding .release-versions dt
1119.2　样式 body #onboarding #updates-settings .release-controls
1120.2　样式 body #onboarding #updates-settings .release-controls button
1121.2　样式 body #onboarding #updates-settings #update-rollback
1122.2　样式 body #onboarding #update-advanced>summary span
1123.2　样式 body #onboarding #updates-settings #repo-query
1124.2　样式 body #onboarding #updates-settings .settings-actions
1125.2　样式 body #onboarding #updates-settings .settings-actions button
```

## settings.mjs

`核心/OS/Client/Desktop/ui/settings.mjs`

产品与共享层 · 原登记消费 motion.edge-trim · 直接引用 entry.mjs

```text
20.15　创建或交互 doc.getElementById　id
21.49　创建或交互 pane.querySelector　'.onboard-header'
35.5　创建或交互 bodyColumn.style.setProperty　'--settings-overlay-space'
36.5　创建或交互 navColumn.style.setProperty　'--settings-overlay-space'
37.44　动态状态 doc.body.dataset.overlayWide　wide
38.42　动态状态 doc.body.dataset.overlayNav　nav
68.20　动态状态 doc.body.dataset.placement　value.placement
69.92　创建或交互 placement.setAttribute　'aria-label'
78.32　创建或交互 pane.addEventListener　'focusin'
79.34　创建或交互 $('status-anchor').addEventListener　'pointerdown'
80.3　动态状态 placement.onclick　async()=>{ if(moving)return;moving=true;placement.disabled=true; try{state(checkSettings(await (descriptor?.placement==='detach…
81.34　动态状态 placement.disabled　true
83.55　动态状态 placement.disabled　false
85.3　动态状态 $('settings-extension-home').onclick　()=>Promise.resolve(extension.focusMain()).then(checkSettings).catch(failure)
86.3　动态状态 $('close-onboarding').onclick　hide
86.38　动态状态 $('close-window').onclick　hide
87.3　动态状态 $('minimize-window').onclick　()=>Promise.resolve(api.minimizeWindow()).then(checkSettings).catch(failure)
88.3　动态状态 $('maximize-window').onclick　()=>Promise.resolve(api.toggleMaximize()).then(checkSettings).catch(failure)
91.12　创建或交互 doc.querySelectorAll　'dialog[open]'
91.75　创建或交互 doc.querySelector　'.glass-select[aria-expanded=true]'
94.3　创建或交互 doc.addEventListener　'keydown'
96.92　动态状态 doc.body.dataset.visible　String(value.visible===true)
101.73　动态状态 doc.body.dataset.visible　String(descriptor.visible===true)
114.15　创建或交互 document.getElementById　id
116.85　创建或交互 document.body.classList.add　'settings-extension'
117.3　动态状态 document.body.dataset.view　'onboarding'
117.43　动态状态 document.body.dataset.desktopPage　'settings'
121.34　创建或交互 pane.classList.add　'workspace-view'
121.71　动态状态 pane.hidden　false
123.5　动态状态 node.hidden　true
123.22　动态状态 node.inert　true
125.102　动态状态 $(id).hidden　true
125.120　动态状态 $(id).inert　true
126.37　动态状态 $('settings-extension-actions').hidden　false
126.82　动态状态 surface.hidden　false
129.51　动态状态 $('close-window').hidden　true
141.18　创建或交互 document.createElement　'div'
142.3　动态状态 backdrop.className　'space-background-surface settings-workspace-backdrop'
143.3　动态状态 backdrop.hidden　true
143.24　创建或交互 backdrop.setAttribute　'aria-hidden'
145.33　动态状态 backdrop.hidden　!value
147.7　创建或交互 backdrop.style.setProperty　'--workspace-backdrop-left'
148.7　创建或交互 backdrop.style.setProperty　'--workspace-backdrop-top'
152.27　创建或交互 backdrop.classList.toggle　'has-space-background'
152.76　创建或交互 document.body.classList.contains　'has-space-background'
159.3　创建或交互 window.addEventListener　'beforeunload'
166.5　动态状态 $('status-anchor').dataset.ready　'true'
```

## theme-library-pagination.mjs

`核心/OS/Client/Desktop/ui/theme-library-pagination.mjs`

产品与共享层 · 原清单未列入 · 直接引用 theme-library.mjs

```text
1.1　界面模块 theme-library-pagination.mjs
```

## theme-library-viewer.mjs

`核心/OS/Client/Desktop/ui/theme-library-viewer.mjs`

产品与共享层 · 原清单未列入 · 直接引用 theme-library.mjs

```text
28.63　创建或交互 doc.createElement　'div'
28.88　动态状态 content.className　'theme-pan-content'
28.126　创建或交互 viewport.replaceChildren　content
36.4　动态状态 image.style.width　size.width+'px'
36.38　动态状态 image.style.height　size.height+'px'
42.18　动态状态 content.style.transform　 translate(${state.x}px,${state.y}px) scale(${state.scale})
42.103　动态状态 viewport.dataset.zoomed　String(state.scale>1)
42.149　动态状态 viewport.dataset.pannable　String(pannable(g))
59.260　动态状态 viewport.dataset.dragging　'true'
64.2　创建或交互 viewport.addEventListener　'wheel'
64.59　创建或交互 viewport.addEventListener　'pointerdown'
64.105　创建或交互 viewport.addEventListener　'pointermove'
65.2　创建或交互 viewport.addEventListener　'pointerup'
65.44　创建或交互 viewport.addEventListener　'pointercancel'
65.90　创建或交互 viewport.addEventListener　'lostpointercapture'
65.143　创建或交互 viewport.addEventListener　'dblclick'
68.56　创建或交互 content.replaceChildren　...(node?[node]:[])
69.41　创建或交互 image?.addEventListener　'load'
```

## theme-library.css

`核心/OS/Client/Desktop/ui/theme-library.css`

产品与共享层 · 原登记消费 token.glass

```text
12.1　样式 .theme-library
13.1　样式 .theme-library-picker
14.1　样式 .theme-rail
15.1　样式 .theme-content
16.1　样式 .theme-results
17.1　样式 .theme-library-picker .theme-content
18.1　样式 .theme-toolbar
19.1　样式 .theme-sorts
20.1　样式 .theme-toolbar-actions
21.1　样式 .theme-sorts button,.theme-button,.theme-arrow
22.1　样式 .theme-button,.theme-arrow
23.1　样式 .theme-sorts button[aria-selected=true],.theme-button:hover,.theme-arrow:hover
24.1　样式 .theme-primary
25.1　样式 .theme-search
26.1　样式 .theme-grid
28.1　样式 .theme-grid[data-category=avatar]
29.1　样式 .theme-grid[data-category=ui],.theme-grid[data-category=halo]
30.1　样式 .theme-card
31.1　样式 .theme-grid[data-category=avatar] .theme-card
32.1　样式 .theme-grid[data-category=avatar] .theme-card-open
33.1　样式 .theme-card-open
34.1　样式 .theme-card-open:is(:hover,:focus-visible)
35.1　样式 .theme-picture
36.1　样式 .theme-picture img
37.1　样式 .theme-grid[data-category=avatar] .theme-picture
38.1　样式 .theme-caption
39.1　样式 .theme-caption>div
40.1　样式 .theme-title
41.1　样式 .theme-author,.theme-review
42.1　样式 .theme-caption .theme-author
43.1　样式 .theme-grid[data-category=avatar] .theme-caption
44.1　样式 .theme-grid[data-category=avatar] .theme-caption>div
45.1　样式 .theme-grid[data-category=avatar] .theme-title
46.1　样式 .theme-byline
47.1　样式 .theme-byline .theme-author
48.1　样式 .theme-byline .theme-like
49.1　样式 .theme-select-avatar
50.1　样式 .theme-like
51.1　样式 .theme-like[aria-pressed=true]
52.1　样式 .theme-heart
53.1　样式 .theme-status
54.1　样式 .theme-feedback
55.1　样式 .theme-feedback>.theme-status
56.1　样式 .theme-results:has(>.theme-grid:empty)
57.1　样式 .theme-pages
58.1　样式 .theme-page-jump-controls
59.1　样式 .theme-library button:disabled
60.1　样式 .theme-library :is(button,input):focus-visible,.theme-picker :is(button,input):focus-visible
61.1　样式 .theme-viewer,.theme-picker
62.1　样式 .theme-viewer::backdrop,.theme-picker::backdrop
63.1　样式 .theme-viewer
64.1　样式 .theme-viewer>header,.theme-viewer>footer,.theme-picker-head
65.1　样式 .theme-viewer>header
66.1　样式 .theme-viewer>header>div
67.1　样式 .theme-viewer>header>div:first-child
68.1　样式 .theme-viewer .theme-author
69.1　样式 .theme-viewer-tools
70.1　样式 .theme-viewer .theme-button,.theme-viewer .theme-arrow,.theme-viewer .theme-like
71.1　样式 .theme-viewer .theme-button.ui-outline
72.1　样式 .theme-viewer .theme-primary
73.1　样式 .theme-viewer>header>div:first-child
74.1　样式 .theme-viewer>header>.theme-button
75.1　样式 .theme-viewer h2
76.1　样式 .theme-viewer h2
77.1　样式 .theme-viewer>footer
78.1　样式 .theme-viewer>footer .theme-status:not(:empty)
79.1　样式 .theme-viewer>footer .theme-status:empty
80.1　样式 .theme-viewer .theme-like
81.1　样式 .theme-viewer .theme-like[aria-pressed=true] .theme-heart
82.1　样式 .theme-viewer>.theme-arrow
83.1　样式 .theme-viewer>.theme-arrow-left
83.47　样式 .theme-viewer>.theme-arrow-right
84.1　样式 .theme-large
85.1　样式 .theme-large[data-pannable=true]
85.50　样式 .theme-large[data-dragging=true]
86.1　样式 .theme-pan-content
87.1　样式 .theme-large img
88.1　样式 .theme-viewer:focus-visible,.theme-picker:focus-visible
89.1　样式 .theme-large[data-category=avatar] img
90.1　样式 .theme-image-empty
91.1　样式 .theme-retry-label
92.1　样式 .theme-image-recovery
93.1　样式 .theme-image-recovery .theme-image-empty
94.1　样式 .theme-image-reason
95.1　样式 .theme-picker
96.1　样式 .theme-picker[open]
97.1　样式 .theme-picker-body
98.1　样式 .theme-builtin
99.1　样式 .theme-builtin .role-ring
99.29　变量 --eyra-avatar　120px
100.1　样式 .theme-ui-preview
101.1　样式 .theme-grid[data-category=halo] .theme-builtin
102.1　样式 .theme-viewer[data-category=halo] .theme-builtin
103.1　样式 .theme-large .theme-builtin
104.1　样式 .theme-large .theme-builtin .role-ring
104.42　变量 --eyra-avatar　clamp(160px,40vmin,360px)
105.1　样式 .theme-large .theme-ui-preview
106.1　样式 .theme-ui-bar
107.1　样式 .theme-ui-body
108.1　样式 .theme-grid[data-category=ui] .theme-ui-body
109.1　样式 .theme-grid[data-category=ui] .theme-builtin .role-ring
109.59　变量 --eyra-avatar　80px
110.1　样式 .theme-ui-input
111.1　样式 body .theme-library[data-visible=false] .role-ring,body .theme-library[data-visible=false] .role-ring *,body .theme-library[data-visible=false] .role-ring::before,body .theme-library[data-visible=false] …
112.1　条件或定义 @media(max-width:600px)
112.27　样式 .theme-library
112.87　样式 .theme-library-picker
112.149　样式 .theme-content
112.195　样式 .theme-grid[data-category=avatar]
112.300　样式 .theme-sorts button
112.341　样式 .theme-toolbar-actions
112.384　样式 .theme-search
113.1　条件或定义 @media(max-width:800px)
113.27　样式 .theme-grid[data-category=ui],.theme-grid[data-category=halo]
114.1　条件或定义 @media(max-width:480px)
115.2　样式 .theme-grid[data-category=ui],.theme-grid[data-category=halo]
116.2　样式 .theme-viewer>header,.theme-viewer>footer
117.2　样式 .theme-viewer>header
118.2　样式 .theme-viewer>header>div:first-child
119.2　样式 .theme-viewer>header h2
120.2　样式 .theme-viewer-tools
121.2　样式 .theme-viewer .theme-button,.theme-viewer .theme-like
122.2　样式 body .theme-viewer button.ui-round-control
122.47　变量 --control-size　26px
123.2　样式 .theme-viewer>.theme-arrow-left
123.47　样式 .theme-viewer>.theme-arrow-right
125.1　条件或定义 @media(max-height:260px)
126.2　样式 .theme-viewer>header .theme-author
127.2　样式 .theme-viewer>header>div:first-child
128.2　样式 .theme-viewer>header h2
129.2　样式 body .theme-viewer>button.theme-arrow
129.42　变量 --control-size　28px
130.2　样式 .theme-viewer>footer
132.1　条件或定义 @media(prefers-reduced-motion:reduce)
132.41　样式 .theme-category i,.theme-card-open
133.1　样式 .theme-root
134.1　样式 .media-duration
135.1　样式 .media-duration input
137.1　样式 .media-rotation
139.1　样式 .theme-pages[data-pending=true] .ui-page-numbers
140.1　样式 .theme-picker .theme-picker-head
141.1　样式 .theme-picker-head .theme-sorts
142.1　样式 .theme-picker .theme-toolbar[hidden]
143.1　样式 .theme-picker .theme-content
144.1　样式 .theme-grid[data-category=avatar] .theme-caption
145.1　样式 .theme-grid[data-category=avatar] .theme-caption>div
146.1　样式 body .theme-grid[data-category=avatar] .theme-picture
152.1　样式 body .theme-grid[data-category=avatar] .theme-picture::after
157.1　样式 body .theme-grid[data-category=avatar] .theme-picture img
158.1　样式 body .theme-grid[data-category=avatar] .theme-card-open
159.1　样式 body .theme-grid[data-category=avatar] .theme-card-open:is(:hover,:focus-visible)
160.1　样式 body .theme-grid[data-category=avatar] .theme-card-open:is(:hover,:focus-visible) .theme-picture
163.1　样式 body .theme-grid[data-category=avatar] .theme-card-open:is(:hover,:focus-visible) .theme-picture::after
166.1　条件或定义 @media(prefers-reduced-motion:no-preference)
167.2　样式 body:not(.reduce-motion) .theme-grid[data-category=avatar] .theme-card-open:is(:hover,:focus-visible) .theme-picture
168.2　样式 body:not(.reduce-motion) .theme-grid[data-category=avatar] .theme-card-open:active .theme-picture
170.1　样式 body .theme-viewer button.ui-round-control
170.44　变量 --control-size　36px
171.1　样式 body .theme-viewer .ui-round-control:hover:enabled
172.1　样式 body .theme-viewer>button.theme-arrow
172.39　变量 --control-size　40px
173.1　样式 body .theme-viewer .theme-like
174.1　样式 body .theme-viewer>header>div:first-child
175.1　样式 body .theme-sorts button:is(:hover,[aria-selected=true])
176.1　样式 body dialog.ui-dialog
```

## theme-library.mjs

`核心/OS/Client/Desktop/ui/theme-library.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button、ctrl.tabs、ctrl.pagination、box.dialog、id.role-ring、ctrl.control-icon · 直接引用 profile-media.mjs、contacts.mjs

```text
18.26　标记 rect
18.75　标记 path
18.108　标记 circle
18.148　标记 circle
18.179　标记 circle
18.209　标记 path
18.252　标记 rect
18.301　标记 path
18.335　标记 circle
18.366　标记 path
19.38　创建或交互 document.createElement　tag
19.66　动态状态 n.className　cls
20.64　创建或交互 el　'button'
20.102　动态状态 n.onclick　fn
48.2　创建或交互 host.classList.add　'theme-library'
48.38　动态状态 host.dataset.visible　'true'
49.13　创建或交互 el　'nav'
49.41　创建或交互 el　'section'
49.79　创建或交互 el　'div'
49.111　创建或交互 el　'nav'
49.142　创建或交互 el　'input'
49.186　创建或交互 el　'div'
50.16　创建或交互 el　'div'
50.47　创建或交互 el　'div'
50.79　创建或交互 el　'div'
50.113　创建或交互 el　'p'
50.142　创建或交互 el　'nav'
50.183　创建或交互 el　'span'
50.236　创建或交互 el　'input'
52.35　创建或交互 button　'重新载入'
56.58　创建或交互 numbers.querySelector　'[aria-current=page]'
56.104　创建或交互 sorts.querySelector　'[aria-selected=true]'
59.48　动态状态 retryList.hidden　true
60.13　创建或交互 button　'上一页'
60.59　创建或交互 button　'下一页'
61.2　创建或交互 rail.setAttribute　'aria-label'
61.41　创建或交互 sorts.setAttribute　'aria-label'
61.81　创建或交互 pager.setAttribute　'aria-label'
61.121　创建或交互 status.setAttribute　'role'
62.52　创建或交互 search.setAttribute　'aria-label'
63.34　创建或交互 jump.setAttribute　'aria-label'
64.19　创建或交互 button　'跳转'
65.2　创建或交互 jump.addEventListener　'keydown'
66.16　创建或交互 button　'刷新'
66.45　创建或交互 refresh.setAttribute　'aria-label'
67.76　动态状态 toolbar.hidden　true
68.21　创建或交互 el　'span'
69.214　创建或交互 host.replaceChildren　...(locked?[]:[rail])
69.273　创建或交互 host.classList.add　'theme-library-picker'
70.15　创建或交互 el　'dialog'
70.65　创建或交互 el　'h2'
70.87　创建或交互 el　'span'
70.124　创建或交互 el　'header'
70.151　创建或交互 el　'div'
70.169　创建或交互 el　'div'
70.206　创建或交互 el　'footer'
70.232　创建或交互 el　'span'
71.20　创建或交互 button　'关闭'
71.57　创建或交互 button　'‹'
71.126　创建或交互 button　'›'
72.2　创建或交互 left.setAttribute　'aria-label'
72.40　创建或交互 right.setAttribute　'aria-label'
72.79　动态状态 viewerTitle.id　'theme-viewer-'+Math.random().toString(36).slice(2)
72.146　创建或交互 viewer.setAttribute　'aria-labelledby'
73.58　创建或交互 el　'div'
74.16　创建或交互 button　'−'
74.58　创建或交互 button　'+'
74.100　创建或交互 button　'还原'
77.2　创建或交互 viewer.addEventListener　'close'
78.2　创建或交互 viewer.addEventListener　'keydown'
80.51　动态状态 status.hidden　false
81.46　动态状态 status.hidden　true
81.65　动态状态 retryList.hidden　true
86.41　创建或交互 host.querySelectorAll　'.theme-select-avatar,.theme-primary'
86.102　动态状态 b.disabled　selection.busy
90.44　创建或交互 root.replaceChildren　...values.map(([id,label])=>{const b=button(label,()=>pick(id));b.setAttribute('role','tab');b.setAttribute('aria-selected',Str…
90.102　创建或交互 button　label
90.129　创建或交互 b.setAttribute　'role'
90.158　创建或交互 b.setAttribute　'aria-selected'
90.209　动态状态 b.tabIndex　id===value?0:-1
92.23　创建或交互 rail.replaceChildren　...CATEGORIES.map(([id,label])=>{const b=button('',()=>{if(category!==id){category=id;reset();}},'theme-category ui-rail-button…
92.85　创建或交互 button　''
92.179　创建或交互 el　'i'
92.202　动态状态 icon.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true">'+ICONS[id]+'</svg>'
92.218　标记 svg
92.297　创建或交互 el　'span'
92.331　创建或交互 b.setAttribute　'aria-current'
94.3　动态状态 prev.disabled　loading||pageIndex===0
94.40　动态状态 next.disabled　loading||!pageState.hasNext
94.82　动态状态 jump.disabled　jumpButton.disabled=loading
94.96　动态状态 jumpButton.disabled　loading
98.3　动态状态 pager.hidden　!items.length&&!pageIndex&&!loading
98.52　动态状态 pager.dataset.pending　String(!numbersReady)
106.15　创建或交互 el　'img'
107.42　动态状态 img.onload　()=>resolve()
107.67　动态状态 img.onerror　()=>reject(Error('图片无法显示'))
108.5　动态状态 img.onload　img.onerror=null
108.16　动态状态 img.onerror　null
115.19　动态状态 job.node.dataset.state　'loading'
115.52　创建或交互 job.node.replaceChildren　el('span','theme-image-empty','正在加载预览…')
115.77　创建或交互 el　'span'
120.63　动态状态 job.open.onclick　job.show
120.89　创建或交互 job.open.setAttribute　'aria-label'
122.134　动态状态 job.node.dataset.state　'ready'
122.165　创建或交互 job.node.replaceChildren　img
128.17　创建或交互 el　'span'
128.63　创建或交互 el　'span'
128.86　创建或交互 el　'span'
129.3　动态状态 job.node.dataset.state　'error'
129.34　创建或交互 job.node.replaceChildren　message
129.68　动态状态 job.node.dataset.tip　error.message
130.3　创建或交互 job.open.setAttribute　'aria-label'
130.67　动态状态 job.open.onclick　()=>queueImage(job)
132.101　创建或交互 el　'span'
132.150　动态状态 node.dataset.state　'loading'
132.191　创建或交互 el　'span'
134.11　创建或交互 button　''
135.25　动态状态 b.disabled　true
137.61　动态状态 b.disabled　false
139.3　动态状态 b.dataset.id　item.id
139.24　动态状态 b.dataset.digest　item.digest
139.62　创建或交互 el　'span'
139.91　创建或交互 el　'span'
139.126　创建或交互 el　'span'
141.30　创建或交互 b.setAttribute　'aria-label'
141.97　创建或交互 b.setAttribute　'aria-pressed'
141.147　创建或交互 b.querySelector　'.theme-heart'
141.210　创建或交互 b.querySelector　'.theme-like-count'
143.18　创建或交互 host.querySelectorAll　'.theme-like'
144.66　创建或交互 card?.querySelector　'.theme-review'
151.99　创建或交互 card.querySelector　'.theme-select-avatar'
152.32　创建或交互 button　'选择头像'
153.3　动态状态 select.disabled　selection.busy
153.34　创建或交互 select.setAttribute　'aria-label'
156.173　创建或交互 viewerFooter.querySelector　'.theme-primary'
157.35　创建或交互 button　item.category==='avatar'?'选择头像':selectLabel
158.3　动态状态 use.disabled　selection.busy
161.16　创建或交互 el　'div'
165.14　创建或交互 el　'div'
165.56　创建或交互 el　'div'
166.21　创建或交互 el　'span'
166.58　创建或交互 el　'div'
171.32　创建或交互 el　'article'
171.64　创建或交互 button　''
171.121　创建或交互 el　'span'
171.156　创建或交互 el　'div'
171.188　创建或交互 el　'div'
172.3　创建或交互 open.setAttribute　'aria-label'
173.16　创建或交互 el　'span'
174.15　创建或交互 button　item.title
176.13　创建或交互 el　'div'
179.42　创建或交互 el　'span'
183.63　动态状态 grid.dataset.category　category
183.94　创建或交互 grid.replaceChildren　...items.map(card)
185.3　动态状态 status.hidden　!!items.length&&!placeholder
189.16　创建或交互 grid.setAttribute　'aria-busy'
189.66　动态状态 retryList.hidden　true
189.88　动态状态 status.hidden　!!items.length
193.79　动态状态 retryList.hidden　false
194.48　创建或交互 grid.setAttribute　'aria-busy'
211.211　创建或交互 grid.replaceChildren
216.3　动态状态 toolbar.hidden　!!pickerHead
217.14　创建或交互 sorts.querySelector　'[aria-selected=true]'
222.3　动态状态 viewer.dataset.id　item.id
222.29　动态状态 viewer.dataset.digest　item.digest
222.63　动态状态 picture.dataset.category　viewer.dataset.category=item.category
222.88　动态状态 viewer.dataset.category　item.category
222.126　创建或交互 picture.setAttribute　'aria-busy'
222.184　创建或交互 el　'span'
223.3　动态状态 left.disabled　index===0&&pageIndex===0
223.42　动态状态 right.disabled　index===items.length-1&&!pageState.hasNext
224.3　创建或交互 viewerFooter.replaceChildren　like(item)
224.73　创建或交互 viewer.showModal
227.43　创建或交互 el　'div'
227.92　创建或交互 el　'span'
227.134　创建或交互 el　'span'
227.176　创建或交互 button　'重新载入'
228.26　创建或交互 picture.setAttribute　'aria-busy'
253.2　动态状态 search.oninput　()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{query=search.value.trim();reset();},250);}
254.128　动态状态 host.dataset.visible　String(visible)
258.68　创建或交互 el　'dialog'
258.111　创建或交互 el　'header'
258.149　创建或交互 el　'div'
260.14　创建或交互 el　'strong'
260.64　动态状态 title.id　'theme-picker-title'
260.94　创建或交互 dialog.setAttribute　'aria-labelledby'
261.35　创建或交互 button　''
263.2　创建或交互 document.addEventListener　'visibilitychange'
```
