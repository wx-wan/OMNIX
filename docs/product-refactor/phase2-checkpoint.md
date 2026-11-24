# OMNIX 产品模块重构 · Phase 2 检查点报告（V1.0）

- 日期：2026-11-23
- 范围：任务书《OMNIX 产品模块重构任务书 V1.0》Phase 2「数据模型和后端接口重构」
- 授权依据：用户《Phase 1 决策确认及 Phase 2–4 执行授权》
- 本阶段**未重新执行 Phase 1 审计**、**未重复请求已批准事项确认**。
- 约束遵守：未使用 `prisma migrate dev`；未执行任何破坏性 DDL；旧 API 保留；未新增库存字段；未新增 npm 依赖；未引入 Ant Design；未实现完整产品图册 / PLM / BOM / MES。

---

## 1. 修改文件清单

### 1.1 数据模型与迁移

| 文件 | 类型 | 说明 |
|---|---|---|
| `server/prisma/schema.prisma` | 修改 | Product 注释改为全局主档；新增 12 列、9 类关系、`@@index(processes/tags, type: Gin)`；新增 8 张业务表 + `ProductNoCounter`；`ProductCategory.active`；`ProjectProduct` 唯一约束；`ProjectProductProcess` 唯一约束 |
| `server/prisma/migrations/20261124000000_product_master_v1/migration.sql` | 新建 | 事务化纯增量 DDL + 人工审核过的安全回填 SQL |
| `server/prisma/migrations/20261124000000_product_master_v1/rollback.sql` | 新建 | 仅作用于本迁移新增对象的人工回滚脚本（正常流程未执行） |
| `server/prisma/seed.ts` | 修改 | 新增已批准的初始产品分类树（幂等只补缺，不覆盖管理员后续改名/移动/停用） |

### 1.2 后端

| 文件 | 类型 | 说明 |
|---|---|---|
| `server/src/modules/products/dto/product-master.dto.ts` | 新建/补全 | 主档、图片、规格版本、工艺、包装、附件、项目产品、任务表单、状态、分类字典等 DTO 与原子工艺/模式/来源/受众/附件类型常量 |
| `server/src/modules/products/product-number.ts` | 新建 | `P{yyyyMM}{4位序号}` 原子编号生成 |
| `server/src/modules/products/product-master.service.ts` | 新建 | 主档 CRUD、复制、图片、规格版本 diff、工艺配置、包装 CBM、附件、关联项目聚合 |
| `server/src/modules/products/project-products.service.ts` | 新建 | 项目产品 CRUD、规格快照、工艺要求、沉淀为全局主档 |
| `server/src/modules/products/project-products.controller.ts` | 新建 | `/project-products` 10 条 API |
| `server/src/modules/products/products.controller.ts` | 修改 | 追加 24 条产品主档 V1.0 API；旧 16 条 API 保持原路径与行为 |
| `server/src/modules/products/products.service.ts` | 修改 | `POST /tasks/:id/products` 改为只写 `project_products`；新增 `GET /tasks/:id/products` 回填；保留旧 `getArtifacts` |
| `server/src/modules/products/products.module.ts` | 修改 | 注册新 Service / Controller / MemberGuard |
| `server/src/modules/product-category/dto/category.dto.ts` | 修改 | 支持停用、移动到根、保留 `specTemplate` |
| `server/src/modules/product-category/product-category.service.ts` | 修改 | 树节点带 `active/productCount`；扁平选项；移动防环；删除前检查子分类与关联产品；分类关联产品查询 |
| `server/src/modules/product-category/product-category.controller.ts` | 修改 | 新增选项 / 关联产品端点；写操作加 `MemberGuard` |
| `server/src/modules/product-category/product-category.module.ts` | 修改 | 注册 MemberGuard |
| `server/src/modules/rbac/rbac.constants.ts` | 修改 | 新增 13 个 `products.*` / `project_products.*` 权限码，viewer 增加 2 个只读码 |
| `server/src/modules/tasks/tasks.controller.ts` | 修改 | `POST /tasks/:id/products` 改用 `SubmitTaskProductsDto`；新增 `GET /tasks/:id/products` |

### 1.3 前端（仅兼容性适配，无新页面）

