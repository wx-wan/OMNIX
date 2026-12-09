/**
 * 客户模块统一数据适配器。
 *
 * 后端 `/api/customers` 列表只回传联系人的图片字段（preview），详情才回传完整
 * 联系人；表单侧使用 CustomerInput。这里集中处理两个方向的转换与名片口径，
 * 列表页、详情页、编辑弹窗不再各自内联一套映射。
 */
import type { Customer, CustomerContact } from "@/api/customers/use-customers";
import type { BusinessCardFile } from "@/components/contacts/contact-business-card";
import { uniqueBusinessCardFiles } from "@/components/contacts/business-card-files";
import type { CustomerContactInput, CustomerInput } from "@/components/contacts/new-customer-types";

type CardHolder = {
  businessCardFiles?: ReadonlyArray<BusinessCardFile | null> | null;
  businessCardFront?: BusinessCardFile | null;
  businessCardBack?: BusinessCardFile | null;
};

/** 名片文件的权威顺序：上传列表 → 正面 → 背面，按 url 去重。 */
function cardFiles(contact: CardHolder): BusinessCardFile[] {
  return uniqueBusinessCardFiles<BusinessCardFile>([
    ...(contact.businessCardFiles ?? []),
    contact.businessCardFront,
    contact.businessCardBack,
  ]);
}

/** 客户头像：logo → 联系人头像 → 第一张名片图。 */
export function customerImage(customer: Customer): string | undefined {
  const contacts = customer.contacts ?? [];
  const avatar = contacts.find((contact) => contact.avatarUrl)?.avatarUrl;
  const files = contacts.flatMap((contact) => cardFiles(contact));
  return customer.logoUrl || avatar || files[0]?.thumbnailUrl || files[0]?.url || undefined;
}

/** 官网补全协议；空值由调用方决定是否渲染链接。 */
export function customerWebsiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

/** 详情头部日期：无效值统一回落为短横线。 */
export function customerDate(value?: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString();
}

/** ISO 日期 → <input type="date"> 的 YYYY-MM-DD；无效值返回空串。 */
function dateInput(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function toContactInput(contact: CustomerContact, index: number): CustomerContactInput {
  const files = cardFiles(contact);
  return {
    nickname: contact.nickname ?? contact.name ?? "",
    email: contact.email ?? "",
    isPrimary: contact.isPrimary ?? index === 0,
    socialAccounts: contact.socialAccounts?.length ? contact.socialAccounts : [{ platform: "", account: "" }],
    phoneNumbers: contact.phoneNumbers?.length
      ? contact.phoneNumbers
      : [{ areaCode: "", number: contact.mobile || contact.phone || "" }],
    jobRank: contact.jobRank ?? "",
    position: contact.position ?? "",
    birthday: dateInput(contact.birthday),
    gender: contact.gender ?? "",
    contactNotes: contact.contactNotes ?? "",
    businessCardFiles: files,
  };
}

/** API 客户 → 表单 / 只读联系人组件共用输入。 */
export function toCustomerInput(customer: Customer): CustomerInput {
  return {
    name: customer.name,
    country: customer.country ?? "",
    customerType: customer.customerType ?? "",
    source: customer.source ?? "",
    website: customer.website ?? "",
    payerName: customer.payerName ?? "",
    payerBank: customer.payerBank ?? "",
    payerAccount: customer.payerAccount ?? "",
    contacts: (customer.contacts ?? []).map(toContactInput),
  };
}

function toContactPayload(contact: CustomerContactInput): Record<string, unknown> {
  const files = uniqueBusinessCardFiles(contact.businessCardFiles);
  const phone = contact.phoneNumbers.find((item) => item.number)?.number || undefined;
  return {
    name: contact.nickname || contact.email || undefined,
    nickname: contact.nickname || undefined,
    email: contact.email || undefined,
    isPrimary: contact.isPrimary,
    birthday: contact.birthday || undefined,
    socialAccounts: contact.socialAccounts.filter((item) => item.platform || item.account),
    phoneNumbers: contact.phoneNumbers.filter((item) => item.areaCode || item.number),
    phone,
    mobile: phone,
    jobRank: contact.jobRank || undefined,
    position: contact.position || undefined,
    gender: contact.gender || undefined,
    contactNotes: contact.contactNotes || undefined,
    businessCardFiles: files,
    businessCardFront: files[0] ?? undefined,
    businessCardBack: files[1] ?? undefined,
  };
}

/**
 * 表单 → 创建 / 编辑共用的请求体。
 * 联系人未填昵称 / 邮箱时省略 `name`，由后端 normalizeContact 统一兜底，
 * 避免前端为创建与编辑各写一份中文默认名。
 */
export function toCustomerPayload(form: CustomerInput): Record<string, unknown> {
  return {
    name: form.name,
    customerType: form.customerType || undefined,
    source: form.source || undefined,
    country: form.country || undefined,
    website: form.website || undefined,
    payerName: form.payerName || null,
    payerBank: form.payerBank || null,
    payerAccount: form.payerAccount || null,
    contacts: form.contacts.map(toContactPayload),
  };
}
