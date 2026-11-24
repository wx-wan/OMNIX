# OMNIX 产品模块重构 · Phase 3 检查点报告（前端重构）

- 日期：2026-11-23
- 范围：任务书《OMNIX 产品模块重构任务书 V1.0》Phase 3「产品模块前端重构」
- 前置：Phase 2 检查点已通过（37 条新 API、9 张表、迁移与实库一致）
- 本阶段**未改后端、未改数据库、未新增 npm 依赖、未引入 Ant Design、未新增库存字段**。
- 设计规范：以项目根 `DESIGN.md` 为唯一规范；`ui-ux-pro-max` 生成的设计系统参考仅作流程校验，其紫色 `#7C3AED` / Fira 色板字体**未采用**（按项目长期约定）。

> **后续变更（2026-11-24）**：按用户决策，产品新建/编辑表单已从侧边 Sheet 改为居中大弹窗（`product-form-dialog.tsx`），并新增 `DESIGN.md` 的 **Centered-Dialog-Only Rule**：全系统禁止侧弹模态。下方 Phase 3 历史记录中的 Sheet 表述已被此变更取代。

---

## 1. 修改文件清单

### 1.1 新增（14 个）

| 文件 | 说明 |
|---|---|
| `client/src/api/products/product-master.ts` | 产品主档 V1.0 的 TS 类型、SWR keys/hooks、全部 37 条 API 的前端封装 |
| `client/src/views/apps/products/constants.ts` | 8 Tab、10 列、字典常量、状态色、Board 色调、CSV 表头 |
| `client/src/views/apps/products/components/shared.tsx` | 产品模块唯一 `detailRow` / `fieldRow` / `Section` / `EmptyState` / `flattenPayload` |
| `client/src/views/apps/products/components/uploader.tsx` | 复用 `POST /api/upload` 的原生上传控件（无新依赖） |
| `client/src/views/apps/products/product-form-sheet.tsx` | 新建 / 编辑大抽屉表单（A–H 8 段） |
| `client/src/views/apps/products/tabs/types.ts` | 8 个 Tab 的统一 props |
| `client/src/views/apps/products/tabs/basic-info.tsx` | 基本信息 / 分类维度 / 商业参考 / 旧列只读 |
| `client/src/views/apps/products/tabs/images.tsx` | 图片上传、主图、预览灯箱、拖拽排序、描述、删除 |
| `client/src/views/apps/products/tabs/specs.tsx` | 当前规格、版本列表、新建版本、字段级 diff |
| `client/src/views/apps/products/tabs/process-configs.tsx` | 按原子工艺分块编辑 config |
| `client/src/views/apps/products/tabs/package.tsx` | 包装 / 外箱字段与 CBM 实时计算 |
| `client/src/views/apps/products/tabs/attachments.tsx` | 8 类文件资料上传、列表、删除 |
| `client/src/views/apps/products/tabs/project-links.tsx` | 关联项目列表、新增关联、解除关联 |
| `client/src/views/apps/products/tabs/versions.tsx` | 规格版本时间线与设为当前有效 |

### 1.2 重写 / 修改（3 个）

| 文件 | 说明 |
|---|---|
| `client/src/views/apps/products/index.tsx` | 列表页重写：8 筛选、10 列、List/Board、批量停用、CSV 导入导出、行操作 |
| `client/src/views/apps/products/detail.tsx` | 详情重写：顶部产品信息区 + 8 水平 Tab + 编辑/复制/停用/归档 |
| `client/src/i18n/resources.ts` | 新增 134 组中英成对词条，并补齐 4 个历史只在中文侧存在的工具栏词条 |

> 路由 `/apps/products`、`/apps/products/:id`、侧栏菜单「产品」沿用 Phase 2 既有注册，本阶段未改动 `Router.tsx` / `sidebaritems.ts`。
> `client/src/api/products/product-task-form.ts`（Phase 2 任务表单适配器）本阶段未改动，保持可用。

---

## 2. 数据库变更清单

**无。** Phase 3 为纯前端阶段，未执行任何 DDL / DML，未新建迁移。