| 文件 | 类型 | 说明 |
|---|---|---|
| `client/src/api/products/product-task-form.ts` | 修改 | 「产品需求梳理」任务表单从 `products?sourceTaskId=` 切换到 `GET/POST /tasks/:id/products`，返回类型改为项目产品行 |

### 1.4 保留但未改动

- `server/src/modules/products/dto/create-task-products.dto.ts`：二期旧 DTO，现已被 `SubmitTaskProductsDto` 取代，保留作历史兼容，不再被控制器引用。
- 旧 16 条 `products` API、旧 `ProductArtifact` 表与 `GET /products/:id/artifacts`：保留；任务表单不再写 `product_artifacts`。

---

## 2. 数据库变更清单

### 2.1 迁移通道

1. `npx prisma validate --schema prisma/schema.prisma` → 通过。
2. `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script` → 生成纯增量 DDL，人工复核无 `DROP / DELETE / TRUNCATE / ALTER COLUMN`。
3. 追加手写 SQL：部分唯一索引、GIN 索引、初始分类树、编号/空名/主图/历史项目关联回填、RBAC 权限码与授权。
4. 迁移前备份：`/tmp/omnix_dev_before_product_master_v1.dump`（122 KB）。
5. `psql -v ON_ERROR_STOP=1 -f migration.sql` 单事务执行成功。
6. `npx prisma migrate resolve --applied 20261124000000_product_master_v1`。
7. 复核：`migrate status` = `Database schema is up to date!`；`_prisma_migrations` 17 行、0 行未完成；迁移后 `migrate diff` = `-- This is an empty migration.`

### 2.2 结构变更（全部为新增）

| 类别 | 数量 | 明细 |
|---|---:|---|
| `products` 新增列 | 12 | `product_no, name_en, model_no, custom_mode, product_source, processes, tags, active_status, owner_id, reference_moq, reference_lead_time_days, name_pending` |
| `product_categories` 新增列 | 1 | `active` |
| 新建表 | 9 | `product_images`, `product_spec_versions`, `product_process_configs`, `product_packages`, `product_attachments`, `project_products`, `project_product_specs`, `project_product_processes`, `product_no_counters` |
| 生成索引 | 22 | 含 `products_product_no_key` 唯一索引、`project_products_project_id_product_id_key` 唯一索引、`project_product_processes` 唯一索引等 |
| 手写索引 | 3 | `product_images_one_primary_per_product_key`（部分唯一）、`products_processes_idx` / `products_tags_idx`（GIN，已在 schema 用 `type: Gin` 声明并与 Prisma 命名对齐） |
| 新增外键 | 11 | 全部指向新建表；`ON DELETE CASCADE / SET NULL`，无作用于既有表的删除动作 |

### 2.3 数据回填结果

| 回填项 | 命中 | 规则 |
|---|---:|---|
| 初始分类树 | 23 | 5 个一级 + 18 个二级，固定 id 幂等插入；与用户批准的树逐字一致 |
| 历史产品编号 | 9 | `P2026110001 … P2026110009`，按 `createdAt` 排序 |
| 编号计数器 | 1 | `product_no_counters(period='202611', next_no=9)` |
| 历史空名标记 | 5 | 仅 `name_pending=true`，**保留原 description、不用描述截断补名** |
| 旧 PLM 状态一次性映射 | 0 | 实库 9 行 `status` 全为 `requirement`，保持 `active_status='draft'`；SQL 另含 `released→enabled / obsolete→disabled` 的一次性规则 |
| 历史主图 | 8 | 迁移前逐个校验 `/uploads/*` 文件存在；写入 `product_images(kind=main,is_primary=true,position=0)` |
| 历史项目归属 | 0 | 实库 `products.project_id / source_task_id` 全空；SQL 保留幂等降级插入到 `project_products` 的规则 |
| RBAC 权限码 | 13 | 与 `rbac.constants.ts` 同步 |
| RBAC 角色授权 | 40 | 26 条管理员全量授权 + 14 条业务角色只读授权 |

### 2.4 迁移后基线

```text
products              9     project_products        0
product_images        8     product_spec_versions   0
product_process_configs 0   product_packages       0
product_attachments   0     project_product_specs  0
project_product_processes 0 product_artifacts     0
product_categories   23     product_no_counters    1
_prisma_migrations   17 / 0 unfinished
```

> 冒烟测试创建的数据已全部清理；`product_no_counters.next_no` 复位为 9。

