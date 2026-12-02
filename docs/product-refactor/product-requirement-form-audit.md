# 产品需求表单字段审计（需求阶段确认范围）

- 日期：2026-11-24
- 范围：`client/src/views/workspace/product-requirement-form.tsx`、`client/src/api/products/product-task-form.ts`、`server/src/modules/products/dto/product-master.dto.ts`、`server/src/modules/products/products.service.ts`、新建产品大弹窗 `client/src/views/apps/products/product-form-dialog.tsx`
- 性质：**只读审计**。本轮未改业务代码、未改数据库、未写入数据。
- 目标：确认「产品需求梳理」任务表单到底该收集哪些字段，哪些字段应留给产品主档 / 后续阶段，避免需求阶段与产品主档双写或语义混用。

---

## 0. 用户决策与落地（2026-11-24）

| # | 用户决策 | 落地 |
|---:|---|---|
| 1 | 产品名称必填，标签改为「需求名称」 | 表单必填校验 + i18n `Requirement name` / 需求名称；写 `customer_product_name` |
| 2 | `description` 不必填 | 客户具体要求 Keep optional，写 `custom_requirements` |
| 3 | 改为后端分类树选择，增加 `categoryId` 列以便筛选 | `project_products.category_id` 增量迁移；表单走 `/product-categories/options`；`GET /project-products?categoryId=` |
| 4 | `mode` 拆为 `customMode`（可选）与 `modelNo`（仅引用主档时带入） | 表单提供定制模式 Select；型号只读，由所选主档带入并写入快照 |
| 5 | 工艺原子多选，只选方向 | 4 个原子工艺按钮（搪胶/注塑/滴胶/硅胶）多选，写 `processRequirements.processes[]`，不写详细参数 |
| 6 | 固定枚举 + 自由文本；需求文件统一到附件 | 认证类型 / 包装方式 Select + 补充说明 Input；新增 `project_product_attachments` 表与 3 条附件 API |
| 7 | 数量、单位、目标单价、交期必填，交期新增 | 四项加 `font-semibold` 与提交校验；`DatePicker` 写入 `delivery_date` |
| 8 | 需求参考图需要，复用上传控件 | `demandImage` 复用 `ProductUploader`（单图），写 `project_products.demand_image` |
| 9 | 支持引用主档；覆盖由用户主动发起，后期审批再覆盖到产品侧，现在不强约束 | 表单增加「引用产品」+「应用主档字段」按钮；引用后不自动改写，用户点击才带入品类/模式/工艺/受众/型号 |
| 10 | 产品编号按客户维度去重校验 | `project_products.customer_id` 从 Project 派生；同批次 + 跨项目按客户校验，唯一索引兜底 |
| 11 | 需求编号由后端自增长，不在表单中显示 | 新增 `requirement_no_counters` 月度计数器；服务端生成 `REQ{yyyyMM}{4位序号}` 写入 `customer_product_no`；表单移除该输入 |
| 12 | 删除产品型号；引用产品与需求名称合并 | Autocomplete 同时接受库内选品与自由输入新需求名，按产品名称/描述模糊匹配；产品型号仅保留主档 |
| 13 | 表单重构为 Repeater 卡片式 | 1:1 复刻 shadcn Form 06 Repeater 结构：每条需求一张 Card，字段网格纵向排布，消除横向滚动（2026-11-24 用户确认） |

---

## 1. 当前链路与字段现状

### 1.1 链路

```text
工作区任务 action=product-requirement
  → ProductRequirementForm（一任务多行）
  → POST /tasks/:id/products  SubmitTaskProductsDto.items
  → ProductsService.createFromTask
  → project_products（主行）+ project_product_specs（note=task-form 快照）
  → GET /tasks/:id/products 回填
```

服务端已正确做到：**不写 products 主档、不更新 products.project_id**。但表单层仍是二期早期形态，字段以自由文本为主。

### 1.2 当前 11 个表单字段

`name / description / category / mode / process / certification / packaging / quantity / unit / price / requirementNo`（审计时）；V2 已移除 `requirementNo` 输入，改由后端生成

