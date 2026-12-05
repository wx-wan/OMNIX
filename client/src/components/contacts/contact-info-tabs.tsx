"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import { ChevronDown, ChevronUp, Eye, ImageIcon, Minus, Plus, Trash2 } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, type Tab } from "@/components/shadcn-dashboard/tabs/tabs-01";
import { AvatarBusinessCardUpload } from "./avatar-business-card-upload";
import { uniqueBusinessCardFiles } from "./business-card-files";
import { JobRankSelect } from "./job-rank-select";
import type { CustomerContactInput } from "./new-customer-types";

const SOCIALS = ["微信", "WhatsApp", "LinkedIn", "Facebook", "Twitter", "其他"];
const AREA_CODES = ["+86", "+1", "+44", "+81"];

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="mb-2 block text-sm font-medium text-foreground">{children}</label>;
}

function OptionSelect({
  placeholder,
  options,
  value,
  onChange,
}: {
  placeholder: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={(next) => next && onChange(next)}>
      <SelectTrigger className="w-full">
        <SelectValue>{value || placeholder}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type ContactFile = CustomerContactInput["businessCardFiles"][number];

function contactImage(contact: CustomerContactInput) {
  const file = contactImages(contact)[0];
  return file?.thumbnailUrl || file?.url;
}

function contactImages(contact: CustomerContactInput): ContactFile[] {
  return uniqueBusinessCardFiles<ContactFile>(contact.businessCardFiles);
}

function ReadonlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1.5 flex min-h-9 items-center rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium break-words text-foreground">
        {value || "-"}
      </div>
    </div>
  );
}

function formatPairs(
  rows: Array<{ platform: string; account: string }> | Array<{ areaCode: string; number: string }> | undefined,
  t: (key: string) => string,
) {
  const values = (rows ?? [])
    .map((row) => {
      if ("platform" in row) return [row.platform, row.account].filter(Boolean).join(" ");
      return [row.areaCode, row.number].filter(Boolean).join(" ");
    })
    .filter(Boolean);
  return values.length ? values.join("、") : t("Unassigned");
}

function genderLabel(value: string, t: (key: string) => string) {
  if (value === "male" || value === "男") return t("Male");
  if (value === "female" || value === "女") return t("Female");
  return t("Unset");
}