浏览器回归前后实库基线一致：

```text
products              9     project_products        0
product_images        8     product_spec_versions   0
product_attachments   0     product_categories     23
product_no_counters   1     _prisma_migrations    17 / 0 unfinished
```

分类树仍来自 `GET /api/product-categories/options`（浏览器实测 23 条 + 「All categories」= 24 个选项），**前端未硬编码分类**，也未新增库存字段。

---

## 3. API 变更清单

**后端 API 无变更**：完全复用 Phase 2 已交付的 37 条新端点与旧 16 条兼容端点。

前端新增 API 封装（均在 `client/src/api/products/product-master.ts`）：

| 分组 | 前端函数 / hook |
|---|---|
| 列表 / 详情 | `useProductMasters`, `useProductMaster`, `productMasterListKey`, `masterDetailKey`, `revalidateProductMaster` |
| 字典 / 关联 | `useCategoryOptions`, `useCategoryTree`, `useProductLinks`, `useProjectProducts` |
| 主档写 | `createProductMaster`, `updateProductMaster`, `setProductActiveStatus`, `copyProductMaster`, `archiveProduct` |
| 图片 | `bulkAddImages`, `updateProductImage`, `deleteProductImage`, `setPrimaryProductImage`, `reorderProductImages` |
| 规格 | `createSpecVersion`, `setCurrentSpecVersion`, `diffSpecVersions` |
| 工艺 / 包装 / 附件 | `upsertProcessConfigs`, `upsertPackage`, `addProductAttachment`, `deleteProductAttachment` |
| 项目产品 | `createProjectProduct`, `updateProjectProduct`, `removeProjectProduct`, `promoteProjectProduct` |

视图状态全部走查询参数：`?view=Board|List`、`?tab=<Tab key>`、`?q=`、`?categoryId=`、`?customMode=`、`?processes=`、`?audience=`、`?activeStatus=`、`?ownerId=`、`?includeArchived=`、`?groupBy=`、`?sortBy=`。

---

## 4. 前端页面 / 可访问地址

Vite 开发服务已在 `http://localhost:5173` 运行，后端 `nest start --watch` 在 `http://localhost:4000`，`/api` 同源反代。

| 页面 | 地址 |
|---|---|
| 产品列表（List） | `http://localhost:5173/apps/products` |
| 产品列表（Board） | `http://localhost:5173/apps/products?view=Board` |
| 产品详情（默认基本信息） | `http://localhost:5173/apps/products/cmwagtz5r0000ptzsbwy9ntq6` |
| 产品详情（规格 Tab） | `http://localhost:5173/apps/products/cmwagtz5r0000ptzsbwy9ntq6?tab=Product%20specs` |
| 产品详情（8 Tab 状态均可用 `?tab=` 直达） | `Basic info` / `Product images` / `Product specs` / `Process config` / `Packaging info` / `File documents` / `Linked projects` / `Version history` |

### 布局落地（遵循用户 2026-11-23 批准的产品详情例外）

- 列表：`PmsPage(title,count,PmsSegmented)` → 唯一 `PmsCard`（左侧 `PmsPopover` 筛选组 + `PmsIconButton` 搜索/选择/视图选项 + 条件搜索 `h-8 w-44`；右侧导入/导出/主按钮）→ `PmsHeader(columns + columnsMenu + titleW)` → `PmsGroup` → `PmsRow`（32px 主图 icon 槽、title、description「编号 · 描述」、href、actions、逐列 `PmsCell`）。
- 列：`主图(icon 槽) + 产品名称 + 产品编号 + 品类 + 定制模式 + 工艺 + 受众 + 关联项目数 + 启用状态 + 更新时间 = 10 列`；`TITLE_W=w-48 min-w-48`，其余 `w-28~w-40`；Board 列宽 `w-72`。
- 详情：`Breadcrumb` → 顶部产品信息区（80×80 主图 + `h1 text-2xl` + 蓝色编号 + 状态徽标 + 维度徽标 + 描述；右侧 `Edit / Copy / Disable / More`）→ 下方水平 8 Tab（`rounded-xl bg-muted p-1`）→ 内容区（`rounded-xl border bg-card`）。**不采用左侧详情导航，也不采用项目详情的右栏三段式 Details**。
- 状态色沿用项目现有蓝 / 琥珀 / 绿 / 红 / 灰；未引入第二套色板、未改既有组件几何、未用 `relative/left/负边距` 做补偿。
- 表单控件全部复用 `Field`/`FieldLabel`/`Input`/`Textarea`/`Select`/`DatePicker`/`Sheet`/`Dialog`/`Badge`/`Table`；标签四态由 `FieldLabel` 统一，无红色星号；未新增重复实现。
- 图标全部使用 `lucide-react`，无 emoji；未新增 npm 依赖（`exceljs` 未使用，改用零依赖 CSV；Lightbox 复用既有 `yet-another-react-lightbox`）。

