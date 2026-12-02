# 免费组件提示词体系（Components Prompt Playbook）

> 本文是**创建流程 / 取证手册**，不是第二套设计规范。UI 风格的唯一事实来源仍是项目根 `DESIGN.md`；本文所有风格条款均为对该文件的索引与浓缩，冲突时以 `DESIGN.md` 为准。
>
> 取证日期：2026-11-27；取证对象：https://shadcndashboard.dev/components （官网 Components 频道，非 `/ui-blocks`、非已暂停的 demo 站）。

---

## 0. 结论摘要

1. `/components` 的**星标（sparkles）按钮是免费 Copy Prompt**，无需登录、无需 Premium；`/ui-blocks` 的 Copy Prompt 仍是 Premium 拦截，两者政策不同，不可混为一谈。
2. 该频道有 **67 个分类 / 543 个组件条目**（侧栏三组：Visualization 65、UI 300、Inputs 178）；首页横幅的「103 New Components / 10 new categories」是 2026-11-17 的更新量，不是总量。
3. 条目带 `Free` / `Pro` 徽标。抽样实证：`button` 22/22 Free；`area-chart` 12 Free + 1 Pro。**Pro 条目的星标按钮会弹「Unlock Premium Access Instantly — Login and Buy Premium Template」**，不绕过、不伪造身份，只取 `Free`。
4. 提示词不是「一句话需求」，而是**完整源码 + 六步实施指令**的包裹模板；源码可由公开 `POST /api/raw` 直接取得，提示词在浏览器端套模板生成。
5. 提示词的六步指令是**通用项目建议**，其中「安装依赖 / CLI 安装 shadcn 组件 / 追加全局 CSS」与 OMNIX 的「零新增依赖、零新增全局样式、复用 1:1 组件」硬规则冲突。**必须经过本文 §3 的适配闸门后才落地。**
6. OMNIX 已落 16 个 `shadcn-dashboard` 分类目录（另有 `blocks/`）、58 个 UI 原语、绝大多数所需依赖。**先查重，再新建**是本体系的第一原则。

---

## 1. 站点取证

### 1.1 与 `/ui-blocks` 的区别

| 频道 | URL | 内容粒度 | Copy Prompt |
|---|---|---|---|
| Blocks | `/ui-blocks`、`/block/{slug}/preview?style=vega` | 整块页面 / 区块（dashboard-shell、datatable 等） | Premium 拦截；用 `client/scripts/block-prompt.mjs` 从公开 DOM 取证生成项目专用 prompt |
| **Components** | `/components/{category}` | 单个 shadcn 组件示例（`{Category} {NN} - {名称}`） | **Free 条目可直接复制到完整 TSX 提示词** |
| demo 站 | `demos.shadcndashboard.dev` | 整站预览 | 已暂停，不作事实来源 |

### 1.2 提示词按钮与数据通道

- 组件卡片右上角两个动作：星标（无 `aria-label`，图标 `lucide-sparkles`）＝ Copy Prompt；`aria-label="View code"` ＝ 查看代码。
- 星标按钮点击后向 `POST https://shadcndashboard.dev/api/raw` 发：

```json
{"filePaths":["src/components/shadcn-dashboard/file-upload/file-upload-01.tsx"]}
```

- 响应为 `[{"path":"src/components/shadcn-dashboard/...","content":"<完整 TSX>"}]`；浏览器端把 `content` 包进模板后写入剪贴板。
- 用途：批量核对源码、离线归档、比对提示词是否被截断。**只取 `Free` 条目**；`Pro` 条目即使能猜到路径也不取。

### 1.3 提示词模板（逐字结构）

````text
Create a Shadcn block in the codebase.

The codebase should support following:
- Shadcn project structure
- React ^19
- Tailwind CSS ^4
- TypeScript ^5

If it doesn't, provide instructions on how to setup project via shadcn CLI, install Tailwind CSS v4 or Typescript.

Here are the files for the block component:

File path: components/shadcn-dashboard/{category}/{category}-{NN}.tsx
```tsx
<原始 TSX 源码，逐字>
```

