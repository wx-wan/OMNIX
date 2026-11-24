import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const prisma = new PrismaClient();

async function main() {
  // 超级管理员账号（唯一、不可变更、不可被其他成员选择），写入独立 User 表。
  // 角色值 super_admin 不接受任何接口修改，仅此处 seed 赋值；重跑 seed 会同步密码并保证角色锁定。
  const adminEmail = "admin@omnix.dev";
  const adminHash = await bcrypt.hash("admin123", 10);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: "管理员", role: "super_admin", password: adminHash, archived: false, archivedAt: null },
    create: { email: adminEmail, name: "管理员", role: "super_admin", password: adminHash },
  });
  console.log("✓ ensured super admin user (admin@omnix.dev / admin123)");

  // 成员页的 8 位成员落为真实可登录用户。密码统一 123456；alice@pms.com 为管理员。
  const memberHash = await bcrypt.hash("123456", 10);
  const members = [
    { email: "alice@pms.com", name: "Alice Johnson", role: "admin", avatar: 1, department: "销售部", position: "销售总监" },
    { email: "bob@pms.com", name: "Bob Smith", role: "user", avatar: 2, department: "技术部", position: "工程师" },
    { email: "carol@pms.com", name: "Carol Davis", role: "user", avatar: 3, department: "设计部", position: "设计师" },
    { email: "david@pms.com", name: "David Lee", role: "user", avatar: 4, department: "技术部", position: "工程师" },
    { email: "eve@pms.com", name: "Eve Wilson", role: "viewer", avatar: 5, department: "销售部", position: "销售助理" },
    { email: "frank@pms.com", name: "Frank Brown", role: "user", avatar: 6, department: "技术部", position: "工程师" },
    { email: "grace@pms.com", name: "Grace Kim", role: "admin", avatar: 7, department: "设计部", position: "设计主管" },
    { email: "henry@pms.com", name: "Henry Chen", role: "user", avatar: 8, department: "销售部", position: "销售经理" },
  ];
  for (const m of members) {
    const avatarUrl = `/images/profile/user-${m.avatar}.png`;
    await prisma.user.upsert({
      where: { email: m.email },
      update: {
        name: m.name, role: m.role, password: memberHash, avatarUrl,
        department: m.department, position: m.position, archived: false, archivedAt: null,
      },
      create: {
        email: m.email, name: m.name, role: m.role, password: memberHash,
        avatarUrl, department: m.department, position: m.position,
      },
    });
  }
  console.log(`✓ seeded ${members.length} members (password 123456, alice@pms.com = admin)`);

  // 系统级机器人 ominXBot：负责把「创建 / 字段修改 / 阶段变更」写入 Chatter。
  // 不可登录（password 为空），仅作系统操作记录作者身份。
  await prisma.user.upsert({
    where: { email: "bot@omnix.dev" },
    update: { name: "ominXBot", role: "admin", isSystem: true, password: null, archived: false, archivedAt: null },
    create: {
      email: "bot@omnix.dev", name: "ominXBot", role: "admin",
      isSystem: true, password: null, botCharacter: "mochi",
    },
  });
  console.log("✓ ensured system bot (ominXBot)");

  // 服务账号 accio@omnix.dev：供 Accio Work（MCP Client）经 /mcp 调用时作为操作主体。
  // 无密码不可登录。
  await prisma.user.upsert({
    where: { email: "accio@omnix.dev" },
    update: { name: "Accio AI", role: "user", isSystem: false, password: null, archived: false, archivedAt: null },
    create: { email: "accio@omnix.dev", name: "Accio AI", role: "user", isSystem: false, password: null },
  });
  console.log("✓ ensured Accio service account (accio@omnix.dev)");

  // 客户演示数据：全系统唯一写入 Customer + CustomerContact（2026-11-22 重构后）。
  // 旧 contacts 表的客户/联系人种子数据已按用户决策清空，不再 seed。
  const customerSeeds = [
    { name: "深圳恒星电子", contact: "林经理", email: "lin@hengxing.com", customerType: "跨境电商类型", source: "展会", phone: "138-0011-2233", country: "中国", stage: "潜在客户", industry: "消费电子", website: "https://hengxing.example.com" },
    { name: "宁波远洋贸易", contact: "王经理", email: "wang@yuan.cn", customerType: "传统贸易类型", source: "转介绍", phone: "139-0022-3344", country: "中国", stage: "跟进中", industry: "进出口贸易", website: "https://yuantrade.example.com" },
    { name: "东莞精工模具", contact: "陈工", email: "chen@jinggong.com", customerType: "品牌 & 代工类型", source: "独立站", phone: "137-0033-4455", country: "中国", stage: "成交", industry: "模具制造", website: "https://jinggong.example.com" },
    { name: "上海联拓科技", contact: "赵经理", email: "zhao@liantuo.com", customerType: "教育文旅类型", source: "社媒", phone: "136-0044-5566", country: "中国", stage: "潜在客户", industry: "教育科技", website: "https://liantuo.example.com" },
    { name: "广州海纳塑胶", contact: "孙主管", email: "sun@hina.com", customerType: "渠道分销 & 代理类", source: "展会", phone: "135-0055-6677", country: "中国", stage: "跟进中", industry: "塑胶制品", website: "https://haina.example.com" },
    { name: "苏州锐驰电机", contact: "李经理", email: "li@ruichi.com", customerType: "政企 & 单位采购类", source: "拜访", phone: "134-0066-7788", country: "中国", stage: "成交", industry: "工业电机", website: "https://ruichi.example.com" },
    { name: "Hangzhou Yihao", contact: "Amy", email: "amy@yihao.com", customerType: "跨境电商类型", source: "独立站", phone: "+86-571-8888", country: "中国", stage: "潜在客户", industry: "跨境电商", website: "https://yihao.example.com" },
    { name: "佛山德胜五金", contact: "周经理", email: "zhou@desheng.com", customerType: "传统商超类型", source: "1688", phone: "133-0077-8899", country: "中国", stage: "跟进中", industry: "五金工具", website: "https://desheng.example.com" },
  ];
  const alice = await prisma.user.findUnique({ where: { email: "alice@pms.com" } });
  let customerSeeded = 0;
  for (const c of customerSeeds) {
    const found = await prisma.customer.findFirst({ where: { name: c.name } });
    if (found) continue;
    await prisma.$transaction(async (tx) => {
      const created = await tx.customer.create({
        data: {
          name: c.name,
          customerNo: "TEMP",
          customerType: c.customerType,
          source: c.source,
          tags: [],
          stage: c.stage,
          industry: c.industry,
          country: c.country,
          website: c.website,
          phone: c.phone,
          email: c.email,
          ownerId: alice?.id ?? null,
          pool: "private",
          enteredPrivateAt: new Date(),
          nextRecycleAt: new Date(Date.now() + 30 * 86400000),
        },
      });
      await tx.customer.update({
        where: { id: created.id },
        data: { customerNo: `CUS-${String(created.seq).padStart(6, "0")}` },
      });
      await tx.customerContact.create({
        data: {
          customerId: created.id,
          name: c.contact,
          email: c.email,
          phone: c.phone,
          isPrimary: true,
        },
      });
    });
    customerSeeded++;
  }
  console.log(`✓ seeded ${customerSeeded} customers (${customerSeeds.length} total, idempotent)`);

  // 客户模块全局配置（回收策略），幂等
  await prisma.customerSetting.upsert({
    where: { key: "global" },
    update: {},
    create: {
      key: "global",
      scope: "global",
      recycleDays: 30,
      warningDays: 7,
      autoRecycleEnabled: true,
      protectSample: true,
      protectOrder: true,
    },
  });

  // 初始产品分类树（用户 2026-11-23 批准；后端字典数据，前端不得硬编码）。
  // 幂等且只补缺：管理员后续改名 / 移动 / 停用不会被 seed 覆盖。
  const categorySeed: { id: string; name: string; parentId: string | null; position: number }[] = [
    { id: "cat-toys", name: "玩具产品", parentId: null, position: 0 },
    { id: "cat-pets", name: "宠物产品", parentId: null, position: 1 },
    { id: "cat-injection", name: "注塑产品", parentId: null, position: 2 },
    { id: "cat-silicone", name: "硅胶产品", parentId: null, position: 3 },
    { id: "cat-other", name: "其他产品", parentId: null, position: 4 },
    { id: "cat-toys-vinyl-figure", name: "搪胶公仔", parentId: "cat-toys", position: 0 },
    { id: "cat-toys-bath", name: "浴缸玩具", parentId: "cat-toys", position: 1 },
    { id: "cat-toys-duck", name: "主题鸭", parentId: "cat-toys", position: 2 },
    { id: "cat-toys-designer", name: "设计师玩具", parentId: "cat-toys", position: 3 },
    { id: "cat-toys-interactive", name: "互动玩具", parentId: "cat-toys", position: 4 },
    { id: "cat-pets-toy", name: "宠物玩具", parentId: "cat-pets", position: 0 },
    { id: "cat-pets-sound", name: "发声玩具", parentId: "cat-pets", position: 1 },
    { id: "cat-pets-puzzle", name: "益智玩具", parentId: "cat-pets", position: 2 },
    { id: "cat-pets-accessory", name: "宠物配件", parentId: "cat-pets", position: 3 },
    { id: "cat-pets-supplies", name: "宠物用品", parentId: "cat-pets", position: 4 },
    { id: "cat-injection-structure", name: "塑料结构件", parentId: "cat-injection", position: 0 },
    { id: "cat-injection-part", name: "塑料配件", parentId: "cat-injection", position: 1 },
    { id: "cat-injection-functional", name: "功能组件", parentId: "cat-injection", position: 2 },
    { id: "cat-injection-custom", name: "定制塑料制品", parentId: "cat-injection", position: 3 },
    { id: "cat-silicone-toy", name: "硅胶玩具", parentId: "cat-silicone", position: 0 },
    { id: "cat-silicone-part", name: "硅胶配件", parentId: "cat-silicone", position: 1 },
    { id: "cat-silicone-daily", name: "硅胶日用品", parentId: "cat-silicone", position: 2 },
    { id: "cat-other-unclassified", name: "待分类", parentId: "cat-other", position: 0 },
  ];
  for (const c of categorySeed) {
    await prisma.productCategory.upsert({
      where: { id: c.id },
      update: {},
      create: { ...c, active: true },
    });
  }
  console.log(`✓ ensured ${categorySeed.length} product categories (idempotent)`);

  // 演示用产品：清掉历史 description 为空的脏数据后，仅在无产品时写入
  await prisma.product.deleteMany({ where: { description: null } });
  if ((await prisma.product.count()) === 0) {
    const products = [
      { description: "无线蓝牙耳机 Pro", price: 299, tax: 13, quantity: 100, category: "消费电子", mode: "成品" },
      { description: "智能手环 S1", price: 199, tax: 13, quantity: 200, category: "消费电子", mode: "成品" },
      { description: "便携榨汁杯", price: 89, tax: 13, quantity: 300, category: "家居", mode: "成品" },
      { description: "工业级螺丝刀套装", price: 159, tax: 13, quantity: 150, category: "五金工具", mode: "成品" },
      { description: "定制工服（夏季）", price: 49, tax: 13, quantity: 500, category: "服饰定制", mode: "定制" },
      { description: "智能温控器", price: 359, tax: 13, quantity: 80, category: "智能家居", mode: "成品" },
    ];
    await prisma.product.createMany({ data: products });
    console.log(`✓ seeded ${products.length} products`);
  } else {
    console.log("✓ products already exist, skip");
  }

  // 报价单默认模板（列表第一条），幂等：同名已存在则跳过
  const existingTpl = await prisma.quotationTemplate.findFirst({ where: { name: "默认模板" } });
  if (!existingTpl) {
    await prisma.quotationTemplate.create({
      data: { name: "默认模板", sheetSnapshot: DEFAULT_QUOTATION_SNAPSHOT as never },
    });
    console.log("✓ seeded default quotation template");
  }
}

/** 默认报价单模板（Univer 工作簿快照；版式文件由 scripts/gen-default-template.mjs 生成维护） */
const DEFAULT_QUOTATION_SNAPSHOT = JSON.parse(
  readFileSync(join(__dirname, "default-quotation-snapshot.json"), "utf-8"),
);

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
