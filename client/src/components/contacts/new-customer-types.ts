export type SocialAccountInput = { platform: string; account: string };
export type PhoneNumberInput = { areaCode: string; number: string };
export type BusinessCardFile = { id: string; url: string; thumbnailUrl: string; filename: string };

export type CustomerContactInput = {
  nickname: string;
  email: string;
  isPrimary: boolean;
  socialAccounts: SocialAccountInput[];
  phoneNumbers: PhoneNumberInput[];
  jobRank: string;
  position: string;
  birthday: string;
  gender: string;
  contactNotes: string;
  /** 名片图片的唯一权威列表；正/反面由适配器按提交时派生，不在表单里重复保存。 */
  businessCardFiles: BusinessCardFile[];
};

export type CustomerInput = {
  name: string;
  country: string;
  customerType: string;
  source: string;
  website: string;
  payerName: string;
  payerBank: string;
  payerAccount: string;
  contacts: CustomerContactInput[];
};

export const emptyContact = (isPrimary = false): CustomerContactInput => ({
  nickname: "",
  email: "",
  isPrimary,
  socialAccounts: [{ platform: "", account: "" }],
  phoneNumbers: [{ areaCode: "", number: "" }],
  jobRank: "",
  position: "",
  birthday: "",
  gender: "",
  contactNotes: "",
  businessCardFiles: [],
});

export const emptyCustomer = (): CustomerInput => ({
  name: "",
  country: "",
  customerType: "",
  source: "",
  website: "",
  payerName: "",
  payerBank: "",
  payerAccount: "",
  contacts: [emptyContact(true)],
});
