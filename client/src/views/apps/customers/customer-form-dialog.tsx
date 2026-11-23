"use client";

import { useMemo } from "react";

import { customerOps, useCustomer, type Customer } from "@/api/customers/use-customers";
import { NewContactFormDialog } from "@/components/contacts/new-contact-form-dialog";
import { toCustomerInput, toCustomerPayload } from "./customer-adapter";

/**
 * 客户新建 / 编辑弹窗：把表单提交收敛到统一适配器，
 * 创建与编辑共用同一份请求体，主页面只需提供数据与保存后回调。
 */
export function CustomerFormDialog({
  open,
  onOpenChange,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Customer | null;
  onSaved: () => void;
}) {
  // 列表接口的联系人只有图片字段，编辑必须基于同一 SWR key 的完整详情，
  // 否则会把空值回写并覆盖联系人资料。
  const { data: detail } = useCustomer(editing?.id ?? null);
  const initial = useMemo(() => {
    const source = detail && detail.id === editing?.id ? detail : editing;
    return source ? toCustomerInput(source) : null;
  }, [editing, detail]);
  return (
    <NewContactFormDialog
      open={open}
      onOpenChange={onOpenChange}
      initial={initial}
      onSubmit={async (form) => {
        const payload = toCustomerPayload(form);
        if (editing) await customerOps.update(editing.id, payload);
        else await customerOps.create(payload);
        onSaved();
      }}
    />
  );
}
