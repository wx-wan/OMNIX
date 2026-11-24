"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { useUsers } from "@/api/auth/use-users";
import {
  addProductAttachment,
  bulkAddImages,
  createProductMaster,
  createSpecVersion,
  revalidateProductMaster,
  updateProductMaster,
  upsertPackage,
  upsertProcessConfigs,
  useCategoryOptions,
  useCategoryTree,
  type CategoryNode,
  type ProductMasterDetail,
} from "@/api/products/product-master";
import {
  ACTIVE_STATUSES,
  ACTIVE_STATUS_LABELS,
  ATTACHMENT_TYPES,
  ATTACHMENT_TYPE_LABELS,
  AUDIENCES,
  AUDIENCE_LABELS,
  CUSTOM_MODES,
  CUSTOM_MODE_LABELS,
  PROCESS_KEYS,
  PROCESS_LABELS,
  PRODUCT_SOURCES,
  PRODUCT_SOURCE_LABELS,
} from "./constants";
import { Section } from "./components/shared";
import { ProductUploader, type UploadedFile } from "./components/uploader";

type FormState = {
  name: string;
  nameEn: string;
  modelNo: string;
  categoryId: string;
  description: string;
  customMode: string;
  productSource: string;
  audience: string;
  activeStatus: string;
  tags: string;
  referenceMoq: string;
  referenceLeadTimeDays: string;
  ownerId: string;
  specPayload: string;
  packagingMethod: string;
  cartonLength: string;
  cartonWidth: string;
  cartonHeight: string;
};

const EMPTY: FormState = {
  name: "", nameEn: "", modelNo: "", categoryId: "", description: "",
  customMode: "", productSource: "", audience: "", activeStatus: "draft",
  tags: "", referenceMoq: "", referenceLeadTimeDays: "", ownerId: "",
  specPayload: "{}", packagingMethod: "", cartonLength: "", cartonWidth: "",
  cartonHeight: "",
};

const numberOrUndefined = (value: string) => {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

type SpecTemplateField = {
  key: string;
  label: string;
  type?: string;
  unit?: string;
  options?: string[];
  required?: boolean;
};

const findCategoryNode = (nodes: CategoryNode[], id: string): CategoryNode | null => {
  for (const node of nodes) {
    if (node.id === id) return node;
    const child = findCategoryNode(node.children ?? [], id);
    if (child) return child;
  }
  return null;
};

const templateOf = (node: CategoryNode | null): SpecTemplateField[] =>
  Array.isArray(node?.specTemplate) ? (node.specTemplate as SpecTemplateField[]) : [];

export type ProductFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 传入即编辑模式；不传为新建。 */
  product?: ProductMasterDetail | null;
  onCreated?: (id: string) => void;
  onChanged?: () => void | Promise<void>;
};