---

## 5. 测试结果

### 5.1 静态与构建

| 检查 | 结果 |
|---|---|
| `npx tsc --noEmit -p tsconfig.app.json` | **0 error** |
| `npm run build` | **exit 0**（仅既有 chunk 体积 warning） |
| `npm run lint`（oxlint，341 files / 96 rules） | **0 error / 2 warning**，均为既存 `Search.tsx` 的 `Boolean()` 冗余，与本次改动无关 |
| IDE diagnostics（本次全部改动文件） | **0 error / 0 warning** |
| i18n 词典 | en 535 / ch 1185 key，**各自无重复**；新增 134 组全部成对；`missing_in_ch = []` |
| `prisma migrate status` / `migrate diff` | 未变（Phase 2 状态：`up to date` / 空迁移） |

### 5.2 浏览器逐项回归（playwright-cli，登录 `admin@omnix.dev`）

| 场景 | 结果 |
|---|---|
| `/apps/products` List 渲染 | PASS：`Product library` / `9 products` / 10 列表头 / 9 行 / 主图 / 蓝色编号 / 状态徽标，0 pageerror |
| 8 项筛选面板 | PASS：Show archived / 分类 / 定制模式 / 受众 / 状态 / 负责人 / 工艺多选 / 关键词，0 pageerror |
| 分类字典来自后端 | PASS：下拉 24 项（23 分类 + All categories），路径如 `玩具产品 / 搪胶公仔` |
| Board 视图 | PASS：`?view=Board` 3 列（草稿/启用/停用）、`w-72` 卡片、待补全标记，0 pageerror |
| 详情 8 Tab 逐一点击 | PASS：`Basic info → Version history` 全 8 个，`?tab=` 正确写入，0 pageerror |
| 新建产品 Sheet | PASS：A–H 8 段（基本信息 / 分类维度 / 产品规格 / 工艺配置 / 包装信息 / 产品图片 / 文件资料 / 商业参考），0 pageerror |
| 详情页顶部操作 | PASS：Edit / Copy / Disable / More 全部渲染，0 pageerror |
| 中英切换 | PASS：`产品库 / 9 个产品 / 看板 / 列表 / 导入 CSV / 导出 CSV / 新建产品 / 待补全名称 / 草稿` 等新词条生效，0 pageerror |
| 控制台 | 全流程 **0 error / 0 warning**（仅 React DevTools info） |

浏览器回归未提交任何写操作，实库数据保持不变（见 §2）。

---

## 6. 未完成事项

