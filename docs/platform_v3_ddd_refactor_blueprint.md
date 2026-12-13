# Cloud Native Delivery Platform — v3 DDD 领域模型、数据来源与页面瘦身重构方案

> [!NOTE]
> 本文档回应三大深层架构重构议题：**① 打破单页信息过载，重构「清爽列表 → 独立详情页 → 聚焦单任务 Tab/抽屉」操作动线；② 厘清全平台所有数据的真实来源，为全部预置配置型数据补齐可操作的录入与管理入口；③ 基于 DDD（领域驱动设计）重构 5 大限界上下文与核心聚合根模型。** 本阶段不改代码，待审阅原型与方案后进入分步重构。

---

## 1. 核心业务领域模型（DDD 5 大限界上下文与聚合根）

### 1.1 限界上下文与聚合根关系图（ER / Domain Model）

```mermaid
erDiagram
    PlatformUser ||--o{ TeamMember : "joins"
    Team ||--o{ TeamMember : "has"
    Team ||--o{ JoinRequest : "receives"

    RegionExecutionPlane ||--o{ ManagedCluster : "manages_via_pull"
    ManagedCluster ||--o{ Environment : "hosts_ns_1to1_or_Nto1"
    Team ||--o{ ManagedCluster : "owns"
    Team ||--o{ Environment : "defines"

    BuildSecurityBaseline ||--o{ BuildRun : "governs_base_image_and_key"
    Team ||--o{ Application : "owns"
    Application ||--o{ BuildRun : "executes"
    OpenSourceComponent ||--o{ BuildRun : "executes_secondary_build"
    BuildRun ||--|| SignedArtifact : "produces_immutable"

    Application ||--o{ DeploymentTarget : "binds_env_and_kms_config"
    Environment ||--o{ DeploymentTarget : "targets"
    SignedArtifact ||--o{ DeliveryIntent : "consumed_by"
    DeploymentTarget ||--o{ DeliveryIntent : "deployed_to"
    OpenSourceComponent ||--o{ DeliveryIntent : "rolled_out_via"

    CompliancePolicy ||--o{ DeliveryIntent : "gates"
    FreezeWindow ||--o{ DeliveryIntent : "blocks_or_exempts"
    DeliveryIntent ||--o| ApprovalTicket : "requires_if_cross_border"
    DeliveryIntent ||--|| ClusterReportedSnapshot : "reconciles_against"
    ClusterReportedSnapshot ||--o{ DriftIssue : "detects"
    DeliveryIntent ||--o{ AuditEvent : "records_immutable"
```

### 1.2 五大限界上下文与核心聚合根职责

| 限界上下文 | 核心聚合根 | 解决的业务本质问题 | 与上游/下游的唯一契约 |
| :--- | :--- | :--- | :--- |
| **1. 身份与组织域**<br>(`Identity & Team`) | `PlatformUser`、`Team` | 平台三级角色（管理员/审计员/普通用户）与团队自治（建队、指派管理员、入队审批） | 向全部业务域提供 `AccessContext`（操作人 + 角色边界） |
| **2. 跨境基建域**<br>(`Regional Infra`) | `RegionExecutionPlane`、`ManagedCluster`、`Environment` | 跨境网络隔离锚点（单向 Pull 执行面）、外部 K8s 纳管握手、1:1 / N:1 Namespace 与配额映射 | 向下游交付域提供可绑定的 `Environment` 与已纳管 `ManagedCluster` |
| **3. 构建与供应链域**<br>(`Build & Supply Chain`) | `BuildSecurityBaseline`、`Application`、`OpenSourceComponent`、`BuildRun`、`SignedArtifact` | 国内合规域闭环生产：源码/上游二次构建、补丁注入、SBOM/CVE 门禁、Ed25519 签名、应用 5 阶段与组件双轨生命周期 | **唯一对外契约**：不可篡改且未被召回的 **`SignedArtifact`**（构建中心绝不触达海外集群） |
| **4. 跨境交付意图域**<br>(`Cross-Border Delivery`) | **`DeploymentTarget`**（新增）、`DeliveryIntent`、`ClusterReportedSnapshot`、`DriftIssue` | 资产挂载目标环境、非敏感 Values 与区域 KMS 引用、统一签发 4 类意图（`Release`/`RoutineChange`/`Uninstall`/`Reconcile`）、执行面单向 Pull 落地与漂移巡检 | 消费 `SignedArtifact` + `Environment`，通过 `RegionExecutionPlane` 单向 Pull 同步 |
| **5. 合规治理与审计域**<br>(`Governance & Audit`) | `CompliancePolicy`、`FreezeWindow`、`NotificationChannel`、`ApprovalTicket`、`AuditEvent` | 事前门禁策略与封网、事中多级审批与通知触达、事后全链路不可篡改存证 | 独立拦截 `DeliveryIntent` 签发并持续写入只读 `AuditEvent` |