/** 产品新建 / 编辑统一使用居中大弹窗，不使用侧边 Sheet（全系统规范见 DESIGN.md）。 */
export default function ProductFormDialog({
  open,
  onOpenChange,
  product,
  onCreated,
  onChanged,
}: ProductFormDialogProps) {
  const { t } = useTranslation();
  const editing = Boolean(product);
  const { data: categories } = useCategoryOptions();
  const { data: categoryTree } = useCategoryTree();
  const { users } = useUsers();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [specFields, setSpecFields] = useState<Record<string, string>>({});
  const [processes, setProcesses] = useState<string[]>([]);
  const [processConfigs, setProcessConfigs] = useState<Record<string, string>>({});
  const [images, setImages] = useState<UploadedFile[]>([]);
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [fileType, setFileType] = useState<string>("design");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      product
        ? {
            name: product.name ?? "",
            nameEn: product.nameEn ?? "",
            modelNo: product.modelNo ?? "",
            categoryId: product.categoryId ?? "",
            description: product.description ?? "",
            customMode: product.customMode ?? "",
            productSource: product.productSource ?? "",
            audience: product.audience ?? "",
            activeStatus: product.activeStatus,
            tags: (product.tags ?? []).join(", "),
            referenceMoq:
              product.referenceMoq == null ? "" : String(product.referenceMoq),
            referenceLeadTimeDays:
              product.referenceLeadTimeDays == null
                ? ""
                : String(product.referenceLeadTimeDays),
            ownerId: product.ownerId ?? "",
            specPayload: JSON.stringify(product.currentSpecVersion?.payload ?? {}, null, 2),
            packagingMethod: product.package?.packagingMethod ?? "",
            cartonLength:
              product.package?.cartonLength == null
                ? ""
                : String(product.package.cartonLength),
            cartonWidth:
              product.package?.cartonWidth == null ? "" : String(product.package.cartonWidth),
            cartonHeight:
              product.package?.cartonHeight == null ? "" : String(product.package.cartonHeight),
          }
        : EMPTY,
    );
    setProcesses(product?.processes ?? []);
    setSpecFields(
      product?.currentSpecVersion?.payload
        ? Object.fromEntries(
            Object.entries(product.currentSpecVersion.payload).map(([key, value]) => [
              key,
              value == null ? "" : String(value),
            ]),
          )
        : {},
    );
    setProcessConfigs({});
    setImages([]);
    setFiles([]);
    // 仅在打开或切换编辑对象时初始化，避免后台刷新详情时清空正在编辑的表单。
  }, [open, product?.id]);

  const set = (key: keyof FormState, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const toggleProcess = (key: string) =>
    setProcesses((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );

  const specTemplate = templateOf(
    form.categoryId && categoryTree
      ? findCategoryNode(categoryTree, form.categoryId)
      : null,
  );

  const setSpecField = (key: string, value: string) =>
    setSpecFields((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    if (!form.name.trim() || !form.categoryId) {
      toast.error(t("Product name and category are required"));
      return;
    }
    if (!editing && specTemplate.some((field) => field.required && !specFields[field.key]?.trim())) {
      toast.error(t("Please complete required spec fields"));
      return;
    }
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        categoryId: form.categoryId,
        nameEn: form.nameEn || undefined,
        modelNo: form.modelNo || undefined,
        description: form.description || undefined,
        customMode: form.customMode || undefined,
        productSource: form.productSource || undefined,
        audience: form.audience || undefined,
        activeStatus: form.activeStatus,
        processes,
        tags: form.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        referenceMoq: numberOrUndefined(form.referenceMoq),
        referenceLeadTimeDays: numberOrUndefined(form.referenceLeadTimeDays),
        ownerId: form.ownerId || undefined,
      };

      if (editing && product) {
        await updateProductMaster(product.id, payload);
      } else {
        const created = await createProductMaster(payload);
        const id = created.id;
        let spec: Record<string, unknown> = {};
        try {
          spec = JSON.parse(form.specPayload || "{}") as Record<string, unknown>;
        } catch {
          toast.error(t("Invalid JSON"));
          setSubmitting(false);
          return;
        }
        specTemplate.forEach((field) => {
          const value = specFields[field.key];
          if (value?.trim()) spec[field.key] = value.trim();
        });
        if (Object.keys(spec).length) {
          await createSpecVersion(id, { payload: spec, setCurrent: true });
        }
        const configItems = processes
          .map((key) => {
            try {
              return {
                processKey: key,
                config: JSON.parse(processConfigs[key] || "{}") as Record<string, unknown>,
              };
            } catch {
              return null;
            }
          })
          .filter((item): item is { processKey: string; config: Record<string, unknown> } =>
            Boolean(item),
          );
        if (configItems.length) {
          await upsertProcessConfigs(id, { items: configItems });
        }
        const cartonLength = numberOrUndefined(form.cartonLength);
        const cartonWidth = numberOrUndefined(form.cartonWidth);
        const cartonHeight = numberOrUndefined(form.cartonHeight);
        if (form.packagingMethod || cartonLength || cartonWidth || cartonHeight) {
          await upsertPackage(id, {
            packagingMethod: form.packagingMethod || null,
            cartonLength: cartonLength ?? null,
            cartonWidth: cartonWidth ?? null,
            cartonHeight: cartonHeight ?? null,
          });
        }
        if (images.length) {
          await bulkAddImages(
            id,
            images.map((file, index) => ({
              url: file.url,
              fileName: file.filename ?? file.name,
              isPrimary: index === 0,
            })),
          );
        }
        for (const file of files) {
          await addProductAttachment(id, {
            fileType,
            name: file.filename ?? file.name ?? file.url,
            url: file.url,
          });
        }
        await revalidateProductMaster();
        onCreated?.(id);
      }
      await revalidateProductMaster();
      await onChanged?.();
      toast.success(t("Saved successfully"));
      onOpenChange(false);
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const enumSelect = (
    key: keyof FormState,
    options: readonly string[],
    labels: Record<string, string>,
    noneLabel: string,
  ) => (
    <Select
      value={form[key] || "none"}
      onValueChange={(next) => next && set(key, next === "none" ? "" : next)}
    >
      <SelectTrigger className="w-full">
        <SelectValue>
          {(selected) =>
            selected && selected !== "none" ? t(labels[selected as string] ?? noneLabel) : noneLabel
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">{noneLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {t(labels[option])}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex! h-[min(88dvh,860px)]! w-[min(1180px,calc(100vw-2rem))]! max-w-none! flex-col gap-0 overflow-hidden p-0 sm:max-w-none!">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle className="font-heading">
            {editing ? t("Edit product") : t("New product")}
          </DialogTitle>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="mx-auto max-w-5xl">
          <Section title={t("Basic info")}>
            <div className="grid gap-3 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="pm-name">{t("Product name")}</FieldLabel>
                <Input
                  id="pm-name"
                  value={form.name}
                  onChange={(event) => set("name", event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="pm-name-en">{t("English name")}</FieldLabel>
                <Input
                  id="pm-name-en"
                  value={form.nameEn}
                  onChange={(event) => set("nameEn", event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="pm-model">{t("Model no.")}</FieldLabel>
                <Input
                  id="pm-model"
                  value={form.modelNo}
                  onChange={(event) => set("modelNo", event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>{t("Product category")}</FieldLabel>
                <Select
                  value={form.categoryId}
                  onValueChange={(next) => next && set("categoryId", next)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(selected) =>
                        categories?.find((item) => item.id === selected)?.path ??
                        t("Select category")
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(categories ?? []).map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.path}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field className="md:col-span-2">
                <FieldLabel htmlFor="pm-description">{t("Description")}</FieldLabel>
                <Textarea
                  id="pm-description"
                  rows={3}
                  value={form.description}
                  onChange={(event) => set("description", event.target.value)}
                />
              </Field>
            </div>
          </Section>

          <Section title={t("Classification")}>
            <div className="grid gap-3 md:grid-cols-2">
              <Field>
                <FieldLabel>{t("Custom mode")}</FieldLabel>
                {enumSelect("customMode", CUSTOM_MODES, CUSTOM_MODE_LABELS, t("Not set"))}
              </Field>
              <Field>
                <FieldLabel>{t("Product source")}</FieldLabel>
                {enumSelect("productSource", PRODUCT_SOURCES, PRODUCT_SOURCE_LABELS, t("Not set"))}
              </Field>
              <Field>
                <FieldLabel>{t("Audience")}</FieldLabel>
                {enumSelect("audience", AUDIENCES, AUDIENCE_LABELS, t("Not set"))}
              </Field>
              <Field>
                <FieldLabel htmlFor="pm-tags">{t("Tags")}</FieldLabel>
                <Input
                  id="pm-tags"
                  value={form.tags}
                  onChange={(event) => set("tags", event.target.value)}
                  placeholder="vinyl, limited"
                />
              </Field>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {PROCESS_KEYS.map((key) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={processes.includes(key)}
                    onChange={() => toggleProcess(key)}
                  />
                  {t(PROCESS_LABELS[key])}
                </label>
              ))}
            </div>
          </Section>

          {!editing ? (
            <>
              <Section title={t("Product specs")}>
                {specTemplate.length ? (
                  <div className="mb-3 grid gap-3 md:grid-cols-2">
                    {specTemplate.map((field) => (
                      <Field key={field.key}>
                        <FieldLabel htmlFor={`pm-spec-${field.key}`}>
                          {field.label}
                          {field.unit ? ` (${field.unit})` : ""}
                        </FieldLabel>
                        {field.options?.length ? (
                          <Select
                            value={specFields[field.key] || "none"}
                            onValueChange={(next) =>
                              next && setSpecField(field.key, next === "none" ? "" : next)
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue>
                                {(selected) =>
                                  selected === "none" ? t("Not set") : String(selected ?? "")
                                }
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">{t("Not set")}</SelectItem>
                              {field.options.map((option) => (
                                <SelectItem key={option} value={option}>
                                  {option}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            id={`pm-spec-${field.key}`}
                            value={specFields[field.key] ?? ""}
                            onChange={(event) => setSpecField(field.key, event.target.value)}
                          />
                        )}
                      </Field>
                    ))}
                  </div>
                ) : null}
                <Field>
                  <FieldLabel htmlFor="pm-spec">{t("Spec payload")}</FieldLabel>
                  <Textarea
                    id="pm-spec"
                    rows={4}
                    value={form.specPayload}
                    onChange={(event) => set("specPayload", event.target.value)}
                    placeholder='{"dimensions":{"lengthMm":120}}'
                  />
                </Field>
              </Section>

              <Section title={t("Process config")}>
                {processes.length ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    {processes.map((key) => (
                      <Field key={key}>
                        <FieldLabel htmlFor={`pm-config-${key}`}>
                          {t(PROCESS_LABELS[key])}
                        </FieldLabel>
                        <Textarea
                          id={`pm-config-${key}`}
                          rows={3}
                          value={processConfigs[key] ?? "{}"}
                          onChange={(event) =>
                            setProcessConfigs((current) => ({
                              ...current,
                              [key]: event.target.value,
                            }))
                          }
                          placeholder='{"wallThickness":"2mm"}'
                        />
                      </Field>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("No processes configured")}</p>
                )}
              </Section>

              <Section title={t("Packaging info")}>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="pm-pkg-method">{t("Packaging method")}</FieldLabel>
                    <Input
                      id="pm-pkg-method"
                      value={form.packagingMethod}
                      onChange={(event) => set("packagingMethod", event.target.value)}
                    />
                  </Field>
                  {(["cartonLength", "cartonWidth", "cartonHeight"] as const).map((key) => (
                    <Field key={key}>
                      <FieldLabel htmlFor={`pm-${key}`}>{t(key)}</FieldLabel>
                      <Input
                        id={`pm-${key}`}
                        type="number"
                        value={form[key]}
                        onChange={(event) => set(key, event.target.value)}
                      />
                    </Field>
                  ))}
                </div>
              </Section>

              <Section title={t("Product images")}>
                <ProductUploader onUploaded={setImages} />
                {images.length ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("N files selected", { n: images.length })}
                  </p>
                ) : null}
              </Section>

              <Section title={t("Files")}>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field>
                    <FieldLabel>{t("File type")}</FieldLabel>
                    <Select value={fileType} onValueChange={(next) => next && setFileType(next)}>
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {(selected) =>
                            t(ATTACHMENT_TYPE_LABELS[selected as string] ?? "Other")
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {ATTACHMENT_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {t(ATTACHMENT_TYPE_LABELS[type])}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
                <div className="mt-3">
                  <ProductUploader
                    accept="image/*,application/pdf"
                    onUploaded={setFiles}
                  />
                </div>
                {files.length ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("N files selected", { n: files.length })}
                  </p>
                ) : null}
              </Section>
            </>
          ) : null}

          <Section title={t("Commercial reference")} last>
            <div className="grid gap-3 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="pm-moq">{t("Reference MOQ")}</FieldLabel>
                <Input
                  id="pm-moq"
                  type="number"
                  value={form.referenceMoq}
                  onChange={(event) => set("referenceMoq", event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="pm-lead">{t("Reference lead time")}</FieldLabel>
                <Input
                  id="pm-lead"
                  type="number"
                  value={form.referenceLeadTimeDays}
                  onChange={(event) => set("referenceLeadTimeDays", event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>{t("Owner")}</FieldLabel>
                <Select
                  value={form.ownerId || "none"}
                  onValueChange={(next) => next && set("ownerId", next === "none" ? "" : next)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(selected) =>
                        users.find((user) => user.id === selected)?.name ?? t("Not set")
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("Not set")}</SelectItem>
                    {users.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>{t("Product status")}</FieldLabel>
                <Select
                  value={form.activeStatus}
                  onValueChange={(next) => next && set("activeStatus", next)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(selected) =>
                        t(ACTIVE_STATUS_LABELS[selected as string] ?? "Draft")
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {ACTIVE_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {t(ACTIVE_STATUS_LABELS[status])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </Section>
          </div>
        </div>

        <DialogFooter className="mx-0 mb-0 shrink-0 border-t bg-muted/50 px-6 py-4">
          <DialogClose render={<Button variant="outline" />}>{t("Cancel")}</DialogClose>
          <Button onClick={() => void submit()} disabled={submitting}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
