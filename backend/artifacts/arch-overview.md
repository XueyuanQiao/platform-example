# 门户技术架构与前后端协同

本模板采用前后端分离架构，兼顾纯静态展示的流畅体验与本地材料持久化的扩展能力。

## 架构分层

```mermaid
flowchart LR
  Browser["React 19 + Ant Design 6"] --> Vite["Vite 7 同源代理 / HMR"]
  Vite --> API["FastAPI REST API"]
  API --> Snapshot["JSON 快照与产物清单"]
  API --> SQLite["SQLite 材料库 + 本地附件"]
```

## 核心能力说明

- **设计系统**：详见 [双主题视觉系统与交互规范](https://example.com/artifacts/design-system)。
- **阶段规划**：详见 [三阶段路线图与 12 周迭代模板](https://example.com/artifacts/milestone-plan)。
- **路由与状态保持**：基于 Hash 路由与 `history.state` 快照，支持滚动位置与 `<details>` 折叠状态回溯。

## 本地运行与构建

1. 使用 `./setup.sh` 初始化 Python 虚拟环境与前端依赖。
2. 使用 `./start.sh` 启动后台热更新守护进程。
3. 使用 `npm run build` 输出静态产物，由 FastAPI 生产模式统一托管。