> [!IMPORTANT]
> **本次 DDD 重构最关键的新增聚合根：`DeploymentTarget`（资产 × 环境绑定与配置根）**
> 过去 `Application` 对象同时背负“代码仓库/构建/成员”与“环境列表/Values/KMS/集群状态”，导致构建中心与交付中心页面臃肿、职责重叠。拆分后：
> - **`Application`（构建中心）**：只管研发资产本体（仓库、构建基线、构建流水、成员与游客、5 阶段生命周期）。
> - **`DeploymentTarget`（交付中心）**：显式表达“把应用 `order-service` 挂载到环境 `prod-sg`”，承载该环境的副本数、非敏感 Values YAML 与区域本地 KMS/SecretRef，支持按需挂载/解绑环境。

---

## 2. 端到端 0 → 1 黄金业务主流程（冷启动闭环）

从空白租户出发，平台所有实体均可按以下 **7 步无断点顺序**通过界面操作真实创建，**零写死“魔法数据”**：

```mermaid
flowchart LR
    S1["1. 用户与团队\n(管理员建账号 -> 建团队)"]
    S2["2. 注册区域执行面\n(生成 Pull Token & mTLS)"]
    S3["3. 纳管集群与环境\n(登记集群 -> 握手 -> 绑 NS 与配额)"]
    S4["4. 预置构建基线\n(内部镜像白名单 + 签名密钥)"]
    S5["5. 定义资产与构建\n(建应用/引组件 -> 构建 -> 产出签名制品)"]
    S6["6. 挂载目标与配 KMS\n(挂载环境 -> 配 Values & kms:// 引用)"]
    S7["7. 跨境交付与巡检\n(策略/审批 -> 单向 Pull -> 漂移巡检 & 审计)"]

    S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7
```

---

## 3. 全平台数据来源三分类与「预置数据」操作入口矩阵

彻底杜绝“界面上展示了一堆数据，但用户不知道从哪来、也改不了”的割裂感。全平台数据严格划分为三类，并在 UI 卡片/表格上显式标注来源：

| 数据来源类型 | 典型数据实体 | 平台操作入口（含 v3 新增补齐项） | UI 呈现与交互原则 |
| :--- | :--- | :--- | :--- |
| **① 平台预置 / 配置型**<br>（必须提供完整 CRUD 入口） | **平台用户与角色**（`PlatformUser`） | **[新增] `团队治理 -> 用户管理`**（仅平台管理员）：新建用户、同步 SSO 账号、分配平台管理员/审计员/普通用户角色 | 完整创建/编辑/停用表单，移除写死人员依赖 |
| **① 平台预置 / 配置型** | **区域执行面**（`RegionExecutionPlane`） | **[补齐] `环境集群 -> 区域执行`** 主按钮 **`+ 注册区域执行面`**：填写名称、区域位置、国内/跨境属性、Pull 周期 → 生成 Helm/Agent 安装指令与 mTLS 接入 Token | 注册后进入「等待首次心跳」，支持模拟/接收执行面接入就绪 |
| **① 平台预置 / 配置型** | **构建安全基线**（基础镜像白名单 + Ed25519 签名密钥） | **[新增] `构建中心 -> 安全基线`**：登记内部认证基础镜像（如 `alpine:3.20-cn`）、配置/轮转控制面 Ed25519 签名密钥元数据 | 供应用/组件构建配方下拉引用，明确签名来源 |
| **① 平台预置 / 配置型** | **上游开源组件引入与二次构建配方** | **[补齐] `构建中心 -> 组件管理`** 主按钮 **`+ 引入开源组件`**：填写组件标识、分类、上游 Git/Chart 仓库、基线版本、基础镜像引用及国内合规补丁清单 | 初始状态为 `引入评估`，评审通过后晋级 `认证可用` |
| **① 平台预置 / 配置型** | **合规策略 / 封网窗口 / 通知订阅** | **[补齐] `团队治理 -> 合规策略`** 三 Tab 各自新增 **`+ 新建门禁规则` / `+ 新建封网窗口` / `+ 新增通知订阅`** 完整表单与删除操作 | 不再只有写死开关，支持团队与管理员真实自定义 |
| **① 平台预置 / 配置型** | 团队、K8s 集群元数据、环境与配额、业务应用、部署目标（Values + KMS） | 已有入口继续保留并瘦身至列表主操作 / 独立详情 Tab | 严格前置防呆校验（Namespace 冲突、配额超限、明文密钥拦截） |
| **② 业务流程自动产出型**<br>（由动作触发不可手改） | `BuildRun`、`SignedArtifact`、`DeliveryIntent`、`ApprovalTicket`、`AuditEvent` | 由「触发构建」「发起交付」「审批」「安全召回」等业务流自动生成 | 明确标注「流程产出 · 不可手动篡改」，展示完整溯源 ID |
| **③ 区域执行面上报型**<br>（只读遥测态） | 执行面心跳与延迟、集群节点 CPU/内存水位、Pod 副本与 K8s 事件、配置漂移 `DriftIssue` | 仅由 `RegionExecutionPlane` 定期单向回传至全局控制面 | 统一挂载只读来源微标：**`由 ap-sg-plane 上报 · 12s前`**，绝不伪造“本地直接编辑 Pod”按钮 |