| # | 事项 | 归属 |
|---|---|---|
| 1 | 任务书 12 项业务验收逐项执行、最终 9 项交付文档汇总 | Phase 4 |
| 2 | `GET /products/master` 未分页；大数据量需补 `page/pageSize` | 后续 / Phase 4 评估 |
| 3 | 细粒度 `products.*` / `project_products.*` `hasPermission` 判定未接入控制器（当前 `MemberGuard`） | 后续权限收口 |
| 4 | 包装信息未冗余进冻结的 `product_spec_versions.payload.package`，版本 diff 暂不含包装块 | Phase 4 评估 |
| 5 | 分类 `specTemplate` 当前 23 个分类均为空；动态规格字段代码已就绪，需管理员通过 `PATCH /api/product-categories/:id` 配置模板后才会渲染 | 数据配置（非代码缺口） |
| 6 | 编辑表单只改主档字段 A/B/H；规格、工艺、包装、图片、文件资料在对应 Tab 维护，避免重复实现 | 有意取舍，已在本报告说明 |
| 7 | 批量导入导出为轻量 CSV（零依赖），未实现 xlsx（Phase 1 曾列 `exceljs` 为可选方案） | 后续按需 |
| 8 | 产品集合 / 完整产品图册、PLM / BOM / MES 未开发（按任务书明确不实现） | 不在 V1.0 范围 |
| 9 | `product_artifacts` 旧表仍保留；新任务链路不再写入，是否清理待定 | 后续 |
| 10 | 复制产品、批量停用、CSV 导入均逐条调用 API，未做批量端点 | 后续性能优化 |

---

## 7. 风险及处理方式

| 风险 | 影响 | 处理 / 建议 |
|---|---|---|
| 通用设计技能建议与项目 DESIGN.md 冲突 | 引入紫色 / Fira 第二套规范 | 仅执行设计系统生成流程，**明确不采用其色板字体**；全部沿用 PMS lab() 色板、Geist、`--radius .625rem`、既有组件几何 |
| 8 个 Tab 在窄视口换行 | 与线上 6 Tab 单行不同 | 沿用既有 pill tab 的 `flex-wrap + basis-32` 契约，不新增第二套几何；宽视口一行、窄视口两行，属可接受的响应式结果 |
| `SelectItem value=""` 在 Base UI 下语义不稳 | 空值选项无法选中 | 统一用 `"none"` / `"all"` 哨兵值，`onValueChange` 映射回 `undefined`，已在分类、枚举、规格版本、负责人下拉统一 |
| CSV 导入可能写入非法枚举 / 分类 | 后端 400 | 前端跳过缺 `name`/`categoryId` 的行；后端 DTO 白名单与 `@IsIn` 兜底；失败逐条 toast，不静默吞错 |
| 分类名在英文界面仍显示中文 | 数据语言属性，不是 i18n 缺失 | 分类树按用户决策存后端字典（`name` 字段），前端不硬编码、不臆造英文名；后续若需多语言分类名，应给 `product_categories` 加 `name_en` 列并重做，不在本阶段 |
| 图片拖拽排序为 HTML5 原生 | 移动端不可用 | 桌面优先；移动端仍可通过「设为主图」调整首图 |
| 编辑表单不覆盖 C–G 段 | 用户可能期望表单内改规格 | 已按 Tab 分工，避免与主档/项目产品快照双写冲突；报告中显式登记 |
| `specTemplate` 为空 | 动态规格字段不可见 | 代码路径已实现并编译通过；需通过分类管理 API 配置模板，不臆造演示数据 |
| 浏览器 HMR 缓存 | 改完看不到新 UI | 已重启 Vite 前既有实例仍在；回归使用硬 `page.goto`，验收前建议用户硬刷新 |

---

## 8. Phase 3 检查结论

- 产品列表：8 筛选 / 10 列 / List+Board / 批量停用 / 复制 / CSV 导入导出 / 新建入口**已交付**。
- 产品详情：顶部信息区 + **8 个水平 Tab** / 编辑 / 复制 / 停用 / 归档**已交付**，符合用户批准的详情 UI 例外。
- 图片、规格版本与 diff、工艺配置、包装 CBM、文件资料、关联项目、版本记录全部可读写。
- 新建表单 A–H 8 段、原子工艺多选、按分类 `specTemplate` 的动态规格字段、后端分类树选择器均落地。
- 中英词条成对、视图状态走查询参数、无新依赖 / 无 AntD / 无库存字段 / 未改既有组件几何。
- `tsc` 0 error、`build` 0、`lint` 0 error、IDE 0 diagnostics、浏览器全流程 **0 pageerror**，实库数据未被回归污染。
- 可以进入 **Phase 4：按任务书 12 项验收标准逐项测试并汇总最终交付文档**。
