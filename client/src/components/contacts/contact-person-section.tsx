"use client";

import { ContactInfoTabs } from "./contact-info-tabs";
import type { CustomerContactInput } from "./new-customer-types";

/** 联系人信息区：联系人以名片式动画 Tab 切换，字段与操作由 ContactInfoTabs 承载。 */
export function ContactPersonSection({
  contacts,
  onChange,
}: {
  contacts: CustomerContactInput[];
  onChange: (contacts: CustomerContactInput[]) => void;
}) {
  return <ContactInfoTabs contacts={contacts} onChange={onChange} />;
}

export default ContactPersonSection;
