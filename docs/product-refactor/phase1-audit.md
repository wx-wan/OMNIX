# OMNIX 产品模块重构 · Phase 1 交付（V1.0）

- 日期：2026-11-23
- 范围：任务书《OMNIX 产品模块重构任务书 V1.0》Phase 1「现状审计」
- 声明：本阶段**只读**，未修改任何业务代码、未写入任何业务数据、未执行 DDL。所有结论基于代码实读 + `omnix_dev` 实库查询。
- 交付物：现状审计报告、新旧字段映射表、数据迁移方案、数据模型关系图、UI 重构方案、架构冲突确认项、Phase 2–4 实施计划。

---

## 0. 结论摘要

1. 现有 `products` 表可**增量演进**为产品主档，不需要重建表、不需要删列，满足「不删字段/不丢历史数据」。
2. 当前产品模块是「项目任务产物汇总视图」：产品被写成 `Product.projectId` 单值归属，与任务书「产品主档不归属项目、可被多项目引用」**直接冲突**，需引入 `project_products` 关联表并改造 `POST /tasks/:id/products`。
3. 图片 / 附件 / 规格版本 / 工艺配置 / 包装：**独立表全部不存在**；但 `POST /api/upload` + `/uploads/*` 静态直出 + `@uploadcn/react` + tiptap + HTML5 原生拖拽**已存在可复用**，无需新增 npm 依赖。
4. 分类字典后端树形 CRUD + `specTemplate` 已存在，但**表中 0 行数据**、前端无树形选择器、无 `categoryId` 索引。
5. 全库**无库存字段**（`stock/inventory/warehouse` 0 匹配）；现有 `quantity` 是需求/样品数量，禁止复用为库存。
6. 权限仅全局登录；`rbac.constants.ts` 只有 `contacts.*` / `users.*`，新增 `products.*` 必须同步常量，否则 `rbac.service.ts` 会拒绝写入。
7. 迁移历史与实库存在既有漂移（baseline 含已删 Deal 列、`refactor-20261122.sql` 手工 SQL），**禁止 `prisma migrate dev`**，必须走「`migrate diff --from-url` → 人工审 SQL → psql → `migrate resolve --applied`」通道。
8. 实库 9 条产品数据质量低：`name` 4/9 有值、`image` 8/9 有值、`category/mode/process/audience/category_id/specs/project_id/source_task_id/part_no/drawings` 全空，`status` 全为 `requirement`。回填规则需要业务确认。

---

## 1. 现状审计报告

### 1.1 实库数据量（`omnix_dev`，2026-11-23）

| 表 | 行数 | 说明 |
|---|---:|---|
| `products` | 9 | 现有产品主档（演示数据） |
| `product_categories` | 0 | 分类字典为空 |
| `product_artifacts` | 0 | 二期阶段产物（测试数据已清理） |
| `bom_items` / `eco_products` | 0 / 0 | PLM 关联空 |
| `design_orders` / `sample_orders` | 7 / 1 | 旧单据，含图片/包装 Json 字段 |
| `quotations` / `quotation_templates` | 6 / 1 | 报价快照（`linesJson`） |
| `projects` / `tasks` / `customers` | 14 / 312 / 9 | 项目链路数据 |
| `uploads/` 目录 | 48 个文件 | 已有真实上传文件 |

`products` 字段填充率（9 行）：`description` 9、`image` 8、`name` 4、`status` 9（全 `requirement`）；其余业务字段 **0**。因此迁移回填风险低，但「产品名称必填」需要对 5 行空名做补全决策。

### 1.2 数据模型现状（`server/prisma/schema.prisma`）

| 模型 | 行号 | 要点 |
|---|---|---|
| `Product` | 318–387 | 实库 40 列（Prisma 模型另含关系字段）；`@@map("products")`；含上一轮二期溯源列 `projectId/sourceTaskId/sourceIssueId/stageKey/sourceStageKey/sourceType/sourceRefId/artifactKind/requirementNo/createdBy/updatedBy/deletedAt`；`category` 是字符串、`categoryId` 是 FK、`image` 单 URL、`drawings Json`、`specs Json`、`process` 单值字符串、`revision` 产品版本链（整行复制升版） |
| `ProductCategory` | 434–448 | 树形 `parentId` 自引用 + `specTemplate Json`，`@@map("product_categories")` |
| `ProductArtifact` | 390–413 | 二期阶段产物快照（payload + revision），`@@map("product_artifacts")` |
| `BomItem` / `EngineeringChange` / `EcoProduct` | 417–485 | 旧 PLM 骨架，0 数据 |
| `DesignOrder` / `SampleOrder` / `Fee` / `Quotation` | 489–636 | 旧单据，`mainImage/threeViews/packagingImage/attachments/linesJson` 等 Json 快照字段 |
| `ChatterMessage` | 585–601 | 仅 `attachmentName/attachmentUrl` 两列 |
| `Project` / `Task` / `Customer` | 685–770 | **无任何产品外键**；产品靠 `Product.projectId` 字符串反查 |

索引现状：`products` 有 `source_product_id/parent_id/part_no/project_id/source_task_id/source_issue_id/stage_key/artifact_kind` 共 8 个；**无 `category_id` 索引、除主键外无唯一约束**。