**冷启动闭环验证能力（`工作空间 -> 态势总览`）**：
- 在 `态势总览` 顶部新增「**0 → 1 平台初始化引导清单**」（实时检测 7 个前置条件完成度：执行面 / 集群 / 环境 / 安全基线 / 资产 / 制品 / 首次交付），并提供「**切换空白冷启动态 / 恢复演示场景**」开关，便于随时端到端验证每一个预置数据入口。

---

## 4. 页面瘦身重构方案：从“单页过载”到“列表 → 独立详情页 → 聚焦 Tab”

### 4.1 重构后的 5 组 18 项 4 字菜单与独立详情路由表

所有可见左侧菜单与分组**继续严格遵守 4 个中文字**；所有详情页使用隐藏路由（`hideInMenu: true`），URL 带 `:id` 支持深链分享与浏览器返回：

| 分组（4 字） | 左侧菜单（4 字） | L1 列表页（极简清爽，只做检索/概览/新建） | L2 独立详情页路由（`hideInMenu`） | L3 详情内聚焦 Tab / 抽屉（每屏 ≤ 1~2 主块） |
| :--- | :--- | :--- | :--- | :--- |
| **工作空间** | `态势总览` | 精简 4 KPI + 0→1 冷启动进度条（未完成时显示）+ 待办与异常告警摘要 | — | 点击交付/告警右侧抽屉直达 |
| **构建中心** | `应用管理` | 清爽应用目录表 + `+ 新建应用`（移除下方内嵌详情面板！） | `/build/apps/:appId` | 3 Tab：`生命周期概览` / `构建流水` / `成员与游客`；下线预检走右侧抽屉 |
| **构建中心** | `组件管理` | 清爽组件目录表 + `+ 引入开源组件`（移除下方内嵌流水线！） | `/build/components/:compId` | 3 Tab：`二次构建配方` / `版本与召回` / `构建历史` |
| **构建中心** | `构建流水` | 统一构建队列简表 | — | 点击行 → 右侧抽屉看阶段与只读日志 |
| **构建中心** | `制品仓库` | 已签合规制品表（按状态筛选：已认证 / 已召回 / EOL） | — | 点击行 → 右侧抽屉看 SBOM/CVE/Digest 溯源与召回 |
| **构建中心** | **`安全基线`** *(新)* | 2 Tab：内部认证基础镜像白名单 + Ed25519 控制面签名密钥 | — | `+ 登记基础镜像` / `+ 新增或轮转签名密钥` 抽屉 |
| **交付中心** | `应用交付` | **清爽应用交付目录表**（应用、生命周期、已挂载环境数、异常环境数、「进入工作台」） | **`/delivery/apps/:appId`** | 顶栏环境切换条 + **3 聚焦 Tab**：`跨境交付链路`（仅三段式+灰度批次）/ `集群运行资源`（全宽资源表+LGTM直达）/ `环境配置密钥`（内联 Values + KMS 编辑器）；时间线与证据走抽屉 |
| **交付中心** | `组件交付` | 清爽组件跨集群覆盖率目录表（含安全召回待升级数） | `/delivery/components/:compId` | 2 Tab：`已交付集群`（批量升级/卸载）/ `三段式追踪` |
| **交付中心** | `交付流水` | 4 类意图流水简表 | — | 点击行 → 右侧抽屉看三段式拓扑与时间线 |
| **交付中心** | `漂移巡检` | 漂移单简表 | — | 点击行 → 右侧抽屉看期望 vs 实际 YAML Diff 并一键纠偏 |
| **环境集群** | `环境映射` | 拓扑视图 / 表格视图（清爽卡片，配额进度清晰） | — | 绑定与配额编辑走右侧抽屉 |
| **环境集群** | `集群纳管` | 清爽集群列表 + `+ 申请纳管集群` | `/infra/clusters/:clusterId` | 3 Tab：`纳管握手与元数据` / `承载环境与组件` / `退管安全预检` |
| **环境集群** | `区域执行` | 区域执行面简表 + **`+ 注册区域执行面`** | — | 右侧抽屉看 Agent 部署引导指令、队列明细与 mTLS 轮转 |
| **团队治理** | **`用户管理`** *(新)* | 平台用户账号与平台角色列表 + `+ 新建用户`（仅平台管理员） | — | 编辑平台角色（管理员/审计员/普通用户）抽屉 |
| **团队治理** | `团队成员` | 3 Tab：团队成员 / 入队审批 / 外部游客回收 | — | 自建团队 / 邀请成员弹窗 |
| **团队治理** | `审批中心` | 待办审批简表 | — | 右侧抽屉看合规证据预览并批准/驳回 |
| **团队治理** | `合规策略` | 3 Tab：门禁规则 / 封网窗口 / 通知订阅（全部补齐 `+ 新建` CRUD） | — | 新建/编辑策略、封网、Webhook 抽屉 |
| **团队治理** | `合规审计` | 多维筛选审计简表 + 导出 | — | 右侧抽屉看四段式不可篡改存证链 |

