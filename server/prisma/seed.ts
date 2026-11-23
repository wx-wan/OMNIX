import { PrismaClient, Priority } from "@prisma/client";
import bcrypt from "bcryptjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const prisma = new PrismaClient();

const stages = [
  { key: "lead", title: "线索到达", accent: "bg-slate-400" },
  { key: "qualify", title: "需求确认", accent: "bg-sky-500" },
  { key: "quote", title: "报价阶段", accent: "bg-violet-500" },
  { key: "sample", title: "样品流程", accent: "bg-cyan-500" },
  { key: "order", title: "正式订单", accent: "bg-blue-500" },
  { key: "pay", title: "订单支付", accent: "bg-emerald-500" },
  { key: "produce", title: "生产阶段", accent: "bg-amber-500" },
  { key: "ship", title: "物流运输", accent: "bg-teal-500" },
  { key: "finalpay", title: "尾款支付", accent: "bg-lime-500" },
  { key: "receive", title: "客户收货", accent: "bg-pink-500" },
  { key: "aftersale", title: "售后服务", accent: "bg-rose-500" },
];

type SeedDeal = {
  stageKey: string;
  title: string;
  description?: string;
  tag?: string;
  priority?: Priority;
  amount?: number;
  assignee?: string;
  meta?: string;
};

const deals: SeedDeal[] = [
  { stageKey: "lead", title: "星辰科技", description: "官网表单留资，咨询智能硬件方案", tag: "新签", priority: Priority.medium, assignee: "林", meta: "10-28" },
  { stageKey: "lead", title: "海蓝贸易", description: "展会扫码，进口零食渠道", assignee: "陈", meta: "10-29" },
  { stageKey: "lead", title: "优品家居", description: "广告投放点击，定制家具需求", assignee: "王", meta: "10-30" },
  { stageKey: "qualify", title: "远大建筑", description: "智慧工地平台，已约产品演示", tag: "新签", priority: Priority.high, assignee: "林", meta: "11-02" },
  { stageKey: "qualify", title: "味之源", description: "餐饮 SaaS，需求梳理中", tag: "续约", assignee: "李", meta: "11-01" },
  { stageKey: "quote", title: "锦程物流", description: "TMS 系统报价，待客户确认", amount: 86000, priority: Priority.medium, assignee: "陈", meta: "11-03" },
  { stageKey: "quote", title: "蓝海医疗", description: "设备采购，报价待内部审批", amount: 240000, priority: Priority.high, assignee: "王", meta: "11-05" },
  { stageKey: "sample", title: "美尚服饰", description: "定制工服样品寄送中", amount: 12000, assignee: "林", meta: "11-04" },
  { stageKey: "sample", title: "恒达五金", description: "样品已签收，待反馈", amount: 8500, assignee: "陈", meta: "10-31" },
  { stageKey: "order", title: "天工制造", description: "PO 已下，合同签署中", amount: 156000, priority: Priority.medium, assignee: "王", meta: "11-06" },
  { stageKey: "order", title: "云图传媒", description: "年度框架订单", amount: 320000, assignee: "李", meta: "11-07" },
  { stageKey: "pay", title: "盛世地产", description: "首付款已收", amount: 60000, assignee: "陈", meta: "11-08" },
  { stageKey: "produce", title: "宏图电子", description: "设备生产中，预计 11-20 完工", amount: 210000, priority: Priority.high, assignee: "王", meta: "11-20" },
  { stageKey: "produce", title: "佳和食品", description: "包材生产中", amount: 45000, assignee: "林", meta: "11-12" },
  { stageKey: "ship", title: "德信机械", description: "已发货，在途运输", amount: 98000, assignee: "陈", meta: "11-09" },
  { stageKey: "ship", title: "晨光文具", description: "国内快递，预计 2 天达", amount: 23000, assignee: "李", meta: "11-10" },
  { stageKey: "finalpay", title: "金辉建材", description: "尾款待付", amount: 40000, priority: Priority.medium, assignee: "王", meta: "11-15" },
  { stageKey: "receive", title: "瑞丰农业", description: "已签收，验收中", amount: 67000, assignee: "陈", meta: "11-11" },
  { stageKey: "aftersale", title: "百盛零售", description: "季度巡检 + 续费提醒", assignee: "李", meta: "11-30" },
  { stageKey: "aftersale", title: "同创科技", description: "培训交付完成", assignee: "王", meta: "11-13" },
];

async function main() {
  for (let i = 0; i < stages.length; i++) {
    const s = stages[i];
    await prisma.stage.upsert({
      where: { key: s.key },
      update: { title: s.title, accent: s.accent, position: i },
      create: { key: s.key, title: s.title, accent: s.accent, position: i },
    });
  }
  console.log(`✓ seeded ${stages.length} stages`);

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
      protectDeal: true,
      protectSample: true,
      protectOrder: true,
    },
  });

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

  const existing = await prisma.deal.count();
  const byKey = await prisma.stage.findMany();
  const keyToId = Object.fromEntries(byKey.map((s) => [s.key, s.id]));
  if (existing === 0) {
    let pos = 0;
    let lastStage = "";
    for (const d of deals) {
      if (d.stageKey !== lastStage) {
        pos = 0;
        lastStage = d.stageKey;
      }
      await prisma.deal.create({
        data: {
          title: d.title,
          description: d.description,
          tag: d.tag,
          priority: d.priority ?? Priority.medium,
          amount: d.amount,
          assignee: d.assignee,
          meta: d.meta,
          stageId: keyToId[d.stageKey],
          position: pos++,
        },
      });
    }
    console.log(`✓ seeded ${deals.length} deals`);
  } else {
    console.log("✓ deals already exist, skip");
  }

  // 阶段停留日志回填：仅为「还没有任何阶段日志」的商机（种子演示商机）重建停留路径。
  // 已存在日志的商机（用户新建的）保留其真实停留时间，避免被随机时长覆盖。
  const dealsForLog = await prisma.deal.findMany({
    where: { stageLogs: { none: {} } },
    select: { id: true, stageId: true },
  });
  const stageList = [...byKey].sort((a, b) => a.position - b.position);
  const stageIndex = Object.fromEntries(stageList.map((s, i) => [s.id, i]));
  for (const d of dealsForLog) {
    const k = stageIndex[d.stageId] ?? 0;
    // 先清空旧日志，再按 阶段0..k 顺序写入（前序阶段闭合、当前阶段进行中）
    await prisma.dealStageLog.deleteMany({ where: { dealId: d.id } });
    let cursor = Date.now();
    for (let j = 0; j <= k; j++) {
      const span = (Math.floor(Math.random() * 10) + 1) * 86400000;
      const st = stageList[j];
      await prisma.dealStageLog.create({
        data: {
          dealId: d.id,
          stageId: st.id,
          stageKey: st.key,
          stageTitle: st.title,
          enteredAt: new Date(cursor - span),
          leftAt: j < k ? new Date(cursor) : null,
        },
      });
      cursor -= span;
    }
  }
  console.log(`✓ seeded stage logs for ${dealsForLog.length} deals`);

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
