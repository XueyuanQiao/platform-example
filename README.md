# PLATFORM · 工程门户与里程碑展示模板

一个前后端分离的全栈工程门户模板，包含**双主题设计系统**、**WebGL/Canvas 动态背景与微交互**、**可配置里程碑核对看板**、**富文本/Mermaid 文档工作区**、**结构化回执/报告浏览器**以及**现场演示模式**。所有演示数据均已脱敏为通用示例，可直接二次开发用于团队工程门户、技术治理看板、阶段复盘展示或知识库系统。

## 技术架构

- **前端栈**：React 19 + TypeScript (Strict) + Vite 7 + Ant Design 6 + `react-markdown` + `remark-gfm` + `mermaid`
- **后端栈**：Python 3.11+ + FastAPI + Uvicorn + SQLite（补充材料与附件持久化）
- **开发协同**：`./start.sh` 统一调度 FastAPI 与 Vite 同源代理，支持 Python 源码自动重载与 `backend/data/*.json` 变更后的前端热同步刷新（`platform:backend-updated`）。

## UI 与交互特性

1. **四主题单选与圆形扩散转场（View Transitions API）**
   - 内置「云母松烟（浅色）」「曜石流金（深色）」「暖砂赤陶（浅色）」「深海星云（深色）」4 套互斥单选主题，配合 `index.html` 首屏防闪烁初始化脚本。
   - 切换任意主题时均从点击坐标发起 `clip-path` 圆形扩散动画。
2. **多层动态科技背景（`TechBackdrop` + `ParticleField`）**
   - 极光渐变光晕、流动透视网格、SVG 流光曲线、垂直光束，以及基于 Canvas 的 3D 透视点阵波浪地形（支持周期性扫描光带与鼠标指针涟漪交互，尊重 `prefers-reduced-motion`）。
3. **卡片聚光与入场编排**
   - 全局指针追踪写入 `--mx / --my` CSS 变量实现卡片柔光跟随，配合级联 `rise` 入场动画与 `CountUp` 数值滚动。
4. **核心页面与工作流模块**
   - **总览工作台（Overview）**：含 3D 轨道粒子主视觉横幅（`.feature-banner`）、里程碑验收看板、统计指标条、三阶段路线图（含旋转流光边框）、能力链路图与材料归档入口。
   - **专题演示与现场汇报（Presentation Mode）**：7 个典型交互模块模板（目标看板、指标对齐、基准对照、多轮演练、规则与拓扑、全链路交互步进器、阶段复盘），支持专注全屏、`← / →` 翻页、`Esc` 退出。
   - **文档与报告阅读工作区（MaterialWorkspace）**：左侧可折叠目录 + 右侧阅读区、Markdown 分章目录跳转、Mermaid 流程图渲染、结构化执行回执浏览器（`ArchivedExecution`）、测试结果筛选与用例详情抽屉（`ReportExplorer`）。
   - **全局导航与状态保持（`navigation.tsx`）**：Hash 路由结合 `history.state` 快照，支持前进/后退时自动恢复页面筛选状态、滚动位置及 `<details>` 展开状态；内置 `⌘ K` / `Ctrl K` 全局搜索面板。
   - **本地材料库与附件归档**：支持新增/编辑材料记录及 20 MB 以内附件上传（安全文件名校验与 `nosniff` 下载隔离），并附带 SQLite + 附件一致性备份/恢复脚本 `scripts/materials_transfer.py`。

## 快速开始

### 1. 初始化依赖

需要 Python 3.11+ 与 Node.js 18.x / 20.x / 22+：

```bash
./setup.sh
```

### 2. 启动开发服务（热更新）

```bash
./start.sh              # 后台启动 FastAPI (8100) 与 Vite (5173)
./start.sh status       # 查看服务状态
./start.sh logs         # 查看运行日志（可选 --name backend.log|frontend.log|service.log）
./start.sh stop         # 停止后台服务
```

也可前台运行调试：

```bash
./start.sh --foreground --reload
```

访问地址：`http://127.0.0.1:5173/`。

### 3. 构建与测试

```bash
npm run typecheck       # TypeScript 类型检查
npm run build           # 构建前端静态产物至 dist/
npm run test:api        # 运行后端 API、产物校验与服务管理集成测试
```

### 4. 容器化部署

```bash
docker compose up --build -d
```

生产模式下 FastAPI 会直接挂载 `dist/` 提供统一入口，补充材料与上传附件保存在 `PLATFORM_STORAGE_DIR`（容器内默认为 `/data`）。