### 4.2 瘦身后的核心页面高保真 UI 原型（`/delivery/apps/order-service`）

![瘦身后的应用交付独立详情页高保真原型](/Users/wangcheng/.gemini/antigravity/brain/4764afa3-a14d-47f4-95be-95356b9b79c6/order_service_delivery_detail_ui_1797106925917.jpg)

**瘦身前后对比（以 `应用交付` 为例）**：
- **v2 现状（过载）**：进入 `/delivery/apps` 立即渲染「应用选择器 + 4 环境卡 + 三段式拓扑 + 灰度步骤条 + 集群资源表 + 审计时间线」共 6 层垂直堆叠，首屏即需大量滚动，且资源表操作列拥挤换行。
- **v3 重构（清爽呼吸感）**：
  - L1 `/delivery/apps`：极简资产目录表，1 秒定位有异常/待审批的应用；
  - L2 `/delivery/apps/:appId`：环境切换条下方拆为 **`跨境交付链路` / `集群运行资源` / `环境配置密钥`** 3 个单任务 Tab；首屏仅保留「三段式统一拓扑 + 多区灰度放量计划」2 个核心块，零表格挤压；审计时间线与完整合规证据通过右上角按钮从右侧抽屉滑出，同时明确标注「制品来源」与「执行面上报来源」。

---

## 5. 建议重构实施计划（批准后执行）

1. **阶段 A（DDD 领域模型 & 预置数据状态层）**：升级 `src/types/domain.ts`、`src/services/domainRules.ts`（新增 `PlatformUser`、`BuildSecurityBaseline`、`DeploymentTarget`、区域执行面注册、开源组件引入、策略/封网/通知 CRUD 与冷启动空态切换）与 `src/models/portalModel.ts`。
2. **阶段 B（路由拆分与核心详情页重构）**：更新 `config/routes.ts`（5 组 18 项 4 字菜单 + 4 个隐藏 `:id` 详情路由），重构 `应用管理`、`组件管理`、`应用交付`、`组件交付`、`集群纳管` 为「清爽列表 → 独立详情页 → 聚焦 Tab」，并新增 `安全基线` 与 `用户管理` 页。
3. **阶段 C（预置入口补齐、冷启动引导与验收）**：补齐区域执行面注册向导、策略/封网/通知新建抽屉、`态势总览` 0→1 冷启动引导清单，更新全部单测（含 23 项 4 字菜单不变量与暗黑模式检查），经 `@verifier` 与浏览器实机双主题复验签字。