- 必填校验：仅 `name`。
- 控件：除 `description` 为 `Textarea`、`quantity/price` 为 `number Input` 外，其余全是自由文本 `Input`。
- 字典来源：无。分类、模式、工艺、单位均未接后端字典或项目常量。
- 回填：`toProductLine()` 只取 `specs.certification / specs.packaging`；服务端返回的 `audience / deliveryDate / specVersionId` 以及快照中的其它字段在 UI 层被丢弃。

### 1.3 当前落库映射

| 表单字段 | 落库位置 | 评价 |
|---|---|---|
| `name` | `project_products.customer_product_name` | 位置正确，但语义应明确为「客户/需求侧名称」，不是主档正式名称 |
| `description` | `project_products.custom_requirements` | 位置正确 |
| `category` | `processRequirements.category` 字符串 | 自由文本，未接分类树，易产生脏值 |
| `mode` | `processRequirements.mode` 字符串 | 标签为「规格型号」，但新主档用 `customMode` 表模式、`modelNo` 表型号，语义冲突 |
| `process` | `processRequirements.process` 字符串 | 单值自由文本，与新主档 `processes` 原子多选不一致 |
| `certification` | `project_product_specs.payload.certification` | 位置可接受，但仅回填这两个 key |
| `packaging` | `project_product_specs.payload.packaging` | 位置可接受，但未表达包装方式枚举/尺寸边界 |
| `quantity` | `project_products.demand_quantity` | 正确 |
| `unit` | `processRequirements.unit` | 位置可接受，但自由文本 |
| `price` | `project_products.target_price` | 正确，语义应固定为「目标单价」而非报价 |
| `requirementNo` | `project_products.customer_product_no` | V2 起由服务端自增生成 `REQ{yyyyMM}{4位序号}`，表单不再填写 |

### 1.4 代码审计发现（非本轮修改项）

1. `product-requirement-form.tsx:42` 注释仍写「写 products + ProductArtifact」，与 Phase 2 后实际行为不符，应更正。
2. `TaskProductLineDto` 已支持 `productId / audience / deliveryDate / specVersionId`，但表单类型和 UI 未暴露。
3. `processRequirements` 为无 schema 的 JSONB，当前靠前端约定写入；建议定义明确结构（见 §4）。
4. `project_product_specs.payload` 保存了整行快照，但前端只回读 `certification/packaging`，其它规格字段刷新后丢失。
5. 全量提交语义（未提交行软删）已正确实现，保留。

---

## 2. 对照新建产品大弹窗的字段边界

新建产品表单属于**产品主档维护**，A–H 8 段共 18 个 FormState 字段：

| 分组 | 主档字段 | 是否应出现在需求阶段 |
|---|---|---|
| A 基本信息 | `name / nameEn / modelNo / categoryId / description / customMode / productSource / audience / activeStatus / tags / ownerId / referenceMoq / referenceLeadTimeDays` | 仅 `name` 的客户口径、`categoryId`、`customMode`、`audience` 可作为需求分类参考；其余属于主档内部管理 |
| B 分类维度 | 品类树 / 模式 / 原子工艺 / 受众 | 品类、工艺方向、受众建议在需求阶段确认；详细工艺配置不在这里 |
| C 产品图片 | `product_images` 多角度图片 | 需求阶段只保留客户参考图 `demandImage`，不维护主 fig 图库 |
| D 产品规格 | `product_spec_versions.payload` + V1/V2 | 需求阶段只写项目规格快照，不建主档版本 |
| E 工艺配置 | `product_process_configs.config` | 需求阶段只确认工艺方向，不填工艺参数 |
| F 包装信息 | `product_packages` 尺寸/箱规/CBM | 需求阶段只记包装要求文本，不算箱规 |
| G 文件资料 | `product_attachments` 8 类文件 | 需求阶段可只传参考图/需求文档，不建主档附件体系 |
| H 商业参考 | `referenceMoq / referenceLeadTimeDays` + 状态/负责人 | 不属于客户需求；目标价与需求数量归项目产品 |

**结论：需求表单不应复制新建产品表单的全部字段。** 它只需要确认「客户要什么、做哪类、用什么工艺方向、要多少、什么时候要、目标价/编号」这些项目级事实；型号、英文名、来源、状态、负责人、参考 MOQ/交期、主图库、规格版本、箱规、CBM 等留给主档或后续阶段。

