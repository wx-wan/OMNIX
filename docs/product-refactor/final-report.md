# OMNIX 产品模块重构 · 最终报告（V1.0）

- 日期：2026-11-24
- 任务来源：《OMNIX 产品模块重构任务书 V1.0》+《Phase 1 决策确认及 Phase 2–4 执行授权》
- 最终结论：**12/12 项业务验收通过；9 项最终交付物齐备；未执行任何破坏性迁移；未引入库存字段 / 新 npm 依赖 / Ant Design / 完整 PLM-BOM-MES。**

---

## 1. 目标与范围

建设面向项目制、定制化制造业务的**产品主档 + 项目产品**体系，替代原「产品是任务产物、单值归属项目」的模型。覆盖搪胶、注塑、搪胶+注塑、硅胶、硅胶+注塑、喷涂/移印/UV 后处理等工艺，但**不实现**库存、完整产品图册（Product Collection）、PLM / BOM / MES。

三个业务对象严格隔离：

| 对象 | 落点 | 本次范围 |
|---|---|---|
| Product 产品主档 | `products` + 6 张子表 | 已实现 |
| Project Product 项目产品 | `project_products` + 2 张子表 | 已实现 |
| Product Collection 产品集合 | 未来独立模块 | 本次不建表（用户批准） |

---

## 2. 五阶段执行情况

| 阶段 | 交付 | 状态 |
|---|---|---|
| Phase 1 现状审计 | `phase1-audit.md`：现状、字段映射、迁移方案、关系图、UI 方案、决策确认 | 已完成并通过用户确认 |
| Phase 2 数据与后端 | `phase2-checkpoint.md`：9 张表、12+1 列、37 条新 API、旧 16 条兼容、安全迁移 | 已完成 |
| Phase 3 前端 | `phase3-checkpoint.md`：8 筛选/10 列列表、8 Tab 详情、新建表单、图片/规格/附件/关联项目 | 已完成 |
| Phase 4 业务联调 | `test-report.md`：任务书 12 项逐项验收 + 静态/浏览器回归 | 12/12 PASS |
| 最终交付 | 本报告及 8 份配套文档 | 已完成 |

---

## 3. 关键架构决策（用户已批准，均已落地）

1. 产品主档全局化：`products.project_id / source_task_id` 保留为历史来源追溯，**不再作为归属关系**。
2. 项目产品独立对象：多对多关联、客户侧字段、规格快照、目标价、交期、工艺要求；可沉淀为全局主档。
3. 详情 UI 例外：产品详情采用「顶部产品信息区 + 下方 8 水平 Tab」，不套项目详情左/右栏。
4. 四维度分离：模式 `custom_mode`、工艺 `processes` 原子多选、受众 `audience`、品类 `product_categories` 树；不互相绑定。
5. 旧字段冲突：保留旧 `mode/status/sourceType/revision`，新增专用列，**禁止双向写入**；旧 `status` 一次性回填后不再随新状态变化。
6. 规格版本：`product_spec_versions.payload` 冻结，V1/V2 diff、当前有效、项目产品引用具体版本；项目侧改规格只写项目快照，不覆盖主档。
7. 历史空名：仅标记 `name_pending=true`，**保留 description、不自动截断补名**。
8. 迁移安全：`migrate diff --from-url` → 人工审 SQL → `psql` → `migrate resolve`；不使用 `migrate dev`。
9. 图片/附件复用既有 `/api/upload` 与 `/uploads/*`；不新增依赖。
10. 权限码：`products.*` / `project_products.*` 已入库并同步白名单；当前写接口以 `MemberGuard` 做成员闸，细粒度判定留后续。
11. 弹窗形态（2026-11-24 用户补充）：产品新建/编辑改为居中大弹窗；`DESIGN.md` 新增 **Centered-Dialog-Only Rule**，全系统禁止侧弹模态。

---

## 4. 交付物索引

| # | 交付物 | 文件 |
|---:|---|---|
| 1 | 产品模块重构报告 | `docs/product-refactor/final-report.md`（本文件） |
| 2 | 数据库结构和关系图 | `docs/product-refactor/data-model-er.md` |
| 3 | 新旧字段映射表 | `docs/product-refactor/field-mapping.md` |
| 4 | 字段字典 | `docs/product-refactor/field-dictionary.md` |
| 5 | API 接口清单 | `docs/product-refactor/api-inventory.md` |
| 6 | 前端页面清单 | `docs/product-refactor/frontend-pages.md` |
| 7 | 数据迁移结果 | `docs/product-refactor/data-migration-result.md` |
| 8 | 测试报告 | `docs/product-refactor/test-report.md` |
| 9 | 未完成事项及风险 | `docs/product-refactor/outstanding-risks.md` |

阶段过程文档另见 `phase1-audit.md` / `phase2-checkpoint.md` / `phase3-checkpoint.md` / `phase4-checkpoint.md`。
补充只读审计：`product-requirement-form-audit.md`（产品需求表单字段范围，2026-11-24）。

---

## 5. 最终验收结论

- 业务验收：12/12 PASS（搪胶 / 注塑 / 组合工艺、多图与主图、V1/V2 与 diff、一产品多项目、项目规格隔离、停用保留关联、0 库存字段、列表/表单/详情读写）。
- 静态验证：`prisma validate`、`prisma migrate status`、前后端 `tsc`、前后端构建、oxlint 全部通过（2 条既存 warning 与本次无关）。
- 浏览器：列表/筛选/Board/详情 8 Tab/新建/编辑/中英切换全流程 **0 pageerror**。
- 数据：验收前后 `products=9 / project_products=0 / product_images=8 / product_spec_versions=0 / categories=23 / counter=9`，测试数据已清理。
- 约束：无库存字段、无新依赖、无 AntD、无破坏性迁移、旧 API 保持可用。

产品模块 V1.0 已具备实际使用条件，可进入日常业务试用；后续优化项见 `outstanding-risks.md`。
