# OMNIX UI 审计与调整方案（2026-11-27）

> 审计基准：项目根 `DESIGN.md`（唯一风格权威）+ `docs/component-system.md`（免费组件提示词体系）。
> 审计对象：**当前工作区**，包含未提交改动（产品需求表单 V2、contacts 组件、新增 checkbox/file-upload block 等）。只读审计，本轮未修改任何业务代码。

---

## 0. 审计方法与系统健康度

| 项 | 结果 |
|---|---|
| 静态检查 | `npx tsc -b --noEmit` **0 error**；`npm run lint` **0 error / 2 warning**（均为 `src/layouts/full/vertical/header/Search.tsx:67,71` 冗余 `Boolean()` 调用，既有问题） |
| 代码审计 | 组件层 / 页面契约 / 设计 token / i18n 四维度并行审计 |
| 站点 1:1 比对 | 新增 `checkbox-14` / `file-upload-01` 与官网 `/api/raw` 原版逐行 diff |
| 证据口径 | 只报带 `file:line` 的实际发现；无取证不写结论 |

**总体判断**：基础契约（Pms 列表/详情体系、`lab()` 色板、7 套 skin、`--radius`、居中 Dialog）稳固；风险集中在**近期新增的未提交代码**——局部控件几何与复用约定偏离，以及产品需求表单 V2 的「1:1 复刻 Repeater」与项目既有组件体系之间的张力。

---

## 1. 已确认发现

### 1.1 正面证据（保持，不要改）

- `client/src/components/shadcn-dashboard/checkbox/checkbox-14.tsx` 与 `file-upload/file-upload-01.tsx` 对比官网原版：**核心 DOM 结构、Tailwind 类名、motion 参数全部 1:1 保留**，改动仅为参数化 props、i18n、接真实上传 API、受控值回填——符合 `docs/component-system.md` §3 适配闸门与 §4 SOP。这是后续 block 落地的样板。
- 工程已有 58 个 `ui/*` 原语、16 个 `shadcn-dashboard` 分类目录；依赖已覆盖 motion / recharts / react-dropzone / date-fns / react-day-picker，无需新增依赖。
- 产品详情 8 Tab 例外落地正确：`views/apps/products/constants.ts:18` 定义 8 个 Tab（含 `Linked projects`/`Version history`），`detail.tsx:74,77,251` 用 `?tab=` 查询参数驱动水平 Tab，未走左侧详情导航。
- 列表契约覆盖 8 个视图（`projects/tasks/issues/sprints/team/calendar`、`apps/products` 等）均使用 `PmsPage`；`settings/*` 用原生 Table 属设置页范畴，不算绕开 PMS 列表契约。

### 1.2 P0 — 破坏契约（必须先修）

| # | 位置 | 现象 | 调整 |
|---|---|---|---|
| P0-1 | `client/src/components/ui/autocomplete.tsx:232` | 未提交改动把 `focus-visible:ring-3 focus-visible:ring-ring/50` 删掉改为 `focus-visible:border-primary`，与 `ui/input.tsx:12`、`ui/button.tsx:11` 焦点契约不一致；恰与本次未提交的 `DESIGN.md` 新增规则「Autocomplete/Combobox 必须带 `cn-input`、聚焦不得额外加深边框」矛盾（文档说 A、代码做 B） | 恢复 input.tsx 同款 `focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50` |
| P0-2 | `client/src/components/shadcn-dashboard/button/button-10.tsx:30` | `bg-green-500! text-white! hover:bg-green-500/80! rounded-md` 用 `!` 强改 Button 变体并引入第二套状态色/圆角 | 改用 `variant`/token，去掉 `!`；保存按钮走既有 Button 变体 |
| P0-3 | `client/src/components/shadcn-dashboard/tabs/tabs-01.tsx:126` | `layoutId="clickedbutton"` 写死，同页多个 Tabs 实例共用动画层 | 改 `useId()` 生成唯一 layoutId |
| P0-4 | `client/src/components/shadcn-dashboard/file-upload/file-upload-01.tsx:119` | `i18n.language?.startsWith('zh')` 对实际语言码 `ch` 恒 false，中文模式日期仍按 en-US 渲染；该 block 正被未提交的产品需求表单使用 | 改 `/^(zh\|ch)/.test(i18n.language)` |
| P0-5 | `client/src/views/apps/products/tabs/project-links.tsx:57` | 同上 `startsWith("zh")` 恒 false，中文模式把 `zh=false` 传给 DatePicker | 同上修正 |
| P0-6 | `client/src/views/workspace/company-autocomplete.tsx:155` | `t("{{count}} company/companies found")` 的 en 词典缺失（仅 `resources.ts:1658-1659` 的 `ch` 段有），英文回退会把插值变量当字面文本输出 | 在 `resources.ts` 的 `en` 段补两条插值模板 |

