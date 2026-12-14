---
name: "Cloud Native Delivery Platform — Tiered Precision Glassmorphism (Light & Dark)"
version: "3.2.0"
themes:
  lightFrosted:
    canvas: "#EEF3FB"
    solidSurface: "#FFFFFF"
    glassSurface: "rgba(255, 255, 255, 0.72)"
    glassElevated: "rgba(255, 255, 255, 0.84)"
    blurDesktop: "20px"
    blurMobile: "12px"
    specularBorder: "rgba(255, 255, 255, 0.85)"
    hairlineBorder: "rgba(148, 163, 184, 0.28)"
    primary: "#1D4ED8"
    crossBorder: "#4338CA"
    textPrimary: "#0F172A"
    textSecondary: "#475569"
    success: "#15803D"
    warning: "#B45309"
    error: "#B91C1C"
    scrollbarThumb: "rgba(100, 116, 139, 0.28)"
    scrollbarThumbHover: "rgba(71, 85, 105, 0.52)"
  darkGlass:
    canvas: "#060A14"
    solidSurface: "#121824"
    glassSurface: "rgba(15, 23, 42, 0.68)"
    glassElevated: "rgba(30, 41, 59, 0.76)"
    blurDesktop: "18px"
    blurMobile: "12px"
    specularBorder: "rgba(148, 163, 184, 0.24)"
    hairlineBorder: "rgba(51, 65, 85, 0.55)"
    primary: "#3B82F6"
    crossBorder: "#818CF8"
    textPrimary: "#F8FAFC"
    textSecondary: "#94A3B8"
    success: "#4ADE80"
    warning: "#FBBF24"
    error: "#F87171"
    scrollbarThumb: "rgba(148, 163, 184, 0.26)"
    scrollbarThumbHover: "rgba(148, 163, 184, 0.5)"
typography:
  ui: "'Inter', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif"
  mono: "'JetBrains Mono', 'Fira Code', ui-monospace, monospace"
radii:
  panel: "12px"
  card: "10px"
  control: "6px"
  pill: "999px"
breakpoints:
  mobile: "< 768px"
  tablet: "768px - 991px"
  desktop: ">= 992px"
---

# `DESIGN.md` — Cloud Native Delivery Platform 唯一视觉与交互契约

本文件遵循 `@google/design.md` 双层规范（机器可读 YAML Token + 人类/AI 约束散文），为 **`fortuna-maestro-portal/`** 及 AI 设计/编码工具（Antigravity / Stitch / Cursor）提供权威视觉契约。

---

## 1. 设计理念：分级精工毛玻璃（Tiered Precision Glassmorphism）

面向国内研发与运维人员的跨区域交付工作台采用 **分级克制毛玻璃双主题（Light Frosted Glass & Dark Glass）** 作为门户默认设计语言，在建立空间通透层次的同时保障高密度排障零视觉疲劳：

- **通透玻璃层（Chrome & Navigation & Topology）**：顶部全局栏、左侧菜单栏、移动端紧凑上下文条与底部 4 入口快捷导航、主容器面板（`.cndp-panel`）、环境切换卡（`.cndp-env-card`）、三段式跨境链路节点与滑出抽屉（`Drawer`）使用毛玻璃材质（低饱和柔光画布 + `backdrop-filter: blur()` + `1px` 高光描边）。
- **高不透明度实色保护层（Dense Data & Code）**：高密度 `<Table>` 数据单元格、YAML / 日志终端控制台（`.cndp-log-console`）以及表单输入框维持高不透明度实色底面（`--cndp-bg-surface` / `--cndp-console-bg`），确保海量文字、数值与代码行长期盯屏清晰锐利。

---

## 2. 双主题表面层级与对比度约束

| 层级 | 浅色冷雾毛玻璃（Light Frosted） | 暗夜深空毛玻璃（Dark Glass） | 约束说明 |
| :--- | :--- | :--- | :--- |
| **底层环境画布** | `#EEF3FB` + `#BFDBFE` / `#E0E7FF` 柔和冷雾光晕 | `#060A14` + `#1D4ED8` / `#4338CA` 低饱和深空光晕 | 提供柔和景深，严禁高饱和炫彩霓虹背景 |
| **一级毛玻璃容器** | `rgba(255, 255, 255, 0.72)` · `blur(20px)` | `rgba(15, 23, 42, 0.68)` · `blur(18px)` | 顶栏、侧栏、面板、环境卡、移动底栏、抽屉 |
| **二级悬浮玻璃面** | `rgba(255, 255, 255, 0.84)` · `blur(20px)` | `rgba(30, 41, 59, 0.76)` · `blur(18px)` | 嵌套卡（如 `.cndp-tier-card` 禁用二次模糊） |
| **1px 边缘描边** | 高光 `rgba(255, 255, 255, 0.85)` + 细线 `rgba(148, 163, 184, 0.28)` | `rgba(148, 163, 184, 0.24)` + 内边 `rgba(248, 250, 252, 0.1)` | 仅用 1px 细线与克制内高光区分层次 |
| **文字对比度门禁** | 主 `#0F172A` / 次 `#475569` | 主 `#F8FAFC` / 次 `#94A3B8` | **Alpha 合成底色后仍须 >= 4.5:1（WCAG AA）** |