## Implementation Steps
1. **Inspect `components.json`** — Determine the correct aliased paths for `components`, `utils`, `ui`, `lib`, and `hooks`. Update all import statements and file paths in the code above to match before creating any files.
2. **Install dependencies** — Using the project's package manager (npm / yarn / pnpm / bun), install any `dependencies` and `devDependencies` listed in the block files.
3. **Install shadcn/ui components** — Using the appropriate shadcn CLI runner for the project (npx / pnpm dlx / bunx --bun), add any required shadcn/ui components.
4. **Add global styles** — Append only the CSS variables and custom styles referenced by this block to `globals.css`. Do not add unrelated styles.
5. **Create block files** — Write each file to the exact target path shown above. Do not rename or restructure files.
6. **Verify imports** — Ensure every import resolves correctly against the project's alias configuration. Fix any broken paths before finishing.

> The component must be fully functional and visually match the provided code. Once all steps are complete, the block is ready to use in the project.
````

注意：模板里的路径写成 `components/shadcn-dashboard/...`（无 `src/`）；`components.json` 的 `@/components` → `client/src/components`，因此 OMNIX 的真实落点是 `client/src/components/shadcn-dashboard/...`，放错目录会 TS2307（`DESIGN.md:485` 已有实证）。

### 1.4 分类全表（67 类 / 543 条）

| 分组 | 分类（数量） | 合计 |
|---|---|---|
| Visualization | Area Chart 13 · Bar Chart 12 · Line Chart 9 · Pie Chart 10 · Radar Chart 11 · Radial Chart 10 | 65 |
| UI | Accordion 10 · Avatar 13 · Animated List 6 · Animated Text 5 · Animation 1 · Attachment 9 · Badge 12 · Calendar 15 · Tooltip 7 · Tabs 16 · Shine Border 4 · Number Ticker 5 · Carousel 4 · Alert 11 · Breadcrumb 9 · Dialog 12 · Drawer 6 · Popover 6 · Skeleton 10 · Spinner 7 · Sonner 12 · Pagination 8 · Scroll Area 6 · Collapsible 8 · Progress 9 · Context Menu 7 · Code Block 7 · Dropdown Menu 2 · KBD 8 · Label 9 · Bubble 8 · Dots 12 · Toggle 5 · Toggle Group 5 · Stepper 5 · Animated Beam 3 · Apple Dock 3 · Card 3 · Marquee 3 · Questionnaire 3 · Resizable 3 · Separator 3 | 300 |
| Inputs | Button 22 · Button Group 6 · Input 24 · Input Mask 6 · Textarea 14 · Select 12 · Combobox 9 · Checkbox 14 · Radio Group 9 · Switch 11 · Slider 9 · Date Picker 7 · File Upload 1 · Autocomplete 6 · Command 7 · Input OTP 12 · Input Group 3 · Field 3 · Rating 3 | 178 |

---

## 2. 提示词里的「风格语法」（站点侧事实）

对 34 个 Free 源码样本（button/tabs/dialog/sonner/badge/file-upload/area-chart/animated-list/input/select/checkbox/switch/slider/date-picker/progress/skeleton/spinner/alert/popover/drawer/dropdown-menu/pagination/breadcrumb/avatar/card/tooltip/animated-text/number-ticker/shine-border/carousel 等）的统计：

### 2.1 依赖与导入

- 原语一律 `@/components/ui/{button,input,dialog,select,...}`；工具函数 `@/lib/utils` 的 `cn()`；图标 `lucide-react`；动效 `motion/react`；图表 `recharts` + `@/components/ui/chart`；日期 `date-fns` / `react-day-picker`。
- **Base UI 写法**：`DialogTrigger render={<Button/>}`、`showCloseButton={false}`、`data-open:slide-in-from-top-8 data-closed:zoom-out-100 duration-300`、`toast.add/update`（`@/components/ui/toast`）而非 sonner。
- 站点版本声明 React ^19 / Tailwind ^4 / TS ^5；OMNIX 为 React 19.2.8 / Tailwind 4.3.3 / TS 6.0.2，向下兼容，无需降级（`DESIGN.md:485`）。

### 2.2 类名词汇（可直接映射为 OMNIX token）

