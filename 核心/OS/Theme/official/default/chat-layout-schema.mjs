// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Theme/official/AGENTS.md | ring 3
// Chains: module-local; query impact before editing
// Regions: module initialization / declarations
// Impact: python -B scripts/code-atlas.py show Theme/official/default/chat-layout-schema.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Shared layout fields for the renderer and settings API.
export default [
  {tab:'people',key:'eyraIdentityGap',label:'Eyra 头像到名字',min:0,max:64,step:.01,unit:'px',value:16,css:'--eyra-identity-gap',recommended:[0,4,8,12,16,24,32,48,64]},
  {tab:'people',key:'eyraTextGap',label:'Eyra 名字到正文',min:0,max:64,step:.01,unit:'px',value:4,css:'--eyra-text-gap',recommended:[0,4,8,12,16,24,32,48,64]},
  {tab:'people',key:'userIdentityGap',label:'你的头像到名字',min:0,max:64,step:.01,unit:'px',value:16,css:'--user-identity-gap',recommended:[0,4,8,12,16,24,32,48,64]},
  {tab:'people',key:'userTextGap',label:'你的名字到正文',min:0,max:64,step:.01,unit:'px',value:4,css:'--user-text-gap',recommended:[0,4,8,12,16,24,32,48,64]},
  {
    "tab": "people",
    "key": "eyraAvatar",
    "label": "Eyra 头像",
    "min": 50,
    "max": 180,
    "unit": "px",
    "value": 100,
    "css": "--eyra-avatar",
    "step": 0.01,
    "recommended": [50, 60, 80, 100, 120, 140, 160, 180]
  },
  {
    "tab": "people",
    "key": "eyraName",
    "label": "Eyra 名字字号",
    "min": 10,
    "max": 50,
    "unit": "px",
    "value": 25,
    "css": "--chat-name",
    "step": 0.01,
    "recommended": [10, 14, 18, 22, 25, 26, 30, 36, 42, 50]
  },
  {
    "tab": "people",
    "key": "userAvatar",
    "label": "你的头像",
    "min": 50,
    "max": 180,
    "unit": "px",
    "value": 100,
    "css": "--user-avatar",
    "step": 0.01,
    "recommended": [50, 60, 80, 100, 120, 140, 160, 180]
  },
  {
    "tab": "people",
    "key": "userName",
    "label": "你的名字字号",
    "min": 10,
    "max": 50,
    "unit": "px",
    "value": 25,
    "css": "--chat-name-user",
    "step": 0.01,
    "recommended": [10, 14, 18, 22, 25, 26, 30, 36, 42, 50]
  },
  {
    "tab": "text",
    "key": "textSize",
    "label": "字号",
    "min": 8,
    "max": 48,
    "unit": "px",
    "value": 15.5,
    "css": "--chat-text",
    "step": 0.01,
    "recommended": [14, 15, 15.5, 16, 18, 20]
  },
  {
    "tab": "text",
    "key": "lineHeight",
    "label": "行距",
    "min": 1,
    "max": 3.2,
    "step": 0.01,
    "unit": "",
    "value": 1.72,
    "css": "--chat-leading",
    "recommended": [1.4, 1.55, 1.72, 1.85, 2, 2.2]
  },
  {
    "tab": "layout",
    "key": "top",
    "label": "顶部留白",
    "min": 0,
    "max": 120,
    "unit": "px",
    "value": 20,
    "css": "--chat-top",
    "step": 0.01,
    "recommended": [0, 12, 20, 24, 36, 60, 90, 120]
  },
  {
    "tab": "layout",
    "key": "left",
    "label": "左边距（自动）",
    "min": 0,
    "max": 240,
    "unit": "px",
    "value": 60,
    "css": "--chat-left",
    "legacy": true,
    "step": 0.01
  },
  {
    "tab": "layout",
    "key": "right",
    "label": "右边距（自动）",
    "min": 0,
    "max": 240,
    "unit": "px",
    "value": 80,
    "css": "--chat-right",
    "legacy": true,
    "step": 0.01
  },
  {
    "tab": "layout",
    "key": "maxWidth",
    "label": "正文宽度",
    "min": 480,
    "max": 1200,
    "step": 0.01,
    "unit": "px",
    "value": 800,
    "css": "--chat-max",
    "recommended": [480, 600, 720, 800, 960, 1080, 1200]
  },
  {
    "tab": "layout",
    "key": "position",
    "label": "水平位置",
    "min": 0,
    "max": 100,
    "step": 0.01,
    "unit": "%",
    "value": 25,
    "css": "--chat-position",
    "recommended": [0, 25, 50, 75, 100]
  },
  {
    "tab": "layout",
    "key": "gap",
    "label": "额外消息间距",
    "min": 0,
    "max": 40,
    "unit": "px",
    "value": 5,
    "css": "--chat-gap",
    "step": 0.01,
    "recommended": [0, 4, 5, 8, 12, 20, 28, 40]
  },
  {
    "tab": "layout",
    "key": "panelClear",
    "label": "侧栏透明度（旧配置）",
    "legacy": true,
    "min": 0,
    "max": 100,
    "step": 0.01,
    "unit": "%",
    "value": 100,
    "css": "--panel-clear"
  },
  {
    "tab": "ring",
    "key": "ring",
    "label": "工作与其他页面的光圈（沿用头像）",
    "legacy": true,
    "min": 100,
    "max": 200,
    "unit": "px",
    "value": 140,
    "css": "--eyra-ring-size",
    "step": 0.01
  }
];