### 2.5 禁止项核对

- 全库新增字段中**无**库存数量、可用库存、预留库存、安全库存、库存预警、库存上下限、库存周转率。
- `grep` 命中的 `stock` 仅是 `customMode` 枚举值「现货」，不是库存字段。
- 旧 `mode / status / sourceType / revision / projectId / sourceTaskId` 全部保留，运行期不双向写入。

---

## 3. API 变更清单

### 3.1 新增 API（37 条）

**产品主档 `/products`（24 条）**

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/products/master` | 主档列表（q / 分类子树 / 模式 / 工艺多选 / 受众 / 状态 / 负责人 / 归档） |
| POST | `/products/master` | 新建主档（自动编号、名称与分类必填） |
| GET | `/products/:id/master` | 主档详情（图片 / 规格版本 / 工艺 / 包装 / 附件 / 关联项目 / 产物 / 项目数） |
| PATCH | `/products/:id/master` | 编辑主档新字段；补名后清 `namePending` |
| PATCH | `/products/:id/active-status` | 草稿 / 启用 / 停用（不改旧 `status`） |
| POST | `/products/:id/copy` | 复制主档（新编号 + 图片 + 规格版本 + 工艺 + 包装 + 附件，不复制项目关联） |
| GET | `/products/:id/projects` | 产品被哪些项目引用 |
| GET / POST / PUT / PATCH / DELETE | `/products/:id/images*` | 图片列表、批量上传、排序、设主图、编辑、删除 |
| GET / POST / PATCH | `/products/:id/spec-versions*` | 版本列表、新建 V1/V2、字段级 diff、指定当前有效版本 |
| GET / PUT | `/products/:id/process-configs` | 按原子工艺分块配置 |
| GET / PUT | `/products/:id/package` | 包装信息与服务端 CBM 计算 |
| GET / POST / DELETE | `/products/:id/attachments*` | 8 类文件资料 |

**项目产品 `/project-products`（10 条）**

`GET /project-products`、`POST /project-products`、`GET/PATCH/DELETE /project-products/:id`、`GET/POST /project-products/:id/spec-snapshots`、`GET/PUT /project-products/:id/processes`、`POST /project-products/:id/promote`。

**分类 `/product-categories`（2 条新增 + 3 条增强）**

- 新增 `GET /product-categories/options`（启用分类扁平路径）、`GET /product-categories/:id/products`（含子分类关联产品）。
- 增强 `POST/PATCH/DELETE`：停用、移动防环、删除前检查子分类与关联产品。

**任务 `/tasks`（1 条新增 + 1 条行为变更）**

- 新增 `GET /tasks/:id/products`：从 `project_products` 回填任务表单。
- `POST /tasks/:id/products`：**不再写 `products` 主档、不再更新 `products.project_id`**；只写 `project_products` + 一条 `project_product_specs` 任务快照。

### 3.2 旧 API 兼容性

- 旧 16 条 `products` API 路径与行为不变；`GET /products` 仍返回原产品数组 / 分页对象。
- 新增端点与主档 DTO 独立于旧 DTO；`CreateProductDto` / `UpdateProductDto` 未删除字段。
- `GET /products/:id/artifacts` 保留；新任务链路不再产生 `ProductArtifact` 行。
- `POST /tasks/:id/products` 路径保留，请求/响应仍为 `{ items: [...] }`，字段向后兼容（新增 `productId/deliveryDate/specVersionId` 可选）。
- 新增写接口加 `MemberGuard`；旧接口维持原有全局 `AuthGuard`，避免破坏既有调用。

### 3.3 权限码

`products.view/create/edit/archive/delete/image.manage/spec.manage/process.manage/package.manage/attachment.manage/category.manage`、`project_products.view/manage` 已写入 `rbac_permissions` 与 `rbac.constants.ts`。当前控制器使用 `MemberGuard` 做成员身份闸；**细粒度 `hasPermission` 判定尚未接入**，见 §6 风险。

---

## 4. 前端页面 / 可访问地址

- 本阶段是数据模型与后端接口阶段，**未新增或重构前端页面**，符合「Phase 3 才做前端重构」的阶段划分。
- 已修改的唯一前端文件是任务表单适配器 `client/src/api/products/product-task-form.ts`，保证二期「梳理产品需求」表单在切换后端后仍可读可写。
- 现有页面仍可访问（Vite 已在 `http://localhost:5173` 运行）：
  - 产品列表：`http://localhost:5173/apps/products`
  - 产品详情：`http://localhost:5173/apps/products/:id`
  - 任务详情（含产品需求表单）：`/issues/:id?kind=task` / 对应工作区任务详情路由
