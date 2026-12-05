# 价格核算列表式改造 · 设计方案

> 状态：待评审（未动代码）。本文档只描述设计，实施需在评审通过后进行。

## 1. 背景与现状

当前价格核算链路：

```
产品需求表单（单行单产品，无部件）
  → ProjectProduct（processRequirements JSON + demandQuantity + targetPrice）
  → 「价格核算」事项（1 个）
  → QuotationTabs 表单（只核算单个产品）
  → 结果整体塞进 quotations.linesJson（单个对象，不是多行）
```

三个已确认的缺口：

1. **无部件概念**：需求阶段只有单产品字段；`Product + BomItem` 的 BOM 只在「成品档案」阶段挂在全局产品上，需求/核算阶段用不到。
2. **无多需求总览**：价格核算是点开一个表单，看不到客户在该项目下的全部产品需求。
3. **明细存储名不符实**：`linesJson` 只存一个核算对象，撑不起「多产品 × 多部件」的汇总报价。

## 2. 目标与范围

- 价格核算阶段改成**列表式工作台**：一眼看到客户完整的（项目下所有）产品需求。
- 每个产品需求行可**在核算阶段拆解成多个部件**，每个部件单独核算。
- 报价单明细按**部件级**生成；部件汇总成产品小计，再汇总成报价合计。
- 顶部项目/客户上下文**只读**，客户字段彻底退出核算交互。

**范围外**（本次不做）：
- 需求阶段不改，仍只记一个产品；部件只在核算阶段产生。
- 成品档案的 BOM（`BomItem`）语义不动。

## 3. 已确认决策

| 决策点 | 结论 |
| --- | --- |
| 部件在哪维护 | 核算阶段拆解（需求阶段不存部件） |
| 报价明细粒度 | 部件级明细 |
| 交付方式 | 先出设计文档（本文档） |

## 4. 数据模型

### 4.1 推荐：新增报价明细行表 `quotation_lines`

部件在核算阶段产生，天然属于「报价单明细」，用独立表承载，便于增删改、排序与后续样品/订单引用快照。

```prisma
model QuotationLine {
  id               String   @id @default(cuid())
  quotationId      String   @map("quotation_id")
  quotation        Quotation @relation(fields: [quotationId], references: [id], onDelete: Cascade)
  /// 归属的产品需求行（ProjectProduct.id）；一条需求可拆多行部件。
  projectProductId String?  @map("project_product_id")
  position         Int      @default(0)          // 行序
  componentNo      String?  @map("component_no") // 部件号 / 位号（可空，自动编号）
  name             String                        // 部件名称

  // —— 部件级核算输入（复用现有 QuotationFormValues 的子集）——
  mode             String   @default("vinyl")    // vinyl | injection
  material         String?                       // PP/ABS/PVC/...
  color            String?                       // 实色/透明
  hardness         String?                       // 软/硬（vinyl）
  shore            String?                       // 邵氏 0-90（injection）
  weight           Decimal? @db.Decimal(12, 4)   // 克重 g
  process          Json?                         // 工艺输入（复用 QuotationProcessInput）
  unitQuantity     Int      @default(1)          // 单装用量：每套产品用几个该部件
  unitCost         Decimal? @db.Decimal(12, 4)   // 部件单位成本（核算结果）
  unitPrice        Decimal? @db.Decimal(12, 4)   // 部件报价单价（核算结果）
  calc             Json?                         // 完整核算快照（calculateQuotation 结果）
  note             String?
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@index([quotationId])
  @@index([projectProductId])
  @@map("quotation_lines")
}
```

- `calc` 直接存 `calculateQuotation(values)` 的返回值，**不重写计算引擎**，与现有 `QuotationFormValues/QuotationCalculation` 完全对齐。
- 一个产品需求对应 0..N 行部件；不拆部件时也可退化为「一行 = 整个产品」。
- 保留 `quotations.linesJson` 仅作旧数据兼容，新增报价单不再写它。

### 4.2 备选：继续用 `linesJson` 存多行 JSON

```jsonc
{ "items": [{ "projectProductId": "...", "componentNo": "A", "name": "...",
  "material": "PVC", "weight": 20, "quantity": 2, "unitPrice": 0.8, "calc": {...} }],
  "summary": { "totalCost": 0, "totalPrice": 0 } }
```

- 优点：不改表、不动迁移。
- 缺点：多行增删/排序/复用要整体读写 JSON，后续样品、订单引用报价行快照时会很难查。

**结论：推荐 4.1 独立表**；4.2 仅作为「暂不想加表」时的降级方案。

## 5. 数量与汇总口径

先固定口径，避免实现时打架：

- `ProjectProduct.demandQuantity` = 整单需求数量（成品件数）。
- `QuotationLine.unitQuantity` = 单套用量（每个成品用几个该部件，默认 1）。
- 部件核算的「订单数量」参数 = `demandQuantity`，传入 `calculateQuotation` 的 `pricing.quantity`，用于摊销模具等费用。
- **部件单价 `unitPrice` = 单个该部件的出单价**（已含数量摊销）。
- 产品行小计 = `Σ( unitPrice × unitQuantity )`。
- 报价合计 = `Σ 产品行小计 × 产品 demandQuantity`（等价于 `Σ unitPrice × unitQuantity × demandQuantity`）。
- `targetPrice`（目标单价）仅作列表里的参考对照，不强制参与计算。

