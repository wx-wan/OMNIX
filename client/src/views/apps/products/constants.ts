import {
  Ban,
  Boxes,
  CircleCheck,
  CircleDot,
  FolderOpen,
  History,
  Images,
  Info,
  Link2,
  Ruler,
  SlidersHorizontal,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import type { PmsColumn } from "../../workspace/pms";

/** 9 个水平 Tab：在已批准的 8 Tab 基础上新增「开发信息」。 */
export const PRODUCT_TABS: { key: string; icon: LucideIcon }[] = [
  { key: "Basic info", icon: Info },
  { key: "Product images", icon: Images },
  { key: "Product specs", icon: Ruler },
  { key: "Process config", icon: SlidersHorizontal },
  { key: "Packaging info", icon: Boxes },
  { key: "Development info", icon: Wand2 },
  { key: "File documents", icon: FolderOpen },
  { key: "Linked projects", icon: Link2 },
  { key: "Version history", icon: History },
];

/* ── 字典（与后端 product-master.dto.ts 常量逐字一致） ─────────────────── */

export const CUSTOM_MODES = ["deep_custom", "light_custom", "stock"] as const;
export const PRODUCT_SOURCES = ["self", "customer", "supplier", "existing"] as const;
export const PROCESS_KEYS = [
  "vinyl", "injection", "drip_glue", "silicone",
] as const;
export const AUDIENCES = ["children", "pet", "accessory", "stationery", "home"] as const;
export const ACTIVE_STATUSES = ["draft", "enabled", "disabled"] as const;
export const ATTACHMENT_TYPES = [
  "design", "3d", "2d", "color", "process", "quality", "packaging", "other",
] as const;

/** 需求阶段固定枚举（与后端 product-master.dto.ts 一致）。 */
export const REQUIREMENT_PACKAGING_METHODS = [
  "opp_bag", "color_box", "blister", "display_box", "bulk", "other",
] as const;
export const REQUIREMENT_PACKAGING_LABELS: Record<string, string> = {
  opp_bag: "OPP bag", color_box: "Color box", blister: "Blister",
  display_box: "Display box", bulk: "Bulk", other: "Other",
};
export const REQUIREMENT_CURRENCIES = ["CNY", "USD"] as const;
export const REQUIREMENT_UNITS = ["pcs", "set", "box"] as const;
export const REQUIREMENT_UNIT_LABELS: Record<string, string> = {
  pcs: "PCS", set: "Set", box: "Box",
};

export const CUSTOM_MODE_LABELS: Record<string, string> = {
  deep_custom: "Deep customization",
  light_custom: "Light customization",
  stock: "Stock",
};
export const PRODUCT_SOURCE_LABELS: Record<string, string> = {
  self: "Self developed",
  customer: "Customer provided",
  supplier: "Supplier provided",
  existing: "Existing product",
};
export const PROCESS_LABELS: Record<string, string> = {
  vinyl: "Vinyl",
  injection: "Injection",
  drip_glue: "Drip glue",
  silicone: "Silicone",
};
export const AUDIENCE_LABELS: Record<string, string> = {
  children: "Children",
  pet: "Pet",
  accessory: "Accessory",
  stationery: "Stationery",
  home: "Home goods",
};
export const ACTIVE_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  enabled: "Enabled",
  disabled: "Disabled",
};
export const ATTACHMENT_TYPE_LABELS: Record<string, string> = {
  design: "Design file",
  "3d": "3D file",
  "2d": "2D drawing",
  color: "Color proof",
  process: "Process sheet",
  quality: "Quality standard",
  packaging: "Packaging file",
  other: "Other",
};

/** 一套语义状态色（蓝/琥珀/绿/红/灰），不新增第二套。 */
export const ACTIVE_STATUS_TONE: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  enabled: "bg-emerald-500/10 text-emerald-500",
  disabled: "bg-red-500/10 text-red-500",
};
export const ACTIVE_STATUS_ICON: Record<string, LucideIcon> = {
  draft: CircleDot,
  enabled: CircleCheck,
  disabled: Ban,
};
export const ACTIVE_STATUS_ICON_TONE: Record<string, string> = {
  draft: "text-muted-foreground",
  enabled: "text-emerald-500",
  disabled: "text-red-500",
};

export const PENDING_TONE = "bg-amber-500/10 text-amber-500";

/* ── 列表列：主图走 PmsRow 的 32px icon 槽，其余 9 列 + icon = 10 列 ──── */

export const TITLE_W = "w-48 min-w-48";
export const COLUMNS: PmsColumn[] = [
  { label: "Product", w: TITLE_W },
  { label: "Product no.", w: "w-32" },
  { label: "Category", w: "w-32" },
  { label: "Custom mode", w: "w-32" },
  { label: "Processes", w: "w-40" },
  { label: "Audience", w: "w-28" },
  { label: "Linked projects", w: "w-28" },
  { label: "Status", w: "w-28" },
  { label: "Updated", w: "w-32" },
];
export const COLUMN_MENU = COLUMNS.slice(1).map((column) => column.label);

export const GROUP_BY = ["Status", "Category", "Custom mode", "None"];
export const SORT_BY = ["Recently updated", "Name (A–Z)", "Created", "Product no."];

export const BOARD_TONES = [
  { wrap: "bg-blue-500/10", badge: "border-blue-500/40 text-blue-500", dot: "bg-blue-500" },
  { wrap: "bg-emerald-500/10", badge: "border-emerald-500/40 text-emerald-500", dot: "bg-emerald-500" },
  { wrap: "bg-red-500/10", badge: "border-red-500/40 text-red-500", dot: "bg-red-500" },
];

/** CSV 导入导出的列（与列表 10 列一致，无库存字段）。 */
export const CSV_HEADERS = [
  "name", "productNo", "categoryId", "customMode", "processes",
  "audience", "activeStatus", "referenceMoq", "referenceLeadTimeDays", "description",
] as const;