- 后端开发服务已重启为 `nest start --watch`，监听 `http://localhost:4000`，Vite `/api` 同源反代到该端口。
- **Phase 3 才交付**：8 Tab 详情、10 列列表、新建/编辑表单、图片管理、规格 diff、附件、关联项目 UI 与逐项截图。

---

## 5. 测试结果

### 5.1 静态与构建

| 检查 | 结果 |
|---|---|
| `npx prisma validate` | 通过 |
| `npx prisma generate` | 通过（仅 `package.json#prisma` 弃用 warning） |
| `server npx tsc --noEmit` | 0 error |
| `server npm run build`（`nest build`） | exit 0 |
| `client npm run build` | 通过（仅有既存 chunk 体积 warning） |
| `client npm run lint`（oxlint） | 0 error / 2 warning，均为 `Search.tsx` 既存 `Boolean()` 冗余 |
| IDE diagnostics（本阶段改动文件） | 0 error / 0 warning |
| `prisma migrate status` | `Database schema is up to date!` |
| 迁移后 `prisma migrate diff` | 空迁移 |

> `server npm run lint` 因本机未安装 eslint（`eslint: command not found`）无法执行；该问题在本阶段前已存在，不影响 tsc / nest build。

### 5.2 迁移与结构复核

- `psql` 事务执行输出：`ALTER TABLE ×2 / CREATE TABLE ×9 / CREATE INDEX ×22 / ADD CONSTRAINT ×11 / INSERT 23 / UPDATE 9 / INSERT 1 / UPDATE 5 / INSERT 8 / INSERT 0 / INSERT 13 / INSERT 26 / INSERT 14 / COMMIT`。
- 破坏性语句扫描：无 `DROP / DELETE / TRUNCATE / ALTER COLUMN` 作用于既有对象；`ON DELETE` 仅为新增外键约束子句。
- 迁移后 `migrate diff` 最初提示 `DROP INDEX products_processes_gin_idx / products_tags_gin_idx`；已在 schema 用 `@@index([processes], type: Gin)` / `@@index([tags], type: Gin)` 声明，并把索引重命名为 Prisma 期望名，最终 diff 为空。

### 5.3 接口冒烟（登录态 `admin@omnix.dev`）

主链路脚本 `/tmp/omnix_phase2_smoke.py` 全部 PASS，覆盖：

1. 历史 9 行产品均有 `productNo`；5 行空名 `namePending=true`；8 张主图回填成功。
2. 分类树 5 根 / 23 个启用选项。
3. 新建主档自动编号 `P2026110010`，`projectCount=0`。
4. 批量图片 2 张、唯一主图、替换主图。
5. 规格 V1.0 / V2.0、当前有效版本、字段级 diff（`dimensions.lengthMm 100→120`）。
6. 搪胶工艺配置、包装 CBM `0.072`、设计文件附件。
7. 一个产品关联两个项目；重复关联返回 400。
8. 项目侧改规格生成快照，**主档当前有效版本 payload 保持 120 不被覆盖**。
9. `POST /tasks/:id/products` 提交后 `products` 表行数不变（`10→10`），`GET /tasks/:id/products` 正确回填。
10. 项目产品 `promote` 沉淀为新主档 `P2026110011`，原项目关联回指新主档。

旧 API 脚本 `/tmp/omnix_phase2_legacy.py` 全部 PASS：`GET /products`、`GET /products/:id`、`GET /products/:id/artifacts`、`POST /products`、`PATCH /products/:id`、`PATCH /products/:id/archive`、`DELETE /products/:id`。

分类守卫脚本 `/tmp/omnix_phase2_category_guard.py` 全部 PASS：移动到子分类返回 400、删除有子分类的分类返回 400、关联产品查询 200。

所有冒烟数据已清理，最终 DB 回到 §2.4 基线。

---

## 6. 未完成事项

