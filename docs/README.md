# Cloud Native Delivery Platform 文档目录

本目录存放平台现行架构总规、交付验收报告与历史演进蓝图，与前端应用主目录 [`../fortuna-maestro-portal`](../fortuna-maestro-portal) 严格分离。

## 现行权威文档（阅读首选）

| 文档 | 定位 | 说明 |
| :--- | :--- | :--- |
| **[../DESIGN.md](../DESIGN.md)** | **视觉与材质契约（`@google/design.md`）** | 唯一视觉 Token 源：分级精工毛玻璃双主题（Light Frosted / Dark Glass）、双层玻璃嵌套上限、移动模糊收敛与降级红线 |
| **[portal_design_spec.md](./portal_design_spec.md)** | **现行架构与交互总规（Living Spec · v3.2）** | 与当前代码 100% 对齐：双中心与 DDD 领域边界、5 分组 18 项 4 字菜单 + 5 个独立详情页、真实组件树、双主题毛玻璃落地与防回归门禁 |
| **[delivery_verification_summary.md](./delivery_verification_summary.md)** | **交付与线上验收报告** | 自动化检查结果、独立验证者签字、目录分离记录与 Netlify 公网环境（https://fortuna-maestro-portal.netlify.app）验收证据 |

## 历史演进蓝图（Archive · 供追溯设计决策）

| 文档 | 阶段 | 说明 |
| :--- | :--- | :--- |
| [platform_v2_architecture_blueprint.md](./platform_v2_architecture_blueprint.md) | v2 演进蓝图 | 构建中心 / 交付中心解耦、应用与开源组件全生命周期、关联运维能力推导 |
| [platform_v3_ddd_refactor_blueprint.md](./platform_v3_ddd_refactor_blueprint.md) | v3 演进蓝图 | DDD `DeploymentTarget` 解耦、L1→L2 页面减负、数据来源标识与 `0→1` 冷启动推导 |
| [mobile_adaptation_blueprint.md](./mobile_adaptation_blueprint.md) | 移动端演进蓝图 | 三端断点矩阵、纵向三段式链路、值班高频卡片与 `check:responsive` 防回归方案 |

## 静态图片资产

- `assets/desktop-app-delivery-dark.png`：桌面端（`1440×900`）Ops-Dark 应用交付独立详情页实测图
- `assets/mobile-three-tier-dark.png`：手机端（`390×844`）Ops-Dark 纵向三段式跨境链路与底部快捷导航实测图
- `assets/mobile-app-delivery-live.png`：手机端（`390×844`）Netlify 公网应用交付工作台实测图
- `assets/glassmorphism-order-service-dark.jpg`：暗夜深空毛玻璃（Dark Glass）`order-service` 原型参考图
- `assets/glassmorphism-order-service-light.jpg`：浅色冷雾毛玻璃（Light Frosted Glass）`order-service` 原型参考图