### 1.3 P1 — 明显不一致

| # | 位置 | 现象 | 调整 |
|---|---|---|---|
| P1-1 | `product-requirement-form.tsx:285-294` | 工艺多选原生 `<input type="checkbox">` 手搓，未复用 `ui/checkbox.tsx` 与刚落地的 `checkbox-14` | 改用 `Checkbox` 原语，保留胶囊容器与 `cursor-pointer` |
| P1-2 | `product-requirement-form.tsx:229-233` | `border-black/[0.06]` / `dark:border-white/10` / `shadow-[0_1px_2px_rgba(...)]` 硬编码颜色与阴影 | 改 `border-border` 与既有 shadow token |
| P1-3 | `ui/date-picker.tsx:68`、`contacts/contact-info-tabs.tsx:382` | field 变体 `h-9 rounded-md ring-2`，与 Input/Button 的 `h-8 rounded-lg ring-3` 冲突；需求表单 `:445` 同格控件行高不齐 | 传 `className="h-8 w-full"` 或对齐 variant 几何/焦点环 |
| P1-4 | `contacts/contact-info-tabs.tsx:110,232,497` | 同一「主联系人」徽章三种写法（secondary／内联 color-mix／`bg-primary/12`） | 统一 Badge variant |
| P1-5 | `contacts/customer-form-fields.tsx:40,88,104,115,124`、`contact-info-tabs.tsx:26` | 手搓 `<label className="mb-2 block text-sm font-medium">`，未复用 `ui/label.tsx:7` | 复用 `Label` |
| P1-6 | `contacts/contact-info-tabs.tsx:298,310,340,352` | `rounded-full` 又写内联 `borderRadius:9999`，并改写 icon-xs 几何 | 删内联样式，抽圆形 size 变体 |
| P1-7 | `contacts/contact-business-card.tsx:204`、`avatar-business-card-upload.tsx:202` | 删除按钮重复 `rounded-full! bg-neutral-500/90` 硬编码灰 | 抽公共 destructive icon 按钮 |
| P1-8 | `contacts/customer-type-select.tsx:45`、`customer-source-select.tsx:70` | 圆形渠道徽章 markup 逐字重复 | 抽 `ChannelBadge` |
| P1-9 | `customer-source-select.tsx:83`、`customer-type-select.tsx:62`、`job-rank-select.tsx:17`、`product-autocomplete.tsx:24` | 同类选择器 4 套 API（受控/默认、showTrigger、Status、`py-1.5/py-2`） | 统一 props 与 item 几何 |
| P1-10 | `products/components/uploader.tsx:20`、`file-upload-01.tsx:67`、`avatar-business-card-upload.tsx:29` | 三套上传各用 `onUploaded`／`value+onRemove`／`value+onChange` | 统一 `value/onChange` 契约 |
| P1-11 | `tabs-01.tsx:121,129,137`、`contact-info-tabs.tsx:537-539` | 基线 active 为 `bg-primary`+`text-background`+`rounded-full`，被改为 `bg-primary/10`+`text-foreground`+`rounded-xl` | 提供 variant 而非类名覆盖 |
| P1-12 | `contacts/new-contact-form-dialog.tsx:68-69` | `p-0!` 加内联 `maxWidth/backgroundColor/padding` 重设 DialogContent | 用工具类/prop |
| P1-13 | `shadcn-dashboard/sonner/tones.tsx:25` vs `ui/toast.tsx:136` | 同 status 一处 `teal-400/sky-400/amber-300`、一处无状态色 | 收敛到 token |
| P1-14 | `contact-info-tabs.tsx:113` | `t("Contact details")` 在 `ch` 缺失，中文界面显示英文 | 补词条 |
| P1-15 | `contact-info-tabs.tsx:23` | `SOCIALS` 硬编码「微信」「其他」，英文界面仍中文 | 存英文 value、显示走 `t()` |
| P1-16 | `settings/members.tsx:185` 等 13 处 | `Add member / Audit log / Member created / Initial password / Leave blank to keep` 等 key 在 `ch` 全缺（脚本比对共 19 个缺失） | 批量补齐 |
| P1-17 | `apps/customers/index.tsx:409,410,421` | `Claimed / Released / No customers` ch 缺失 | 补词条 |
| P1-18 | `auth/authforms/auth-login.tsx:30`、`auth-register.tsx:24` | 原生 `alert("Please fill in all fields")` 且硬编码英文（当前无引用，遗留 demo） | 若启用改 toast + `t()` |