| # | 事项 | 归属 |
|---|---|---|
| 1 | 产品列表 8 筛选 / 10 列 / 批量导入导出 / 批量停用 / 复制产品 UI | Phase 3 |
| 2 | 新建 / 编辑表单（A–H 分组、动态工艺、动态规格、分类树选择器） | Phase 3 |
| 3 | 产品详情「顶部信息区 + 8 水平 Tab」、图片管理、规格 diff 并排、附件、关联项目、版本记录 | Phase 3 |
| 4 | `GET /products/master` 目前返回全量数组，未分页；大数据量需补 `page/pageSize` | Phase 3 / 后续 |
| 5 | 任务书 12 项业务验收逐项执行 | Phase 4 |
| 6 | 最终交付 9 项文档（重构报告、字段字典、API 清单、页面清单、迁移结果、测试报告等）随各阶段报告补齐 | Phase 2–4 汇总 |
| 7 | 包装信息冗余进 `product_spec_versions.payload.package` 未实现：payload 冻结后不能回写历史版本；当前 `product_packages` 独立表已可读写与算 CBM，版本 diff 暂不含包装块 | Phase 3 评估 |
| 8 | `product_artifacts` 二期旧表保留但新任务链路不再写入；是否继续保留为历史阶段产物表，未做删除决策 | 后续 |
| 9 | `create-task-products.dto.ts` 保留但已无引用 | 后续清理 |
| 10 | 细粒度 `products.*` / `project_products.*` `hasPermission` 判定未接入控制器，当前仅 `MemberGuard` | 后续权限收口 |

---

## 7. 风险及处理方式

| 风险 | 影响 | 本阶段处理 / 后续建议 |
|---|---|---|
| migrations 历史与实库漂移 | `migrate dev` 可能 reset | 固定走 `diff --from-url` + 人工审 SQL + `psql` + `resolve`；迁移前 `pg_dump` 备份；迁移后 diff 为空 |
| Prisma 不表达部分唯一索引 / GIN 索引 | 后续 diff 可能生成 `DROP INDEX` | GIN 已在 schema 用 `type: Gin` 声明并改名对齐；部分唯一主图索引经复核不被 diff 丢弃；后续每次 diff 仍须人工复核 |
| 新旧状态 / 版本两套并存 | 语义混淆 | 一次性回填 `status→active_status`，运行期禁止双向写入；UI 需明确区分「启用状态 / 旧 PLM 状态」「产品型号 / 规格版本」 |
| `products.project_id` 旧列仍在 | 误当归属 | schema 注释已改为「历史兼容 / 来源追溯」；任务表单与项目关联一律走 `project_products`；旧 API 不主动写该列 |
| 产品编号月度计数器 | 极端情况下手工写入 productNo 可能与计数器冲突 | `product_no` 唯一约束兜底；`nextProductNo` 用 DB UPSERT 原子自增；当前 DTO 不允许前端传 productNo。后续如需强容错，可在外层事务加 P2002 重试（注意 PG 事务内失败会中止事务，须在事务外重试） |
| 细粒度 RBAC 未接入 | 权限码已入库但控制器只验成员身份 | 权限码与角色授权已就绪；Phase 3 / 权限收口时把写接口改为 `hasPermission` 判定，避免破坏旧 API |
| 分类树为后端种子数据 | 前端硬编码会与字典脱节 | 已提供 `GET /product-categories` / `/options`；Phase 3 必须走接口，禁止前端写死分类 |
| 历史空名产品 | 名称必填校验与列表展示 | 只标 `namePending`，保留 description，不删历史行；列表提示与管理员手动补名留 Phase 3 |
| 冒烟测试数据污染 | 影响演示 | 已按 id 物理清理并复位计数器；最终 DB 回到 9 产品 / 23 分类 / 8 主图 / 0 项目关联基线 |

---

## 8. Phase 2 检查结论

- 数据库结构、迁移结果、API 与历史数据兼容性**已检查通过**。
- 产品主档已是**全局独立数据**：`products` 不归属项目；`project_products` 承载多对多关联；项目侧规格快照不覆盖主档。
- 图片、规格版本、工艺配置、包装、附件、项目产品、分类管理、编号、待补全标记、RBAC 数据均已落库并有可用接口。
- 旧 16 条 products API 与二期任务表单链路保持可用；全阶段未新增库存字段、未引入新依赖、未执行破坏性迁移。
- 可以进入 **Phase 3：产品模块前端重构**。
