# Cloud Native Delivery Platform — AGENTS.md

面向国内研发与运维人员的多区域、多环境、多集群云原生统一交付门户，突出「全局控制面 → 跨境合规边界 → 区域执行面单向 Pull → 纳管集群」三层安全合规架构。
前端应用主目录位于 `fortuna-maestro-portal/`，平台架构与验收文档独立归档于 `docs/`，实现文档与应用代码分离。
技术栈：原生 **Ant Design Pro v6（Umi 4 / `@umijs/max` + React 18 + TypeScript + Ant Design 5 + `@ant-design/pro-components`）** + Vitest。
所有界面必须遵循根目录 [`DESIGN.md`](./DESIGN.md) 定义的分级精工毛玻璃浅色/暗色双主题视觉契约、左侧菜单与分组统一 4 个中文字、三段式跨境交付节点样式统一、单菜单操作深度不超过 3~4 层。

## 准确命令（在 `fortuna-maestro-portal/` 目录执行，或使用 `npm --prefix fortuna-maestro-portal`）

```bash
cd fortuna-maestro-portal
npm run setup        # 生成 Umi 临时路由与类型（变更 config/routes.ts 后执行）
npm run dev          # 启动本地 Umi Max 开发服务器（内置 Mock）
npm run check:theme       # 暗色/双主题防回归检查（WCAG AA 对比度与硬编码背景拦截）
npm run check:responsive  # 移动端/平板响应式防回归检查（抽屉宽度、表格横滑与断点校验）
npm run typecheck    # TypeScript 类型检查（tsc --noEmit）
npm run lint         # ESLint 代码规范检查
npm test             # 运行 Vitest 单元与集成测试
npm run build        # 构建生产包（max build -> fortuna-maestro-portal/dist）
```

## 分工表（分工 → 路径）

| 分工角色 | 负责路径 | 禁止触碰 |
| :--- | :--- | :--- |
| `@api`（`api-worker`） | `fortuna-maestro-portal/src/services/**`、`fortuna-maestro-portal/src/types/**`、`fortuna-maestro-portal/src/access.ts`、`fortuna-maestro-portal/src/models/**`、`fortuna-maestro-portal/mock/**` | `fortuna-maestro-portal/src/components/**`、`fortuna-maestro-portal/src/pages/**` |
| `@ui`（`ui-worker`） | `fortuna-maestro-portal/src/components/**`、`fortuna-maestro-portal/src/pages/**`、`fortuna-maestro-portal/src/app.tsx`、`fortuna-maestro-portal/src/global.less`、`fortuna-maestro-portal/config/**` | `fortuna-maestro-portal/src/services/**`、`fortuna-maestro-portal/mock/**`、`fortuna-maestro-portal/tests/**` |
| `@tests`（`test-worker`） | `fortuna-maestro-portal/tests/**` | `fortuna-maestro-portal/src/services/**`、`fortuna-maestro-portal/src/components/**`、`fortuna-maestro-portal/src/pages/**` |
| `@verifier`（`verifier`） | 只读评审所有变更路径并复跑验收命令 | 严禁直接修改业务代码 |

## 完成标准

- 在 `fortuna-maestro-portal/` 下执行 `npm run check:theme && npm run check:responsive && npm run typecheck && npm run lint && npm test && npm run build` 全部通过（exit code 0）。
- 每项结论均附带仓库相对路径、从 1 开始的行号或真实命令输出。
- 独立验证者已复查关键路径与测试输出并签字确认。

## 禁止事项

- 未经书面同意，严禁推送、部署、合并或打标签。
- 未经书面同意，严禁安装软件包或编辑锁文件。
- 严禁触碰 `.env`、`.env.*`、`secrets/`、`.netlify/`、`fortuna-maestro-portal/dist/`、`fortuna-maestro-portal/src/.umi/`、`fortuna-maestro-portal/src/.umi-production/`。
- 严禁删除测试、跳过测试、削弱断言、新增 `any` 或屏蔽 lint 报错。
- 严禁修改分工范围之外的文件或在没有命令输出的情况下宣称完成。