### 1.4 P2 — 优化

| # | 位置 | 现象 | 调整 |
|---|---|---|---|
| P2-1 | `product-requirement-form.tsx:283` | 工艺胶囊 `h-9` 与 `h-8` 基线不一致（除非站点 Repeater 取证证明 36px） | 统一 `h-8` 或登记例外 |
| P2-2 | `product-requirement-form.tsx:509` | `placeholder={t("Remark")}` 与 `:506` 的 Label 完全复述 | 删 placeholder 或换格式示例 |
| P2-3 | `contact-info-tabs.tsx:432` | `Expand all (Optional)` 冗余「选填」次要标签 | 去掉 `(Optional)` |
| P2-4 | `pms.tsx:164`、`inbox/index.tsx:336` | PopoverTrigger 裸 button 未用 `render={<Button/>}`（后者还缺 `cursor-pointer`） | 改用 `render` |
| P2-5 | `contact-info-tabs.tsx:133` | 可点击图片 `<button>` 无 `cursor-pointer` | 补上 |
| P2-6 | `file-upload-01.tsx:262` | 删除按钮原生 `<button>×</button>` | 用 `Button size="icon-xs"` |
| P2-7 | `contact-info-tabs.tsx:390-391` | `grid grid-flow-col` 后又写等价内联 style | 删除重复 |
| P2-8 | `header/Search.tsx:67,71` | 冗余 `Boolean()` 调用（lint 2 warning） | 删除多余转换，零 warning 收口 |

### 1.5 设计 token / 风格一致性补充

| # | 级别 | 位置 | 现象 | 调整 |
|---|---|---|---|---|
| P0-7 | P0 | `product-requirement-form.tsx:229-233` + `item-detail.tsx:174` | 外层 `section rounded-xl border bg-card p-5` 内又嵌一张 `rounded-2xl shadow-[...] border-black/[0.06]` 的 Card，**窗中窗 + 静止态阴影 + 硬编码色** | 拆掉嵌套 Card，直接用 `rounded-xl border-border` 的字段区；去静态阴影 |
| P1-19 | P1 | `customer-form-fields.tsx:40,88,104,115,124`、`contact-info-tabs.tsx:27` | 手搓 `label` 用 `text-sm`（14px），与 Label 契约 12px/500 不符 | 复用 `ui/label.tsx`（默认 `text-xs`），同时解决 P1-5 |
| P1-20 | P1 | `projects/detail.tsx:202-205` vs `:176-180,188` | 同为迭代子任务状态，`STATUS_COLOR` 的 backlog/planning 用 `amber-300`、todo 用 `sky-400`，而 `SPRINT_DOT`/`CARD_TONE` 用 `slate-200/muted` | 统一到 `slate-200`/`muted` 语义 |
| P1-21 | P1 | `projects/detail.tsx:215-218` | `STAGE_ICON` 引入 `green/purple/indigo/cyan/rose` 非既定色板 | 退到 chart 五色或 `muted` |
| P1-22 | P1 | `dialog/large-dialog.tsx:63,66-72`、`new-contact-form-dialog.tsx:68-69` | 用 inline style 压皮肤 `.cn-dialog-content(0,2,0)`，`h/w/max-w-none` 缺 `!` | 改 `flex!/max-w-none!` 及尺寸 `!`（`DESIGN.md:240`） |
| P1-23 | P1 | `file-upload-01.tsx:230,256,314` | 静止态 `shadow-sm` + 文件行 `rounded-md` | 去静态阴影、改 `rounded-lg` |
| P2-9 | P2 | `projects/detail.tsx:121` | 状态色列表含 `text-amber-300`，映射表无该色 | 改 `orange-400` |
| P2-10 | P2 | `contact-business-card.tsx:204` | `bg-neutral-500/90` 硬编码中性灰 | 改 `bg-muted-foreground/90` |
| P2-11 | P2 | `DESIGN.md:273` vs `ui/combobox.tsx:66`、`input-group.tsx:127` | 文档要求 Combobox 输入带 `cn-input`，实为 `cn-input-group-input` | 文档注明例外或补 `cn-input` |
| P2-12 | P2 | `DESIGN.md:318-324` vs `css/globals.css:12-15` | 文档写 `layer(components)`，实际 `layer(utilities)`，且与文档 556 行自相矛盾 | 更新过期段落 |
| P2-13 | P2 | `ui/sidebar.tsx:644,682` | `mx-3.5` + `translate-x-px` 做 1px 对齐补偿 | 非必要则移除 |

