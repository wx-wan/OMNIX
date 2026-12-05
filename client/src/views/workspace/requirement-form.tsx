"use client";

import { useTranslation } from "react-i18next";

import FileUploadMotion from "@/components/shadcn-dashboard/file-upload/file-upload-01";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputWithAffixes } from "@/components/ui/input-group";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectProductLinkRecord } from "@/api/products/product-master";

export type UploadItem = { name?: string; url: string; uploadedAt?: string };

export const asUploadItems = (value: unknown): UploadItem[] =>
  Array.isArray(value)
    ? value
        .map((item) => {
          if (typeof item === "string") return { url: item };
          if (item && typeof item === "object" && typeof (item as { url?: unknown }).url === "string") {
            const row = item as {
              url: string;
              name?: unknown;
              filename?: unknown;
              uploadedAt?: unknown;
            };
            return {
              url: row.url,
              name: typeof row.name === "string" ? row.name
                : typeof row.filename === "string" ? row.filename : undefined,
              uploadedAt: typeof row.uploadedAt === "string" ? row.uploadedAt : undefined,
            };
          }
          return null;
        })
        .filter((item): item is UploadItem => item != null)
    : [];

export type RequirementDraft = {
  customerProductName: string;
  material: string;
  colorNo: string;
  hardness: string;
  weight: string;
  length: string;
  width: string;
  height: string;
  functionalRequirement: string;
  acceptanceCriteria: string;
  packagingNote: string;
  packagingLength: string;
  packagingWidth: string;
  packagingHeight: string;
  demandImages: string[];
  logoImages: string[];
};

const draftStr = (value: unknown) => (typeof value === "string" ? value : "");

const draftNum = (value: unknown) => {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return draftStr(value);
};

const draftImages = (value: unknown) => asUploadItems(value).map((item) => item.url);

export const requirementDraftOf = (product?: ProjectProductLinkRecord | null): RequirementDraft => {
  const req = (product?.processRequirements ?? {}) as Record<string, unknown>;
  const size = (req.size && typeof req.size === "object" ? req.size : {}) as Record<string, unknown>;
  const packagingSize = (
    req.packagingSize && typeof req.packagingSize === "object" ? req.packagingSize : {}
  ) as Record<string, unknown>;
  return {
    customerProductName: product?.customerProductName || product?.product?.name || "",
    material: draftStr(req.material),
    colorNo: draftStr(req.colorNo),
    hardness: draftStr(req.hardness),
    weight: draftStr(req.weight),
    length: draftNum(size.length),
    width: draftNum(size.width),
    height: draftNum(size.height),
    functionalRequirement: draftStr(req.functionalRequirement),
    acceptanceCriteria: draftStr(req.acceptanceCriteria),
    packagingNote: draftStr(req.packagingNote ?? product?.specs?.[0]?.payload?.packagingNote),
    packagingLength: draftNum(packagingSize.length),
    packagingWidth: draftNum(packagingSize.width),
    packagingHeight: draftNum(packagingSize.height),
    demandImages: draftImages(req.demandImages ?? product?.demandImage),
    logoImages: draftImages(req.logoImages),
  };
};

const requirementImageField = (
  label: string,
  value: string[],
  onChange: (next: string[]) => void,
  titleKey: string,
) => (
  <Field>
    <FieldLabel>{label}</FieldLabel>
    <FileUploadMotion
      compact
      multiple
      accept="image/*"
      titleKey={titleKey}
      value={value.map((url) => ({ url, filename: url }))}
      onUploaded={(files) => {
        const urls = files.map((file) => file.url).filter(Boolean);
        if (urls.length) onChange([...value, ...urls]);
      }}
      onRemove={(index) => onChange(value.filter((_, i) => i !== index))}
    />
  </Field>
);

export const draftToRequirements = (draft: RequirementDraft): Record<string, unknown> => {
  const requirements: Record<string, unknown> = {};
  const setStr = (key: string, value: string) => {
    if (value.trim()) requirements[key] = value.trim();
  };
  setStr("material", draft.material);
  setStr("colorNo", draft.colorNo);
  setStr("hardness", draft.hardness);
  setStr("weight", draft.weight);
  setStr("functionalRequirement", draft.functionalRequirement);
  setStr("acceptanceCriteria", draft.acceptanceCriteria);
  setStr("packagingNote", draft.packagingNote);
  const size: Record<string, unknown> = {};
  [["length", draft.length], ["width", draft.width], ["height", draft.height]].forEach(([key, value]) => {
    if (value.trim()) size[key] = value.trim();
  });
  if (Object.keys(size).length) requirements.size = size;
  const packagingSize: Record<string, unknown> = {};
  [
    ["length", draft.packagingLength],
    ["width", draft.packagingWidth],
    ["height", draft.packagingHeight],
  ].forEach(([key, value]) => {
    if (value.trim()) packagingSize[key] = value.trim();
  });
  if (Object.keys(packagingSize).length) requirements.packagingSize = packagingSize;
  if (draft.demandImages.length) requirements.demandImages = draft.demandImages;
  if (draft.logoImages.length) requirements.logoImages = draft.logoImages;
  return requirements;
};

