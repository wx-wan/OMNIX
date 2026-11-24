# 未完成事项及风险

> 本文档登记 V1.0 交付后仍存在的事项。**不影响 12/12 验收通过**，但影响后续扩展与大规模使用体验。

---

## 1. 未完成事项

| # | 事项 | 优先级 | 说明 |
|---:|---|---|---|
| 1 | 主档列表分页 | 中 | `GET /products/master` 当前返回全量数组；大数据量需加 `page/pageSize` 与总数 |
| 2 | 细粒度 RBAC | 中 | `products.*` / `project_products.*` 权限码已入库，写接口目前只做 `MemberGuard` 成员闸，尚未接入 `hasPermission` |
| 3 | 包装快照进规格 payload | 低 | 冻结的 `product_spec_versions.payload` 不回写，版本 diff 不含包装块；包装独立表 `product_packages` 已可读写与算 CBM |
| 4 | 分类 `specTemplate` 数据配置 | 中 | 23 个分类模板当前为空；动态规格字段代码已就绪，需管理员通过 `PATCH /api/product-categories/:id` 配置后才显示 |
| 5 | 编辑表单字段范围 | 低 | 编辑大弹窗只提交主档字段 A/B/H；规格、工艺、包装、图片、附件在对应 Tab 维护，避免双写（有意取舍） |
| 6 | CSV 导入导出 | 低 | 为零依赖轻量 CSV；未实现 xlsx。导入跳过缺名称/分类的行，非法枚举由后端 400 兜底 |
| 7 | 批量接口 | 低 | 复制产品、批量停用、CSV 导入均逐条调用 API，未做批量端点 |
| 8 | `product_artifacts` 旧表 | 低 | 二期旧表保留兼容；新任务链路不再写入，是否清理待定 |
| 9 | `create-task-products.dto.ts` | 低 | 已被 `SubmitTaskProductsDto` 取代，保留但未引用 |
| 10 | 产品集合 / 完整图册 | 不在范围 | 用户明确 V1.0 不开发 Product Collection |
| 11 | PLM / BOM / MES | 不在范围 | 用户明确不扩展为完整 PLM/BOM/MES |
| 12 | 存量侧弹技术债 | 中 | 2026-11-24 全系统禁用侧弹后，产品表单已改居中大弹窗；仍引用 `Sheet` 的存量文件：`components/apps/notes/index.tsx`、`components/shadcn-dashboard/blocks/application-shell/application-shell-01/{index,chat-content}.tsx`、`components/ui/sidebar.tsx`（侧栏导航，非模态）、`views/workspace/pms.tsx`（`PmsSheet` 组件）。触达页面时按 Centered-Dialog-Only Rule 迁移 |

---

## 2. 风险与处理

| 风险 | 影响 | 当前处理 / 建议 |
|---|---|---|
| migrations 历史漂移 | `migrate dev` 可能要求 reset | 全程用 `diff --from-url` + 人工审 SQL + `psql` + `resolve`；迁移前 dump；后续每次 diff 必须人工复核 |
| 部分唯一索引 / GIN 索引未被 Prisma 完整表达 | 未来 diff 可能误删 | GIN 已用 `@@index(type: Gin)` 声明并对齐命名；部分唯一主图索引经复核不被 diff 丢弃，仍需每次复核 |
| 新旧状态 / 版本两套并存 | 用户混淆 | UI 明确区分「启用状态」与「旧 PLM 状态」、「产品型号」与「规格版本」；运行期禁止双向写入 |
| 旧 `products.project_id` 仍在 | 误当归属 | schema 注释已声明仅历史追溯；任务表单与项目关联一律走 `project_products` |
| 产品编号计数器 | 手工直插 productNo 可能冲突 | `product_no` 唯一约束兜底；`nextProductNo` DB UPSERT 原子自增；DTO 不允许前端传 productNo。如需强容错，应在外层事务加 P2002 重试（PG 事务内失败会中止事务，不能在事务内重试） |
| 分类名为中文 | 英文界面仍显示中文分类 | 按用户决策，分类是后端字典数据，前端不硬编码；如需多语言分类名，应给 `product_categories` 加 `name_en` 列并重做，本轮不臆造英文名 |
| 宽泛 grep 误判库存字段 | 验收误报 | 使用 `information_schema` + Prisma 字段声明精确判定；`customMode='stock'` 是「现货」枚举值，不是库存字段 |
| 图片拖拽为 HTML5 原生 | 移动端体验有限 | 桌面优先；移动端仍可通过「设为主图」指定首图 |
| 浏览器 HMR 缓存 | 改完看不到新 UI | 回归使用硬 `page.goto`；用户验收前建议硬刷新 |
| 测试数据污染 | 影响演示 | Phase 2/3/4 所有冒烟与验收数据均已物理清理并复位编号计数器，最终基线已复核 |

---

## 3. 明确不属于本次范围（非遗漏）

- 库存数量、可用/预留/安全库存、库存预警、库存周转（用户禁止）。
- Product Collection 独立模块与完整产品图册（用户批准未来独立开发）。
- 完整 PLM / BOM / MES（用户禁止扩展）。
- Ant Design、新增 npm 依赖、新增数据库迁移（Phase 3 纯前端）。
- 付费墙绕过 / 伪造身份（未发生）。

---

## 4. 建议下一步

1. 小批量业务试用，重点观察分类模板配置、图片排序、规格 diff 的实际使用体验。
2. 试用稳定后，按优先级处理「主档分页」与「细粒度 RBAC」。
3. 若未来需要多语言分类名，单独评估 `product_categories.name_en` 迁移，不影响主档现有结构。
