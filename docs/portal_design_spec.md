# Cloud Native Delivery Platform — 前端门户现行架构与设计总规（v3.2 Living Spec）

> [!NOTE]
> **文档定位**：本文件为当前门户的架构与交互总规，视觉材质与 Token 契约以仓库根目录 **[`DESIGN.md`](../DESIGN.md)**（`@google/design.md` 双层格式）为准，两者已与 `fortuna-maestro-portal/` 最新代码及线上公网版本 100% 对齐。历史阶段演进推导请参见同目录下归档蓝图（`platform_v2_architecture_blueprint.md`、`platform_v3_ddd_refactor_blueprint.md`、`mobile_adaptation_blueprint.md`）。
>
> - **前端应用主目录**：`fortuna-maestro-portal/`（包名 `fortuna-maestro-portal`，文档归档于根目录 `docs/`，实现代码与文档严格分离）
> - **技术栈与工具链**：原生 **Ant Design Pro v6**（Umi 4 / `@umijs/max` + React 18 + TypeScript + Ant Design 5 + `@ant-design/pro-components`）+ Vitest + ESLint + `npm`
> - **线上公网环境**：https://fortuna-maestro-portal.netlify.app （Netlify 托管，含 `netlify.toml` + `public/_redirects` SPA 深链回退）

---

## 1. 系统架构、DDD 领域边界与导航布局

### 1.1 三层跨境合规交付与双中心架构

门户面向国内研发与运维人员，提供多区域、多环境、多集群的统一交付控制台，核心采用**「构建中心（国内合规域） → 已签合规制品契约 → 交付中心（跨区域单向 Pull） → 纳管集群」**双中心解耦架构：

```mermaid
flowchart LR
    subgraph Global["全局控制面 (国内合规域)"]
        Auth["身份认证 · 5 角色 RBAC · 团队自治"]
        Baseline["构建安全基线 (基础镜像白名单 · Ed25519 密钥)"]
        BuildCenter["构建中心: 应用管理 / 开源组件二次构建 / 构建流水"]
        Artifact["合规制品仓库 (SBOM · 0 高危 CVE · Ed25519 签名)"]
        DeliveryCenter["交付中心: DeploymentTarget 挂载 · 合规门禁 · 意图签发"]
    end

    Boundary["跨境合规边界 (仅允许区域执行面单向 Pull + 只读状态上报)"]

    subgraph Region["区域执行面 (各区域零入站 Agent)"]
        Puller["单向 Pull 拉取引擎"]
        Onboard["集群纳管握手控制器"]
        Executor["资源下发 · KMS/ExternalSecret 本地注入"]
        Reporter["健康 · 资源 · 漂移状态上报器"]
    end

    subgraph Clusters["纳管 Kubernetes 集群 (交付载体)"]
        C1["1:1 独占集群 (环境标识 = Namespace)"]
        C2["N:1 共享集群 (多 Namespace + 配额校验)"]
    end

    Baseline --> BuildCenter
    BuildCenter --> Artifact
    Artifact -->|"唯一安全契约"| DeliveryCenter
    DeliveryCenter -->|"1. 签发签名意图"| Boundary
    Boundary -->|"2. 单向 Pull 拉取"| Puller
    Puller --> Executor
    Onboard --> Clusters
    Executor -->|"3. 部署与日常变更"| Clusters
    Clusters -->|"4. Pod/Workload/Drift 上报"| Reporter
    Reporter -->|"5. 只读遥测与审计存证"| Boundary
    Boundary --> Global
```

### 1.2 DDD 核心领域解耦与数据来源规范

1. **核心领域解耦（`src/types/domain.ts`）**：
   - **构建域**：`ApplicationRecord`（研发资产 + 生命周期 + 成员/游客）、`OpenSourceComponentRecord`（如 Grafana LGTM 二次构建配方 + CVE 召回）、`BuildBaseImageRecord`、`SigningKeyRecord`、`SignedArtifactRecord`。
   - **交付域**：显式引入 `DeploymentTargetRecord`（`Asset × Environment` 挂载实体，承载环境差异 `Helm Values` 与区域本地 `kms://` / `ext-secret://` / `vault://` 密钥引用，严禁明文密钥跨境），与统一 `DeliveryRecord`（支持 `release`、`routine_change`、`uninstall`、`reconcile` 四类意图）解耦。
   - **冷启动能力**：支持在 `态势总览` 一键切换 **`0→1 冷启动空白态`**（`createBlankOnboardingState`）与演示态，配合 7 步冷启动向导，验证所有控制面预置数据的完整闭环录入。
