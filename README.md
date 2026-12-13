# Cloud Native Delivery Platform (`fortuna-maestro-portal`)

面向国内研发与运维人员的多区域、多环境、多集群云原生统一交付门户，采用 **「全局控制面（构建中心 / 交付中心） → 跨境合规边界 → 区域执行面单向 Pull → 纳管 Kubernetes 集群」** 三层安全合规架构。

- **在线公网演示（Netlify）**：https://fortuna-maestro-portal.netlify.app
- **SPA 深链直达示例**：https://fortuna-maestro-portal.netlify.app/delivery/apps/app-order
- **现行架构与设计总规（v3.1 Living Spec）**：[docs/portal_design_spec.md](./docs/portal_design_spec.md)
- **交付与公网验收报告**：[docs/delivery_verification_summary.md](./docs/delivery_verification_summary.md)

---

## 目录结构（文档与应用代码分离）

```text
.
├── fortuna-maestro-portal/   # 前端应用主目录（Ant Design Pro v6 / Umi 4 + React 18 + TS + AntD 5）
├── docs/                     # 架构设计总规、历史演进蓝图、验收报告与实测截图（docs/assets/）
├── netlify.toml              # 根仓 Netlify 构建与 SPA 回退配置（base = "fortuna-maestro-portal"）
├── AGENTS.md / GEMINI.md     # 团队分工、验收门禁与 AI 协作规范
└── .agents/                  # 角色智能体定义、规则与技能配置
```

## 核心特性

- **双中心解耦与 DDD 建模**：`构建中心`（应用管理 / 组件管理 / 构建流水 / 制品仓库 / 安全基线）与 `交付中心`（应用交付 / 组件交付 / 交付流水 / 漂移巡检）通过已签合规制品与 `DeploymentTarget` 解耦；内置 `0→1` 冷启动空白态与完整预置数据 CRUD 闭环。
- **三段式跨境交付链路**：`1. 全局控制面` → `跨境合规边界 · 单向 Pull` → `2. 区域执行面` → `3. 纳管集群` 三卡视觉样式统一，桌面端横向展示，手机/平板端（`< 992px`）自动转为纵向三卡堆叠 + 横向虚线跨境边界。
- **5 角色 RBAC 权限体系**：覆盖平台管理员、审计员（全局只读 + 证据导出）、团队管理员、团队成员与外部游客（严格隔离至授权应用只读）。
- **双主题与三端响应式**：精工浅色（Light）+ 运维暗色（Ops-Dark）双主题，适配手机（`390×844` 含底部 4 入口快捷导航与 4 大值班高频卡片）、平板（`768×1024`）与桌面（`1440×900`），并内置 `check:theme` 与 `check:responsive` 自动化防回归门禁。

## 快速开始与全量验收

```bash
cd fortuna-maestro-portal
npm install
npm run dev               # 启动本地开发服务器（默认 http://localhost:8000，内置 Mock）

# 全量质量与防回归验收门禁
npm run check:theme       # 双主题 Token、WCAG AA 对比度与零硬编码浅色背景校验
npm run check:responsive  # 移动端/平板抽屉宽度、表格横滑与断点防回归校验
npm run typecheck         # TypeScript 类型检查
npm run lint              # ESLint 代码规范检查
npm test                  # Vitest 全量单元测试（32/32）
npm run build             # 构建生产包（输出至 fortuna-maestro-portal/dist）
```