### 1.3 API 现状

`products.controller.ts`（16 条，全部**仅全局登录校验**，无 `@UseGuards`、无 RBAC）：

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/products` | query `includeArchived,page,pageSize,projectId,sourceTaskId,stageKey,artifactKind,q` |
| GET | `/products/:id`、`/products/:id/artifacts` | 详情 / 产物 |
| POST / PATCH | `/products`、`/products/:id` | 创建 / 更新（直写 DTO，无字段白名单外校验） |
| PATCH | `/products/:id/status`、`/products/:id/archive` | 状态机 / 归档 |
| POST / GET | `/products/:id/revisions` | 整行复制升版 / 版本链 |
| GET / PUT | `/products/:id/bom`、`/products/:id/where-used` | BOM |
| GET / POST / DELETE | `/products/:id/chatter[/:msgId]` | 纯文本讨论区 |
| DELETE | `/products/:id` | 删除 |

`product-category.controller.ts`：`GET/POST/PATCH/DELETE /product-categories`（树形 CRUD，同样无 RBAC）。
`tasks.controller.ts`：`POST /tasks/:id/products`（`@UseGuards(MemberGuard)`）→ `ProductsService.createFromTask` 只写 `products` + `product_artifacts` 两张表，写入 `projectId/sourceTaskId` 等溯源列，**不写任何图片/附件/包装/工艺表，`image` 完全未赋值**。
`upload.controller.ts`：`POST /upload`（multipart `file`，image/* 或 PDF，20MB，UUID 重命名，返回 `{id,url,thumbnailUrl,filename}`）；`main.ts:55` 静态直出 `/uploads`；Vite 代理 `/api` 与 `/uploads`。

全局 `ValidationPipe({whitelist:true})`：**任何新增 DTO 字段必须带 class-validator 装饰器**，否则被静默剔除。

### 1.4 前端现状

| 文件 | 状态 |
|---|---|
| `client/src/views/apps/products/index.tsx` | 只读汇总列表：`PmsPage/PmsCard/PmsHeader/PmsGroup/PmsRow/PmsCell/PmsSegmented/PmsPopover/PmsIconButton/PmsOptionGroup/PmsNewButton`；URL 过滤 `projectId/sourceTaskId/stageKey`；Board/List 切换；**无新建、无编辑、无上传、无批量操作** |
| `client/src/views/apps/products/detail.tsx` | Breadcrumb + 标题区 + 3 Tab（概览/阶段产物/来源）+ 右栏三段式 Details；**无图片、无附件、无规格、无工艺、无包装、无关单项目** |
| `client/src/api/products/*` | 仅 `useProducts/useProduct/useProductArtifacts` 与任务表单适配器；**无 create/update/status/categories/images 封装** |
| `client/src/views/workspace/product-requirement-form.tsx` | 二期任务表单，11 字段，多行产品，写 `specs.certification/packaging` |
| 路由 / 侧栏 | `/apps/products`、`/apps/products/:id`；侧栏 `Products`（中文「产品」） |

### 1.5 图片 / 附件机制

- 上传链路**已具备**：`POST /api/upload` → `/uploads/<uuid>` → 静态直出；`AvatarBusinessCardUpload`（`@uploadcn/react` 的 `useUpload/useDropzone/useDropzonePaste` + Lightbox）、`contact-business-card.tsx` 单图上传、`avatar-10.tsx` 原生 fetch、`AttachmentChip/FileIcon`（`views/apps/shared.tsx:96-113`）可复用。
- `ChatterService.postArchiveFile` 写 xlsx 到 uploads，但**无 Controller 暴露**。
- **不存在**：`product_images`、`product_attachments` 表；产品图片管理 UI；图片拖拽排序/设主图/替换/描述。
- 拖拽依赖：`dnd-kit` / `react-dnd` **0 匹配**；现有看板用 HTML5 原生 `draggable/onDragStart`（`views/apps/kanban/index.tsx:246`、`views/workspace/projects/detail.tsx:954`），可复用，不新增依赖。
- 富文本：`@tiptap/core`、`@tiptap/react`、`@tiptap/starter-kit`、`@tiptap/extension-*`、`@tiptap/pm` 已在 `client/package.json`，无需新增依赖（编辑器封装位置待 Phase 3 复核）。

### 1.6 分类字典

- 后端：`ProductCategory` 树形 `parentId` + `position` + `specTemplate Json`；`listTree/create/update/remove` 完整。
- 数据：**0 行**（`seed.ts` 无分类种子）。
- 前端：`product-categories|categoryId|specTemplate|TreeSelect|CategorySelect` 全库 0 匹配；只有扁平 `ui/select.tsx`。**需新建树形选择器与分类管理入口**。

### 1.7 权限体系

- 全局 `APP_GUARD → AuthGuard`（白名单 `/auth`、`/health`、`/oauth`、`/.well-known`），`MemberGuard` 校验真实成员（`!isSystem && !archived && password`）。
- `rbac.constants.ts` 只定义 `CONTACT_PERMISSION_CODES`（17 个 `contacts.*` + 8 个 `users.*`）与 `VIEWER_PERMISSION_CODES`；`rbac.service.ts:202-203` 对未知权限码抛错。
- `products` / `product-categories` / `upload` 控制器**均无 `@UseGuards`、无 `hasPermission`**；写入不注入 actorId，故 `createdBy/updatedBy` 一直为空。

### 1.8 迁移与漂移

- `prisma/migrations/` 16 个目录，`_prisma_migrations` 实库 **16 条全部 `finished_at` 非空**，与目录一一对应（含 `20261123000000_product_requirement_phase2`）。
- 另有 `prisma/migrations_archive/` 11 个历史目录（不被追踪）、`refactor-20261122.sql`（手工 SQL，含 `DROP TABLE contacts`、清 FK）、历史 `db push --accept-data-loss`。
- baseline 仍含 `deals`、`*_deal_id`、`design_fee_amount` 等**已删除**对象；实库列与 migrations 累积结果**不相等**。
- 结论：**不能用 `prisma migrate dev`**（会按错误历史生成 diff 或要求 reset）；沿用上一轮已验证的 `migrate diff --from-url`（以实库为基准生成纯增量 DDL）通道。

### 1.9 差距矩阵（任务书要求 → 现状）

| 任务书要求 | 现状 | 差距 |
|---|---|---|
| 产品主档独立、可被多项目引用 | `products` 独立表，但 `projectId` 单值归属 | **架构冲突**，需 `project_products` |
| 项目产品独立对象（客户名/编号/图片/规格/数量/目标价/交期/定制） | 不存在 | 全新建 |
| 产品集合可未来多对多 | 无 | 本次**不建表**（`products.id` 稳定主键已足够，未来独立建表即可） |
| 分类/模式/工艺/受众四维度分离 | `category`(字符串) + `categoryId`(FK) + `mode`(规格型号) + `process`(单值) + `audience` | 语义混用，需新列 + 字典 |
| 工艺多选原子项 | `process` 单值 | 新建 `processes String[]` |
| 图片独立表 + 主图/多角度 + 排序/设主图/替换/描述 | `image` 单 URL | 全新建 |
| 规格版本（V1/V2、diff、当前有效、项目引用版本） | `revision` 整行复制 + `ProductArtifact.payload` | 新建 `product_spec_versions` |
| 动态工艺配置（搪胶/注塑/硅胶/后处理） | 仅 `SampleOrder.craft` 等散字段 | 全新建 |
| 包装信息 + CBM | 散在 `specs.packaging`、`SampleOrder.packaging*` | 新建 `product_packages` |
| 统一附件（8 类型 + 版本/上传人/备注） | `drawings`、`Fee.attachments` 等 Json | 新建 `product_attachments` |
| 商业信息（参考 MOQ / 参考交期），报价/订单数据不进主档 | 无 | 新建 2 列；报价等保持单据快照 |
| 禁止库存字段 | 全库 0 库存字段 | 保持 |
| 产品编号全局唯一自动编码 | 无（仅 `partNo` 可空） | 新建 `productNo @unique` |
| 列表 8 项筛选 / 批量操作 / 10 列展示 | 仅搜索 + 分组 + Board/List | 大幅扩展 |
| 详情 8 Tab + 顶部产品信息区 | 3 Tab + 三段式右栏 | 大幅扩展，布局需折中（见 §5.1） |

---

## 2. 新旧字段映射表

约定：**保留**＝现有列原样不动；**新增**＝新增列/表，不覆盖旧值；**不落库**＝归业务单据；**改名**＝仅业务层展示名变化，DB 列名不变。

### A. 基本信息

| 任务书字段 | 类型/规则 | 落点 | 决策 |
|---|---|---|---|
| 产品编号 | 自动编码、全局唯一 | `products.product_no` | **新增** `String? @unique`；编码 `P{yyyyMM}{4位序号}`，PG sequence + 唯一约束重试 |
| 产品名称 | 文本、必填 | `products.name`（已存在，可空） | **保留列 + 业务层必填**；历史 5 行空名按 §3.4 回填 |
| 英文名称 | 文本 | `products.name_en` | **新增** |
| 产品型号 | 文本 | `products.model_no` | **新增**；与 `mode`（规格型号）区分，勿复用 |
| 产品分类 | 分类关联、必填 | `products.category_id` → `ProductCategory` | **保留** + 业务层必填 + 补索引；旧 `category` 字符串保留兼容 |
| 产品模式 | 深定制/轻定制/现货 | `products.custom_mode` | **新增**；`mode` 现有语义是规格型号，不覆盖 |
| 产品受众 | 儿童/宠物/配件/文具/家居 | `products.audience`（已存在） | **保留** + 字典化 |
| 产品来源 | 自主开发/客户开发/供应商/现有产品 | `products.product_source` | **新增**；`source_type` 现有语义是产物来源(task/issue/manual)，不覆盖 |
| 产品描述 | 富文本 | `products.description`（text） | **保留列**；前端换 tiptap 存 HTML，DB 不变 |
| 产品标签 | 多选、可自定义 | `products.tags String[]` | **新增** |
| 产品状态 | 草稿/启用/停用 | `products.active_status` | **新增**（`draft/enabled/disabled`）；旧 `status`（PLM 状态机）保留，停用操作不改旧状态机 |
| 产品负责人 | 成员关联 | `products.owner_id` → `User` | **新增**（字符串关联，风格与 `leadId` 一致） |
| 关联项目数量 | 派生 | `project_products` 聚合 | **不落库**（列表/详情实时 count） |

### B. 分类维度（四维度严格分离）

| 维度 | 落点 | 取值建议（待确认） |
|---|---|---|
| 模式 | `products.custom_mode` | `deep_custom / light_custom / stock` |
| 工艺 | `products.processes String[]` | **原子项** `vinyl / injection / silicone / spray / pad_print / uv`；「搪胶+注塑」＝ `["vinyl","injection"]`，不建组合码 |
| 受众 | `products.audience` | `children / pet / accessory / stationery / home` |
| 产品品类 | `product_categories` 树 | 需业务提供分类树（当前 0 行） |

保留 `products.process` 单值列兼容历史数据；新读写一律走 `processes`。

### C. 产品图片 → `product_images`（新建）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | text PK | cuid |
| `product_id` | FK → products ON DELETE CASCADE | |
| `url` | text | `/uploads/<uuid>`，复用 `POST /api/upload` |
| `file_name` / `mime` / `size` | text / text / int | 元数据 |
| `kind` | text | `main / angle` |
| `is_primary` | bool | 主图；部分唯一索引保证每产品仅一张 |
| `position` | int | 拖拽排序 |
| `description` | text? | 图片描述 |
| `uploaded_by_id` / `created_at` / `updated_at` | | 留痕 |

约束：`CREATE UNIQUE INDEX ... ON product_images(product_id) WHERE is_primary = true;`（Prisma 不表达部分索引，写入迁移 SQL）。
能力：批量上传、拖拽排序（HTML5 原生）、设主图、Lightbox 预览、替换、删除、图片描述。**与产品集合/图册完全隔离**（本表只挂单个 product）。

### D. 产品规格 → `product_spec_versions.payload`（新建，版本化）

`payload` Json 结构（字段全部可选）：

```json
{
  "dimensions": { "lengthMm": null, "widthMm": null, "heightMm": null, "diameterMm": null },
  "weights": { "netG": null, "grossG": null },
  "material": { "materialId": null, "hardness": null, "colors": [] },
  "surfaceTreatments": [],
  "package": { "...": "见 F" }
}
```

- 规格字段**全部非必填**；按 `categoryId.specTemplate` + `processes` 动态决定表单显示哪些字段。
- 版本表：`product_spec_versions(id, product_id FK, version_no, label?, status, is_current, payload Json, change_note?, created_by_id?, created_at, updated_at)`，`@@unique([product_id, version_no])`、`@@index([product_id, is_current])`。
- **历史版本 payload 只读**：Service 只允许 INSERT + 切换 `is_current`，禁止 UPDATE payload。
- 差异：`GET /products/:id/spec-versions/diff?from=&to=` 返回字段级 diff（前端并排渲染）。
- 项目产品 `spec_version_id` 引用具体版本；报价/样品/订单保留当时 `specSnapshot Json`（现有 `Quotation.linesJson`、`SampleOrder.*` 已是快照，不改造）。

### E. 工艺配置 → `product_process_configs`（新建）

`product_process_configs(id, product_id FK, spec_version_id?, process_key, config Json, created_at, updated_at)`，`@@unique([product_id, process_key, spec_version_id])`。

按原子工艺动态渲染表单区块（任务书明确「不要把所有专属字段堆在一个表单」）：

| process_key | config 字段 |
|---|---|
| `vinyl` 搪胶 | `vinylWeight`, `wallThickness`, `rotationalMolding`, `fillingRequirement`, `demoldingRequirement` |
| `injection` 注塑 | `materialGrade`, `shotWeight`, `cavityCount`, `cycleTime`, `gateRequirement` |
| `silicone` 硅胶 | `siliconeHardness`, `materialGrade`, `vulcanization`, `moldingRequirement` |
| `spray` / `pad_print` / `uv` 后处理 | `sprayColor`, `sprayArea`, `sprayLayers`, `padPrintColors`, `padPrintPosition`, `uvArea`, `uvEffect` |

### F. 包装信息 → `product_packages`（新建，1:1 当前有效版本）

| 字段 | 类型 | 单位 |
|---|---|---|
| `packaging_method` | text | OPP / 彩盒 / 吸塑 / 展示盒… |
| `package_length/width/height` | numeric | mm |
| `package_weight` | numeric | g |
| `carton_quantity` | int | PCS |
| `carton_length/width/height` | numeric | cm |
| `carton_gross_weight` | numeric | kg |
| `cbm` | numeric | m³，**计算字段**：`carton_l*carton_w*carton_h/1_000_000`，服务端写入便于查询，前端实时计算展示 |

`product_packages(id, product_id FK, spec_version_id?, ...)`；包装快照同时冗余进 `product_spec_versions.payload.package`，供版本 diff。

### G. 产品文件 → `product_attachments`（新建）

`product_attachments(id, product_id FK, file_type, name, url, version, remark, uploaded_by_id?, created_at, updated_at)`，`@@index([product_id, file_type])`。
`file_type`：`design / 3d / 2d / color / process / quality / packaging / other`。
前端复用 `FileIcon` / `AttachmentChip` 展示，复用 `POST /api/upload` 上传。

### H. 产品商业信息（只保留参考属性）

| 字段 | 落点 | 决策 |
|---|---|---|
| 参考 MOQ | `products.reference_moq` | **新增** int |
| 参考交期 | `products.reference_lead_time_days` | **新增** int（天） |
| 最新报价 / 历史报价 | — | **不落库**：`quotations` |
| 客户目标价 / 项目采购数量 | — | **不落库**：`project_products` |
| 订单数量 / 实际生产数量 | — | **不落库**：订单/生产单据 |
| 旧 `price` / `costPrice` / `tax` / `quantity` / `unit` | `products.*` | **保留列**（历史数据）；新表单不再写入，语义标注为「历史演示字段」 |

### 禁止项核对

`stock / available_stock / reserved_stock / safety_stock / stock_alert / min_stock / max_stock / inventory_turnover` → **本方案 0 新增**；`quantity` 明确标注为需求/样品数量，不作为库存。

---

## 3. 数据迁移方案

### 3.1 演进路线（推荐路径 A）

> **把现有 `products` 演进为产品主档，新增 `project_products` 承载项目定制对象。**

- 不重建 `products`、不删任何列、不改任何现有列类型。
- `products.project_id / source_task_id / ...` **全部保留**，语义从「归属」降级为「创建来源留痕」（供二期任务链路继续可用）。
- 新的「项目 ↔ 产品」关系一律以 `project_products` 为准；「同一产品被多个项目引用」天然支持。
- 旧 `products.revision` 产品版本链保持兼容；新规格版本走 `product_spec_versions`，两者不混用。
- 备选路径 B（新建 `product_master` 表、`products` 降级为项目产品）**不推荐**：会造成双主档、需改 16 条 API 与所有旧单据 FK，违反「不破坏现有模块」。

### 3.2 新建表清单（8 张 + 1 张关联）

| 表 | 用途 | 与任务书建议命名 |
|---|---|---|
| `product_images` | 主图/多角度图 | 一致 |
| `product_spec_versions` | 规格版本 | 一致 |
| `product_process_configs` | 工艺配置 | 一致 |
| `product_packages` | 包装 | 一致 |
| `product_attachments` | 附件 | 一致 |
| `project_products` | 项目产品关联 | 一致 |
| `project_product_specs` | 项目产品规格快照 | 一致 |
| `project_product_processes` | 项目产品工艺 | 一致 |
| `product_no_sequence` | 编号序列（或 PG `CREATE SEQUENCE`） | 新增基础设施 |

**产品集合相关表本次不建**（任务书允许未来独立实现）；`products.id` 稳定主键已支持未来多对多。

`project_products` 关键列：
`id, project_id FK, product_id FK?（可空＝项目中新建的需求产品）, customer_product_name?, customer_product_no?, demand_image?, spec_version_id?, spec_snapshot Json?, process_requirements Json?, demand_quantity Int?, target_price Decimal?, delivery_date?, custom_requirements?, status, created_at, updated_at`，`@@unique([project_id, product_id])`（NULL 不去重，项目中新建需求用独立行）。

「产品停用后历史关联不丢失」：`products.active_status='disabled'` 不影响 `project_products` 行；删除产品走归档而非物理删除。

### 3.3 `products` 增量列（全部 `ADD COLUMN`，无 DROP）

```
product_no, name_en, model_no, custom_mode, product_source, tags (text[]),
active_status, owner_id, processes (text[]), reference_moq, reference_lead_time_days
```

新增索引：`category_id`、`product_no`(unique)、`active_status`、`custom_mode`、`audience`、`owner_id`、`processes`(GIN)。

### 3.4 回填规则（需确认项见 §6）

| 来源 | 目标 | 规则 |
|---|---|---|
| 9 行 `products` | `product_no` | 按 `createdAt` 排序生成 `P2026110001…0009` |
| `products.status='requirement'` | `active_status` | → `draft` |
| `products.name` 为空（5 行） | `products.name` | **方案待确认**：用 `description` 截断补全 或 标记 `待补全` |
| `products.image` 有值（8 行） | `product_images` | 生成 `kind=main, is_primary=true, position=0`，`url` 原值（需先校验文件存在） |
| `products.description` | `description` | 原样保留（富文本 HTML 化由前端渐进） |
| `products.specs/drawings` 全空 | 规格版本 / 附件 | **无需回填**；可选为每产品建一条 V1.0 空规格版本 |
| `products.category/mode/process/audience/category_id` 全空 | 新维度列 | **无需回填** |
| `products.project_id/source_task_id` 全空 | `project_products` | **无需回填**（实库 0 条项目关联） |
| `product_categories` 0 行 | 分类树 | **不擅自造字典**，需业务提供分类树后 seed |

### 3.5 迁移执行通道（不使用 `migrate dev`）

1. 改 `schema.prisma` → `npx prisma validate` → `npx prisma generate`。
2. `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script` 生成**纯增量** DDL，人工复核确保只有 `CREATE TABLE / ADD COLUMN / CREATE INDEX`。
3. 追加手写 DDL：部分唯一索引（主图）、GIN 索引、PG sequence、回填 `UPDATE`（事务包裹）。
4. 落盘 `prisma/migrations/20261124000000_product_master_v1/migration.sql`，`psql -d omnix_dev -f` 执行。
5. `npx prisma migrate resolve --applied 20261124000000_product_master_v1` 对齐 `_prisma_migrations`。
6. 复核：表/列/索引数量、`products` 行数不变（9）、回填命中数、`prisma migrate status`。

### 3.6 回滚

- 回填 `UPDATE` 在事务内；DDL 可 `DROP TABLE product_images, product_spec_versions, ...`、`ALTER TABLE products DROP COLUMN ...` 逆序回滚。
- 因全程无 `DROP COLUMN` / `DROP TABLE` 作用于既有对象，回滚不会丢失任何历史数据。
- 回滚脚本随迁移目录一并交付。

### 3.7 安全承诺

- 不删任何现有字段、不删任何现有表、不删任何历史行。
- 不修改 `Project/Task/Customer/Quotation/DesignOrder/SampleOrder` 任何现有列。
- 旧 16 条 products API 全部保留且行为不变（新增端点并行）。
- `POST /tasks/:id/products` 的行为变更需业务确认后才实施（§6 冲突 1）。

---

## 4. 数据模型关系图

```mermaid
erDiagram
    PRODUCT_CATEGORIES ||--o{ PRODUCT_CATEGORIES : "parent_id (树)"
    PRODUCT_CATEGORIES ||--o{ PRODUCTS : "category_id"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "product_id"
    PRODUCTS ||--o{ PRODUCT_SPEC_VERSIONS : "product_id"
    PRODUCTS ||--o{ PRODUCT_PROCESS_CONFIGS : "product_id"
    PRODUCTS ||--o{ PRODUCT_PACKAGES : "product_id"
    PRODUCTS ||--o{ PRODUCT_ATTACHMENTS : "product_id"
    PRODUCTS ||--o{ PRODUCT_ARTIFACTS : "product_id (二期保留)"
    PRODUCTS ||--o{ BOM_ITEMS : "parent/child (旧 PLM 保留)"
    PRODUCT_SPEC_VERSIONS ||--o{ PRODUCT_PROCESS_CONFIGS : "spec_version_id"
    PRODUCT_SPEC_VERSIONS ||--o{ PRODUCT_PACKAGES : "spec_version_id"
    PRODUCT_SPEC_VERSIONS ||--o{ PROJECT_PRODUCTS : "spec_version_id (引用具体版本)"
    PROJECTS ||--o{ PROJECT_PRODUCTS : "project_id"
    PRODUCTS ||--o{ PROJECT_PRODUCTS : "product_id (可空=项目内新建需求)"
    PROJECT_PRODUCTS ||--o{ PROJECT_PRODUCT_SPECS : "规格快照"
    PROJECT_PRODUCTS ||--o{ PROJECT_PRODUCT_PROCESSES : "工艺要求"
    TASKS ||--o{ PROJECT_PRODUCTS : "source_task_id (留痕)"
    USERS ||--o{ PRODUCTS : "owner_id"
    USERS ||--o{ PRODUCT_IMAGES : "uploaded_by_id"
    USERS ||--o{ PRODUCT_ATTACHMENTS : "uploaded_by_id"

    PRODUCTS {
        text id PK
        text product_no UK "新增·自动编码"
        text name "已存在·业务层必填"
        text name_en "新增"
        text model_no "新增"
        text category_id FK "已存在·必填"
        text custom_mode "新增·深定制/轻定制/现货"
        text[] processes "新增·原子工艺多选"
        text audience "已存在·字典化"
        text product_source "新增"
        text description "已存在·富文本"
        text[] tags "新增"
        text active_status "新增·草稿/启用/停用"
        text status "旧 PLM 状态机·保留"
        text image "旧单图 URL·保留"
        jsonb specs "旧参数化规格·保留"
        jsonb drawings "旧附件 Json·保留"
        text project_id "旧归属→降级为创建来源"
        text source_task_id "旧溯源·保留"
    }
```

> 图中「旧列」全部保留；`product_collections` 未画（本次不建，未来以 `products.id` 建多对多即可）。

---

## 5. UI 重构方案

### 5.1 布局契约冲突与折中

任务书 §7 要求「顶部产品信息区 + 下方 8 Tab」；上一轮刚固化到长期记忆的规范是「所有新模块复刻项目列表/详情布局」（Breadcrumb + 标题区 + 左右分栏 + 右栏三段式 sticky Details）。

**折中方案（推荐，需确认）**：保留项目详情外壳，把任务书的内容填进去，二者不冲突：

- 根：`flex min-w-0 flex-1 flex-col gap-6 rounded-xl bg-background p-6` + Breadcrumb。
- **顶部产品信息区**＝标题区左侧：产品主图（80×80 缩略）+ `h1 text-2xl` 名称 + 蓝色产品编号 + 分类/模式/工艺标签/受众/状态胶囊 + 关联项目数；右上操作区＝编辑 / 复制产品 / 停用 / 更多（沿用 `h-7 rounded-md` 按钮组）。
- 左栏 `flex-1`：Tablist（`rounded-xl bg-muted p-1`）扩展为 8 个 Tab，内容区 `rounded-xl border bg-card`，分段 `border-b p-5`。
- 右栏 `lg:w-80`：`lg:sticky lg:top-20` 三段式 Details（头 / 进度或状态专区 / `divide-y` 标准 `detailRow`）。
- 好处：满足任务书全部信息架构，同时遵守「同一套 UI/布局」硬性规范，不产生第二套页面骨架。

### 5.2 列表页（沿用 `PmsPage` + `PmsCard`）

- 筛选扩展：编号/名称搜索（一个搜索框 + 高亮）、分类树、模式、工艺（多选）、受众、状态、负责人 → 放入 `PmsPopover icon={ListFilter}` 与 `PmsOptionGroup`，保持 toolbar 几何不变。
- 列（10 列，无任何库存列）：主图（32px）、产品编号、产品名称、分类、模式、工艺、受众、关联项目数、状态、更新时间；`PmsHeader columnsMenu` 控制列显隐，`titleW` 与 `PmsRow` 一致。
- 操作：新建（`PmsNewButton`）、批量导入/导出（exceljs 已存在）、批量停用、复制产品、List/Board 切换（`PmsSegmented` 已有）。
- 分类/模式/工艺/状态色板沿用既有语义色（蓝/琥珀/绿/红/灰），不新增第二套。

### 5.3 新建 / 编辑表单

- 载体：`ui/sheet.tsx` 大抽屉（字段多），按 A–H 分组 Section，必要时分步（复用项目新建弹窗的分步模式）。
- 组件：`Field/FieldLabel/FieldError`（必填加粗、无红色星号）、`Select`（工程内无 SelectField，用官方 Select 组合，不新增依赖）、`DatePicker`（交期）、`Input`/`Textarea`、tiptap（描述）。
- **动态工艺**：根据 `processes` 勾选渲染搪胶/注塑/硅胶/后处理区块，互不堆叠；专属字段写 `config Json`。
- **动态规格**：根据 `categoryId.specTemplate` + `processes` 决定显示哪些规格字段，全部非必填。
- 图片区：复用 `@uploadcn/react` 批量上传 + HTML5 原生拖拽排序 + 设主图 + Lightbox 预览 + 替换/删除/描述。

### 5.4 详情页 8 Tab 与职责

| Tab | 内容 | 主要组件 |
|---|---|---|
| 基本信息 | A 组字段 + 商业参考信息 | `detailRow` 风格字段行、tiptap 只读 |
| 产品图片 | **仅本产品**主图 + 多角度图，批量上传/排序/设主图/预览/替换/删除/描述 | uploadcn + Lightbox + 原生拖拽 |
| 产品规格 | 当前有效版本字段 + 版本列表 + 新建版本 + diff + 设当前有效 | Json 表单 + Diff 并排 |
| 工艺配置 | 按 `processes` 分块展示/编辑专属字段 | 动态 Section |
| 包装信息 | 包装 + 外箱 + CBM（实时计算） | 数值字段网格 |
| 文件资料 | 8 类附件 + 版本/上传人/时间/备注 | `FileIcon`/`AttachmentChip` + upload |
| 关联项目 | `project_products` 列表（客户产品名/编号/数量/目标价/交期/引用规格版本），跳转项目 | 既有列表组件 |
| 版本记录 | 规格版本时间线 + 变更说明 + 产物/工艺配置留痕 | 时间线 |

**明确不做**：产品集合/图册入口不出现在图片 Tab；不出现任何库存字段或数量语义混淆。

### 5.5 复用清单（不新增 npm 依赖）

`pms.tsx` 全系列、`ModuleShell`、`Field/FieldLabel`、`Select`、`DatePicker`、`Input/Textarea`、`Sheet/Dialog`、`AttachmentChip/FileIcon`、`@uploadcn/react`、`react-dropzone`、`yet-another-react-lightbox`、`@tiptap/*`、`exceljs`、HTML5 原生拖拽、i18n `resources.ts` 成对词条。

---

## 6. 架构冲突与需确认项（Phase 2 开工前）

| # | 冲突 / 缺口 | 建议 | 需确认 |
|---|---|---|---|
| 1 | 上一轮二期「`Product.projectId` 单值归属、任务直接写 `products` 主档」vs 任务书「产品主档不归属项目、项目产品独立对象」 | 保留旧列降级为「创建来源」；新建 `project_products`；`POST /tasks/:id/products` 改为写关联表（主档只在「引用已有主档」时读） | **是**（会改变二期任务表单行为） |
| 2 | 「所有新模块复刻项目列表/详情布局」vs 任务书「顶部信息区 + 8 Tab」 | §5.1 折中：保留外壳，顶部信息区放标题区、8 Tab 放左栏、右栏三段式 Details 保留 | **是** |
| 3 | 字段语义冲突：`mode`(规格型号) vs 产品模式、`status`(PLM) vs 草稿/启用/停用、`sourceType`(产物来源) vs 产品来源、`revision`(产品版本) vs 规格版本 | 全部「保留旧列 + 新增专用列」：`custom_mode/active_status/product_source/product_spec_versions` | **是**（确认命名） |
| 4 | `product_categories` 0 行，树形分类无业务口径 | 需提供分类树（层级 + 名称 + 各层 `specTemplate`） | **是** |
| 5 | 工艺原子项与组合口径 | 原子多选 `["vinyl","injection"]`，后处理 `spray/pad_print/uv`；不建「搪胶+注塑」组合码 | **是** |
| 6 | 5 行产品 `name` 为空（任务书要求必填） | 用 `description` 截断补全 或 标「待补全」并在列表提示 | **是** |
| 7 | 8 行 `image` URL 需校验是否仍指向 `uploads/` 实际文件 | 迁移前逐个校验，失效的不生成 `product_images` 行（保留原 URL 列） | 否（按建议执行） |
| 8 | `products.*` 权限码必须同步 `rbac.constants.ts` | Phase 2 一并新增并在控制器加 `@UseGuards(MemberGuard)` | 否（实施细节） |
| 9 | 长期记忆中「Product 单项目归属」口径 | 确认 #1 后同步更新长期记忆 | 否（随确认执行） |

---

## 7. Phase 2–4 实施计划

### Phase 2 数据模型重构

1. `schema.prisma`：新增 8 表 + 11 列 + 索引；`prisma validate/generate`。
2. 迁移 `20261124000000_product_master_v1`（纯增量 + 回填 + 回滚脚本），按 §3.5 通道执行并复核行数/列数/索引。
3. 后端新增模块/DTO/Service：`product-images`、`product-spec-versions`、`product-process-configs`、`product-packages`、`product-attachments`、`project-products`、`product-categories` 种子与树形选择器数据接口；`products.*` RBAC 码。
4. 保留旧 16 条 API 行为不变；新增端点清单在 Phase 2 报告给出。
5. 可检查结果：迁移复核表、API 冒烟（curl 登录态）、`tsc`/`nest build`。

### Phase 3 前端重构

1. 列表页 8 筛选 / 10 列 / 批量操作 / 新建入口。
2. 新建/编辑 Sheet（A–H 分组 + 动态工艺 + 动态规格）。
3. 详情 8 Tab（含图片管理、规格版本 diff、附件、关联项目、版本记录）。
4. i18n 中英成对、路由与侧栏保持不变。
5. 可检查结果：`tsc -b && vite build`、`oxlint`、逐 Tab 浏览器走查、0 pageerror。

### Phase 4 业务联调验收

按任务书 12 项逐条验收：搪胶 / 注塑 / 组合工艺产品各 1；多图上传与主图替换；规格 V1/V2 + 历史 diff；一产品关联多项目；项目产品改规格不影响主档；停用后关联不丢；全模块 0 库存字段；列表/表单/详情读写正常。输出测试报告。

---

## 8. 风险与未完成事项

| 风险 | 影响 | 缓解 |
|---|---|---|
| migrations 历史与实库漂移 | `migrate dev` 会生成错误 DDL 或要求 reset | 固定走 `migrate diff --from-url` 通道，人工审 SQL |
| 现有 9 行数据质量低、5 行无名 | 产品名称必填校验 | 回填规则确认后事务处理 |
| 分类字典 0 行 | 分类必填无法落地 | 需业务提供分类树；在此之前表单允许「未分类」草稿 |
| 权限码缺失 | 新增 RBAC 写入被拒 | 同步 `rbac.constants.ts`，控制器加 `@UseGuards` |
| 无 dnd-kit | 图片拖拽排序 | 复用 HTML5 原生拖拽（看板已验证），不新增依赖 |
| 富文本编辑器封装位置未复核 | 描述富文本 | Phase 3 先审计 `@tiptap` 现有封装再接 |
| 新旧状态/版本两套并存 | 用户混淆 | UI 明确区分「产品启用状态」与「旧 PLM 状态」、「产品型号」与「规格版本」 |
| 二期任务表单行为变更 | 已有 3 个 `product-requirement` 任务 | 确认后改造并回归 `POST /tasks/:id/products` |

**本阶段未完成**：Phase 2–4 的代码、迁移执行、页面与验收；任务书「最终交付要求」中 1–9 项除本报告（现状审计/字段映射/迁移方案/关系图/UI 方案）外，数据库结构最终版、字段字典、API 清单、页面清单、迁移结果、测试报告、未完成事项清单将随各阶段报告补齐。

---

## 9. Phase 1 可检查结果

- 只读审计：96 次代码检索 + 实库 `pg_stat_user_tables` / `information_schema.columns` / `_prisma_migrations` 查询。
- 未改动业务代码、未写业务数据、未执行 DDL。
- 本文件即 Phase 1 交付物；确认 §6 的 5 个「是」项后即可开工 Phase 2。