2. **数据来源三态显式标注（`DataProvenanceTag`）**：
   - `control_plane_config`（**控制面预置**）：平台用户、安全基线、区域执行面注册、开源组件引入、合规策略/封网/通知等，**必须全部具备受权限守卫的 CRUD 操作入口**；
   - `workflow_generated`（**流程自动产出**）：构建流水、合规制品、跨境交付单与审计证据链；
   - `plane_reported`（**执行面上报**）：集群节点/CPU 水位、Pod 运行态、配置漂移与心跳延迟（严格只读遥测，附上报时效）。

### 1.3 全局应用壳与信息架构（5 分组 × 18 个 4 字菜单 + 5 个独立详情页）

所有界面采用 **「清爽 L1 目录列表 → 独立 L2 详情页（`/:id`，`hideInMenu: true`） → 单职责 Tab / 非破坏性抽屉」** 分层模式，确保单菜单操作深度不超过 3~4 层，且全部可见分组与菜单项严格满足 **4 个中文字** 约束（由 `tests/domainRules.test.ts` 自动化守卫，共 `5 + 18 = 23` 处命名）：

| 分组（4 字） | 菜单（4 字） | 路由路径 | 独立 L2 详情页（隐藏菜单） | 核心职责与典型深度 |
| :--- | :--- | :--- | :--- | :--- |
| **工作空间** | `态势总览` | `/workspace/overview` | — | 精简 4 KPI、0→1 冷启动向导、交付流水与待办审批（3 层） |
| **构建中心** | `应用管理` | `/build/apps` | `/build/apps/:appId` | 研发资产目录 → 详情 3 Tab（生命周期与概览 / 构建流水 / 成员与游客） |
| **构建中心** | `组件管理` | `/build/components` | `/build/components/:compId` | 开源组件引入 → 详情 3 Tab（二次构建配方 / 版本与安全召回 / 构建历史） |
| **构建中心** | `构建流水` | `/build/pipelines` | — | 国内合规域应用与组件统一构建队列 + 构建详情抽屉 |
| **构建中心** | `制品仓库` | `/build/artifacts` | — | 构建中心与交付中心唯一安全契约边界、CVE 安全召回与直达交付 |
| **构建中心** | `安全基线` | `/build/baselines` | — | 内部认证基础镜像白名单 + Ed25519 制品签名密钥登记与轮转 |
| **交付中心** | `应用交付` | `/delivery/apps` | `/delivery/apps/:appId` | 应用交付目录 → 详情 3 聚焦 Tab（跨境交付链路 / 集群运行资源 / 环境配置密钥；审计时间线收进抽屉） |
| **交付中心** | `组件交付` | `/delivery/components` | `/delivery/components/:compId` | 组件跨集群分发目录 → CVE 一键批量升级与单集群升降级/卸载 |
| **交付中心** | `交付流水` | `/delivery/pipelines` | — | 全局四类交付意图（发布 / 日常变更 / 卸载 / 漂移纠偏）追踪抽屉 |
| **交付中心** | `漂移巡检` | `/delivery/drift` | — | 期望意图 vs 集群上报实际态 YAML Diff 对比与一键纠偏 |
| **环境集群** | `环境映射` | `/infra/environments` | — | 环境定义（标识 = Namespace）、1:1 / N:1 映射矩阵与配额冲突校验 |
| **环境集群** | `集群纳管` | `/infra/clusters` | `/infra/clusters/:clusterId` | 集群申请目录 → 详情 3 Tab（纳管握手与元数据 / 承载环境与组件 / 退管安全预检） |
| **环境集群** | `区域执行` | `/infra/planes` | — | 注册区域执行面、零入站 Pull Helm 接入引导抽屉、模拟上线与 mTLS 证书轮转 |
| **团队治理** | `用户管理` | `/governance/users` | — | 平台账号目录与三级平台角色管理（平台管理员读写 / 审计员只读） |
| **团队治理** | `团队成员` | `/governance/team` | — | 团队自治（成员/管理员指派、入队申请审批、外部游客集中回收） |
| **团队治理** | `审批中心` | `/governance/approvals` | — | 跨境发布门禁、集群纳管握手与入队申请聚合审批台 |
| **团队治理** | `合规策略` | `/governance/policies` | — | 跨境门禁规则、封网冻结窗口（含热修豁免策略）与事件通知订阅完整 CRUD |
| **团队治理** | `合规审计` | `/governance/audit` | — | 不可篡改全链路审计查询、证据链抽屉与合规报告导出 |