**经核实不采纳的一条**：token 审计建议把 `projects/detail.tsx:166` 的 `completed` 徽标从 `emerald-500` 统一为 `teal-400`。核实 `STATUS_TONE_BADGE:163-167`（项目状态，emerald）与 `SPRINT_DOT:173`/`CARD_TONE:188`（迭代子任务状态，teal）是**两个不同对象的有意语义分离**，与 `project-row-actions.tsx:43-47` 一致；无取证不得合并，维持现状。

### 1.6 页面契约补充

| # | 级别 | 位置 | 现象 | 调整 |
|---|---|---|---|---|
| P0-8 | P0 | `workspace/tasks/index.tsx:315-523`（`projects/detail.tsx:945` 内嵌同结构） | 任务列表绕开 Pms 链，手写 `<table>/<thead>/<th>/分组 tr/<td>`，仅外层保留 PmsPage/PmsCard | 改 `PmsHeader(columns+columnsMenu+titleW)/PmsGroup/PmsRow/PmsCell` |
| P0-9 | P0 | `apps/customers/index.tsx:279-300` | 列表上方 4 张 KPI 卡阵列 `xl:grid-cols-4`，即明确禁止项 | 删除，只留单一 PmsCard 列表 |
| P0-10 | P0 | `apps/customers/index.tsx:302-317` | 视图切换手搓 `border-b-2` 按钮条 | 换 `PmsSegmented` |
| P0-11 | P0 | `issues/index.tsx:368-435`、`sprints/index.tsx:221-253` | 行点击用 `PmsSheet` 承载详情（Properties/Activity、Project/Dates/Progress/Tasks） | 跳正式详情路由，复用详情三段 |
| P1-24 | P1 | `item-detail.tsx:167` | 详情主体 `grid lg:grid-cols-[minmax(0,1fr)_320px]`，非 `lg:flex-row` + 左 `flex-1` / 右 `lg:w-80` | 改 flex 结构（对照 `projects/detail.tsx:751,1205`） |
| P1-25 | P1 | `item-properties.tsx:17` | 右栏缺 `lg:sticky lg:top-20`，只有头+divide-y 两段，无「进度」段 | 补 sticky 与进度段（对照 `projects/detail.tsx:1206-1252`） |
| P1-26 | P1 | `apps/customers/detail.tsx:201` | 标题 `<h2 class="text-xl">`，非 `h1 text-2xl` | 改 h1 text-2xl |
| P2-14 | P2 | `projects/index.tsx:106`、`tasks/index.tsx:122`、`issues/index.tsx:88` | view 用 `useState`，未走查询参数（`products/index.tsx:164` 为正确范例） | 改 `useSearchParams` |
| P2-15 | P2 | `customers/index.tsx:67` w-48；`sprints/index.tsx:34,205` w-20、`:36,210` w-56；`settings/defaults.tsx:30,132` w-64；`stage-default-items.tsx:36,118` w-24 | 列宽越出契约 `w-28~w-40` | 收敛区间（标题列按各自 TITLE_W 保留） |
| P2-16 | P2 | `issues/index.tsx:254`、`sprints/index.tsx:169` | `PmsHeader` 开了 `showColumnsButton` 却未传 `columnsMenu/onColumnsClick`，按钮无响应 | 补菜单或关闭按钮 |

**页面级无偏差（已核验）**：产品详情 8 Tab 数量/顺序/水平方向符合例外；各 Pms 列表 Header 与 Row 的 `titleW` 同源同值；未发现臆造数据。

---

## 2. 调整方案（按主题）

> 四个维度已全部合并。所有动作都不得引入新依赖、第二套色板或改动既有组件源码。

