# 前端页面清单（产品模块 V1.0）

## 1. 路由与入口

| 路由 | 页面 | 入口 |
|---|---|---|
| `/apps/products` | 产品列表 | 侧栏 Apps → 产品（中文「产品」） |
| `/apps/products/:id` | 产品详情 | 列表行标题点击 / 新建后跳转 |
| 工作区任务详情（`?action=product-requirement`） | 产品需求梳理表单 | 二期既有页面，适配器已切换到 `project_products` |

路由与侧栏沿用 Phase 2 既有注册；本阶段未改动 `Router.tsx` / `sidebaritems.ts`。

---

## 2. 产品列表 `views/apps/products/index.tsx`

| 区域 | 落地 |
|---|---|
| 页头 | `PmsPage(title, count, PmsSegmented[Board/List])` |
| 工具栏左 | `PmsPopover` 筛选 + `PmsIconButton` 搜索 / 选择 / 视图选项 + 条件搜索 `h-8 w-44` |
| 工具栏右 | 导入 CSV / 导出 CSV / `PmsNewButton` 新建产品 |
| 表头 | `PmsHeader(columns + columnsMenu + titleW=w-48)` |
| 分组 / 行 | `PmsGroup` + `PmsRow`（主图 icon 槽、标题、描述、href、actions、逐列 `PmsCell`） |
| Board | 3 列（草稿/启用/停用），列宽 `w-72`，状态色沿用既有蓝/琥珀/绿 |

### 8 项筛选（全部走 URL 查询参数）

`q`（关键词）、`categoryId`（分类子树）、`customMode`（模式）、`processes`（工艺多选，逗号分隔）、`audience`（受众）、`activeStatus`（启用状态）、`ownerId`（负责人）、`includeArchived`（含归档）。
另有 `groupBy`、`sortBy` 仅影响本地展示。

### 10 列

`主图(icon 槽)`、`产品名称`、`产品编号`、`品类`、`定制模式`、`工艺`、`受众`、`关联项目数`、`启用状态`、`更新时间`。
列显隐由 `DropdownMenuCheckboxItem` 控制。

### 批量操作

选择模式：`PmsIconButton(CheckSquare)` → 行首复选框 → 批量停用 / 取消；批量停用逐条调用 `PATCH /products/:id/active-status`。

### CSV

- 导出：零依赖生成 CSV（含 BOM），列与列表一致。
- 导入：原生 `<input type="file">`，轻量 CSV 解析，缺名称/分类的行跳过，逐条调用 `POST /products/master`，结束后 toast 成功数。

---

## 3. 产品详情 `views/apps/products/detail.tsx`

### 顶部产品信息区（用户批准的例外布局）

80×80 主图 + `h1 text-2xl` + 蓝色产品编号 + 名称待补全徽标 + 启用状态徽标 + 归档徽标；第二行显示品类 / 模式 / 原子工艺 / 受众；第三行描述。
右侧操作：`Edit product` / `Copy product` / `Disable|Enable` / `More → Archive|Restore`。

### 8 个水平 Tab（`?tab=` 直达）

| Tab | 组件 | 能力 |
|---|---|---|
| Basic info | `tabs/basic-info.tsx` | 基本信息 / 分类维度 / 商业参考 / 旧列只读 |
| Product images | `tabs/images.tsx` | 批量上传、主图、Lightbox、HTML5 拖拽排序、描述、删除 |
| Product specs | `tabs/specs.tsx` | 当前规格、V1/V2 列表、新建版本、字段级 diff |
| Process config | `tabs/process-configs.tsx` | 按原子工艺分块保存 config |
| Packaging info | `tabs/package.tsx` | 包装/外箱字段、CBM 实时计算 |
| File documents | `tabs/attachments.tsx` | 8 类文件上传、列表、删除，复用 `AttachmentChip/FileIcon` |
| Linked projects | `tabs/project-links.tsx` | 关联项目列表、新增关联、解除关联、新增规格快照 |
| Version history | `tabs/versions.tsx` | 版本时间线、设为当前有效 |

Tab 栏沿用项目既有 pill 分段结构，不改成官方 Tabs；内容区 `rounded-xl border bg-card`；**不采用左侧详情导航、不采用项目详情右栏三段式 Details**。

---

## 4. 新建 / 编辑表单 `product-form-dialog.tsx`