### 1.4 五视角多角色权限矩阵（`src/services/domainRules.ts` + `src/access.ts`）

全站写操作按钮与交互控件均通过 `AccessGuardWrapper` 强制守卫，由 `computeAccess(currentUser)` 统一计算：

| 功能域 | 平台管理员（林总工） | 审计员（陈审计） | 团队管理员（王工） | 团队成员（赵工） | 外部游客（张外） |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `态势总览` / `构建中心` | 全局读写 | 全局只读 | 团队读写（含基线） | 研发构建（基线只读） | 隐藏 |
| `交付中心 -> 应用交付` | 全局读写 | 全局只读 | 团队读写 | 授权应用读写 | **仅授权应用只读**（隐藏配置/密钥 Tab） |
| `环境集群`（映射/集群/执行面） | 全局读写 | 全局只读 | 团队读写 | 只读查看 | 隐藏 |
| `团队治理 -> 用户管理` | **独占读写** | 全局只读 | 隐藏 | 隐藏 | 隐藏 |
| `团队治理 -> 合规策略 / 审批` | 全局读写/审批 | 策略只读（无审批） | 团队读写/审批 | 隐藏 | 隐藏 |
| `团队治理 -> 合规审计` | 查看 + 导出 | **专属审计 + 导出** | 本团队查看 | 隐藏 | 隐藏 |

---

## 2. 仓库目录结构与真实组件拆分树（大驼峰规范）

### 2.1 文档与应用分离目录结构

```text
Cloud Native Delivery Platform/
├── AGENTS.md                        # 智能体协作命令、分工路径与验收门禁
├── GEMINI.md                        # 团队协作规范
├── netlify.toml                     # 根仓部署配置 (base = "fortuna-maestro-portal")
├── .gitignore                       # 忽略 node_modules / dist / .umi / .netlify / .env
├── docs/                            # 独立文档目录（本总规、历史蓝图、验收报告与 assets/ 截图）
└── fortuna-maestro-portal/          # 前端应用主目录 (Ant Design Pro v6 / Umi 4)
    ├── config/                      # config.ts (viewport-fit=cover), defaultSettings.ts, routes.ts
    ├── mock/                        # platform.ts (本地 Mock API)
    ├── public/_redirects            # SPA 回退规则 (/* /index.html 200)
    ├── netlify.toml                 # 包级部署配置
    ├── tests/                       # 4 套自动化测试（领域规则 / 双主题 / 响应式 / 拓扑渲染）
    └── src/                         # 核心源码（app.tsx, access.ts, global.less, hooks/, models/, services/, types/, components/, pages/）
```

### 2.2 真实代码组件与页面拆分树（与 `fortuna-maestro-portal/src/` 100% 一一对应）

