"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import useSWR from "swr";
import { Check, MessageSquare, Plus, Trash2, X } from "lucide-react";

import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Button } from "@/components/ui/button";
import { FormWithTabs } from "@/components/ui/form-with-tabs";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputWithAffixes } from "@/components/ui/input-group";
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
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { getFetcher, putFetcher } from "@/api/global-fetcher";
import { useExpenses } from "@/api/expenses/use-expenses";
import {
  createProjectProduct,
  promoteProjectProduct,
  revalidateProductMaster,
  useProductMasters,
  useProjectProducts,
  type ProjectProductLinkRecord,
} from "@/api/products/product-master";
import {
  emptyProductLine,
  projectProductToRequirementLine,
  saveProjectProductRequirement,
  syncProjectProductAttachments,
  type ProductRequirementLine,
} from "@/api/products/product-task-form";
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
  type RequirementDraft,
  type UploadItem,
} from "./requirement-form";
import { ReadOnlyField, RequirementLineCard, AnnotationReadsProvider } from "./product-requirement-form";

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
  actions,
}: {
  value: string;
  onChange: (value: string) => void;
  options: ProjectProductLinkRecord[];
  projectId?: string;
  taskId?: string;
  onCreated?: (id: string) => void;
  allowCreate?: boolean;
  actions?: ReactNode;
}) {
  const { t } = useTranslation();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [productNo, setProductNo] = useState("");
  const [draft, setDraft] = useState<RequirementDraft>(() => requirementDraftOf());
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const activeValue = value || options[0]?.id || "";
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
      if (created?.id) {
        await syncProjectProductAttachments(created.id, [], draft.attachments);
      }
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
      <Tabs value={activeValue || undefined} onValueChange={(next) => onChange(typeof next === "string" && next ? next : "")}>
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
                <ButtonSaveDemo onClick={() => void create()} disabled={!name.trim()} loading={creating}>
                  {t("Save")}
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
      {actions}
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
      <ButtonSaveDemo type="submit" disabled={disabled} loading={submitting}>
        {label ?? t("Save")}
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
  const { expenses } = useExpenses();
  const feeProjectId = linked?.projectId ?? projectId;
  const sampleFeeExpense =
    expenses.find((expense) => expense.id === linked?.sampleFeeExpenseId) ??
    expenses
      .filter((expense) => expense.type === "sample_fee" && expense.projectId === feeProjectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const sampleFeeStatus = sampleFeeExpense?.status ?? "none";
  const sampleFeeLabel =
    sampleFeeStatus === "paid" ? t("Paid") : sampleFeeStatus === "pending" ? t("Pending") : t("No expense");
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
    ],
    onProgressChange,
  );
  const selectedProduct = products?.find((item) => item.id === values.projectProductId);
  const [reqLines, setReqLines] = useState<Record<string, ProductRequirementLine>>({});
  const requirementLine = values.projectProductId ? reqLines[values.projectProductId] : undefined;
  const [openRequirementGroups, setOpenRequirementGroups] = useState<string[]>(["requirement"]);

  useEffect(() => {
    if (linked) {
      const details = linked.details ?? {};
      setValues({
        projectProductId: linked.projectProductId || defaultProjectProductId || products?.[0]?.id || "",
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
      setReqLines((current) =>
        current[selectedProduct.id]
          ? current
          : { ...current, [selectedProduct.id]: projectProductToRequirementLine(selectedProduct) },
      );
    }
  }, [selectedProduct]);

  const set = (patch: Partial<typeof values>) => setValues((current) => ({ ...current, ...patch }));
  const patchRequirementLine = (patch: Partial<ProductRequirementLine>) => {
    if (!values.projectProductId) return;
    setReqLines((current) => ({
      ...current,
      [values.projectProductId]: {
        ...(current[values.projectProductId] ??
          (selectedProduct ? projectProductToRequirementLine(selectedProduct) : emptyProductLine())),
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
      if (selectedProduct && requirementLine) {
        await saveProjectProductRequirement(selectedProduct, requirementLine);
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

  return (
    <AnnotationReadsProvider taskId={taskId}>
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
              placeholder={t("Sample quantity placeholder")}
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
            <InputWithAffixes
              readOnly
              tabIndex={-1}
              value={sampleFeeLabel}
              placeholder={t("No expense")}
              suffix={
                sampleFeeExpense ? (
                  <Link
                    to={`/apps/expenses/${sampleFeeExpense.id}`}
                    className="min-w-0 truncate text-blue-500 hover:underline"
                  >
                    {sampleFeeExpense.number}
                  </Link>
                ) : undefined
              }
            />
          </Field>
        </div>
      </FieldGroup>
      {selectedProduct && requirementLine ? (
        <Accordion
          multiple
          value={openRequirementGroups}
          onValueChange={(value) => setOpenRequirementGroups(value as string[])}
          className="w-full"
        >
          <AccordionItem value="requirement" className="overflow-hidden rounded-xl border bg-card">
            <AccordionTrigger className="px-5 py-3 text-sm hover:no-underline!">
              {t("Product requirement")}
            </AccordionTrigger>
            <AccordionContent className="p-0">
              <RequirementLineCard
                line={requirementLine}
                index={0}
                products={[]}
                onChange={patchRequirementLine}
                removable={false}
                hideHeader
                bare
              />
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      ) : null}
      <SaveRow disabled={!valid} submitting={submitting} />
    </form>
    </AnnotationReadsProvider>
  );
}

/**
 * 业务的设计单（只读）：完整展示设计单字段与设计产出，作为设计确认的核对依据。
 */
function DesignOrderFormView({
  order,
  product,
  sampleFeeLabel,
  sampleFeeLink,
  revisionNote,
  onRevisionNoteChange,
}: {
  order: DesignOrderRecord;
  product?: ProjectProductLinkRecord | null;
  sampleFeeLabel: string;
  sampleFeeLink?: { href: string; label: string } | null;
  revisionNote: string;
  onRevisionNoteChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const details = (order.details ?? {}) as Record<string, unknown>;
  const sampleQuantity = details.sampleQuantity == null ? "" : String(details.sampleQuantity);
  const requirementLine = product ? projectProductToRequirementLine(product) : null;

  return (
    <div className="space-y-4">
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <ReadOnlyField
            label={t("Design type")}
            annotationLabel={t("Design type")}
            value={
              order.developmentTarget
                ? t(labelOf(DESIGN_DEVELOPMENT_TARGETS, order.developmentTarget) ?? "Not set")
                : t("Not set")
            }
            revisionNote={revisionNote}
            onRevisionNoteChange={onRevisionNoteChange}
          />
          <ReadOnlyField
            label={t("Sample quantity")}
            annotationLabel={t("Sample quantity")}
            value={sampleQuantity || t("Not set")}
            revisionNote={revisionNote}
            onRevisionNoteChange={onRevisionNoteChange}
          />
          <ReadOnlyField
            label={t("Required completion")}
            annotationLabel={t("Required completion")}
            value={
              <span className="tabular-nums">
                {toDateInputValue(order.dueDate) || t("Not set")}
              </span>
            }
            revisionNote={revisionNote}
            onRevisionNoteChange={onRevisionNoteChange}
          />
          <ReadOnlyField
            label={t("Sample fee status")}
            annotationLabel={t("Sample fee status")}
            value={
              <span className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 truncate">{sampleFeeLabel || t("Not set")}</span>
                {sampleFeeLink ? (
                  <Link
                    to={sampleFeeLink.href}
                    className="min-w-0 shrink-0 truncate text-blue-500 hover:underline"
                  >
                    {sampleFeeLink.label}
                  </Link>
                ) : null}
              </span>
            }
            revisionNote={revisionNote}
            onRevisionNoteChange={onRevisionNoteChange}
          />
        </div>
      </FieldGroup>
      {requirementLine ? (
        <div aria-readonly="true">
          <Accordion multiple defaultValue={["requirement"]} className="w-full">
            <AccordionItem value="requirement" className="overflow-hidden rounded-xl border bg-card">
              <AccordionTrigger className="px-5 py-3 text-sm hover:no-underline!">
                {t("Product requirement")}
              </AccordionTrigger>
              <AccordionContent className="p-0">
                <RequirementLineCard
                  line={requirementLine}
                  index={0}
                  products={[]}
                  onChange={() => {}}
                  removable={false}
                  hideHeader
                  bare
                  readOnly
                  revisionNote={revisionNote}
                  onRevisionNoteChange={onRevisionNoteChange}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      ) : null}
    </div>
  );
}

type DesignConfirmValues = {
  projectProductId: string;
  revisionNote: string;
  savedAt: string | null;
};

const emptyDesignConfirmValues = (projectProductId: string): DesignConfirmValues => ({
  projectProductId,
  revisionNote: "",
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
  const { expenses } = useExpenses();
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
              revisionNote: linked.businessConfirmRemark ?? "",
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
  const setOrderValues = (orderId: string, patch: Partial<DesignConfirmValues>) =>
    setValuesByOrder((current) => ({
      ...current,
      [orderId]: {
        ...(current[orderId] ?? emptyDesignConfirmValues(projectProductId)),
        ...patch,
      },
    }));
  const isOrderValid = (values: DesignConfirmValues) => !!values.projectProductId;

  /** 进度口径：只读内容不计入；每张设计单只有「确认/未确认」两态，确认即完成。 */
  const isOrderConfirmed = (order: DesignOrderRecord) =>
    confirmations?.some(
      (row) =>
        row.designOrderId === order.id &&
        (row.businessConfirmResult === "passed" ||
          (!row.businessConfirmResult && row.contentConfirmed)),
    ) ?? false;
  const progressValues = candidateOrders.map(isOrderConfirmed);
  useItemFormProgress(progressValues, onProgressChange);

  const submitOrder = async (order: DesignOrderRecord) => {
    if (submittingRef.current) return;
    const values = valuesFor(order.id);
    if (!isOrderValid(values)) {
      toast.error(t("Operation failed"), { description: t("Required fields") });
      return;
    }
    const remark = values.revisionNote.trim();
    const result = remark ? "revision" : "passed";
    submittingRef.current = order.id;
    setSubmittingOrderId(order.id);
    try {
      const linked = confirmations?.find((row) => row.designOrderId === order.id) ?? null;
      const input = {
        projectId: projectId ?? null,
        projectProductId: values.projectProductId || order.projectProductId || projectProductId || null,
        sourceTaskId: taskId ?? null,
        designOrderId: order.id,
        contentConfirmed: !remark,
        businessConfirmResult: result,
        businessConfirmRemark: remark || null,
      };
      if (linked) await updateDesignConfirmation(linked.id, input);
      else await createDesignConfirmation(input);
      const confirmedCount = candidateOrders.filter((o) =>
        o.id === order.id ? result === "passed" : isOrderConfirmed(o),
      ).length;
      const nextProgress = {
        filled: confirmedCount,
        total: candidateOrders.length,
        percent:
          candidateOrders.length === 0
            ? 0
            : Math.round((confirmedCount / candidateOrders.length) * 100),
      };
      await Promise.all([syncItemFormStatus(taskId, nextProgress), mutate()]);
      toast.success(t(result === "passed" ? "Confirmed" : "Needs revision"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = null;
      setSubmittingOrderId(null);
    }
  };

  const productOf = (order: DesignOrderRecord) =>
    products?.find((item) => item.id === order.projectProductId) ?? null;
  const sampleFeeOf = (order: DesignOrderRecord) => {
    const expense =
      expenses.find((item) => item.id === order.sampleFeeExpenseId) ??
      expenses
        .filter(
          (item) =>
            item.type === "sample_fee" && item.projectId === (order.projectId ?? projectId),
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const status = expense?.status ?? order.sampleFeeStatus ?? "none";
    return {
      label:
        status === "paid" ? t("Paid") : status === "pending" ? t("Pending") : t("No expense"),
      link: expense ? { href: `/apps/expenses/${expense.id}`, label: expense.number } : null,
    };
  };
  const activeOrder =
    candidateOrders.find((order) => order.id === activeOrderId) ?? candidateOrders[0] ?? null;
  const formTabs = candidateOrders.map((order, index) => {
    const product = productOf(order);
    const linked = confirmations?.find((row) => row.designOrderId === order.id) ?? null;
    const fee = sampleFeeOf(order);
    const orderLabel = `${t("Design order")} ${index + 1}`;
    return {
      value: order.id,
      label: (
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">{orderLabel}</span>
          {linked?.businessConfirmResult === "passed" ? (
            <Check className="size-3.5 shrink-0 text-emerald-500" aria-label={t("Confirmed")} />
          ) : null}
          {linked?.businessConfirmResult === "revision" ? (
            <MessageSquare
              className="size-3.5 shrink-0 text-amber-500"
              aria-label={t("Needs revision")}
            />
          ) : null}
          {linked?.businessConfirmResult === "rejected" ? (
            <X className="size-3.5 shrink-0 text-destructive" aria-label={t("Rejected")} />
          ) : null}
        </span>
      ),
      content: (
        <DesignOrderFormView
          order={order}
          product={product}
          sampleFeeLabel={fee.label}
          sampleFeeLink={fee.link}
          revisionNote={valuesFor(order.id).revisionNote}
          onRevisionNoteChange={(revisionNote) => setOrderValues(order.id, { revisionNote })}
        />
      ),
    };
  });

  if (isLoading || productsLoading || ordersLoading) return <Loading className="min-h-40" />;

  return (
    <AnnotationReadsProvider taskId={taskId}>
    <>
    <div className="space-y-4">
      <ProjectProductTabs
        value={projectProductId}
        onChange={setProjectProductId}
        options={products ?? []}
        projectId={projectId}
        taskId={taskId}
        allowCreate={false}
        actions={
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
        }
      />

      <FormWithTabs
        tabs={formTabs}
        value={activeOrder?.id ?? ""}
        onValueChange={setActiveOrderId}
        tabsLabel={t("Business design order")}
        tabsListClassName="w-fit! justify-start!"
        empty={t("No design order")}
        actions={
          activeOrder ? (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <ButtonSaveDemo
                type="button"
                disabled={!isOrderValid(valuesFor(activeOrder.id)) || submittingOrderId === activeOrder.id}
                loading={submittingOrderId === activeOrder.id}
                onClick={() => void submitOrder(activeOrder)}
              >
                {t("Confirm")}
              </ButtonSaveDemo>
            </div>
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
    </AnnotationReadsProvider>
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