**2026-11-24 用户决策：改为居中大弹窗，不再使用侧边 Sheet；全系统规范见 `DESIGN.md` 的 Centered-Dialog-Only Rule。**
几何统一：`flex! h-[min(88dvh,860px)]! w-[min(1180px,calc(100vw-2rem))]! max-w-none! sm:max-w-none!`（`!` 用于压过 `style-variants.css` 中 `.style-* .cn-dialog-content` 的 grid/max-width 高权重规则）、头部 `border-b px-6 py-4`、主体 `min-h-0 flex-1 overflow-y-auto px-6 py-5`、底部 `border-t bg-muted/50 px-6 py-4`；内容直接铺满，不套「窗中窗」。

A–H 8 段：基本信息、分类维度、产品规格（含分类 `specTemplate` 动态字段）、工艺配置（原子多选 + config）、包装信息、产品图片、文件资料、商业参考。
- 编辑模式只提交主档字段；规格/图片/附件等在对应 Tab 维护，避免双写。
- 分类选择器数据来自 `GET /product-categories/options`，前端不硬编码。
- 控件全部复用 `Field/FieldLabel/Input/Textarea/Select/DatePicker/Dialog/Badge`；标签四态由 `FieldLabel` 统一，无红色星号。
- 图标全部 `lucide-react`，无 emoji；未引入新依赖。

---

## 4b. 产品需求梳理表单 V2 `views/workspace/product-requirement-form.tsx`

按 2026-11-24 用户 10 项决策重写：
- 必填：需求名称、工艺方向（原子多选）、需求数量、单位、目标单价、交期；客户具体要求可选。
- 品类走后端分类树 Select；定制模式 / 受众走枚举 Select；认证与包装为「固定枚举 + 补充说明」。
- 「引用产品」与「需求名称」已合并为一个 `components/ui/autocomplete.tsx` 输入：按产品名称/描述模糊匹配产品库；选中产品即引用主档，自由输入即新建需求名称。
- 需求阶段已删除「产品型号」「认证类型」「认证补充说明」；型号仅保留主档，认证留到设计/打样阶段。
- 布局为 **Repeater 卡片式**（1:1 复刻 shadcn Form 06 Repeater 结构）：每条需求一张 `Card`，卡片头部为「需求 N」+ 引用状态 + 删除按钮，卡片内字段两/三列网格纵向排布，消除横向滚动。
- 卡片内字段分组：需求名称/引用产品（全宽，含「应用主档字段」）、定制模式·受众·品类、工艺方向（全宽 shadcn `checkbox-14` 多选胶囊）、包装方式·包装补充说明、数量·单位·目标单价·交期、需求参考图·需求文件、备注（全宽）。
- 「应用主档字段」按钮由用户主动发起覆盖，不自动改写需求字段。
- UI 走 shadcn dashboard 风格：卡片 `ring-1 ring-foreground/10`、表头 `border-b`、`checkbox-14` 多选胶囊、紧凑上传按钮、统一组件高度。
- 工艺方向组件已替换为 shadcn block `components/shadcn-dashboard/checkbox/checkbox-14.tsx`（受控 props：items/value/onChange/label），保留 1:1 视觉与 Clear all / filters applied 计数。
- 工艺方向收敛为 4 个原子项：搪胶 `vinyl` / 注塑 `injection` / 滴胶 `drip_glue` / 硅胶 `silicone`；喷涂、移印、UV 已移除。
- 需求参考图和需求文件控件已替换为 shadcn block `components/shadcn-dashboard/file-upload/file-upload-01.tsx`：拖放/点击上传、motion 空态与文件卡片、已上传文件回填与删除；上传仍走 `POST /api/upload`，需求文件写入 `project_product_attachments`。
- 客户产品编号在同批次内及同客户跨项目去重，错误由后端 400 返回并在 toast 展示。

## 5. 前端 API 层

`client/src/api/products/product-master.ts` 提供类型、SWR keys/hooks 与 37 条新 API 封装；`product-task-form.ts`（二期）保持任务表单读写 `project_products`。
`revalidateProductMaster()` 在写操作后刷新列表与详情 SWR 缓存。

---

## 6. i18n 与设计约束

- `client/src/i18n/resources.ts` 新增 134 组成对词条；en 535 / ch 1185 key，各自无重复，新增 key 在中英两侧均存在。
- 分类名来自后端字典（中文），英文界面仍显示中文分类名，属数据语言属性而非 i18n 缺失。
- 设计以 `DESIGN.md` 为唯一规范：PMS lab() 色板、Geist、`--radius .625rem`、既有状态色；未采用通用技能的紫色/Fira。
- 视图状态全部走查询参数；未用 `relative/left/负边距` 补偿几何。
- 验收：`tsc` / lint / build 0 error，浏览器列表/筛选/Board/8 Tab/新建/编辑/中英切换 **0 pageerror**。
