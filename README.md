# 升职记 · Climb

一个网页端的管理模拟游戏。你从互联网公司的管培生起步，面对 15 个真实管理难题，做出选择，一路晋升到部门经理——或在中途提前出局。

> **当前状态**：v0.2 — 完整可玩通关。支持 3 层级 × 5 事件 = 15 事件，7 种结局，打字机对白，3 槽位存档。

## 快速运行

游戏用 `fetch()` 加载数据文件，需要本地 HTTP 服务器（不能直接双击 `index.html`）。

```bash
# Python（系统自带）
python -m http.server 8000
# 浏览器打开 http://localhost:8000
```

也可用 Node (`npx serve`)、VS Code Live Server，或直接部署到 GitHub Pages / Vercel / Netlify。

## 玩法

1. 开局选择「互联网科技」行业，以**管培生**身份入职
2. 每回合遇到一个管理事件，阅读对白后在 2-3 个选项中做出选择
3. 每个选项影响 4 项属性：🎯 业绩 · 👥 团队 · 🧠 领导力 · ⚖ 道德
4. 每 5 回合进行一次任期评估，达标晋升，不达标被解雇
5. L2 评估通过时会遇到**职业分岔口**：接受晋升 / 跳槽离开

## 结局（7 种）

| 结局 | 触发条件 |
|------|----------|
| 身败名裂 | 道德归零 |
| 众叛亲离 | 团队归零 |
| 被开除 | 业绩过低（<20）或评估未达标 |
| 跳槽 | L2 分岔口选择离开 |
| 黑化登顶 | L3 通关 + 道德 < 30 |
| 正道登顶 | L3 通关 + 道德 ≥ 50 |
| 中庸登顶 | L3 通关（默认） |

## 项目结构

```
.
├── index.html              # 入口
├── styles/                 # 5 层 CSS
│   ├── tokens.css          # 设计 tokens
│   ├── base.css            # reset + 纸感纹理
│   ├── layout.css          # 视图布局 + 响应式
│   ├── components.css      # 按钮 / 卡片 / 属性条 / 对白 / 立绘 / 存档
│   └── animations.css      # 过渡动效
├── src/
│   ├── main.js             # 入口 + 流程编排
│   ├── engine.js           # 事件抽取 / 选择处理 / 评估 / 结局判定
│   ├── state.js            # 状态单例
│   ├── ui.js               # 视图渲染 / 打字机 / 过场 / 菜单
│   └── save.js             # 多槽位存档 + 导入导出
├── data/
│   ├── events.json         # 15 事件（L1-L3）
│   ├── endings.json        # 7 结局
│   └── characters.json     # 12 NPC
├── docs/                   # 设计文档
└── task_plan.md            # 10 阶段开发计划
```

## 部署

完全静态，零依赖。部署到任意静态托管：

- **GitHub Pages**：push 到仓库，Settings → Pages → Source: `main` / root
- **Vercel**：`vercel --prod`（无需配置）
- **Netlify**：拖拽文件夹到 Netlify Drop
- **任意静态服务器**：nginx / Apache / caddy / `python -m http.server`

## 技术栈

原生 HTML + CSS + JavaScript (ES Modules)，无框架，无构建工具。数据通过 `fetch` 加载 JSON；存档通过 `localStorage`。

## 开发进度

| Phase | 内容 | 状态 |
|-------|------|------|
| 1 | GDD | ✅ |
| 2 | 数值机制 | ✅ |
| 3 | 事件 + 结局内容 | ✅ |
| 4 | UI 视觉规范 | ✅ |
| 5 | 项目脚手架 | ✅ |
| 6 | 核心引擎 | ✅ |
| 7 | 升级过场 + 分岔口 + 结局结算 | ✅ |
| 8 | 打字机对话 + 菜单 + 响应式 + 结局画面 | ✅ |
| 9 | 3 槽位存档 + 导出导入 | ✅ |
| 10 | 测试 + 平衡 + 部署 | ✅ |

详见 `task_plan.md` 和 `progress.md`。