---

## 3. 需求阶段字段审计矩阵

图例：**必须**＝建议设为必填；**可选**＝建议保留但不强制；**不出现**＝不应在需求表单收集；**待确认**＝需要业务口径决定。

### 3.1 现有字段

| 字段 | 建议阶段口径 | 控件建议 | 落库 | 审计结论 |
|---|---|---|---|---|
| `name` → 需求产品名称 | **必须**；明确为「客户/需求侧名称」，非主档正式名称 | Input | `customer_product_name` | 保留必填；建议改标签 |
| `description` → 客户具体要求 | **必须**；记录客户原话/特殊要求 | Textarea（可加高） | `custom_requirements` | 保留；建议必填 |
| `category` → 产品品类 | **必须**；改用后端分类树选择，不再自由文本 | 树形 Select（`/product-categories/options`） | `processRequirements.categoryId + categoryName` | 当前自由文本需改造 |
| `mode` → 定制模式 | **可选**；改为 `deep_custom/light_custom/stock` 枚举；不再叫「规格型号」 | Select | `processRequirements.customMode` | 当前语义冲突，需确认 |
| `process` → 工艺方向 | **必须**；改为原子工艺多选，至少 1 项 | 多选（vinyl/injection/drip_glue/silicone） | `processRequirements.processes[]`；必要时同步 `project_product_processes` | 当前单值文本需改造 |
| `certification` → 认证要求 | **可选**；文本或固定枚举，待确认 | Input 或 Select+备注 | `project_product_specs.payload.certification` | 不进主档附件；确认是否枚举 |
| `packaging` → 包装要求 | **可选**；只记要求描述，不算箱规/CBM | Input 或 Select(包装方式)+备注 | `project_product_specs.payload.packaging` | 不进 `product_packages` |
| `quantity` → 需求数量 | **必须**（若已知） | number Input | `demand_quantity` | 保留 |
| `unit` → 单位 | **必须**（与数量配套） | Select（PCS/套/箱…） | `processRequirements.unit` | 自由文本改字典 |
| `price` → 目标单价 | **可选**；明确为客户目标价，不是报价 | number Input | `target_price` | 保留；建议改标签 |
| `requirementNo` → 需求编号 | **不在表单显示**；后端自增 | Input（已移除） | `customer_product_no` | 服务端生成 `REQ{yyyyMM}{4位序号}` |

### 3.2 后端已支持但表单缺失的字段

| 字段 | 建议阶段口径 | 控件建议 | 落库 | 审计结论 |
|---|---|---|---|---|
| `deliveryDate` → 需求交期 | **可选/建议必填**；客户要求的交期 | DatePicker | `delivery_date` | 建议新增，业务确认是否必填 |
| `demandImage` → 需求参考图 | **可选**；客户参考图/手绘/图片 | 复用 `ProductUploader` | `demand_image` | 建议新增 |
| `audience` → 受众 | **可选**；儿童/宠物/配件/文具/家居 | Select | `processRequirements.audience` | 建议新增，与主档同字典 |
| `productId` → 引用已有主档 | **可选**；一行需求可引用既有产品 | Searchable Select | `project_products.product_id` | 建议新增，支持「库内选品」；引用后配置可带入 |
| `specVersionId` → 引用规格版本 | 仅当已引用主档时出现 | Select（当前/历史版本） | `spec_version_id` | 可不暴露；默认当前有效版本 |

### 3.3 明确不应进入需求表单的字段

| 主档字段 | 不进入原因 |
|---|---|
| `productNo` | 只在主档创建/沉淀时自动生成 `P{yyyyMM}{4位序号}` |
| `nameEn / modelNo` | 主档正式信息；引用已有产品时带入即可，需求阶段不要求手填 |
| `productSource` | 内部来源判定，沉淀主档时确定 |
| `tags / activeStatus / ownerId` | 主档内部管理与权限口径 |
| `referenceMoq / referenceLeadTimeDays` | 主档商业参考属性；客户明确 MOQ/交期应记入 `customRequirements` 或 `deliveryDate/demandQuantity`，不写主档参考列 |
| `product_images` | 主档图库；需求阶段只允许参考图 `demandImage` |
| `product_spec_versions` | 主档冻结版本；需求阶段只写项目快照 |
| `product_process_configs` | 详细工艺参数在设计/打样阶段确认 |
| `product_packages` / `cbm` | 包装结构与箱规在包装设计阶段确认 |
| `product_attachments` | 主档文件体系；需求阶段不建完整附件分类 |
| 报价 / 订单 / 生产数量 | 属于后续业务单据，不进主档也不进需求快照 |

