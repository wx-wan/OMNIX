"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import useSWR from "swr";
import { Check, Plus, Trash2 } from "lucide-react";

import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import FileUploadMotion from "@/components/shadcn-dashboard/file-upload/file-upload-01";
import { Button } from "@/components/ui/button";
import { FormWithTabs } from "@/components/ui/form-with-tabs";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LargeDialog } from "@/components/shadcn-dashboard/dialog/large-dialog";
import { Textarea } from "@/components/ui/textarea";
import { getFetcher, putFetcher } from "@/api/global-fetcher";
import {
  createProjectProduct,
  promoteProjectProduct,
  revalidateProductMaster,
  updateProjectProduct,
  useProductMasters,
  useProjectProducts,
  type ProjectProductLinkRecord,
} from "@/api/products/product-master";
import {
  createDesignConfirmation,
  createDesignOrder,
  createSampleOrder,
  createSampleRequest,
  updateDesignConfirmation,
  updateDesignOrder,
  updateSampleOrder,
  updateSampleRequest,
  useDesignConfirmations,
  useDesignOrders,
  useSampleOrders,
  useSampleRequests,
  type DesignOrderRecord,
} from "@/api/sample-stage/use-sample-stage";
import {
  syncItemFormStatus,
  useItemFormProgress,
  type ItemFormProgress,
} from "@/api/workspace/item-form-status";
import { toDateInputValue } from "./expense-item-form";
import {
  asUploadItems,
  draftToRequirements,
  requirementDraftOf,
  RequirementDraftFields,
  RequirementEditor,
  type RequirementDraft,
  type UploadItem,
} from "./requirement-form";

type ProgressHandler = (progress: ItemFormProgress) => void;

const SAMPLE_TYPES = [
  { value: "new_development", label: "New development sample" },
  { value: "pre_production_confirmation", label: "Pre-production confirmation sample" },
  { value: "lab_test", label: "Lab test sample" },
  { value: "mold_seed", label: "Mold seed sample" },
  { value: "3d_hand_painted", label: "3D hand-painted sample" },
  { value: "other", label: "Other sample" },
] as const;

const DESIGN_DEVELOPMENT_TARGETS = [
  { value: "3d_sample", label: "Develop to 3D sample" },
  { value: "mold_seed_sample", label: "Develop to mold seed sample" },
] as const;

const SAMPLE_SOURCES = [
  { value: "internal", label: "Internal sampling" },
  { value: "outsourced", label: "Outsourced sampling" },
] as const;

const toIsoDate = (value: string) =>
  value ? new Date(`${value}T00:00:00`).toISOString() : null;

const labelOf = (options: readonly { value: string; label: string }[], value: string) =>
  options.find((option) => option.value === value)?.label;

const productLabel = (product?: ProjectProductLinkRecord | null) =>
  product?.customerProductName ||
  product?.product?.name ||
  product?.customerProductNo ||
  product?.id ||
  "";

function ProjectProductSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: ProjectProductLinkRecord[];
}) {
  const { t } = useTranslation();
  return (
    <Field>
      <FieldLabel>{t("Project product")}</FieldLabel>
      <Select
        value={value || "none"}
        onValueChange={(next) => onChange(next && next !== "none" ? next : "")}
      >
        <SelectTrigger>
          <SelectValue>{value ? productLabel(options.find((item) => item.id === value)) : t("Project product")}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">{t("Project product")}</SelectItem>
          {options.map((item) => (
            <SelectItem key={item.id} value={item.id}>
              {productLabel(item)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** 项目产品 Tab 切换 + 末尾「新增」入口；新建走 createProjectProduct，成功后选中新产品。 */
function ProjectProductTabs({
  value,
  onChange,
  options,
  projectId,
  taskId,
  onCreated,
  allowCreate = true,
}: {
  value: string;
  onChange: (value: string) => void;
  options: ProjectProductLinkRecord[];
  projectId?: string;
  taskId?: string;
  onCreated?: (id: string) => void;
  allowCreate?: boolean;
}) {
  const { t } = useTranslation();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [productNo, setProductNo] = useState("");
  const [draft, setDraft] = useState<RequirementDraft>(() => requirementDraftOf());
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const patchDraft = (patch: Partial<RequirementDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  const create = async () => {
    if (creatingRef.current || !projectId) return;
    if (!name.trim()) {
      toast.error(t("Operation failed"), { description: t("Product name") });
      return;
    }
    creatingRef.current = true;
    setCreating(true);
    try {
      const requirements = draftToRequirements(draft);
      const created = (await createProjectProduct({
        projectId,
        customerProductName: name.trim(),
        ...(productNo.trim() ? { customerProductNo: productNo.trim() } : {}),
        ...(taskId ? { sourceTaskId: taskId } : {}),
        ...(Object.keys(requirements).length ? { processRequirements: requirements } : {}),
      })) as { id?: string };
      await revalidateProductMaster();
      setCreateOpen(false);
      setName("");
      setProductNo("");
      setDraft(requirementDraftOf());
      if (created?.id) onCreated?.(created.id);
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tabs value={value || undefined} onValueChange={(next) => onChange(typeof next === "string" && next ? next : "")}>
        <TabsList className="h-auto max-w-full flex-wrap">
          {options.map((item) => (
            <TabsTrigger key={item.id} value={item.id} className="max-w-44">
              <span className="truncate">{productLabel(item) || item.id}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {allowCreate ? (
        <>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("Add project product")}
            title={t("Add project product")}
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="size-4" />
          </Button>
          <LargeDialog
            open={createOpen}
            onOpenChange={setCreateOpen}
            title={t("New project product")}
            footer={
              <>
                <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                  {t("Cancel")}
                </Button>
                <ButtonSaveDemo onClick={() => void create()} disabled={!name.trim() || creating}>
                  {creating ? "…" : t("Save")}
                </ButtonSaveDemo>
              </>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>{t("Product name")}</FieldLabel>
                <Input value={name} onChange={(event) => setName(event.target.value)} />
              </Field>
              <Field>
                <FieldLabel>{t("Product no.")}</FieldLabel>
                <Input value={productNo} onChange={(event) => setProductNo(event.target.value)} />
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel className="font-medium">{t("Product requirement")}</FieldLabel>
              </Field>
              <RequirementDraftFields draft={draft} onChange={patchDraft} />
            </div>
          </LargeDialog>
        </>
      ) : null}
    </div>
  );
}

function SaveRow({
  disabled,
  submitting,
  label,
}: {
  disabled: boolean;
  submitting: boolean;
  label?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex justify-end">
      <ButtonSaveDemo type="submit" disabled={disabled || submitting}>
        {submitting ? "…" : label ?? t("Save")}
      </ButtonSaveDemo>
    </div>
  );
}

/** 业务：一张样品登记表承接内部/外购差异，产品字段只读引用项目产品。 */
export function SampleRequestItemForm({
  taskId,
  projectId,
  onProgressChange,
}: {
  taskId?: string;
  projectId?: string;
  onProgressChange?: ProgressHandler;
}) {
  const { t } = useTranslation();
  const { data: products, isLoading: productsLoading } = useProjectProducts({ projectId });
  const { data: requests, isLoading, mutate } = useSampleRequests({ projectId, sourceTaskId: taskId });
  const linked = requests?.[0];
  const [values, setValues] = useState({
    projectProductId: "",
    source: "internal",
    sampleType: "",
    quantity: "1",
    requiredCompletion: "",
    details: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const progress = useItemFormProgress(
    [
      values.projectProductId,
      values.source,
      values.sampleType,
      values.quantity,
      values.requiredCompletion,
    ],
    onProgressChange,
  );

  useEffect(() => {
    if (linked) {
      setValues({
        projectProductId: linked.projectProductId ?? "",
        source: linked.source ?? "internal",
        sampleType: linked.sampleType ?? "",
        quantity: String(linked.quantity ?? 1),
        requiredCompletion: toDateInputValue(linked.requiredCompletion),
        details: typeof linked.details?.note === "string" ? linked.details.note : "",
      });
      return;
    }
    if (!values.projectProductId && products?.length) {
      setValues((current) => ({ ...current, projectProductId: products[0].id }));
    }
  }, [linked, products]);

  const set = (patch: Partial<typeof values>) => setValues((current) => ({ ...current, ...patch }));
  const valid = !!values.projectProductId && !!values.sampleType && Number(values.quantity) > 0 && !!values.requiredCompletion;

  const submit = async () => {
    if (submittingRef.current) return;
    if (!valid) {
      toast.error(t("Operation failed"), { description: t("Required fields") });
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const input = {
        projectId: projectId ?? null,
        projectProductId: values.projectProductId,
        sourceTaskId: taskId ?? null,
        source: values.source,
        sampleType: values.sampleType,
        quantity: Number(values.quantity),
        requiredCompletion: toIsoDate(values.requiredCompletion),
        details: values.details.trim() ? { note: values.details.trim() } : null,
        status: progress.filled === progress.total ? "active" : "draft",
      };
      if (linked) await updateSampleRequest(linked.id, input);
      else await createSampleRequest(input);
      await Promise.all([syncItemFormStatus(taskId, progress), mutate()]);
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (isLoading || productsLoading) return <Loading className="min-h-40" />;

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <FieldGroup>
        <ProjectProductSelect
          value={values.projectProductId}
          onChange={(projectProductId) => set({ projectProductId })}
          options={products ?? []}
        />
        <Field>
          <FieldLabel>{t("Sample source")}</FieldLabel>
          <Select value={values.source} onValueChange={(source) => set({ source: source ?? "" })}>
            <SelectTrigger>
              <SelectValue>{t(labelOf(SAMPLE_SOURCES, values.source) ?? "Sample source")}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {SAMPLE_SOURCES.map((source) => (
                <SelectItem key={source.value} value={source.value}>{t(source.label)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel>{t("Sample type")}</FieldLabel>
          <Select value={values.sampleType || "none"} onValueChange={(sampleType) => set({ sampleType: sampleType && sampleType !== "none" ? sampleType : "" })}>
            <SelectTrigger>
              <SelectValue>{t(labelOf(SAMPLE_TYPES, values.sampleType) ?? "Sample type")}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t("Sample type")}</SelectItem>
              {SAMPLE_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>{t(type.label)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="sample-request-quantity">{t("Quantity")}</FieldLabel>
            <Input
              id="sample-request-quantity"
              type="number"
              min="1"
              value={values.quantity}
              onChange={(event) => set({ quantity: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel>{t("Required completion")}</FieldLabel>
            <DatePicker
              value={values.requiredCompletion}
              onChange={(value) => set({ requiredCompletion: value ?? "" })}
              placeholder={t("Select a date")}
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="sample-request-note">{t("Supplementary requirements")}</FieldLabel>
          <Textarea
            id="sample-request-note"
            rows={3}
            value={values.details}
            onChange={(event) => set({ details: event.target.value })}
          />
        </Field>
      </FieldGroup>
      <SaveRow disabled={!valid} submitting={submitting} />
    </form>
  );
}

/** 设计单：先展示产品需求内容，再录入设计输出；不重录需求源字段。 */
export function DesignOrderItemForm({
  taskId,
  projectId,
  workType,
  onProgressChange,
  createOnly = false,
  defaultProjectProductId,
  onCreated,
}: {
  taskId?: string;
  projectId?: string;
  workType?: string;
  onProgressChange?: ProgressHandler;
  /** 仅新建：不绑定已有设计单，也不推进当前事项状态。 */
  createOnly?: boolean;
  defaultProjectProductId?: string;
  onCreated?: (order: DesignOrderRecord) => void;
}) {
  const { t } = useTranslation();
  const { data: products, isLoading: productsLoading } = useProjectProducts({ projectId });
  const { data: orders, isLoading, mutate } = useDesignOrders({
    projectId,
    sourceTaskId: createOnly ? "__create_only__" : taskId,
  });
  const linked = createOnly ? null : orders?.[0];
  const [values, setValues] = useState({
    projectProductId: "",
    productName: "",
    developmentTarget: "",
    dueDate: "",
    sampleQuantity: "",
    threeViews: [] as UploadItem[],
    packagingImage: [] as UploadItem[],
    engravingImage: [] as UploadItem[],
    otherAttachments: [] as UploadItem[],
    remark: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const progress = useItemFormProgress(
    [
      values.projectProductId,
      ...(createOnly ? [values.productName] : []),
      values.developmentTarget,
      values.dueDate,
      values.sampleQuantity,
      values.threeViews.length,
      values.packagingImage.length,
      values.engravingImage.length,
      values.otherAttachments.length,
      values.remark,
    ],
    onProgressChange,
  );
  const selectedProduct = products?.find((item) => item.id === values.projectProductId);
  const [reqDrafts, setReqDrafts] = useState<Record<string, RequirementDraft>>({});
  const draft = values.projectProductId ? reqDrafts[values.projectProductId] : undefined;

  useEffect(() => {
    if (linked) {
      const details = linked.details ?? {};
      setValues({
        projectProductId: linked.projectProductId ?? "",
        productName: linked.productName ?? "",
        developmentTarget: linked.developmentTarget ?? "",
        dueDate: toDateInputValue(linked.dueDate),
        sampleQuantity: details.sampleQuantity == null ? "" : String(details.sampleQuantity),
        threeViews: asUploadItems(details.threeViews),
        packagingImage: asUploadItems(details.packagingImage),
        engravingImage: asUploadItems(details.engravingImage),
        otherAttachments: asUploadItems(details.otherAttachments),
        remark: typeof details.remark === "string" ? details.remark : "",
      });
      return;
    }
    const defaultId = defaultProjectProductId || products?.[0]?.id;
    if (!values.projectProductId && defaultId) {
      setValues((current) => ({ ...current, projectProductId: defaultId }));
    }
  }, [linked, products, defaultProjectProductId]);

  useEffect(() => {
    if (selectedProduct) {
      setReqDrafts((current) =>
        current[selectedProduct.id]
          ? current
          : { ...current, [selectedProduct.id]: requirementDraftOf(selectedProduct) },
      );
    }
  }, [selectedProduct]);

  const set = (patch: Partial<typeof values>) => setValues((current) => ({ ...current, ...patch }));
  const patchDraft = (patch: Partial<RequirementDraft>) => {
    if (!values.projectProductId) return;
    setReqDrafts((current) => ({
      ...current,
      [values.projectProductId]: {
        ...(current[values.projectProductId] ?? requirementDraftOf(selectedProduct)),
        ...patch,
      },
    }));
  };
  const valid =
    !!values.projectProductId &&
    (!createOnly || !!values.productName.trim()) &&
    !!values.developmentTarget &&
    !!values.dueDate;

  const submit = async () => {
    if (submittingRef.current) return;
    if (!valid) {
      toast.error(t("Operation failed"), { description: t("Required fields") });
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const complete = progress.filled === progress.total;
      if (selectedProduct && draft) {
        const existing = (selectedProduct.processRequirements ?? {}) as Record<string, unknown>;
        const existingSize = (
          existing.size && typeof existing.size === "object" ? existing.size : {}
        ) as Record<string, unknown>;
        const existingPackagingSize = (
          existing.packagingSize && typeof existing.packagingSize === "object" ? existing.packagingSize : {}
        ) as Record<string, unknown>;
        const currentName = selectedProduct.customerProductName || selectedProduct.product?.name || "";
        const productPayload: Record<string, unknown> = {
          processRequirements: {
            ...existing,
            material: draft.material,
            colorNo: draft.colorNo,
            hardness: draft.hardness,
            weight: draft.weight,
            functionalRequirement: draft.functionalRequirement,
            acceptanceCriteria: draft.acceptanceCriteria,
            packagingNote: draft.packagingNote,
            size: { ...existingSize, length: draft.length, width: draft.width, height: draft.height },
            packagingSize: {
              ...existingPackagingSize,
              length: draft.packagingLength,
              width: draft.packagingWidth,
              height: draft.packagingHeight,
            },
            demandImages: draft.demandImages,
            logoImages: draft.logoImages,
          },
        };
        const nextName = draft.customerProductName.trim();
        if (nextName && nextName !== currentName) productPayload.customerProductName = nextName;
        await updateProjectProduct(selectedProduct.id, productPayload);
      }
      const input = {
        projectId: projectId ?? null,
        projectProductId: values.projectProductId,
        sourceTaskId: taskId ?? null,
        productName: createOnly ? values.productName.trim() : undefined,
        workType: workType ?? "design",
        developmentTarget: values.developmentTarget,
        dueDate: toIsoDate(values.dueDate),
        deliverables: values.remark.trim(),
        status: complete ? "approved" : "draft",
        details: {
          sampleQuantity: values.sampleQuantity ? Number(values.sampleQuantity) : undefined,
          threeViews: values.threeViews.length ? values.threeViews : undefined,
          packagingImage: values.packagingImage.length ? values.packagingImage : undefined,
          engravingImage: values.engravingImage.length ? values.engravingImage : undefined,
          otherAttachments: values.otherAttachments.length ? values.otherAttachments : undefined,
          remark: values.remark.trim() || undefined,
        },
      };
      const saved = linked
        ? await updateDesignOrder(linked.id, input)
        : await createDesignOrder(input);
      if (!linked) onCreated?.(saved);
      await Promise.all([
        revalidateProductMaster(),
        ...(createOnly ? [] : [syncItemFormStatus(taskId, progress)]),
        mutate(),
      ]);
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (isLoading || productsLoading) return <Loading className="min-h-40" />;

  const uploadField = (
    label: string,
    key: "threeViews" | "packagingImage" | "engravingImage" | "otherAttachments",
    titleKey: string,
  ) => (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <FileUploadMotion
        compact
        accept="image/*,application/pdf"
        multiple
        titleKey={titleKey}
        value={values[key].map((file) => ({ url: file.url, filename: file.name ?? file.url }))}
        onUploaded={(files) =>
          set({
            [key]: [
              ...values[key],
              ...files.map((file) => ({
                url: file.url,
                name: file.filename ?? file.name ?? file.url,
              })),
            ],
          } as Partial<typeof values>)
        }
        onRemove={(index) => set({ [key]: values[key].filter((_, i) => i !== index) } as Partial<typeof values>)}
      />
    </Field>
  );

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      {createOnly ? (
        <Field>
          <FieldLabel htmlFor="design-order-product-name">{t("Product name")}</FieldLabel>
          <Input
            id="design-order-product-name"
            value={values.productName}
            onChange={(event) => set({ productName: event.target.value })}
          />
        </Field>
      ) : null}
      <ProjectProductTabs
        value={values.projectProductId}
        onChange={(projectProductId) => set({ projectProductId })}
        options={products ?? []}
        projectId={projectId}
        taskId={taskId}
        allowCreate={!createOnly}
        onCreated={(id) => set({ projectProductId: id })}
      />
      <RequirementEditor product={selectedProduct} draft={draft} onChange={patchDraft} />
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>{t("Design type")}</FieldLabel>
            <Select
              value={values.developmentTarget || "none"}
              onValueChange={(next) => set({ developmentTarget: next === "none" || !next ? "" : next })}
            >
              <SelectTrigger>
                <SelectValue>
                  {values.developmentTarget
                    ? t(labelOf(DESIGN_DEVELOPMENT_TARGETS, values.developmentTarget) ?? "Design type")
                    : t("Design type")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("Not set")}</SelectItem>
                {DESIGN_DEVELOPMENT_TARGETS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>{t(item.label)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>{t("Sample quantity")}</FieldLabel>
            <Input
              type="number"
              min={1}
              value={values.sampleQuantity}
              onChange={(event) => set({ sampleQuantity: event.target.value })}
              placeholder={t("Quantity placeholder")}
            />
          </Field>
          <Field>
            <FieldLabel>{t("Required completion")}</FieldLabel>
            <DatePicker
              value={values.dueDate}
              onChange={(value) => set({ dueDate: value ?? "" })}
              placeholder={t("Select a date")}
            />
          </Field>
          <Field>
            <FieldLabel>{t("Sample fee status")}</FieldLabel>
            <Input
              readOnly
              value={
                linked?.sampleFeeStatus === "paid"
                  ? t("Paid")
                  : linked?.sampleFeeStatus === "pending"
                    ? t("Pending")
                    : t("No expense")
              }
              placeholder={t("No expense")}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {uploadField(t("Three views + coloring"), "threeViews", "Upload three views")}
          {uploadField(t("Packaging image"), "packagingImage", "Upload packaging image")}
          {uploadField(t("Engraving image"), "engravingImage", "Upload engraving image")}
          {uploadField(t("Other attachments"), "otherAttachments", "Upload file")}
        </div>

        <Field>
          <FieldLabel htmlFor="design-remark">{t("Remark")}</FieldLabel>
          <Textarea
            id="design-remark"
            rows={3}
            value={values.remark}
            onChange={(event) => set({ remark: event.target.value })}
          />
        </Field>
      </FieldGroup>
      <SaveRow disabled={!valid} submitting={submitting} />
    </form>
  );
}

/**
 * 业务的设计单（只读）：完整展示设计单字段与设计产出，作为设计确认的核对依据。
 */
function DesignOrderSummary({
  order,
  product,
}: {
  order: DesignOrderRecord;
  product?: ProjectProductLinkRecord | null;
}) {
  const { t } = useTranslation();
  const details = (order.details ?? {}) as Record<string, unknown>;
  const requirement = requirementDraftOf(product);
  const sizeOf = (length: string, width: string, height: string) =>
    [length, width, height].filter(Boolean).join(" × ");
  const size = sizeOf(requirement.length, requirement.width, requirement.height);
  const packagingSize = sizeOf(
    requirement.packagingLength,
    requirement.packagingWidth,
    requirement.packagingHeight,
  );
  const sampleQuantity = details.sampleQuantity == null ? "" : String(details.sampleQuantity);
  const remark =
    typeof details.remark === "string"
      ? details.remark
      : typeof order.deliverables === "string"
        ? order.deliverables
        : "";

  const rows = [
    { label: t("Design type"), value: t(labelOf(DESIGN_DEVELOPMENT_TARGETS, order.developmentTarget ?? "") ?? "") },
    { label: t("Sample quantity"), value: sampleQuantity },
    { label: t("Required completion"), value: toDateInputValue(order.dueDate) },
    { label: t("Product name"), value: order.productName || requirement.customerProductName },
    { label: t("Material"), value: requirement.material },
    { label: t("Color number"), value: requirement.colorNo },
    { label: t("Hardness requirement"), value: requirement.hardness },
    { label: t("Weight"), value: requirement.weight },
    { label: t("Size"), value: size },
    { label: t("Functional requirement"), value: requirement.functionalRequirement },
    { label: t("Acceptance criteria"), value: requirement.acceptanceCriteria },
    { label: t("Packaging note"), value: requirement.packagingNote },
    { label: t("Packaging size"), value: packagingSize },
    { label: t("Remark"), value: remark },
  ].filter((row) => row.value.trim());

  const attachmentGroups = [
    {
      label: t("Demand image"),
      items: requirement.demandImages.map((url) => ({ name: url.split("/").pop() || url, url })),
    },
    {
      label: t("Logo image"),
      items: requirement.logoImages.map((url) => ({ name: url.split("/").pop() || url, url })),
    },
    { label: t("Three views + coloring"), items: asUploadItems(details.threeViews) },
    { label: t("Packaging image"), items: asUploadItems(details.packagingImage) },
    { label: t("Engraving image"), items: asUploadItems(details.engravingImage) },
    { label: t("Other attachments"), items: asUploadItems(details.otherAttachments) },
  ].filter((group) => group.items.length);

  return (
    <div className="rounded-xl border border-border bg-muted/40 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">{t("Business design order")}</p>
        {order.number ? (
          <span className="text-sm font-medium text-blue-500">{order.number}</span>
        ) : null}
      </div>
      <div className="mt-3 divide-y divide-border text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex items-start justify-between gap-3 py-2">
            <span className="shrink-0 text-muted-foreground">{row.label}</span>
            <span className="max-w-64 text-right font-medium break-words">{row.value}</span>
          </div>
        ))}
        {attachmentGroups.map((group) => (
          <div key={group.label} className="flex items-start justify-between gap-3 py-2">
            <span className="shrink-0 text-muted-foreground">{group.label}</span>
            <span className="flex max-w-64 flex-wrap justify-end gap-x-3 gap-y-1 text-right font-medium">
              {group.items.map((file) => (
                <a
                  key={file.url}
                  href={file.url}
                  target="_blank"
                  rel="noreferrer"
                  className="max-w-40 truncate text-blue-500 hover:underline"
                >
                  {file.name}
                </a>
              ))}
            </span>
          </div>
        ))}
        {!rows.length && !attachmentGroups.length ? (
          <p className="py-2 text-sm text-muted-foreground">{t("No content")}</p>
        ) : null}
      </div>
    </div>
  );
}

type DesignConfirmValues = {
  projectProductId: string;
  savedAt: string | null;
};

const emptyDesignConfirmValues = (projectProductId: string): DesignConfirmValues => ({
  projectProductId,
  savedAt: null,
});

/**
 * 设计确认：只逐张确认设计单；设计稿上传及后续确认内容由后续任务承载。
 */
export function DesignConfirmItemForm({
  taskId,
  projectId,
  onProgressChange,
}: {
  taskId?: string;
  projectId?: string;
  onProgressChange?: ProgressHandler;
}) {
  const { t } = useTranslation();
  const { data: products, isLoading: productsLoading } = useProjectProducts({ projectId });
  const { data: orders, isLoading: ordersLoading } = useDesignOrders({ projectId });
  const { data: confirmations, isLoading, mutate } = useDesignConfirmations({
    projectId,
    sourceTaskId: taskId,
  });
  const [projectProductId, setProjectProductId] = useState("");
  const [activeOrderId, setActiveOrderId] = useState("");
  const [valuesByOrder, setValuesByOrder] = useState<Record<string, DesignConfirmValues>>({});
  const [submittingOrderId, setSubmittingOrderId] = useState<string | null>(null);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const submittingRef = useRef<string | null>(null);

  useEffect(() => {
    if (!projectProductId && products?.length) setProjectProductId(products[0].id);
  }, [products, projectProductId]);

  const candidateOrders = useMemo(
    () =>
      (orders ?? []).filter(
        (order) => !projectProductId || order.projectProductId === projectProductId,
      ),
    [orders, projectProductId],
  );

  useEffect(() => {
    setActiveOrderId((current) =>
      candidateOrders.some((order) => order.id === current)
        ? current
        : candidateOrders[0]?.id ?? "",
    );
  }, [candidateOrders]);

  /** 每张拆分设计单保存自己的确认草稿；已保存记录按 updatedAt 刷新，未保存草稿不被覆盖。 */
  useEffect(() => {
    setValuesByOrder((current) => {
      const next = { ...current };
      let changed = false;
      candidateOrders.forEach((order) => {
        const linked =
          confirmations?.find((row) => row.designOrderId === order.id) ?? null;
        const stamp = linked?.updatedAt ?? null;
        if (next[order.id]?.savedAt === stamp) return;
        next[order.id] = linked
          ? {
              projectProductId:
                linked.projectProductId ?? order.projectProductId ?? projectProductId,
              savedAt: linked.updatedAt,
            }
          : emptyDesignConfirmValues(order.projectProductId ?? projectProductId);
        changed = true;
      });
      return changed ? next : current;
    });
  }, [candidateOrders, confirmations, projectProductId]);

  const valuesFor = (orderId: string) =>
    valuesByOrder[orderId] ?? emptyDesignConfirmValues(projectProductId);
  const isOrderValid = (values: DesignConfirmValues) => !!values.projectProductId;

  const progressValues = candidateOrders.flatMap((order) => [
    valuesFor(order.id).projectProductId,
    confirmations?.some((row) => row.designOrderId === order.id) ?? false,
  ]);
  const progress = useItemFormProgress(progressValues, onProgressChange);

  const submitOrder = async (order: DesignOrderRecord) => {
    if (submittingRef.current) return;
    const values = valuesFor(order.id);
    if (!isOrderValid(values)) {
      toast.error(t("Operation failed"), { description: t("Required fields") });
      return;
    }
    submittingRef.current = order.id;
    setSubmittingOrderId(order.id);
    try {
      const linked = confirmations?.find((row) => row.designOrderId === order.id) ?? null;
      const input = {
        projectId: projectId ?? null,
        projectProductId: values.projectProductId || order.projectProductId || projectProductId || null,
        sourceTaskId: taskId ?? null,
        designOrderId: order.id,
        contentConfirmed: true,
      };
      if (linked) await updateDesignConfirmation(linked.id, input);
      else await createDesignConfirmation(input);
      await Promise.all([syncItemFormStatus(taskId, progress, "done"), mutate()]);
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = null;
      setSubmittingOrderId(null);
    }
  };

  const productOf = (order: DesignOrderRecord) =>
    products?.find((item) => item.id === order.projectProductId) ?? null;
  const activeOrder =
    candidateOrders.find((order) => order.id === activeOrderId) ?? candidateOrders[0] ?? null;
  const formTabs = candidateOrders.map((order) => {
    const product = productOf(order);
    const linked = confirmations?.some((row) => row.designOrderId === order.id);
    return {
      value: order.id,
      label: (
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">
            {order.productName || productLabel(product) || order.number || order.id}
          </span>
          {linked ? (
            <Check className="size-3.5 shrink-0 text-emerald-500" aria-label={t("Confirmed")} />
          ) : null}
        </span>
      ),
      content: <DesignOrderSummary order={order} product={product} />,
    };
  });

  if (isLoading || productsLoading || ordersLoading) return <Loading className="min-h-40" />;

  return (
    <>
    <div className="space-y-4">
      <ProjectProductTabs
        value={projectProductId}
        onChange={setProjectProductId}
        options={products ?? []}
        projectId={projectId}
        taskId={taskId}
        allowCreate={false}
      />

      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={t("Add design order")}
          title={t("Add design order")}
          onClick={() => setOrderDialogOpen(true)}
          disabled={!projectProductId}
        >
          <Plus className="size-4" />
        </Button>
      </div>

      <FormWithTabs
        tabs={formTabs}
        value={activeOrder?.id ?? ""}
        onValueChange={setActiveOrderId}
        tabsLabel={t("Business design order")}
        empty={t("No design order")}
        actions={
          activeOrder ? (
            <ButtonSaveDemo
              type="button"
              disabled={
                !isOrderValid(valuesFor(activeOrder.id)) || submittingOrderId === activeOrder.id
              }
              onClick={() => void submitOrder(activeOrder)}
            >
              {submittingOrderId === activeOrder.id ? "…" : t("Confirm")}
            </ButtonSaveDemo>
          ) : null
        }
      />
    </div>
    <LargeDialog
      open={orderDialogOpen}
      onOpenChange={setOrderDialogOpen}
      title={t("Add design order")}
    >
      <DesignOrderItemForm
        projectId={projectId}
        workType="design"
        createOnly
        defaultProjectProductId={projectProductId}
        onCreated={() => {
          setOrderDialogOpen(false);
          toast.success(t("Saved successfully"));
        }}
      />
    </LargeDialog>
    </>
  );
}

/** 工程：打样与寄样共用 SampleOrder，用 mode 区分，物流信息不进入产品主档。 */
export function SampleOrderItemForm({
  taskId,
  projectId,
  mode = "sampling",
  onProgressChange,
}: {
  taskId?: string;
  projectId?: string;
  mode?: "sampling" | "shipping";
  onProgressChange?: ProgressHandler;
}) {
  const { t } = useTranslation();
  const { data: products, isLoading: productsLoading } = useProjectProducts({ projectId });
  const { data: orders, isLoading, mutate } = useSampleOrders({ projectId, sourceTaskId: taskId, mode });
  const linked = orders?.[0];
  const [values, setValues] = useState({
    projectProductId: "",
    sampleType: "",
    quantity: "1",
    requiredCompletion: "",
    trackingNo: "",
    recipient: "",
    note: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const progressValues =
    mode === "shipping"
      ? [values.projectProductId, values.trackingNo, values.recipient]
      : [values.projectProductId, values.sampleType, values.quantity, values.requiredCompletion];
  const progress = useItemFormProgress(progressValues, onProgressChange);

  useEffect(() => {
    if (linked) {
      setValues({
        projectProductId: linked.projectProductId ?? "",
        sampleType: linked.sampleType === "confirmed_sample" ? "" : linked.sampleType ?? "",
        quantity: String(linked.quantity ?? 1),
        requiredCompletion: toDateInputValue(linked.requiredCompletion),
        trackingNo: linked.trackingNo ?? "",
        recipient: linked.recipient ?? "",
        note: typeof linked.details?.note === "string" ? linked.details.note : "",
      });
      return;
    }
    if (!values.projectProductId && products?.length) {
      setValues((current) => ({ ...current, projectProductId: products[0].id }));
    }
  }, [linked, products]);

  const set = (patch: Partial<typeof values>) => setValues((current) => ({ ...current, ...patch }));
  const valid =
    !!values.projectProductId &&
    (mode === "shipping"
      ? !!values.trackingNo.trim() && !!values.recipient.trim()
      : !!values.sampleType && Number(values.quantity) > 0 && !!values.requiredCompletion);

  const submit = async () => {
    if (submittingRef.current) return;
    if (!valid) {
      toast.error(t("Operation failed"), { description: t("Required fields") });
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const complete = progress.filled === progress.total;
      const input = {
        projectId: projectId ?? null,
        projectProductId: values.projectProductId,
        sourceTaskId: taskId ?? null,
        mode,
        sampleType: mode === "shipping" ? "confirmed_sample" : values.sampleType,
        quantity: mode === "shipping" ? 1 : Number(values.quantity),
        requiredCompletion: mode === "shipping" ? null : toIsoDate(values.requiredCompletion),
        trackingNo: mode === "shipping" ? values.trackingNo.trim() : null,
        recipient: mode === "shipping" ? values.recipient.trim() : null,
        details: values.note.trim() ? { note: values.note.trim() } : null,
        status: mode === "shipping" ? "shipped" : complete ? "confirmed" : "pending",
      };
      if (linked) await updateSampleOrder(linked.id, input);
      else await createSampleOrder(input);
      await Promise.all([syncItemFormStatus(taskId, progress), mutate()]);
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (isLoading || productsLoading) return <Loading className="min-h-40" />;

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <FieldGroup>
        <ProjectProductSelect
          value={values.projectProductId}
          onChange={(projectProductId) => set({ projectProductId })}
          options={products ?? []}
        />
        {mode === "shipping" ? (
          <>
            <Field>
              <FieldLabel htmlFor="sample-tracking">{t("Tracking number")}</FieldLabel>
              <Input
                id="sample-tracking"
                value={values.trackingNo}
                onChange={(event) => set({ trackingNo: event.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="sample-recipient">{t("Recipient")}</FieldLabel>
              <Input
                id="sample-recipient"
                value={values.recipient}
                onChange={(event) => set({ recipient: event.target.value })}
              />
            </Field>
          </>
        ) : (
          <>
            <Field>
              <FieldLabel>{t("Sample type")}</FieldLabel>
              <Select value={values.sampleType || "none"} onValueChange={(sampleType) => set({ sampleType: sampleType && sampleType !== "none" ? sampleType : "" })}>
                <SelectTrigger>
                  <SelectValue>{t(labelOf(SAMPLE_TYPES, values.sampleType) ?? "Sample type")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("Sample type")}</SelectItem>
                  {SAMPLE_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>{t(type.label)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="sample-quantity">{t("Quantity")}</FieldLabel>
                <Input
                  id="sample-quantity"
                  type="number"
                  min="1"
                  value={values.quantity}
                  onChange={(event) => set({ quantity: event.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel>{t("Required completion")}</FieldLabel>
                <DatePicker
                  value={values.requiredCompletion}
                  onChange={(value) => set({ requiredCompletion: value ?? "" })}
                  placeholder={t("Select a date")}
                />
              </Field>
            </div>
          </>
        )}
        <Field>
          <FieldLabel htmlFor="sample-order-note">{t("Supplementary requirements")}</FieldLabel>
          <Textarea
            id="sample-order-note"
            rows={3}
            value={values.note}
            onChange={(event) => set({ note: event.target.value })}
          />
        </Field>
      </FieldGroup>
      <SaveRow disabled={!valid} submitting={submitting} />
    </form>
  );
}

/** 成品档案：只在最后一步把项目产品沉淀为全局主档，名称与品类从需求继承。 */
export function ProductArchiveItemForm({
  taskId,
  projectId,
  onProgressChange,
}: {
  taskId?: string;
  projectId?: string;
  onProgressChange?: ProgressHandler;
}) {
  const { t } = useTranslation();
  const { data: products, isLoading } = useProjectProducts({ projectId });
  const [projectProductId, setProjectProductId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const progress = useItemFormProgress([projectProductId], onProgressChange);

  useEffect(() => {
    if (!projectProductId && products?.length) setProjectProductId(products[0].id);
  }, [products]);

  const selected = products?.find((item) => item.id === projectProductId);
  const archived = !!selected?.productId;
  const canArchive = !!selected && !archived && !!productLabel(selected) && !!selected.categoryId;

  const submit = async () => {
    if (submitting || !selected || !canArchive) return;
    setSubmitting(true);
    try {
      await promoteProjectProduct(selected.id, {
        name: productLabel(selected),
        categoryId: selected.categoryId,
        ...(selected.product?.customMode ? { customMode: selected.product.customMode } : {}),
        ...(selected.product?.processes?.length ? { processes: selected.product.processes } : {}),
      });
      await Promise.all([revalidateProductMaster(), syncItemFormStatus(taskId, progress, "done")]);
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) return <Loading className="min-h-40" />;

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <FieldGroup>
        <ProjectProductSelect
          value={projectProductId}
          onChange={setProjectProductId}
          options={products ?? []}
        />
      </FieldGroup>
      <SaveRow disabled={!canArchive} submitting={submitting} />
    </form>
  );
}

type BomRow = {
  childProductId: string;
  quantity: number;
  position?: string | null;
  note?: string | null;
};

/** 装配清单：父件取成品主档，子件从主档选择，不重复录入产品字段。 */
export function ProductBomItemForm({
  taskId,
  projectId,
  onProgressChange,
}: {
  taskId?: string;
  projectId?: string;
  onProgressChange?: ProgressHandler;
}) {
  const { t } = useTranslation();
  const { data: products, isLoading: productsLoading } = useProjectProducts({ projectId });
  const { data: masters, isLoading: mastersLoading } = useProductMasters({ includeArchived: false });
  const [projectProductId, setProjectProductId] = useState("");
  const [rows, setRows] = useState<BomRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const selected = products?.find((item) => item.id === projectProductId);
  const parentProductId = selected?.productId ?? null;
  const { data: bom, isLoading: bomLoading } = useSWR<BomRow[]>(
    parentProductId ? `/api/products/${parentProductId}/bom` : null,
    getFetcher,
  );
  const progress = useItemFormProgress([parentProductId, rows.length ? rows : null], onProgressChange);

  useEffect(() => {
    if (!projectProductId && products?.length) setProjectProductId(products[0].id);
  }, [products]);

  useEffect(() => {
    setRows(
      (bom ?? []).map((row) => ({
        childProductId: row.childProductId,
        quantity: row.quantity,
        position: row.position ?? "",
        note: row.note ?? "",
      })),
    );
  }, [bom]);

  const childOptions = (masters ?? []).filter((item) => item.id !== parentProductId);
  const valid = !!parentProductId && rows.length > 0 && rows.every((row) => row.childProductId && row.quantity > 0);

  const submit = async () => {
    if (submittingRef.current || !parentProductId || !valid) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await putFetcher(`/api/products/${parentProductId}/bom`, {
        items: rows.map((row) => ({
          childProductId: row.childProductId,
          quantity: Number(row.quantity),
          ...(row.position ? { position: row.position } : {}),
          ...(row.note ? { note: row.note } : {}),
        })),
      });
      await Promise.all([revalidateProductMaster(), syncItemFormStatus(taskId, progress)]);
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (productsLoading || mastersLoading || bomLoading) return <Loading className="min-h-40" />;

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <FieldGroup>
        <ProjectProductSelect
          value={projectProductId}
          onChange={setProjectProductId}
          options={products ?? []}
        />
        {rows.map((row, index) => (
          <div key={`${row.childProductId}-${index}`} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_80px_80px_auto]">
            <Select
              value={row.childProductId || "none"}
              onValueChange={(childProductId) =>
                setRows((current) => current.map((item, i) => (i === index ? { ...item, childProductId: childProductId && childProductId !== "none" ? childProductId : "" } : item)))
              }
            >
              <SelectTrigger>
                <SelectValue>{childOptions.find((item) => item.id === row.childProductId)?.name ?? t("Child product")}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("Child product")}</SelectItem>
                {childOptions.map((item) => (
                  <SelectItem key={item.id} value={item.id}>{item.name || item.productNo || item.id}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="number"
              min="1"
              value={row.quantity}
              aria-label={t("Quantity")}
              onChange={(event) =>
                setRows((current) => current.map((item, i) => (i === index ? { ...item, quantity: Number(event.target.value) } : item)))
              }
            />
            <Input
              value={row.position ?? ""}
              placeholder={t("BOM position")}
              aria-label={t("BOM position")}
              onChange={(event) =>
                setRows((current) => current.map((item, i) => (i === index ? { ...item, position: event.target.value } : item)))
              }
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("Remove")}
              onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRows((current) => [...current, { childProductId: "", quantity: 1 }])}
          >
            <Plus className="size-3.5" />
            {t("Add row")}
          </Button>
        </div>
      </FieldGroup>
      <SaveRow disabled={!valid} submitting={submitting} />
    </form>
  );
}
