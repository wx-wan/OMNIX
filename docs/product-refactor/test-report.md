# 测试报告（Phase 4 业务联调验收）

- 日期：2026-11-24
- 环境：`omnix_dev`（PostgreSQL）、后端 `localhost:4000`（`nest start --watch`）、前端 `localhost:5173`（Vite）
- 登录态：`admin@omnix.dev`
- 原始证据：`/tmp/omnix_phase4_acceptance.json`（12 项逐项结果 + 时间戳）、`/tmp/p4_api_list.txt`、`/tmp/p4_columns.txt`

---

## 1. 任务书 12 项验收（12/12 PASS）

| 编号 | 验收项 | 结果 | 关键证据 |
|---|---|:--:|---|
| A1 | 搪胶产品 | PASS | `POST /products/master` processes=`["vinyl"]`，编号 `P2026110010` |
| A2 | 注塑产品 | PASS | processes=`["injection"]`，编号 `P2026110011` |
| A3 | 组合工艺产品（搪胶+注塑） | PASS | processes=`["vinyl","injection"]`，编号 `P2026110012`；组合由原子数组表达，无组合码 |
| A4 | 多图上传 | PASS | `POST /products/:id/images/bulk` 返回 3 张图片 |
| A5 | 主图替换 | PASS | `POST /images/:imageId/primary` 后唯一主图切换到第二张 |
| A6 | 规格 V1/V2 + 当前有效 | PASS | `V1.0 → V2.0`，`currentSpecVersion=V2.0` |
| A7 | 规格历史 diff | PASS | `dimensions.lengthMm: 100 → 120, kind=changed` |
| A8 | 一产品关联多项目 | PASS | 同一产品关联 2 个不同 `projectId`，`projectCount=2` |
| A9 | 项目产品改规格不影响主档 | PASS | 新增项目快照 `lengthMm=999` 后主档仍为 `120` |
| A10 | 停用后关联不丢 | PASS | `activeStatus=disabled` 后 `projectCount=2`、关联行仍存在 |
| A11 | 全模块 0 库存字段 | PASS | `information_schema` 表名/列名匹配 0；Prisma 字段声明匹配 0 |
| A12 | 列表/表单/详情读写正常 | PASS | API：`GET /products/master` + `GET /products/:id/master` + `PATCH /products/:id/master` 均 200；UI：新建→详情→编辑回写成功 |

> A11 初次以宽泛 `grep` 命中 `customMode='stock'`（现货枚举值）和注释「无库存字段」而误报 FAIL；改用 `information_schema` + Prisma 字段声明精确判定后为 PASS，已同步更新证据 JSON。

---

## 2. 静态与构建回归

| 检查 | 结果 |
|---|---|
| `npx prisma validate` | exit 0 |
| `npx prisma migrate status` | `Database schema is up to date!`；17 条迁移全部完成 |
| `server npx tsc --noEmit` | 0 error |
| `server npm run build`（`nest build`） | exit 0 |
| `client npx tsc --noEmit -p tsconfig.app.json` | 0 error |
| `client npm run build` | exit 0（仅既有 chunk 体积 warning） |
| `client npm run lint`（oxlint, 341 files / 96 rules） | 0 error / 2 warning（既存 `Search.tsx` 的 `Boolean()` 冗余） |
| IDE diagnostics（全部改动文件） | 0 error / 0 warning |
| i18n 词典 | en 535 / ch 1185 key，各自无重复；新增 134 组全部成对；`missing_in_ch=[]` |

---

## 3. 浏览器逐项回归（playwright-cli）

| 场景 | 结果 |
|---|---|
| 登录 → `/apps/products` | PASS，列表渲染 9 产品，0 pageerror |
| 筛选面板 8 项可见 | PASS：关键词 / 分类 / 模式 / 工艺 / 受众 / 状态 / 负责人 / 含归档 |
| 分类下拉 | PASS：23 个后端分类 + 「All categories」 |
| Board 视图 | PASS：`?view=Board` 三列 + 卡片，0 pageerror |
| 详情 8 Tab 逐一点击 | PASS：8 个 Tab 全部渲染对应标题，`?tab=` 正确写入，0 pageerror |
| 新建产品（UI 写） | PASS：填名称、选「玩具产品 / 搪胶公仔」、Save → 跳转新详情；DB 落库 `Phase4 UI Created` / `cat-toys-vinyl-figure` |
| 编辑产品（UI 写） | PASS：改描述保存后 DB 为 `Phase4 UI Edited Description`，详情页同步显示 |
| 中英切换 | PASS：产品库 / 9 个产品 / 看板 / 列表 / 导入导出 / 新建产品 / 待补全名称等词条生效 |
| 控制台 | 全流程 0 error / 0 warning（仅 React DevTools info） |

---

## 4. 兼容与迁移回归

- Phase 2 三组冒烟脚本全部 PASS：主链路、旧 API 兼容、分类移动防环/删除守卫。
- 旧 16 条 `products` API 路径与行为保留；`GET /products/:id/artifacts` 仍可用。
- `POST /tasks/:id/products` 提交后 `products` 表行数不变，任务表单回填来自 `project_products`。
- 迁移后 `prisma migrate diff` 为空；`_prisma_migrations` 17/0 unfinished。

---

## 5. 测试数据清理与最终基线

验收脚本通过 API + SQL 删除本轮创建的 3 个测试产品、2 条项目关联；UI 验收创建的 1 个产品亦已删除；`product_no_counters.next_no` 复位为 9。

```text
products=9  project_products=0  product_images=8  product_spec_versions=0
product_attachments=0  product_packages=0  project_product_specs=0
product_categories=23  counter=9
```

---

## 6. 结论

- 12/12 业务验收通过；静态、构建、浏览器、迁移、兼容性回归全部通过。
- 产品模块 V1.0 具备实际使用条件。
- 遗留优化项与风险见 `outstanding-risks.md`，不影响本轮验收结论。