/** 产品需求字段组：需求编辑器与新建项目产品弹窗共用，不含产品名称。 */
export function RequirementDraftFields({
  draft,
  onChange,
  attachments,
}: {
  draft: RequirementDraft;
  onChange: (patch: Partial<RequirementDraft>) => void;
  attachments?: ProjectProductLinkRecord["attachments"];
}) {
  const { t } = useTranslation();
  const sizeInputs = [
    ["length", t("Length")],
    ["width", t("Width")],
    ["height", t("Height")],
  ] as const;
  return (
    <>
      <Field>
        <FieldLabel>{t("Material")}</FieldLabel>
        <Input
          value={draft.material}
          onChange={(event) => onChange({ material: event.target.value })}
          placeholder={t("Material placeholder")}
        />
      </Field>
      <Field>
        <FieldLabel>{t("Color number")}</FieldLabel>
        <Input
          value={draft.colorNo}
          onChange={(event) => onChange({ colorNo: event.target.value })}
          placeholder={t("Color number placeholder")}
        />
      </Field>
      <Field>
        <FieldLabel>{t("Hardness requirement")}</FieldLabel>
        <Input
          value={draft.hardness}
          onChange={(event) => onChange({ hardness: event.target.value })}
          placeholder={t("Hardness placeholder")}
        />
      </Field>
      <Field>
        <FieldLabel>{t("Weight")}</FieldLabel>
        <InputWithAffixes
          suffix="g"
          value={draft.weight}
          onChange={(event) => onChange({ weight: event.target.value })}
          placeholder={t("Weight placeholder")}
        />
      </Field>
      <Field>
        <div className="grid grid-cols-3 gap-3">
          {sizeInputs.map(([key, label]) => (
            <div key={key} className="min-w-0 space-y-2">
              <FieldLabel>{label}</FieldLabel>
              <InputWithAffixes
                type="number"
                suffix="mm"
                placeholder={t("Millimeter placeholder")}
                value={draft[key]}
                onChange={(event) => onChange({ [key]: event.target.value } as Partial<RequirementDraft>)}
              />
            </div>
          ))}
        </div>
      </Field>
      <Field className="sm:col-span-2">
        <FieldLabel>{t("Functional requirement")}</FieldLabel>
        <Textarea
          rows={2}
          value={draft.functionalRequirement}
          onChange={(event) => onChange({ functionalRequirement: event.target.value })}
          placeholder={t("Functional requirement placeholder")}
        />
      </Field>
      <Field className="sm:col-span-2">
        <FieldLabel>{t("Acceptance criteria")}</FieldLabel>
        <Textarea
          rows={2}
          value={draft.acceptanceCriteria}
          onChange={(event) => onChange({ acceptanceCriteria: event.target.value })}
          placeholder={t("Acceptance criteria placeholder")}
        />
      </Field>
      <Field className="sm:col-span-2">
        <FieldLabel>{t("Packaging note")}</FieldLabel>
        <Textarea
          rows={2}
          value={draft.packagingNote}
          onChange={(event) => onChange({ packagingNote: event.target.value })}
          placeholder={t("Packaging note placeholder")}
        />
      </Field>
      <Field className="sm:col-span-2">
        <div className="grid grid-cols-3 gap-3">
          {(["packagingLength", "packagingWidth", "packagingHeight"] as const).map((key, index) => (
            <div key={key} className="min-w-0 space-y-2">
              <FieldLabel>{t(["Packaging length", "Packaging width", "Packaging height"][index])}</FieldLabel>
              <InputWithAffixes
                type="number"
                suffix="mm"
                placeholder={t("Millimeter placeholder")}
                value={draft[key]}
                onChange={(event) => onChange({ [key]: event.target.value } as Partial<RequirementDraft>)}
              />
            </div>
          ))}
        </div>
      </Field>
      {requirementImageField(t("Demand image"), draft.demandImages, (next) => onChange({ demandImages: next }), "Upload images")}
      {requirementImageField(t("Logo image"), draft.logoImages, (next) => onChange({ logoImages: next }), "Upload images")}
      {attachments ? (
        <Field>
          <FieldLabel>{t("Requirement files")}</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            {attachments.length ? attachments.map((file) => (
              <a key={file.id} href={file.url} target="_blank" rel="noreferrer" className="text-blue-500 hover:underline">
                {file.name}
              </a>
            )) : <span className="text-sm text-muted-foreground">—</span>}
          </div>
        </Field>
      ) : null}
    </>
  );
}

/** 产品需求编辑器：直接编辑项目产品的需求源字段，保存时回写 processRequirements。 */
export function RequirementEditor({
  product,
  draft,
  onChange,
}: {
  product?: ProjectProductLinkRecord;
  draft?: RequirementDraft;
  onChange: (patch: Partial<RequirementDraft>) => void;
}) {
  const { t } = useTranslation();
  if (!product || !draft) {
    return (
      <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
        {t("No project products")}
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-border bg-muted/40 p-4">
      <p className="text-sm font-medium">{t("Product requirement")}</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel>{t("Product name")}</FieldLabel>
          <Input
            value={draft.customerProductName}
            onChange={(event) => onChange({ customerProductName: event.target.value })}
          />
        </Field>
        <RequirementDraftFields draft={draft} onChange={onChange} attachments={product.attachments ?? []} />
      </div>
    </div>
  );
}