| 用途 | 站点写法 | OMNIX 约束 |
|---|---|---|
| 容器 | `rounded-xl border bg-background p-5` | 保留；圆角派生自 `--radius: .625rem` |
| 主/次文案 | `text-2xl font-semibold text-foreground`、`text-sm text-muted-foreground` | 字号/字重按取证，禁止放大缩小 |
| 数值 | `tabular-nums` | 保留 |
| 状态胶囊 | `rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-600 dark:text-emerald-400` | 只换成 OMNIX 同语义色，10% 底 + 同色字 |
| 图表 | `chartConfig.color = "var(--color-blue-500)"` | 用 PMS lab() 色板同名 token，不引入第二套色 |
| 图标 | `size-3.5` / `size-4` | 同层级固定尺寸；Lucide，禁 emoji |
| 空态/边框 | `border border-dashed bg-background rounded-xl` | 保留；静止态平面，阴影仅 hover/focus/浮层 |

### 2.3 动效词汇

`initial/animate/exit`、`AnimatePresence`、`layoutId`、`whileHover="animate"`、`transition={{type:'spring',stiffness:300,damping:20}}`。OMNIX 允许沿用，但不得造成布局位移，且需尊重 `prefers-reduced-motion`（若项目已有约定）。

### 2.4 关键结论

站点提示词给的是**视觉与结构的 1:1 基线**，不是可直接提交的业务代码：数据是演示数据、文案是英文、交互是本地 state、依赖安装步骤是通用建议。四者都必须在 §3 适配。

---

## 3. OMNIX 适配闸门（覆盖提示词步骤 2/3/4）

提示词通用步骤与项目硬规则的冲突及裁决：

| 提示词步骤 | OMNIX 裁决 |
|---|---|
| 2 Install dependencies | **跳过**。先查 `client/package.json`；已存在 motion / recharts / react-dropzone / date-fns / react-day-picker / lucide-react / embla / vaul 等。确需新增依赖须先向用户申请，禁止擅自 `npm install`。 |
| 3 Install shadcn components | **跳过**。`client/src/components/ui/` 已有 58 个原语（含 `toast.tsx`、`spinner.tsx`、`chart.tsx`、`hover-card.tsx`、`carousel.tsx`、`drawer.tsx`）。只复用，不重写、不 CLI 覆盖。 |
| 4 Add global styles | **跳过**。主题变量、lab() 色板、`--radius`、layout-contract 均已就位；禁止追加全局 CSS 或第二套 token。 |
| 5 Create block files | **改路径**：`components/shadcn-dashboard/...` → `client/src/components/shadcn-dashboard/...`；先查同目录是否已有同类 block。 |
| 6 Verify imports | 升级为 §4 Step 5 的完整验收（tsc / lint / build / 浏览器 / i18n）。 |

已落地的 block 目录（不要重复造）：`animated-beam`、`animated-list`、`autocomplete`、`avatar`、`button`、`checkbox`、`date-picker`、`dialog`、`dropdown-menu`、`file-upload`、`input`、`select`、`sonner`、`spinner`、`stepper`、`tabs`，以及 `blocks/application-shell/*`。

已知替换陷阱：站点 sonner 提示词使用 `@/components/ui/sonner`；OMNIX 已卸载 `sonner` 包，改为 `PositionedToaster`（`client/src/components/shadcn-dashboard/sonner/toaster.tsx`，内部包装 `client/src/components/ui/toast.tsx`），由 `App.tsx:4,12` 全局挂载。**不要照抄该提示词的导入。**

另一个来源通道：`client/components.json` 已配置 registry `@shadcn-dashboard: https://shadcndashboard.dev/r/{name}.json`。它不等于「Pro 条目可免费获取」，Free 判定仍以页面上 `Free` 徽标为准。

---

## 4. 组件创建 SOP（每次都按此顺序）

### Step 0 — 取证与授权

1. 在 `/components/{category}` 找到目标条目，确认徽标为 `Free`（`Pro` 立即停止）。
2. 点星标复制提示词；记录 `URL / 条目名 / 分类 / 取证日期 / 原始文件路径` 到当次 DESIGN.md 条目。
3. 如需批量核对，用公开接口取源码：