```text
PortalRootApp (src/app.tsx + Umi Max Root ConfigProvider + useAntdConfigSetter)
├── ThemeSyncShell (src/app.tsx — 双主题防循环同步、移动端安全区留白与全局壳注入)
│   ├── WorkspaceHeaderLeft (src/components/Layout/WorkspaceHeaderControls.tsx — 团队/区域筛选与 ⌘K 全局深链检索)
│   ├── WorkspaceHeaderRight (src/components/Layout/WorkspaceHeaderControls.tsx — 执行面心跳、审批铃铛、双主题、5 角色切换)
│   ├── MobileContextStrip (src/components/Layout/WorkspaceHeaderControls.tsx — < 992px 紧凑上下文条)
│   ├── ContextStatusBanner (src/components/Layout/ContextStatusBanner.tsx — 审计只读 / 游客锁定 / 执行面延迟横幅)
│   └── MobileBottomNav (src/components/Layout/MobileBottomNav.tsx — < 768px 底部 4 入口快捷导航，外部游客隐藏)
│
├── SharedHooks & State
│   ├── useResponsiveViewport (src/hooks/useResponsiveViewport.ts — isMobile / isTablet / isDesktop / getDrawerWidth)
│   ├── portalModel (src/models/portalModel.ts — 全量领域状态机、CRUD 与 0→1 冷启动切换)
│   ├── domainRules (src/services/domainRules.ts — RBAC、1:1/N:1 配额校验、KMS 引用校验、封网/召回门禁与三段式状态机)
│   └── themeConfig (src/services/themeConfig.ts — 浅/暗双主题 AntD & ProLayout Token 与持久化)
│
├── SharedDomainPrimitives (src/components/Domain/)
│   ├── ThreeTierDeliveryTopology        # 核心三段式跨境交付节点（桌面横向 / < 992px 纵向 + 虚线跨境边界）
│   ├── DataProvenanceTag                # 控制面预置 / 流程自动产出 / 执行面上报 来源徽章
│   ├── AccessGuardWrapper               # 全站统一权限与只读守卫容器
│   ├── SemanticStatusPill               # 图标 + 语义色 + 中文标签三重编码状态胶囊
│   ├── LifecycleStatusBadge             # AppLifecycleBadge / ComponentCatalogBadge / ArtifactLifecycleBadge
│   ├── UnifiedBuildPipelineViewer       # 应用与组件共用构建阶段与日志终端视图
│   ├── ConfigAndSecretRefEditor         # 环境 Values YAML 与区域本地 KMS/ExternalSecret 引用编辑器
│   ├── ClusterResourceStatusDrawer      # 纳管集群 Workload/Pod 资源详情抽屉
│   ├── ComplianceAuditEvidenceDrawer    # 不可篡改跨境审计证据链抽屉
│   ├── DecommissionPreflightDrawer      # 应用下线前跨区域实例清零防呆预检抽屉
│   └── ObservabilityQuickLinks          # Grafana LGTM (Loki / Mimir / Tempo) 上下文外链
│
└── FeaturePages (src/pages/ — 18 个 L1 页面 + 5 个 L2 独立详情页 + 404)
    ├── Overview/index.tsx                       # 态势总览（4 KPI + 0→1 冷启动向导 + 手机卡片流）
    ├── Apps/{index.tsx, Detail.tsx}             # 构建中心 · 应用管理与详情
    ├── Components/{index.tsx, Detail.tsx}       # 构建中心 · 组件管理与详情
    ├── Builds/index.tsx                         # 构建中心 · 构建流水
    ├── Artifacts/index.tsx                      # 构建中心 · 制品仓库
    ├── SecurityBaselines/index.tsx              # 构建中心 · 安全基线（基础镜像白名单 + Ed25519 密钥）
    ├── AppDelivery/{index.tsx, Detail.tsx}      # 交付中心 · 应用交付（手机卡片）与 3-Tab 独立工作台
    ├── ComponentDelivery/{index.tsx, Detail.tsx}# 交付中心 · 组件交付与 CVE 批量升级详情
    ├── Deliveries/index.tsx                     # 交付中心 · 交付流水
    ├── Drift/index.tsx                          # 交付中心 · 漂移巡检（手机卡片 + 响应式 YAML Diff 抽屉）
    ├── Environments/index.tsx                   # 环境集群 · 环境映射（1:1 / N:1 拓扑与表格双视图）
    ├── Clusters/{index.tsx, Detail.tsx}         # 环境集群 · 集群纳管与退管预检详情
    ├── ExecutionPlanes/index.tsx                # 环境集群 · 区域执行面注册、Helm 引导与证书轮转
    ├── Users/index.tsx                          # 团队治理 · 平台用户管理
    ├── Team/index.tsx                           # 团队治理 · 团队成员与外部游客回收
    ├── Approvals/index.tsx                      # 团队治理 · 审批中心（手机单手审批卡片）
    ├── CompliancePolicies/index.tsx             # 团队治理 · 合规策略 / 封网窗口 / 事件通知 CRUD
    └── Audit/index.tsx                          # 团队治理 · 合规审计与证据链导出
```

---

## 3. 视觉系统、双主题、三端响应式与自动化防回归规范