---

## 4. 建议的 `processRequirements` 结构化口径

当前 JSONB 无 schema，建议统一为（字段名稳定，值可空）：

```ts
type RequirementProcessInfo = {
  categoryId?: string;          // 来自 /product-categories/options
  categoryName?: string;        // 冗余展示，避免字典改名后历史失真
  customMode?: "deep_custom" | "light_custom" | "stock";
  processes?: string[];         // 原子工艺键数组
  audience?: "children" | "pet" | "accessory" | "stationery" | "home";
  unit?: string;                // PCS / 套 / 箱 …
};
```

规格快照 `project_product_specs.payload` 建议统一为：

```ts
type RequirementSpecSnapshot = {
  certification?: string;
  packaging?: string;
  // 后续需求阶段若确认尺寸/材质，可继续扩展；主档规格版本保持独立
};
```

这样既能保留需求原始口径，又不会污染主档。

---

## 5. 阶段归属总表（建议）

| 阶段 | 确认内容 | 载体 |
|---|---|---|
| 需求阶段 | 客户产品名称/编号、具体要求、品类、工艺方向、受众、数量/单位、交期、目标价、认证/包装要求、参考图 | `project_products` + `project_product_specs` |
| 设计阶段 | 结构尺寸、材质色号、表面处理、工艺参数、包装结构、图纸/3D文件 | `product_spec_versions` / `product_process_configs` / `product_packages` / `product_attachments` |
| 打样阶段 | 样品规格、样品图、打样结果、确认状态 | 样品单据 + 项目产品快照 |
| 报价/订单阶段 | 报价、MOQ、交期承诺、订单数量、生产数量 | 报价单 / 订单 / 项目产品目标价（仅参考） |
| 主档维护 | 正式名称/英文名/型号、分类归属、标签、负责人、状态、主图库、当前规格 | `products` 及子表 |

---

## 6. 待用户确认的口径（不阻塞本审计）

1. 需求产品名称是否强制必填？是否改标签为「客户产品名称/需求名称」？
2. `description`（客户具体要求）是否强制必填？
3. 品类是否改为后端分类树选择？是否需要在 `project_products` 增加 `categoryId` 列以便按品类筛选（会涉及增量迁移）？
4. 当前 `mode`「规格型号」到底指 **定制模式** 还是 **产品型号**？建议拆为 `customMode`（需求阶段可选）与 `modelNo`（仅引用主档时带入）。
5. 工艺是否改为原子多选？需求阶段是否只选方向、不填详细参数？
6. 认证要求、包装要求是固定枚举还是自由文本？是否需要在需求阶段上传证书/包装文件？
7. 需求数量、单位、目标单价、交期哪些必填？交期是否新增到表单？
8. 需求参考图（`demandImage`）是否需要？是否复用产品表单里的上传控件？
9. 是否支持「引用已有产品主档」？引用后哪些字段只读、哪些允许客户侧覆盖？
10. 客户产品编号（需求编号）是否需要按客户维度去重校验？（已决定：后端自增，无需人工去重）

---

## 7. 审计结论

- 当前需求表单的 11 个字段中，**8 个字段方向正确但控件/语义需校准**（名称、描述、数量、单位、目标价可保留；需求编号改后端自增；品类、工艺需字典化；模式需重新定义）。
- 后端已支持但 UI 缺失的关键字段有 **交期、需求参考图、受众、引用已有主档**；建议至少把交期与引用已有主档纳入下一版。
- 新建产品表单的绝大多数字段属于主档内部信息，**不应复制到需求阶段**；需求阶段只确认项目级事实。
- 本轮仅审计；待上述口径确认后再改表单、DTO、i18n 与必要的增量迁移。
