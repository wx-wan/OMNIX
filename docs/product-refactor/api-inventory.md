# API 接口清单（产品模块相关，共 58 条）

- 数据源：Nest 启动日志 `Mapped {...} route` 实际注册路由。
- 构成：产品主档 `40` + 产品分类 `6` + 项目产品 `10` + 任务表单 `2`。
- 其中 **37 条为本阶段新增**，**21 条为旧接口保留**（旧 products 16 + 旧 categories 4 + `POST /tasks/:id/products` 路径保留但行为升级）。

---

## 1. 产品主档 `/products`（40 条）

### 1.1 旧接口（16 条，行为保持）

| 方法 | 路径 |
|---|---|
| GET | `/products` |
| GET | `/products/:id` |
| GET | `/products/:id/artifacts` |
| POST | `/products` |
| PATCH | `/products/:id` |
| PATCH | `/products/:id/status` |
| PATCH | `/products/:id/archive` |
| GET | `/products/:id/revisions` |
| POST | `/products/:id/revisions` |
| GET | `/products/:id/bom` |
| PUT | `/products/:id/bom` |
| GET | `/products/:id/where-used` |
| GET | `/products/:id/chatter` |
| POST | `/products/:id/chatter` |
| DELETE | `/products/:id/chatter/:msgId` |
| DELETE | `/products/:id` |

### 1.2 新增主档 V1.0（24 条）

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/products/master` | 列表（8 项筛选 / 分类子树 / 工艺多选） |
| POST | `/products/master` | 新建主档（自动编号） |
| GET | `/products/:id/master` | 详情聚合（图片/规格/工艺/包装/附件/项目/产物） |
| PATCH | `/products/:id/master` | 编辑主档新字段 |
| PATCH | `/products/:id/active-status` | 草稿 / 启用 / 停用 |
| POST | `/products/:id/copy` | 复制主档 |
| GET | `/products/:id/projects` | 关联项目列表 |
| GET | `/products/:id/images` | 图片列表 |
| POST | `/products/:id/images/bulk` | 批量上传 |
| PUT | `/products/:id/images/reorder` | 拖拽排序 |
| POST | `/products/:id/images/:imageId/primary` | 设为主图 |
| PATCH | `/products/:id/images/:imageId` | 编辑图片 |
| DELETE | `/products/:id/images/:imageId` | 删除图片 |
| GET | `/products/:id/spec-versions` | 规格版本列表 |
| POST | `/products/:id/spec-versions` | 新建版本 V1/V2 |
| GET | `/products/:id/spec-versions/diff` | 字段级 diff（`?from=&to=`） |
| PATCH | `/products/:id/spec-versions/:versionId/current` | 设为当前有效 |
| GET | `/products/:id/process-configs` | 工艺配置列表 |
| PUT | `/products/:id/process-configs` | 批量 upsert 工艺配置 |
| GET | `/products/:id/package` | 包装信息 |
| PUT | `/products/:id/package` | 保存包装（服务端算 CBM） |
| GET | `/products/:id/attachments` | 文件列表 |
| POST | `/products/:id/attachments` | 新增文件 |
| DELETE | `/products/:id/attachments/:attachmentId` | 删除文件 |

---

## 2. 产品分类 `/product-categories`（6 条）

| 方法 | 路径 | 状态 |
|---|---|---|
| GET | `/product-categories` | 旧（树 + active + productCount） |
| POST | `/product-categories` | 旧（写操作加 MemberGuard） |
| PATCH | `/product-categories/:id` | 旧（新增停用 + 防环） |
| DELETE | `/product-categories/:id` | 旧（新增关联检查） |
| GET | `/product-categories/options` | **新增** 扁平启用分类 + 路径 |
| GET | `/product-categories/:id/products` | **新增** 分类关联产品（含子分类） |

---

## 3. 项目产品 `/project-products`（10 条，全部新增）

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/project-products` | 列表（projectId/productId/sourceTaskId/status/includeRemoved） |
| POST | `/project-products` | 新建关联 |
| GET | `/project-products/:id` | 详情（含快照/工艺/产品） |
| PATCH | `/project-products/:id` | 编辑；`status=removed` 软删 |
| DELETE | `/project-products/:id` | 软删 |
| GET | `/project-products/:id/spec-snapshots` | 项目规格快照列表 |
| POST | `/project-products/:id/spec-snapshots` | 新增快照（不改主档） |
| GET | `/project-products/:id/processes` | 项目工艺要求 |
| PUT | `/project-products/:id/processes` | upsert 项目工艺要求 |
| POST | `/project-products/:id/promote` | 沉淀为全局主档并回指关联 |
| GET | `/project-products/:id/attachments` | 需求文件列表（V2） |
| POST | `/project-products/:id/attachments` | 新增需求文件（V2） |
| DELETE | `/project-products/:id/attachments/:attachmentId` | 删除需求文件（V2） |

`GET /project-products` 新增 `?categoryId=` 过滤（V2）。

---

## 4. 任务表单 `/tasks`（2 条）

| 方法 | 路径 | 状态 |
|---|---|---|
| GET | `/tasks/:id/products` | **新增**：从 `project_products` 回填任务表单 |
| POST | `/tasks/:id/products` | 路径保留；行为改为只写 `project_products` + 任务规格快照 |

---

## 5. 权限与守卫

- 全局 `AuthGuard`（白名单 `/auth`、`/health`、`/oauth`、`/.well-known`）。
- 新增写接口统一 `@UseGuards(MemberGuard)`；旧接口保持原有守卫，避免破坏调用。
- 权限码已入库：`products.view/create/edit/archive/delete/image.manage/spec.manage/process.manage/package.manage/attachment.manage/category.manage`、`project_products.view/manage`；细粒度 `hasPermission` 尚未接入（见风险清单）。
- `ValidationPipe({ whitelist: true })`：所有 DTO 字段均带 class-validator 装饰器。