### 3.1 分级精工毛玻璃双主题 Design Token（`../DESIGN.md` + `src/services/themeConfig.ts` + `src/global.less`）

- **设计语言**：全站默认采用**「分级精工毛玻璃（Tiered Precision Glassmorphism）」**（完整机器可读 Token 与防跑偏红线见 [DESIGN.md](../DESIGN.md)）：
  - **通透玻璃层**：顶栏、侧栏、移动上下文条/底栏、`.cndp-panel`、`.cndp-env-card` 与 `Drawer` 采用半透明毛玻璃（浅色冷雾 `#EEF3FB` + `rgba(255,255,255,0.72)` / `blur(20px)`；暗夜深空 `#060A14` + `rgba(15,23,42,0.68)` / `blur(18px)`），配 `1px` 高光描边与低饱和弥散环境光。
  - **高可读保护层**：高密度 `<Table>` 数据单元格、`.cndp-log-console` YAML/日志终端及表单输入框维持高不透明度实色底面；位于 `.cndp-panel` 内部的 `.cndp-tier-card` 禁用二次 `backdrop-filter`（同屏嵌套严格 `<= 2` 层）。
  - **性能与无障碍降级**：`< 768px` 手机端模糊半径收敛为 `12px`，并强制内建 `prefers-reduced-transparency: reduce` 与 `@supports not (backdrop-filter: blur(1px))` 实色降级回退。
- **双主题同步机制**：通过 `ThemeSyncShell` 内的 `useAntdConfigSetter()`（以 `setAntdConfigRef` + `lastAppliedModeRef` 防止渲染循环）同步根节点 `ConfigProvider`、`ProLayout`（暗色切换 `navTheme: 'realDark'`）与 `<html data-theme>`，并通过 `localStorage['cndp-theme-mode']` 持久化。

| 语义类别 | AntD 5 / CSS 变量 | 浅色冷雾毛玻璃（Light Frosted） | 暗夜深空毛玻璃（Dark Glass） | 规范约束 |
| :--- | :--- | :--- | :--- | :--- |
| **品牌主色** | `colorPrimary` / `--cndp-primary` | `#1D4ED8` | `#3B82F6` | 主 CTA、选中导航与激活边框 |
| **画布底层** | `colorBgLayout` / `--cndp-bg-canvas` | `#EEF3FB`（冷雾柔光底） | `#060A14`（深空钴蓝底） | 页面底层弥散光晕画布 |
| **一级毛玻璃** | `--cndp-glass-surface` | `rgba(255, 255, 255, 0.72)` · `20px` | `rgba(15, 23, 42, 0.68)` · `18px` | 顶栏、侧栏、主面板、环境卡、底栏、抽屉（移动 `12px`） |
| **二级悬浮玻璃** | `--cndp-glass-elevated` | `rgba(255, 255, 255, 0.84)` | `rgba(30, 41, 59, 0.76)` | 嵌套节点卡（关闭二次模糊，保障性能） |
| **实色保护底** | `colorBgContainer` / `--cndp-bg-surface` | `#FFFFFF` / `#F8FAFC` | `#121824` / `#1A2232` | 高密度表格、表单输入与降级回退实色（严禁硬编码浅色） |
| **玻璃边缘线** | `--cndp-glass-border` / `--cndp-border` | `rgba(148, 163, 184, 0.28)` / `#E2E8F0` | `rgba(148, 163, 184, 0.22)` / `#263245` | 1px 细线 + 内高光描边 |
| **主 / 次文本** | `--cndp-text-primary` / `--cndp-text-secondary` | `#0F172A` / `#475569` | `#F8FAFC` / `#94A3B8` | **实色与 Alpha 合成玻璃底色均 >= 4.5:1（WCAG AA）** |
| **状态语义色** | `--cndp-success` / `warning` / `error` | `#15803D` / `#B45309` / `#B91C1C` | `#4ADE80` / `#FBBF24` / `#F87171` | 绿/琥珀/红三态 |
| **跨境边界色** | `--cndp-cross-border` | `#4338CA` | `#818CF8` | 专用于跨境虚线隔离带与合规盾牌 |

### 3.2 三段式跨境链路统一样式规范（`ThreeTierDeliveryTopology`）

