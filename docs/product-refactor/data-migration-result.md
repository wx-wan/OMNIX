# 数据迁移结果

## 1. 迁移通道（未使用 `migrate dev`）

1. `npx prisma validate --schema prisma/schema.prisma` → 通过。
2. `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script` → 生成纯增量 DDL，人工确认只有 `CREATE TABLE / ADD COLUMN / CREATE INDEX / ADD CONSTRAINT`。
3. 追加手写 SQL：主图部分唯一索引、GIN 索引、初始分类树、产品编号/空名/主图/历史项目关联回填、RBAC 权限码与角色授权。
4. 迁移前备份：`/tmp/omnix_dev_before_product_master_v1.dump`（122 KB）。
5. `psql -v ON_ERROR_STOP=1 -f migration.sql` 单事务执行。
6. `npx prisma migrate resolve --applied 20261124000000_product_master_v1`。
7. 复核：`migrate status` = `Database schema is up to date!`；`_prisma_migrations` 17 行、0 未完成；迁移后 `migrate diff` = 空迁移。

### 1.0 需求编号自增迁移（2026-11-24）

`server/prisma/migrations/20261124000002_requirement_no_counter/migration.sql`：新建 `requirement_no_counters(period PK, next_no)`，并从历史 `customer_product_no` 中 `REQyyyyMM####` 格式回填 next_no。迁移前备份 `/tmp/omnix_dev_before_requirement_no_counter.dump`，`psql` 事务执行成功，`migrate resolve --applied`，迁移后 diff 为空。

### 1.1 需求表单 V2 增量迁移（2026-11-24）

`prisma/migrations/20261124000001_requirement_form_v2/migration.sql`：
- `project_products` 新增 `category_id` / `customer_id` 两列；
- 新建 `project_product_attachments` 表（需求文件统一附件）；
- 3 个普通索引 + 1 个客户产品编号部分唯一索引 `(customer_id, customer_product_no) WHERE deleted_at IS NULL AND 编号非空`；
- 回填历史 `process_requirements.categoryId` → `category_id`，`projects.customer_id` → `project_products.customer_id`；
- 迁移前备份 `/tmp/omnix_dev_before_requirement_form_v2.dump`；`psql` 单事务执行成功，`migrate resolve --applied`，迁移后 diff 为空。

---

## 2. 结构变更

| 类别 | 数量 | 明细 |
|---|---:|---|
| `products` 新增列 | 12 | `product_no, name_en, model_no, custom_mode, product_source, processes, tags, active_status, owner_id, reference_moq, reference_lead_time_days, name_pending` |
| `product_categories` 新增列 | 1 | `active` |
| 新建表 | 9 | `product_images, product_spec_versions, product_process_configs, product_packages, product_attachments, project_products, project_product_specs, project_product_processes, product_no_counters` |
| 生成索引 | 22 | 含产品编号唯一、项目产品唯一、项目工艺唯一等 |
| 手写索引 | 3 | `product_images_one_primary_per_product_key`（部分唯一）、`products_processes_idx` / `products_tags_idx`（GIN，schema 已声明 `type: Gin` 并对齐命名） |
| 新增外键 | 11 | 均为新对象间引用，`ON DELETE CASCADE / SET NULL`，无对既有表的删除动作 |

---

## 3. 数据回填结果

| 回填项 | 命中 | 规则 |
|---|---:|---|
| 初始分类树 | 23 | 5 个一级 + 18 个二级，固定 id 幂等插入；管理员后续改名/移动/停用不被 seed 覆盖 |
| 历史产品编号 | 9 | `P2026110001 … P2026110009`，按 `createdAt` 排序 |
| 编号计数器 | 1 | `product_no_counters(period='202611', next_no=9)` |
| 空名标记 | 5 | 仅 `name_pending=true`；**保留 description、不自动截断补名** |
| 旧 PLM 状态映射 | 0 | 实库 9 行 `status` 全为 `requirement` → 保持 `active_status='draft'`；SQL 另含 `released→enabled / obsolete→disabled` 的一次性规则 |
| 历史主图 | 8 | 迁移前逐个校验 `/uploads/*` 文件存在，写入 `product_images(kind=main, is_primary=true, position=0)` |
| 历史项目归属 | 0 | 实库 `products.project_id / source_task_id` 全空；SQL 保留幂等降级插入到 `project_products` 的规则 |
| RBAC 权限码 | 13 | 与 `rbac.constants.ts` 同步 |
| RBAC 角色授权 | 40 | 26 条管理员全量 + 14 条业务角色只读 |

---

## 4. 最终基线（验收后）

```text
products              9     project_products        0
product_images        8     product_spec_versions   0
product_process_configs 0   product_packages        0
product_attachments   0     project_product_specs   0
project_product_processes 0 product_artifacts       0
product_categories   23     product_no_counters     1 (next_no=9)
_prisma_migrations   17 / 0 unfinished
```

> Phase 4 验收创建的所有测试产品、图片、规格版本、项目关联均已清理；计数器已复位。

---

## 5. 回滚

`server/prisma/migrations/20261124000000_product_master_v1/rollback.sql` 提供人工回滚脚本，仅删除本迁移新增对象（含 3 个手写索引），**正常流程未执行**。迁移前全库 dump 保留于 `/tmp/omnix_dev_before_product_master_v1.dump`。

---

## 6. 安全核对

- 无 `DROP TABLE / DROP COLUMN / TRUNCATE / ALTER COLUMN` 作用于既有对象。
- `ON DELETE` 仅为新增外键的子句。
- 旧 `products` 40 列全部保留；旧 API 16 条保持可用。
- 迁移后 `migrate diff` 返回空，说明实库与 schema 完全一致。
- 后续 GIN 索引已用 Prisma `@@index(type: Gin)` 表达，避免未来 diff 误判为需 `DROP INDEX`；部分唯一主图索引经复核不会被 diff 丢弃，但后续每次 diff 仍需人工复核。