---

## 3. 核心业务领域 UI 铁律

1. **左侧菜单严格 4 字命名**：全站 5 个分组与 18 个可见菜单项（共 23 处命名）必须严格为 4 个中文字（`/^[\u4e00-\u9fa5]{4}$/`）；`:id` 详情页设 `hideInMenu: true`。
2. **三段式跨境交付链路样式完全统一**：`1. 全局控制面`、`2. 区域执行面`、`3. 纳管集群` 共用同一套 `.cndp-tier-card` 几何与材质；桌面端横向并排，`< 992px` 自动转为纵向三卡堆叠 + 横向虚线跨境边界 + 向下 Pull 箭头。
3. **数据来源显式区分与全站权限守卫**：所有页面通过 `DataProvenanceTag` 区分 `控制面预置` / `流程自动产出` / `执行面上报`；所有写操作控件必须由 `AccessGuardWrapper` 严格守卫。
4. **状态三重编码与等宽技术字**：状态胶囊（`SemanticStatusPill`）必须同时包含「图标 + 语义色 + 中文标签」；版本号、Cluster ID、Namespace、SHA Digest 统一使用 `.cndp-mono` 等宽对齐。

---

## 4. 性能与无障碍工程底线（由 `npm run check:theme` 自动守卫）

1. **同屏毛玻璃嵌套 <= 2 层**：位于 `.cndp-panel` 内部的 `.cndp-tier-card` 与 `.cndp-mobile-card` 必须设置 `backdrop-filter: none`，仅保留半透明提升背景（`var(--cndp-glass-elevated)`）与 1px 高光边框，严禁双层叠加模糊拖垮 GPU。
2. **移动端（`< 768px`）模糊收敛**：在 `@media (max-width: 767px)` 下自动将 `--cndp-glass-blur` 降为 `12px`，保障手机端滑动流畅度。
3. **强制实色降级回退**：必须在 `src/global.less` 中同时提供 `@media (prefers-reduced-transparency: reduce)` 与 `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))` 规则，自动回退为高对比实色表面（`var(--cndp-bg-surface)` / `var(--cndp-bg-subtle)`）并关闭模糊滤镜。
4. **双主题极细无感滚动条**：左侧菜单栏（含移动端抽屉菜单）采用 **5px 悬停渐显圆角胶囊滚动条**（`scrollbar-gutter: stable` 防抖动 + 全透明轨道）；抽屉内容区、横向滚动表格、`ThreeTierDeliveryTopology` 与日志终端采用统一的 **6px 极细双主题滚动条**。

---

## 5. Do's and Don'ts（防跑偏红线）

- **Do**：在 `themeConfig.ts` 中维护 `glass` Token 与 Alpha 合成对比度校验，通过 `npm run check:theme`（含 WCAG AA 合成对比度检查）和 `npm run check:responsive` 双门禁验收。
- **Do**：对高频值班页面（态势总览 / 审批中心 / 应用交付 / 漂移巡检）在 `< 768px` 下使用单手卡片视图，全站抽屉统一使用 `useResponsiveViewport().getDrawerWidth()`。
- **Don't**：严禁在组件内硬编码 `#FFFFFF` 或浅色 hex 背景；严禁在 `<Table>` 单元格或日志终端使用低透明度背景导致文本模糊；严禁引入超过 `12px` 的消费级气泡大圆角或厚重投影。

---

## 6. 原型参考资产（`order-service` 应用交付详情页）

- 暗夜深空毛玻璃（Dark Glass）：[./docs/assets/glassmorphism-order-service-dark.jpg](./docs/assets/glassmorphism-order-service-dark.jpg)
- 浅色冷雾毛玻璃（Light Frosted Glass）：[./docs/assets/glassmorphism-order-service-light.jpg](./docs/assets/glassmorphism-order-service-light.jpg)