### A. 焦点与按钮契约（最高优先）
- 恢复 `autocomplete.tsx:232` 的 `focus-visible:ring-3 ring-ring/50`（P0-1），并用它检验所有输入控件：同一表单内 Input/Select/Textarea/Autocomplete 的 h-8、rounded-lg、focus ring 必须一致（P1-3/P2-4）。
- `button-10.tsx:30` 去 `bg-green-500!`/`rounded-md`/`hover:-translate-y-1`，改既有 Button variant（P0-2）。
- 同类映射表收敛：`STATUS_COLOR`/`SPRINT_DOT`/`CARD_TONE` 的 backlog/planning/todo 统一（P1-20），`STAGE_ICON` 退到 chart 五色或 muted（P1-21）。**项目状态 emerald 与迭代状态 teal 的分离不动**。

### B. 页面契约收口
- 任务列表用 `PmsHeader/PmsGroup/PmsRow/PmsCell` 重写手写 table（P0-8）；客户列表删 KPI 卡阵列（P0-9）、视图换 `PmsSegmented`（P0-10）；issues/sprints 的 PmsSheet 详情改跳正式路由（P0-11）。
- 详情统一 `lg:flex-row` + 右 `lg:w-80` + `lg:sticky lg:top-20` + 三段（P1-24/P1-25），客户详情标题改 `h1 text-2xl`（P1-26）。
- 产品需求表单拆掉嵌套 Card、去静态阴影与硬编码色（P0-7），原生 checkbox 换 `Checkbox` 原语（P1-1）。

### C. i18n 与语言码
- 全项目语言码是 `ch` 不是 `zh`（`resources.ts:18,587`）。修 `startsWith('zh')` 两处（P0-4/P0-5），补 en 插值模板（P0-6）与 ch 缺失词条（P1-14~P1-17）。
- `SOCIALS` 存英文 value、显示走 `t()`（P1-15）；删冗余 `(Optional)` 与复述 placeholder（P2-2/P2-3）。

### D. 组件公用化
- 统一徽章（P1-4/P1-11）、Label（P1-5/P1-19）、上传契约（P1-10）、选择器 API（P1-9）、渠道徽章（P1-8）、destructive icon 按钮（P1-7）；删内联重复几何（P1-6/P1-12/P2-6/P2-7）。
- 大弹窗按 `DESIGN.md:240` 用 `!` 覆盖 skin 优先级（P1-22）。
- `tabs-01` 的 layoutId 改 `useId()`（P0-3）。

### E. 文档与规范收口
- 修 `DESIGN.md` 两处过期/矛盾：`cn-input` 例外（P2-11）、`layer(utilities)`（P2-12）。
- 后续新 block 以 `checkbox-14`/`file-upload-01` 为样板，按 `docs/component-system.md` §4 验收；`Pro` 条目不取。

---

## 3. 分批执行与验收

| 批次 | 范围 | 内容 | 验收 |
|---|---|---|---|
| 批次 1 | **P0-1~P0-11** | 焦点环/Pms 列表链/KPI 卡/Sheet 详情/语言码/插值模板/窗中窗/新色板 | 逐项 `file:line` 修复 + 浏览器逐项 diff |
| 批次 2 | **P1-1~P1-26** | 控件复用、token、徽章/上传/选择器契约、i18n 词条、详情几何 | tsc 0 / lint 0 warning / 中英切换核对 |
| 批次 3 | **P2-1~P2-16** | view 查询参数、列宽收敛、无响应按钮、文档过期段落 | boxed/full × 多视口 + `getBoundingClientRect().right` 裁切检查 |

**统一验收**：`tsc` 0 error、`lint` 0 error（当前 2 warning 清零）、`build` 通过、浏览器逐项 diff、`0 pageerror`、中英词条成对。禁止用 `relative/left/负边距` 做几何补偿。

**当前基线**：`tsc -b --noEmit` 0 error；`oxlint` 0 error / 2 warning（`header/Search.tsx:67,71`）。

---

## 4. 边界

- 不引入第二套设计规范、第二套状态色、新 npm 依赖、emoji 图标。
- 不绕过付费墙；`Pro` 条目与 Premium 拦截不尝试突破。
- 未复现的问题登记 `needs_reverify`，不得虚报在线 diff。
- 本方案是**调整建议**，落地前仍需按 `DESIGN.md` 逐项核验既有 props/结构/className。