function ContactReadonlyCard({ contact, index, primary }: { contact: CustomerContactInput; index: number; primary: boolean }) {
  const { t } = useTranslation();
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const name = contact.nickname || t("Contact {{n}}", { n: index + 1 });
  const images = contactImages(contact);

  return (
    <div className="overflow-hidden rounded-xl bg-muted/50">
      <div className="grid gap-5 p-5 @[520px]:grid-cols-[168px_minmax(0,1fr)] @[520px]:gap-7">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="min-w-0 break-words text-base font-semibold leading-snug text-foreground">{name}</h4>
            {primary ? <Badge variant="secondary">{t("Main contact")}</Badge> : null}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {[contact.position, contact.jobRank].filter(Boolean).join(" · ") || t("Contact details")}
          </p>
          <div className="mt-3 min-w-0">
            <p className="text-xs font-medium text-muted-foreground">{t("Contact notes")}</p>
            <p className="mt-1 break-words text-sm font-medium text-foreground">
              {contact.contactNotes || "-"}
            </p>
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium text-muted-foreground">{t("Avatar")}</p>
            {images.length ? (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {images.slice(0, 4).map((file, i) => (
                  <button
                    key={file.url}
                    type="button"
                    aria-label={t("View")}
                    title={t("View")}
                    onClick={() => setPreviewIndex(i)}
                    className="group relative aspect-square overflow-hidden rounded-lg border bg-background"
                  >
                    <img
                      src={file.thumbnailUrl || file.url}
                      alt={file.filename || t("Avatar")}
                      className="size-full object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-foreground/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      <Eye className="size-5" />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-2 flex aspect-[2/1] flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-muted-foreground">
                <ImageIcon className="size-5" />
                <span className="text-xs">{t("No images")}</span>
              </div>
            )}
            {images.length > 4 ? (
              <p className="mt-2 text-xs text-muted-foreground">+{images.length - 4}</p>
            ) : null}
          </div>
        </div>

        <div className="min-w-0">
          <h5 className="text-sm font-semibold text-foreground">{t("Contact information")}</h5>
          <div className="mt-3 grid gap-3 @[520px]:grid-cols-2">
            <ReadonlyField label={t("Nickname")} value={contact.nickname || name} />
            <ReadonlyField label={t("Email")} value={contact.email} />
            <ReadonlyField label={t("Job rank")} value={contact.jobRank} />
            <ReadonlyField label={t("Position")} value={contact.position} />
            <ReadonlyField
              label={t("Birthday")}
              value={contact.birthday ? new Date(contact.birthday).toLocaleDateString() : ""}
            />
            <ReadonlyField label={t("Gender")} value={genderLabel(contact.gender, t)} />
            <ReadonlyField label={t("Social platform")} value={formatPairs(contact.socialAccounts, t)} />
            <ReadonlyField label={t("Mobile")} value={formatPairs(contact.phoneNumbers, t)} />
          </div>
        </div>
      </div>

      <Lightbox
        open={previewIndex !== null}
        close={() => setPreviewIndex(null)}
        index={previewIndex ?? 0}
        slides={images.map((file) => ({ src: file.url, alt: file.filename }))}
        plugins={[Zoom]}
        zoom={{ maxZoomPixelRatio: 4 }}
        controller={{ closeOnBackdropClick: true }}
      />
    </div>
  );
}

function ContactPersonCard({
  contact,
  index,
  primary,
  canRemove,
  canMoveDown,
  expanded,
  onExpandedChange,
  onChange,
  onSetPrimary,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  contact: CustomerContactInput;
  index: number;
  primary: boolean;
  canRemove: boolean;
  canMoveDown: boolean;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onChange: (patch: Partial<CustomerContactInput>) => void;
  onSetPrimary: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();

  const setSocial = (i: number, key: "platform" | "account", value: string) =>
    onChange({
      socialAccounts: contact.socialAccounts.map((item, at) => (at === i ? { ...item, [key]: value } : item)),
    });
  const setPhone = (i: number, key: "areaCode" | "number", value: string) =>
    onChange({
      phoneNumbers: contact.phoneNumbers.map((item, at) => (at === i ? { ...item, [key]: value } : item)),
    });
  return (
    <div className="rounded-xl bg-muted/50 p-5">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-foreground">{t("Contact {{n}}", { n: index + 1 })}</h3>
          {primary ? (
            <Badge
              className="border-transparent"
              style={{ backgroundColor: "color-mix(in oklab, var(--primary) 12%, transparent)", color: "var(--primary)" }}
            >
              {t("Main contact")}
            </Badge>
          ) : null}
        </div>
        {primary ? (
          <p className="text-xs text-muted-foreground">{t("Main contact pinned")}</p>
        ) : (
          <div className="flex items-center gap-1 text-muted-foreground">
            <Button type="button" variant="outline" size="icon-xs" title={t("Set as main contact")} onClick={onSetPrimary} disabled={primary}>
              <span className="text-xs font-semibold">{t("Main contact short")}</span>
            </Button>
            <Button type="button" variant="ghost" size="icon-xs" title={t("Move up")} onClick={onMoveUp} disabled={index === 0}>
              <ChevronUp />
            </Button>
            <Button type="button" variant="ghost" size="icon-xs" title={t("Move down")} onClick={onMoveDown} disabled={!canMoveDown}>
              <ChevronDown />
            </Button>
            {canRemove ? (
              <Button type="button" variant="ghost" size="icon-xs" title={t("Remove")} onClick={onRemove}>
                <Trash2 />
              </Button>
            ) : null}
          </div>
        )}
      </div>

      <div className="space-y-5">
        <div>
          <FieldLabel>{t("Nickname")}</FieldLabel>
          <Input value={contact.nickname} onChange={(e) => onChange({ nickname: e.target.value })} placeholder={t("Please enter")} />
        </div>
        <div>
          <FieldLabel>{t("Contact notes")}</FieldLabel>
          <Textarea placeholder={t("Please enter")} value={contact.contactNotes} onChange={(e) => onChange({ contactNotes: e.target.value })} />
        </div>
        <div>
          <FieldLabel>{t("Email")}</FieldLabel>
          <Input
            type="email"
            value={contact.email}
            onChange={(e) => onChange({ email: e.target.value })}
            placeholder={t("Email placeholder")}
          />
        </div>

        <div className="space-y-3">
          <FieldLabel>{t("Social platform")}</FieldLabel>
          {contact.socialAccounts.map((item, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto_auto] items-center gap-2">
              <OptionSelect
                placeholder={t("Social platform")}
                options={SOCIALS}
                value={item.platform}
                onChange={(value) => setSocial(i, "platform", value)}
              />
              <Input
                placeholder={t("Social account")}
                value={item.account}
                onChange={(e) => setSocial(i, "account", e.target.value)}
              />
              {contact.socialAccounts.length > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  className="rounded-full"
                  style={{ borderRadius: 9999 }}
                  aria-label={t("Remove")}
                  onClick={() => onChange({ socialAccounts: contact.socialAccounts.filter((_, at) => at !== i) })}
                >
                  <Minus />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="icon-xs"
                className="rounded-full"
                style={{ borderRadius: 9999 }}
                aria-label={t("Add")}
                onClick={() => onChange({ socialAccounts: [...contact.socialAccounts, { platform: "", account: "" }] })}
              >
                <Plus />
              </Button>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <FieldLabel>{t("Mobile")}</FieldLabel>
          {contact.phoneNumbers.map((item, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto_auto] items-center gap-2">
              <OptionSelect
                placeholder={t("Phone area code")}
                options={AREA_CODES}
                value={item.areaCode}
                onChange={(value) => setPhone(i, "areaCode", value)}
              />
              <Input
                placeholder={t("Phone Number")}
                value={item.number}
                onChange={(e) => setPhone(i, "number", e.target.value)}
              />
              {contact.phoneNumbers.length > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  className="rounded-full"
                  style={{ borderRadius: 9999 }}
                  aria-label={t("Remove")}
                  onClick={() => onChange({ phoneNumbers: contact.phoneNumbers.filter((_, at) => at !== i) })}
                >
                  <Minus />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="icon-xs"
                className="rounded-full"
                style={{ borderRadius: 9999 }}
                aria-label={t("Add")}
                onClick={() => onChange({ phoneNumbers: [...contact.phoneNumbers, { areaCode: "", number: "" }] })}
              >
                <Plus />
              </Button>
            </div>
          ))}
        </div>

        {expanded ? (
          <div className="space-y-5 border-t border-border pt-5">
            <div className="grid grid-cols-2 gap-5">
              <div>
                <FieldLabel>{t("Job rank")}</FieldLabel>
                <JobRankSelect value={contact.jobRank} onChange={(value) => onChange({ jobRank: value })} />
              </div>
              <div>
                <FieldLabel>{t("Position")}</FieldLabel>
                <Input placeholder={t("Please enter")} value={contact.position} onChange={(e) => onChange({ position: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-5">
              <div>
                <FieldLabel>{t("Birthday")}</FieldLabel>
                <DatePicker
                  value={contact.birthday || undefined}
                  onChange={(value) => onChange({ birthday: value ?? "" })}
                  placeholder={t("Please select")}
                  className="h-9 bg-transparent px-2.5 py-1 shadow-xs hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </div>
              <div>
                <FieldLabel>{t("Gender")}</FieldLabel>
                <RadioGroup
                  value={contact.gender || "unset"}
                  onValueChange={(value) => onChange({ gender: value === "unset" ? "" : value })}
                  className="grid grid-flow-col justify-start gap-6"
                  style={{ display: "grid", gridAutoFlow: "column", justifyContent: "start" }}
                >
                  {[
                    { value: "unset", label: t("Unset") },
                    { value: "male", label: t("Male") },
                    { value: "female", label: t("Female") },
                  ].map((option) => (
                    <div key={option.value} className="flex items-center gap-2">
                      <RadioGroupItem id={`gender-${index}-${option.value}`} value={option.value} />
                      <label htmlFor={`gender-${index}-${option.value}`} className="text-sm text-foreground">
                        {option.label}
                      </label>
                    </div>
                  ))}
                </RadioGroup>
              </div>
            </div>
            <div>
              <FieldLabel>{t("Avatar")}</FieldLabel>
              <AvatarBusinessCardUpload
                value={contact.businessCardFiles}
                onChange={(files) => onChange({ businessCardFiles: files })}
              />
            </div>
            <button
              type="button"
              className="mx-auto flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              onClick={() => onExpandedChange(false)}
            >
              {t("Collapse")} <ChevronUp className="size-4" />
            </button>
          </div>
        ) : null}
      </div>

      {!expanded ? (
        <button
          type="button"
          className="mx-auto mt-5 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          onClick={() => onExpandedChange(true)}
        >
          {t("Expand all")} ({t("Optional")}) <ChevronDown className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

export function ContactInfoTabs({
  contacts,
  onChange,
  mode = "edit",
}: {
  contacts: CustomerContactInput[];
  onChange?: (contacts: CustomerContactInput[]) => void;
  /** readonly=客户详情只读展示，隐藏所有编辑操作。 */
  mode?: "edit" | "readonly";
}) {
  const { t } = useTranslation();
  const [activeIdx, setActiveIdx] = useState(0);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const previousLength = useRef(contacts.length);

  useEffect(() => {
    if (contacts.length > previousLength.current) {
      setActiveIdx(contacts.length - 1);
    } else {
      setActiveIdx((current) => Math.max(0, Math.min(current, contacts.length - 1)));
    }
    previousLength.current = contacts.length;
  }, [contacts.length]);

  const patch = (index: number, value: Partial<CustomerContactInput>) => {
    if (!onChange) return;
    onChange(contacts.map((item, at) => (at === index ? { ...item, ...value } : item)));
  };

  const move = (from: number, to: number) => {
    if (!onChange || to < 0 || to >= contacts.length) return;
    const next = [...contacts];
    [next[from], next[to]] = [next[to], next[from]];
    setActiveIdx(to);
    onChange(next.map((item, at) => ({ ...item, isPrimary: at === 0 })));
  };

  const remove = (index: number) => {
    if (!onChange) return;
    const next = contacts.filter((_, at) => at !== index);
    setActiveIdx((current) =>
      index < current ? current - 1 : index === current ? Math.min(current, next.length - 1) : current,
    );
    onChange(next.map((item, at) => ({ ...item, isPrimary: at === 0 })));
  };

  const tabItems: Tab[] = contacts.map((contact, index) => {
    const contactTitle = contact.nickname || t("Contact {{n}}", { n: index + 1 });
    const src = contactImage(contact);
    const label = (
      <span className="flex min-w-0 items-center gap-2.5 text-start text-foreground">
        <Avatar className="size-9">
          {src ? <AvatarImage src={src} alt="" /> : null}
          <AvatarFallback>{contactTitle.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-1.5 truncate text-xs font-semibold text-foreground">
            {contactTitle}
            {index === 0 ? <Badge className="border-transparent bg-primary/12 text-primary">{t("Main contact")}</Badge> : null}
          </span>
          <span className="truncate text-[11px] text-muted-foreground">
            {contact.contactNotes || [contact.position, contact.jobRank].filter(Boolean).join(" · ") || contact.email || "-"}
          </span>
        </span>
      </span>
    );
    return {
      title: contactTitle,
      value: String(index),
      label,
      content: mode === "readonly" ? (
        <ContactReadonlyCard contact={contact} index={index} primary={index === 0} />
      ) : (
        <ContactPersonCard
          contact={contact}
          index={index}
          primary={index === 0}
          canRemove={contacts.length > 1}
          canMoveDown={index < contacts.length - 1}
          expanded={expanded[index] === true}
          onExpandedChange={(next) => setExpanded((prev) => ({ ...prev, [index]: next }))}
          onChange={(value) => patch(index, value)}
          onSetPrimary={() => move(index, 0)}
          onMoveUp={() => move(index, index - 1)}
          onMoveDown={() => move(index, index + 1)}
          onRemove={() => remove(index)}
        />
      ),
    };
  });

  return (
    <Tabs
      tabs={tabItems}
      mode="panel"
      activeIndex={activeIdx}
      onActiveIndexChange={setActiveIdx}
      containerClassName="gap-2 pb-1"
      tabClassName="h-auto min-w-52 justify-start rounded-xl border bg-card px-3 py-2.5 shadow-xs"
      activeTabClassName="rounded-xl bg-primary/10"
      activeLabelClassName="text-foreground"
    />
  );
}

export default ContactInfoTabs;