```bash
curl -sS -X POST 'https://shadcndashboard.dev/api/raw' \
  -H 'Content-Type: application/json' \
  --data '{"filePaths":["src/components/shadcn-dashboard/button/button-01.tsx"]}'
```

### Step 1 — 查重（先于一切新建）

- `ls client/src/components/shadcn-dashboard/{category}/` 看是否已有该编号或同类实现。
- `ls client/src/components/ui/` 确认原语存在；检查其 props/结构/className 后决定 `render={<Button/>}` 等复用方式。
- 页面级能力先看 `client/src/views/workspace/pms.tsx`（PmsPage/PmsCard/PmsRow/PmsField/PmsHeader/PmsGroup/PmsCell）与 `client/src/views/apps/shared.tsx`（AppShell/FileIcon/AttachmentChip）。

### Step 2 — 生成 block 骨架

- 保留站点源码的 DOM 结构、层级、类名与动画参数，**1:1 优先**。
- 只做三类允许的改动：路径 alias、把演示数据改为 props、把英文文案包 `t()`。
- 外层用 `cn()` 合并 className，不改既有组件源码与几何。

### Step 3 — 数据 / 交互接线

- 演示数组改为 `props` 或 API/SWR 数据；**不得臆造数据、文案、字段、日期**。
- 事件接真实逻辑；涉及上传走后端 `POST /api/upload`；二次确认走居中 `Dialog` / `AlertDialog`（`DESIGN.md` 称 `ConfirmDialog`，工程内暂无同名文件），禁止原生 `confirm()`。
- 所有可点击元素 `cursor-pointer`；表单字段用既有 `FieldLabel` 四态，禁红色星号。

### Step 4 — 页面集成（风格契约）

- 列表页：PmsPage → 唯一 PmsCard → PmsHeader → PmsGroup → PmsRow → PmsCell；`PmsHeader` 默认 `titleW="w-56 min-w-56"`，项目/产品列表显式传 `TITLE_W="w-48 min-w-48"`（同一列表 Header 与 Row 必须同值），其余列 `w-28~w-40`；视图切换用 `PmsSegmented`，状态走查询参数，不用官方 `Tabs` 顶替。
- 详情页：根 `gap-6 p-6`，Breadcrumb，标题区 `h1 text-2xl`，主体 `lg:flex-row` 左 `flex-1` / 右 `lg:w-80`，右栏用 `detailRow`；右栏三段结构不可改。
- **产品详情例外**：顶部产品信息区 + 下方水平 8 Tab（基本信息/产品图片/产品规格/工艺配置/包装信息/文件资料/关联项目/版本记录），不做左侧详情导航；右上角放编辑/复制/停用。
- 模态一律居中 `Dialog`；禁止 `Sheet`/Drawer 充当表单、详情或模态。大表单几何照 `product-form-dialog.tsx:354-361`：`flex! h-[min(88dvh,860px)]! w-[min(1180px,calc(100vw-2rem))]! max-w-none! flex-col gap-0 overflow-hidden p-0 sm:max-w-none!`（`!` 是覆盖 skin CSS 优先级所必需）；弹窗内不套卡片。空态用行内图标 + 文字，不引入 shadcn `Empty`。
- 中英词条成对写进 `client/src/i18n/resources.ts`，英文为源语言，中文只收实际使用的文案。

### Step 5 — 验收

1. `cd client && npx tsc -b --noEmit`（或项目脚本）；`npm run lint`；`npm run build`。
2. 浏览器逐项 diff：结构与相邻行间距、字号、圆角、状态色、hover/focus 态。
3. 覆盖 boxed / full 布局 × 多视口；用 `getBoundingClientRect().right` 对比父容器 `right` 检查 `overflow-hidden` 裁切（禁止 `relative/left/负边距` 补偿）。
4. `0 pageerror`、控制台无新增告警；中英文切换逐条核对。
5. 在 `DESIGN.md` 追加条目：来源 URL + Free 确认、落点路径、适配决策、验收结果；未复现的项登记 `needs_reverify`，不得虚报在线 diff。

---

## 5. UI 风格体系（DESIGN.md 索引）

