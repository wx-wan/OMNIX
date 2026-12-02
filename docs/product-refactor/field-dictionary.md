# 字段字典（产品模块 V1.0）

- 来源：实库 `information_schema.columns`（`server/prisma/schema.prisma` 同步），共 **150 列**（含系统列）。
- 记法：`text` / `int` / `bool` / `numeric` / `ts` / `jsonb` / `array`；`✕` = NOT NULL，`○` = NULLable。
- `createdAt/updatedAt` 均为 `ts ✕`，下表按表统一省略，仅列业务字段。

---

## 1. `products` 产品主档（40 业务列 + 2 系统列 = 42 列）

### 1.1 本阶段新增（12 列）

| 列 | 类型 | 空 | 含义 |
|---|---|:--:|---|
| `product_no` | text | ○ | 全局唯一产品编号 `P{yyyyMM}{4位序号}`，`@unique` |
| `name_en` | text | ○ | 英文名称 |
| `model_no` | text | ○ | 产品型号（≠ 旧 `mode` 规格型号） |
| `custom_mode` | text | ○ | 定制模式：`deep_custom / light_custom / stock` |
| `product_source` | text | ○ | 来源：`self / customer / supplier / existing` |
| `processes` | text[] | ○ | 原子工艺多选，`GIN` 索引 |
| `tags` | text[] | ○ | 标签，`GIN` 索引 |
| `active_status` | text | ✕ | 启用状态：`draft / enabled / disabled`，默认 `draft` |
| `owner_id` | text | ○ | 负责人 → `users.id` |
| `reference_moq` | int | ○ | 参考 MOQ |
| `reference_lead_time_days` | int | ○ | 参考交期（天） |
| `name_pending` | bool | ✕ | 历史空名待补全标记，默认 `false` |

### 1.2 保留兼容列（不改语义、不双向写入）

`id(text✕)`, `name(text○)`, `category(text○)`, `description(text○)`, `audience(text○)`, `mode(text○)`, `process(text○)`, `image(text○)`, `unit(text○)`, `price(numeric○)`, `cost_price(numeric○)`, `tax(numeric○)`, `quantity(int✕)`, `parent_id(text○)`, `is_requirement(bool✕)`, `archived(bool✕)`, `source_product_id(text○)`, `drawings(jsonb○)`, `obsoleted_at(ts○)`, `part_no(text○)`, `released_at(ts○)`, `revision(text✕)`, `revision_parent_id(text○)`, `status(text✕)`, `category_id(text○)`, `specs(jsonb○)`, `artifact_kind(text○)`, `created_by(text○)`, `updated_by(text○)`, `deleted_at(ts○)`, `project_id(text○)`, `requirement_no(text○)`, `source_issue_id(text○)`, `source_ref_id(text○)`, `source_stage_key(text○)`, `source_task_id(text○)`, `source_type(text○)`, `stage_key(text○)`。

> `project_id / source_task_id` 仅为二期来源追溯，**不再作为产品归属**。

---

## 2. `product_categories` 分类字典（8 列）

| 列 | 类型 | 空 | 含义 |
|---|---|:--:|---|
| `id` | text | ✕ | 主键，seed 固定 id |
| `name` | text | ✕ | 分类名（后端字典，前端不硬编码） |
| `parent_id` | text | ○ | 父级，树形自引用 |
| `position` | int | ✕ | 同级排序 |
| `spec_template` | jsonb | ○ | 动态规格模板数组 |
| `active` | bool | ✕ | **本阶段新增**，停用后不进入选择器 |

---

## 3. `product_images` 图片（13 列）

| 列 | 类型 | 空 | 含义 |
|---|---|:--:|---|
| `id` / `product_id` | text | ✕ | 主键 / → `products.id` CASCADE |
| `url` | text | ✕ | `/uploads/<uuid>` |
| `file_name` / `mime` | text | ○ | 元数据 |
| `size` | int | ○ | 字节数 |
| `kind` | text | ✕ | `main / angle` |
| `is_primary` | bool | ✕ | 主图；部分唯一索引每产品仅 1 张 |
| `position` | int | ✕ | 拖拽排序 |
| `description` | text | ○ | 图片描述 |
| `uploaded_by_id` | text | ○ | 上传人 |

---

## 4. `product_spec_versions` 规格版本（11 列）

| 列 | 类型 | 空 | 含义 |
|---|---|:--:|---|
| `id` / `product_id` | text | ✕ | 主键 / → products CASCADE |
| `version_no` | text | ✕ | `V1.0 / V2.0 …`，与 product 唯一 |
| `label` | text | ○ | 版本标签 |
| `status` | text | ✕ | `draft / effective / superseded` |
| `is_current` | bool | ✕ | 当前有效版本 |
| `payload` | jsonb | ✕ | 冻结规格参数；Service 只允许 INSERT + 切 current，禁止 UPDATE |
| `change_note` | text | ○ | 变更说明 |
| `created_by_id` | text | ○ | 创建人 |

---

## 5. `product_process_configs` 工艺配置（7 列）

