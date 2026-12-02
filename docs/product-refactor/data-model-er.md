# 数据库结构最终版与关系图

- 数据库：`omnix_dev`（PostgreSQL）
- Schema：`server/prisma/schema.prisma`
- 迁移：`server/prisma/migrations/20261124000000_product_master_v1/migration.sql`
- 状态：`prisma migrate status` = `Database schema is up to date!`；`_prisma_migrations` 17 条、0 未完成；迁移后 diff 为空。

---

## 1. 产品模块表清单

| 表 | 用途 | 与 Product 关系 |
|---|---|---|
| `products` | 全局产品主档 | 主体 |
| `product_categories` | 树形品类字典（含 `active` / `spec_template`） | `products.category_id → product_categories.id` |
| `product_images` | 多角度图片、主图、排序 | `product_id → products.id`（CASCADE） |
| `product_spec_versions` | 规格版本 V1/V2、当前有效、冻结 payload | `product_id → products.id`（CASCADE） |
| `product_process_configs` | 原子工艺配置（按版本） | `product_id → products.id`；`spec_version_id → product_spec_versions.id` |
| `product_packages` | 包装 / 外箱 / CBM（按版本） | 同上 |
| `product_attachments` | 8 类文件资料 | `product_id → products.id`（CASCADE） |
| `project_products` | 项目 ↔ 产品多对多关联 | `product_id → products.id`（SET NULL） |
| `project_product_specs` | 项目侧规格快照（不覆盖主档） | `project_product_id → project_products.id`（CASCADE） |
| `project_product_processes` | 项目侧工艺要求 | `project_product_id → project_products.id`（CASCADE） |
| `project_product_attachments` | 需求阶段文件统一附件（8 类 file_type） | `project_product_id → project_products.id`（CASCADE） |
| `product_no_counters` | 按月产品编号计数器 | 无 FK，`period` 唯一 |
| `requirement_no_counters` | 按月需求编号计数器 | 无 FK，`period` 唯一 |
| `product_artifacts` | 二期旧阶段产物快照（保留兼容） | `product_id → products.id` |

> `project_products.project_id` 是字符串外键（指向 `projects.id`），未建 Prisma 关系；由服务端校验存在性。

---

## 2. 关系图（Mermaid）

```mermaid
erDiagram
    PRODUCTS ||--o{ PRODUCT_IMAGES : "images"
    PRODUCTS ||--o{ PRODUCT_SPEC_VERSIONS : "specVersions"
    PRODUCTS ||--o{ PRODUCT_PROCESS_CONFIGS : "processConfigs"
    PRODUCTS ||--o| PRODUCT_PACKAGES : "package"
    PRODUCTS ||--o{ PRODUCT_ATTACHMENTS : "attachments"
    PRODUCTS ||--o{ PROJECT_PRODUCTS : "projectProducts"
    PRODUCTS ||--o{ PRODUCT_ARTIFACTS : "artifacts(legacy)"
    PRODUCT_CATEGORIES ||--o{ PRODUCTS : "category"

    PRODUCT_SPEC_VERSIONS ||--o{ PRODUCT_PROCESS_CONFIGS : "specVersionId"
    PRODUCT_SPEC_VERSIONS ||--o{ PRODUCT_PACKAGES : "specVersionId"
    PROJECT_PRODUCTS ||--o{ PROJECT_PRODUCT_SPECS : "specs"
    PROJECT_PRODUCTS ||--o{ PROJECT_PRODUCT_PROCESSES : "processes"
    PROJECT_PRODUCTS ||--o{ PROJECT_PRODUCT_ATTACHMENTS : "requirement files"
    PROJECT_PRODUCTS }o--|| PROJECTS : "projectId"
    PROJECT_PRODUCTS }o--o| PRODUCT_SPEC_VERSIONS : "specVersionId"

    PRODUCTS {
        text id PK
        text product_no UK "P{yyyyMM}{4位序号}"
        text name
        text name_en
        text model_no
        text category_id FK
        text custom_mode "deep_custom/light_custom/stock"
        text product_source
        text[] processes "原子多选"
        text[] tags
        text active_status "draft/enabled/disabled"
        text owner_id
        int reference_moq
        int reference_lead_time_days
        bool name_pending
        text project_id "历史兼容，不作为归属"
        text source_task_id "历史兼容，不作为归属"
    }
    PROJECT_PRODUCTS {
        text id PK
        text project_id
        text product_id FK "可空：先建项目产品再沉淀"
        text customer_product_name
        text customer_product_no
        text demand_image
        text spec_version_id FK
        int demand_quantity
        numeric target_price
        timestamp delivery_date
        text custom_requirements
        text status
        text source_task_id
        text deleted_at
    }
```

---

## 3. 索引与约束

| 类型 | 数量 | 要点 |
|---|---:|---|
| 新增索引 | 25 | Prisma 生成 22 + 手写 3 |
| 需求 V2 新增 | 4 | `project_products.category_id` / `customer_id` 索引 + `(customer_id, customer_product_no)` 普通索引 + 部分唯一索引（未软删且编号非空） |
| 需求 V2 新表 | 1 | `project_product_attachments`（需求文件统一附件） |
| 部分唯一索引 | 1 | `product_images_one_primary_per_product_key`：每产品仅一张主图 |
| 唯一索引 | 4 | `product_no`、`project_products(project_id,product_id)`、`project_product_processes(project_product_id,process_key)`、`project_no_counters.period` 等 |
| GIN 索引 | 2 | `products_processes_idx` / `products_tags_idx`，schema 已用 `@@index(type: Gin)` 声明，命名与 Prisma 对齐 |
| 新增外键 | 11 | 全部为新增对象，`ON DELETE CASCADE / SET NULL`，无作用于既有数据的删除动作 |

---

## 4. 数据归属边界

- `products` 不持有项目归属；一个产品可被多个 `project_products` 行引用。
- `project_products.product_id` 可空，支持先建项目产品、后续通过 `POST /project-products/:id/promote` 沉淀为主档并回指。
- 项目侧规格只写 `project_product_specs` / `project_products.spec_version_id`，不回写 `product_spec_versions.payload`。
- 旧 `products.project_id / source_task_id / status / mode / source_type / revision` 仅为历史兼容与来源追溯，运行期不双向写入。