> 若业务上「订单数量」应在整单口径下只摊一次（而非每个部件都按 demandQuantity 摊），需要在实现前单独确认。默认先按「每个部件都用 demandQuantity 摊」处理。

## 6. 接口设计

复用为主，新增为辅：

| 接口 | 现状 | 变化 |
| --- | --- | --- |
| `GET /api/projects/:id/products` | 已有，返回 ProjectProduct 列表 | 复用，作为列表数据源（含 processRequirements） |
| `POST /api/quotations` / `PATCH /api/quotations/:id` | 已有，`calculation` 塞 linesJson | 改为接收 `lines[]`（部件行），写入 `quotation_lines` |
| `GET /api/quotations/:id/lines` | 无 | 新增：读回明细行（含 calc） |
| `PUT /api/quotations/:id/lines` | 无 | 新增：整表替换明细行（保存核算草稿） |
| 报价预览 / 下载 | 已有 | 明细来源改为 `quotation_lines`，按部件级渲染 |

保存核算草稿的入口仍挂在「价格核算」事项（`QuotationItemForm`），但内部由「单产品表单」换成「列表工作台」。

## 7. UI 线框

```
┌ 价格核算 · #T003 ────────────────────────────────────────────────┐
│ 项目：欧美 IP鸭子定制 50000   客户：Alice（只读，来自项目）        │
├ 产品需求总览（ProjectProduct 列表）──────────────────────────────┤
│ 产品名/编号        品类    数量   目标单价  部件  核算  小计     │
│ ▸ 史迪奇大水桶/签板  婴童  50000  ¥2.50    3     ✓   ¥1.20   │
│   ├ 部件 A  盖体    PVC  实色  20g  用量1  ¥0.40   [完整核算]  ×│
│   ├ 部件 B  桶身    PVC  实色  40g  用量1  ¥0.60   [完整核算]  ×│
│   └ [+ 新增部件]                                              │
│ ▸ 洗澡温度计鸭子    婴童  30000  ¥1.80    1     …   ¥0.90   │
├ 汇总：成本合计 ¥… · 报价合计 ¥… · 毛利 ¥… ──────────────────────┤
└ [保存草稿]  [生成报价单] ───────────────────────────────────────┘
```

交互：
- 顶层是产品需求行（来自 `ProjectProduct`，只读名称/品类/数量/目标单价）。
- 行首 `▸` 展开该需求的部件列表；部件行内可改轻量字段（名称/材质/克重/用量/单价）。
- 部件行 `[完整核算]` 打开**抽屉**，复用现有 `QuotationTabs` 做完整参数编辑（含工序、包装、费用、毛利），抽屉内改动回写该部件行与 `calc`。
- `[+ 新增部件]` 在该需求下新增一行，默认继承产品需求的材质/克重等作为初值。
- 底部汇总实时刷新；`[生成报价单]` 走现有预览/下载链路，明细按部件级渲染。

## 8. 字段清单（部件行）

| 字段 | 来源/默认 | 说明 |
| --- | --- | --- |
| componentNo | 自动 `A/B/C…` 或位号 | 部件编号，可改 |
| name | 用户填 | 部件名 |
| mode | 继承产品 `processes` 含 injection 则 injection | 工艺模式 |
| material | 继承 `processRequirements.material` | 材质 |
| color | 继承 `materialColor` → 实色/透明 | 颜色 |
| hardness / shore | 继承 `hardness` | 软硬（vinyl）/ 邵氏（injection） |
| weight | 继承 `weight` | 克重 |
| process | 复用 `QuotationProcessInput` | 工序输入 |
| unitQuantity | 1 | 单装用量 |
| unitPrice / unitCost | `calculateQuotation` 结果 | 单价/成本 |

## 9. 数据迁移与兼容

- 旧数据：`quotations.linesJson` 里存的单对象核算 → 迁移为一条 `quotation_lines` 记录（`calc` 保留、`name` 取 `productName`、`unitPrice` 取 `exTaxPrice`、`unitQuantity=1`）。
- 迁移幂等：已有 `quotation_lines` 的报价单跳过。
- `linesJson` 列保留，不再写入；旧读取逻辑先读新表，读不到再回退旧 JSON。

## 10. 分阶段实施

1. **P1 数据模型**：新增 `QuotationLine` + 迁移（含旧数据迁移脚本）。
2. **P2 服务层**：`QuotationService` 增删改查明细行；创建/更新报价带 `lines[]`。
3. **P3 列表工作台 UI**：产品需求总览 + 展开部件 + 抽屉核算（复用引擎）。
4. **P4 汇总与报价单**：汇总口径 + 报价预览/下载按部件级渲染。
5. **P5 验收**：多产品、多部件、旧数据兼容、保存/回填、生成报价单全链路。

## 11. 验收标准

- 价格核算页显示项目下全部产品需求（含数量/目标单价/部件数/小计）。
- 单个需求可拆多个部件，每部件单独核算，字段正确继承并可在抽屉内完整编辑。
- 报价单明细为部件级；汇总 = 部件单价 × 单装用量 × 需求数量。
- 顶部不再出现「选择客户」；客户由项目只读带入。
- 旧报价数据迁移后可正常回填、预览、下载。
- `tsc`/`lint` 0 error，浏览器 0 pageerror。