| 列 | 类型 | 空 | 含义 |
|---|---|:--:|---|
| `id` / `product_id` | text | ✕ | 主键 / → products |
| `spec_version_id` | text | ○ | → product_spec_versions，可空表示通用 |
| `process_key` | text | ✕ | 原子工艺键（6 种） |
| `config` | jsonb | ✕ | 工艺参数 JSON |
| 唯一约束 | — | — | `(product_id, process_key, spec_version_id)` |

---

## 6. `product_packages` 包装信息（15 列）

| 列 | 类型 | 空 | 含义 |
|---|---|:--:|---|
| `id` / `product_id` | text | ✕ | 主键 / → products |
| `spec_version_id` | text | ○ | 关联规格版本 |
| `packaging_method` | text | ○ | 包装方式 |
| `package_length/width/height` | numeric | ○ | 产品尺寸 (mm) |
| `package_weight` | numeric | ○ | 产品重量 (g) |
| `carton_quantity` | int | ○ | 装箱数 |
| `carton_length/width/height` | numeric | ○ | 外箱尺寸 (cm) |
| `carton_gross_weight` | numeric | ○ | 外箱毛重 (kg) |
| `cbm` | numeric | ○ | 体积 m³ = 外箱长×宽×高 / 1,000,000（服务端计算） |

---

## 7. `product_attachments` 文件资料（9 列）

| 列 | 类型 | 空 | 含义 |
|---|---|:--:|---|
| `id` / `product_id` | text | ✕ | 主键 / → products CASCADE |
| `file_type` | text | ✕ | `design/3d/2d/color/process/quality/packaging/other` |
| `name` / `url` | text | ✕ | 文件名 / 地址 |
| `version` / `remark` | text | ○ | 版本 / 备注 |
| `uploaded_by_id` | text | ○ | 上传人 |

---

## 8. `project_products` 项目产品（17 列）

| 列 | 类型 | 空 | 含义 |
|---|---|:--:|---|
| `id` / `project_id` | text | ✕ | 主键 / → projects（字符串校验） |
| `product_id` | text | ○ | → products SET NULL；可空支持先建项目产品 |
| `category_id` | text | ○ | **需求表单 V2 新增**：后端分类树 id，支持按品类筛选 |
| `customer_id` | text | ○ | **需求表单 V2 新增**：由项目客户派生，客户产品编号去重维度 |
| `customer_product_name` | text | ○ | 客户侧名称（需求名称） |
| `customer_product_no` | text | ○ | 需求编号，**服务端自增** `REQ{yyyyMM}{4位序号}`，表单不可填 |
| `demand_image` | text | ○ | 项目侧需求图 |
| `spec_version_id` | text | ○ | 引用具体规格版本 |
| `process_requirements` | jsonb | ○ | 任务表单工艺/单位等结构化信息 |
| `demand_quantity` | int | ○ | 需求量 |
| `target_price` | numeric | ○ | 目标单价 |
| `delivery_date` | ts | ○ | 交期 |
| `custom_requirements` | text | ○ | 定制要求 |
| `status` | text | ✕ | `draft / active / removed` |
| `source_task_id` / `source_issue_id` | text | ○ | 来源任务 / 事项 |
| `deleted_at` | ts | ○ | 软删时间 |
| 唯一约束 | — | — | `(project_id, product_id)` |

---

## 9. `project_product_specs` 项目规格快照（7 列）

`id(text✕)`, `project_product_id(text✕)`, `spec_version_id(text○)`, `payload(jsonb✕)`, `note(text○)`, `createdAt/updatedAt(ts✕)`。

---

## 9b. `project_product_attachments` 需求文件（9 列）

`id(text✕)`, `project_product_id(text✕ → project_products CASCADE)`, `file_type(text✕，8 类与主档附件一致)`, `name(text✕)`, `url(text✕)`, `version(text○)`, `remark(text○)`, `uploaded_by_id(text○)`, `createdAt/updatedAt(ts✕)`。
需求阶段所有文件上传统一进入本表；不写 `product_attachments`，避免未沉淀的需求产品污染主档附件。

---

## 10. `project_product_processes` 项目工艺要求（5 列）

`id(text✕)`, `project_product_id(text✕)`, `process_key(text✕)`, `config(jsonb✕)`, `createdAt/updatedAt(ts✕)`；唯一约束 `(project_product_id, process_key)`。

---

## 11. `product_no_counters` 编号计数器（2 列）

`period(text✕)`（yyyyMM，PK）, `next_no(int✕)`（下一个序号）。

## 11b. `requirement_no_counters` 需求编号计数器（2 列）

`period(text✕)`（yyyyMM，PK）, `next_no(int✕)`（下一个序号）；生成 `REQ{yyyyMM}{4位序号}`，由服务端在事务内 UPSERT 自增，表单不暴露。

---

## 12. 库存字段核对

`information_schema.columns` 中表名/列名匹配 `stock|inventory|warehouse`：**0 行**；Prisma 字段声明匹配：**0 个**。`customMode='stock'` 是「现货」枚举值，不是库存字段。
