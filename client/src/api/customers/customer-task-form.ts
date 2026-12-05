/**
 * 工作区事项「新建客户」表单适配器。
 * 表单体与客户列表新建弹窗共用 CustomerInput / toCustomerPayload；
 * 这里只负责复用或新建客户，并把客户 id 绑定到事项（tasks 模块 KV）。
 * 绑定由后端同步写入 projects.customer_id，故保存后刷新项目缓存。
 */
import { mutate as globalMutate } from "swr";
import { getFetcher, patchFetcher, postFetcher } from "@/api/global-fetcher";
import { toCustomerPayload } from "@/views/apps/customers/customer-adapter";
import type { CustomerInput } from "@/components/contacts/new-customer-types";

/** 事项关联的客户 ID（沿用 tasks 模块的 KV 存储，字段名 contactId 为历史命名）。 */
export async function getTaskCustomerId(taskId: string): Promise<string | null> {
  const res = await getFetcher(`/api/tasks/${taskId}/contact`) as { contactId: string | null };
  return res?.contactId ?? null;
}

async function setTaskCustomerId(taskId: string, customerId: string) {
  await patchFetcher(`/api/tasks/${taskId}/contact`, { contactId: customerId });
}

/**
 * 提交客户画像表单：优先更新事项已绑定的客户，其次按名称复用，最后新建。
 * 联系人随表单全量提交，与客户列表编辑弹窗口径一致。
 */
export async function submitCustomerForm(
  form: CustomerInput,
  taskId?: string,
  boundId?: string | null,
): Promise<{ id: string }> {
  const payload = toCustomerPayload(form);
  let id = boundId ?? null;
  if (!id) {
    const name = form.name.trim();
    const found = await getFetcher(`/api/customers?q=${encodeURIComponent(name)}&pageSize=20`) as {
      items: Array<{ id: string; name: string }>;
    } | undefined;
    id = (found?.items ?? []).find((row) => row.name === name)?.id ?? null;
  }

  if (id) {
    await patchFetcher(`/api/customers/${id}`, payload);
  } else {
    const created = await postFetcher("/api/customers", payload) as { id: string };
    id = created.id;
  }

  if (taskId) {
    await setTaskCustomerId(taskId, id);
    await globalMutate((key) => typeof key === "string" && key.startsWith("/api/projects"));
  }
  return { id };
}