| 维度 | 契约 |
|---|---|
| 唯一权威 | 项目根 `DESIGN.md`；旧 `design-system/MASTER.md` 已删除；本文件不定义新风格 |
| 基线 | shadcn base-nova + Tailwind 4 + Base UI + Lucide + Geist；PMS `lab()` 色板（`theme-tokens.css`）；`--radius: .625rem`（10px） |
| 圆角阶梯 | sm 6 / md 8 / lg 10 / xl 14 / 2xl 18；边框统一 1px hairline |
| 状态色 | 蓝 / 青绿 / 琥珀 / 橙 / 红 / 灰，同一状态在徽标、状态点、时间线必须同色；项目状态用 `emerald-500`、Sprint 用 `teal-400`，无取证不要合并；禁止第二套状态色、紫色 #7C3AED、Fira、antd #1677ff |
| 字号间距 | 按线上取证，不得为「更醒目」放大缩小；导航 `text-sm font-medium` + 图标 `h-4 w-4` |
| 层次 | Flat-by-default：静止态平面，阴影只在浮层/hover/focus；弹窗内不再套卡片（禁「窗中窗」） |
| 导航 | 选中只换 `bg-sidebar-accent` 底，不改字号/字重/文字色层级；hover 仅 2px 位移 |
| 表单 | `FieldLabel` 四态（必填加粗、错误 destructive、聚焦主色、只读 muted）；`cn-input` 统一输入控件几何；禁红色星号 |
| 文案 |「Avoid unnecessary secondary labels」：不复述 DialogTitle、不写「选填」、不写复述 Label 的 helper text；保留数据型摘要与格式示例 |
| 图标 | 一律 Lucide SVG，同层级固定尺寸；禁 emoji |
| 容器 | boxed `min(1367px, 100% - 96px)` / full `w-full`；禁止几何补偿 |

---

## 6. 分类 → OMNIX 落点速查

| 站点分类 | OMNIX 现有落点 / 建议 |
|---|---|
| Avatar / Button / Checkbox / Date Picker / Dialog / Dropdown Menu / File Upload / Input / Select / Spinner / Tabs | 已有 block 目录；优先复用并在原文件上参数化，不新建副本 |
| Sonner | 已有 `sonner/`，但必须走 `PositionedToaster` + `toast.tsx`，不照抄提示词导入 |
| Area/Bar/Line/Pie/Radar/Radial Chart | `@/components/ui/chart` + recharts 已就绪；图表色用 `var(--color-*-500)` 对应 PMS token |
| Alert / Progress / Skeleton / Badge / Breadcrumb / Pagination / Tooltip / Popover / Separator / KBD / Label / Scroll Area / Collapsible / Resizable / Carousel / Context Menu / Command / Combobox / Autocomplete / Input OTP / Input Group / Field / Radio Group / Switch / Slider / Textarea / Button Group / Code Block | 原语已存在；按需做薄封装 block，禁止改写原语 |
| Drawer / Sheet | 仅用于非模态附属展示；表单/详情/确认一律居中 Dialog |
| Animated List / Animated Text / Animated Beam / Number Ticker / Shine Border / Marquee / Apple Dock / Dots / Bubble / Questionnaire / Rating / Animation | 装饰性组件，只在有取证的场景使用；不得引入新依赖或抢主任务视觉层级 |
| Attachment / Input Mask / Stepper / Toggle / Toggle Group / Calendar / Card | 按具体页面取证后决定；先查 UI 原语与既有 block |

---

## 7. 维护与边界

- **不绕过付费墙**：`Pro` 条目、Premium Show Code / Copy Prompt、登录墙一律止步；如用户自有 Premium 账号可自行导出源码后交给我们合并。
- **不伪造在线 diff**：主 demo 站暂停时用官网 preview、归档截图、免费版基准 `:5180` 继续取证，并如实标注证据等级。
- **不新建第二套体系**：本文所有新增 block 必须落在 `client/src/components/shadcn-dashboard/`，风格问题回 `DESIGN.md`。
- **台账**：每个 block 的「取自哪个 Free 条目 / 改了什么 / 验收结果」写进 `DESIGN.md`，便于回溯与复现。
