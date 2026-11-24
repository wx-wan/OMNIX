# 新旧字段映射表（最终版）

约定：**保留**＝原列不动；**新增**＝新列/新表，不覆盖旧值；**不落库**＝归业务单据；**派生**＝实时聚合，不存列。
本表基于 `phase1-audit.md` §2，并按 Phase 2 实际实现修正（编号改为计数器表、包装快照未冗余进冻结 payload 等）。

## A. 基本信息

| 任务书字段 | 最终落点 | 决策 |
|---|---|---|
| 产品编号 | `products.product_no` `String? @unique` | **新增**；`P{yyyyMM}{4位序号}`，由 `product_no_counters` 原子自增 |
| 产品名称 | `products.name` | **保留列 + 业务必填**；历史空名仅 `name_pending=true`，不补名 |
| 英文名称 | `products.name_en` | **新增** |
| 产品型号 | `products.model_no` | **新增**；与旧 `mode`（规格型号）严格区分 |
| 产品分类 | `products.category_id` → `product_categories.id` | **保留 FK + 业务必填**；旧 `category` 字符串保留兼容 |
| 产品模式 | `products.custom_mode` | **新增** `deep_custom / light_custom / stock`；不复用旧 `mode` |
| 产品受众 | `products.audience` | **保留列 + 字典化** `children/pet/accessory/stationery/home` |
| 产品来源 | `products.product_source` | **新增** `self/customer/supplier/existing`；不复用旧 `source_type` |
| 产品描述 | `products.description` | **保留列**；当前为文本，未强制 tiptap 富文本（避免多字段语义冲突） |
| 产品标签 | `products.tags String[]` | **新增** |
| 产品状态 | `products.active_status` | **新增** `draft/enabled/disabled`；旧 `status` PLM 状态机保留，一次性回填后不联动 |
| 产品负责人 | `products.owner_id` | **新增**（字符串 → User.id） |
| 关联项目数量 | `project_products` 聚合 | **派生**，列表/详情实时 count，不落库 |

## B. 四维度分离

| 维度 | 落点 | 取值 |
|---|---|---|
| 模式 | `products.custom_mode` | `deep_custom / light_custom / stock` |
| 工艺 | `products.processes String[]` | 原子项 `vinyl / injection / silicone / spray / pad_print / uv`；组合工艺＝数组多值，不建组合码 |
| 受众 | `products.audience` | 儿童 / 宠物 / 配件 / 文具 / 家居 |
| 品类 | `product_categories` 树 | 23 个已批准分类，`active` 可停用；与工艺无绑定 |

旧 `products.process` 单值列保留兼容；新读写一律走 `processes`。

## C–G. 子表映射

| 分组 | 新表 | 旧落点（保留兼容） | 最终决策 |
|---|---|---|---|
| C 图片 | `product_images` | `products.image` 单 URL | 历史 8 张主图已迁入 `product_images`；新图片全部走子表，主图部分唯一索引 |
| D 规格 | `product_spec_versions.payload` | `products.specs` Json、`products.revision` 整行升版、`ProductArtifact.payload` | 新建冻结版本；旧列与旧表保留，不双向写入；V1/V2 diff 与当前有效已实现 |
| E 工艺 | `product_process_configs` | `SampleOrder.craft` 等散字段 | 按原子工艺 + specVersion 分块配置；组合工艺由多条独立配置表达 |
| F 包装 | `product_packages` | `products.specs.packaging`、`SampleOrder.packaging*` | CBM 由服务端按外箱尺寸计算；**未冗余进冻结 payload**（历史版本不可回写，已登记） |
| G 附件 | `product_attachments` | `products.drawings` Json、`Fee.attachments` | 8 类型统一附件；复用 `/api/upload`，旧字段保留 |

## H. 商业信息

| 字段 | 落点 | 决策 |
|---|---|---|
| 参考 MOQ | `products.reference_moq` | **新增** int |
| 参考交期 | `products.reference_lead_time_days` | **新增** int（天） |
| 最新/历史报价 | `quotations` | **不落库到主档** |
| 客户目标价 / 项目采购数量 | `project_products.target_price / demand_quantity` | **不落库到主档** |
| 订单 / 实际生产数量 | 订单 / 生产单据 | **不落库到主档** |
| 旧 `price/cost_price/tax/quantity/unit` | `products.*` | **保留列**；新表单不写入，标注历史演示字段 |

## I. 项目产品（新对象）

| 字段 | 落点 | 说明 |
|---|---|---|
| 项目 | `project_products.project_id` | 字符串 → `projects.id`，服务端校验 |
| 产品主档 | `project_products.product_id` | 可空；支持先建项目产品，后沉淀主档 |
| 客户侧产品名称 / 编号 | `customer_product_name / customer_product_no` | 项目定制字段 |
| 需求图片 | `demand_image` | 项目侧自有图，不写主档 |
| 规格版本引用 | `spec_version_id` | 引用具体 `product_spec_versions` |
| 项目规格快照 | `project_product_specs.payload` | 项目改规格只写这里，不覆盖主档 payload |
| 工艺要求 | `project_product_processes.config` | 项目侧原子工艺要求 |
| 数量 / 目标价 / 交期 / 定制要求 | `demand_quantity / target_price / delivery_date / custom_requirements` | 项目级字段 |
| 来源 | `source_task_id / source_issue_id` | 二期任务链路溯源 |
| 删除 | `status='removed' + deleted_at` | 软删，不丢历史 |

## 禁止项核对

`stock / available_stock / reserved_stock / safety_stock / stock_alert / min_stock / max_stock / inventory_turnover / warehouse` → **数据库列 0、Prisma 字段 0**。`customMode='stock'` 仅表示「现货」定制模式，不是库存字段。
