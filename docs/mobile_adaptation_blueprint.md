# Cloud Native Delivery Platform — 移动端与平板全站响应式适配方案

## 1. 适配定位与设备断点矩阵

本门户采用**一套代码全站响应式（Phone + Tablet + Desktop）+ 移动值班 4 大高频场景专属卡片化**策略：

| 视口档位 | 断点范围 | 导航壳与顶栏策略 | 三段式跨境链路 | 列表 / 抽屉策略 |
| :--- | :--- | :--- | :--- | :--- |
| **手机端（Phone）** | `< 768px`（`xs`/`sm`） | `ProLayout` 汉堡抽屉全菜单 + 固定底部 4 入口快捷栏（适配 `env(safe-area-inset-bottom)`，外部游客隐藏，审计员映射至「合规审计」）；顶栏精简为「汉堡 + 搜索图标 + 铃铛 + 主题 + 头像」，顶栏下方设紧凑上下文条（团队 / 区域 / 执行面健康） | 纵向三卡堆叠（三卡样式 100% 统一）+ 横向虚线跨境边界 + 向下 Pull 箭头 | 4 大高频页（态势总览 / 审批中心 / 应用交付 / 漂移巡检）切换为专属单手卡片视图；其余 10+ 表格启用 `scroll={{ x: 'max-content' }}`；全站 20 处抽屉收敛为 `100%` 全宽 |
| **平板端（Tablet）** | `768px ~ 991px`（`md`） | `ProLayout` 侧栏 + 紧凑顶栏与上下文条（杜绝 768px 顶栏挤压折行）；底部手机导航栏自动隐藏 | 纵向三卡堆叠，无横向裁切 | 桌面完整表格（含横滑兜底）+ 桌面抽屉宽度（带 `max-width: 100vw` 兜底） |
| **桌面端（Desktop）** | `>= 992px`（`lg+`） | 完整桌面顶栏（团队/区域选择器、⌘K 搜索框、执行面健康胶囊、铃铛、主题、账号）+ 固定 216px 左侧 5 分组 18 项 4 字菜单 | 横向三段式跨境交付链路（`1. 全局控制面 → 跨境边界 → 2. 区域执行面 → 3. 纳管集群`） | 完整多栏工作台与标准宽抽屉 |

## 2. 核心实现文件清单

- **视口安全区**：`fortuna-maestro-portal/config/config.ts`（`viewport-fit=cover`）
- **响应式钩子**：`fortuna-maestro-portal/src/hooks/useResponsiveViewport.ts`（基于 Ant Design `Grid.useBreakpoint()`，提供 `isMobile`、`isTablet`、`isDesktop`、`getDrawerWidth`）
- **全局双主题断点样式**：`fortuna-maestro-portal/src/global.less`（`@media (max-width: 991px)`、`@media (max-width: 767px)`、`.cndp-tier-flow`、`.cndp-mobile-context-bar`、`.cndp-mobile-bottom-nav`、`.cndp-mobile-card*`、`.cndp-filter-bar`、`.ant-drawer-content-wrapper` `max-width: 100vw`）
- **移动导航与顶栏**：
  - `fortuna-maestro-portal/src/components/Layout/WorkspaceHeaderControls.tsx`（紧凑顶栏 + `MobileContextStrip`）
  - `fortuna-maestro-portal/src/components/Layout/MobileBottomNav.tsx`（固定底部 4 入口快捷导航）
  - `fortuna-maestro-portal/src/app.tsx`（在 `ThemeSyncShell` 中统一挂载并自动补足底部安全区留白）
- **三段式链路与 4 大高频移动卡片页**：
  - `fortuna-maestro-portal/src/components/Domain/ThreeTierDeliveryTopology.tsx`
  - `fortuna-maestro-portal/src/pages/Overview/index.tsx`
  - `fortuna-maestro-portal/src/pages/Approvals/index.tsx`
  - `fortuna-maestro-portal/src/pages/AppDelivery/index.tsx`
  - `fortuna-maestro-portal/src/pages/Drift/index.tsx`

## 3. 自动化防回归门禁

- 命令：`cd fortuna-maestro-portal && npm run check:responsive`（对应 `tests/responsiveMobile.test.ts`，共 6 项防回归断言）
- 检查范围：
  1. 断点标志计算与抽屉宽度移动端收敛函数；
  2. `viewport-fit=cover` 视口安全区配置；
  3. 静态扫描全站所有 `<Drawer>`，严禁硬编码像素宽；
  4. 静态扫描全站所有 `<Table>`，强制配置 `scroll={{ x: ... }}`；
  5. 校验 `src/global.less` 断点媒体查询、纵向三段式链路、安全区底栏与 `max-width: 100vw`；
  6. 校验 `src/app.tsx` 与 4 大移动高频页卡片视图接入完整性。