- **三卡几何与样式完全统一**：`1. 全局控制面`、`2. 区域执行面`、`3. 纳管集群` 统一使用 `.cndp-tier-card`（相同圆角、边框、标题栏底色与 3 行键值网格），状态差异仅通过标题栏右侧 `SemanticStatusPill` 表达。
- **跨境合规边界内联**：在阶段 1 与阶段 2 之间嵌入 `跨境合规边界 · 单向 Pull` 虚线与内联合规门禁状态胶囊。

### 3.3 全站三端响应式适配规范（Phone / Tablet / Desktop）

| 视口档位 | 断点范围 | 顶栏与导航壳 | 三段式跨境链路 | 列表、筛选与抽屉 |
| :--- | :--- | :--- | :--- | :--- |
| **手机端** | `< 768px`（`xs`/`sm`） | `ProLayout` 汉堡抽屉 + 紧凑单行顶栏 + `MobileContextStrip` 上下文条 + 固定底部 4 入口快捷导航（适配 `env(safe-area-inset-bottom)`，外部游客隐藏，审计员映射至合规审计） | 纵向三卡堆叠 + 横向虚线跨境边界 + 向下 Pull 箭头 | **4 大值班高频页**（态势总览 / 审批中心 / 应用交付 / 漂移巡检）切换为专属单手卡片视图；其余全部 `<Table>` 配置 `scroll={{ x: 'max-content' }}`；20 处 `<Drawer>` 均收敛为 `100%` 全宽；页头主/副标题自动换行无截断 |
| **平板端** | `768px ~ 991px`（`md`） | 紧凑单行顶栏 + `MobileContextStrip`（杜绝 768px 顶栏挤压）；底部手机栏自动隐藏 | 纵向三卡堆叠，零横向裁切 | 桌面完整表格（带横滑兜底）+ 桌面抽屉宽（`max-width: 100vw` 兜底） |
| **桌面端** | `>= 992px`（`lg+`） | 完整桌面顶栏（团队/区域下拉、⌘K 检索、执行面健康胶囊、铃铛、双主题、账号）+ 固定 216px 左侧栏 | 横向三段式跨境交付链路 | 完整多栏工作台与标准宽抽屉 |

### 3.4 自动化防回归门禁（在 `fortuna-maestro-portal/` 下执行）

所有迭代必须通过以下 6 项门禁（exit code `0`）：

```bash
cd fortuna-maestro-portal
npm run check:theme       # tests/themeDarkMode.test.ts（双主题 Token、玻璃层 Alpha 合成 WCAG AA 对比度、降级回退与零硬编码浅色背景）
npm run check:responsive  # tests/responsiveMobile.test.ts（viewport-fit=cover、禁止抽屉硬编码像素宽、强制表格横滑、断点与 4 大移动卡片校验）
npm run typecheck         # tsc --noEmit（严格类型安全，零 any）
npm run lint              # eslint src config tests
npm test                  # Vitest 全量 4 套测试（34 个用例：RBAC、1:1/N:1 配额、封网豁免、4 字菜单、双主题与毛玻璃合成对比度、响应式、三段式拓扑）
npm run build             # max build 生产构建
```

---

## 4. 最新线上实测界面参考（Desktop + Mobile Ops-Dark）

### 4.1 桌面端（`1440×900` · Ops-Dark · `/delivery/apps/app-order`）
呈现精简后的 L2 独立交付工作台：左侧 5 分组 4 字菜单、面包屑与数据来源标签、4 环境切换卡、3 个单职责 Tab（审计时间线收进右侧抽屉）、三段式跨境交付链路与分批灰度放量计划。

![桌面端应用交付独立详情页（Ops-Dark 线上实测）](./assets/desktop-app-delivery-dark.png)

### 4.2 手机端（`390×844` · Ops-Dark · 纵向三段式链路与值班工作台）
呈现移动端单行紧凑顶栏、`MobileContextStrip` 上下文条、全宽环境切换卡、纵向三段式跨境链路（横向虚线跨境边界 + 向下 Pull 箭头）以及底部 4 入口快捷导航栏（含审批与漂移角标）。

![手机端纵向三段式跨境交付链路与底部快捷导航](./assets/mobile-three-tier-dark.png)

![手机端线上公网应用交付工作台实测](./assets/mobile-app-delivery-live.png)
