"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import useSWR from "swr";
import { Plus, Trash2 } from "lucide-react";

import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { getFetcher, putFetcher } from "@/api/global-fetcher";
import {
  promoteProjectProduct,
  revalidateProductMaster,
  useProductMasters,
  useProjectProducts,
  type ProjectProductLinkRecord,
} from "@/api/products/product-master";
import {
  createDesignOrder,
  createSampleOrder,
  createSampleRequest,
  updateDesignOrder,
  updateSampleOrder,
  updateSampleRequest,
  useDesignOrders,
  useSampleOrders,
  useSampleRequests,
} from "@/api/sample-stage/use-sample-stage";
import {
  syncItemFormStatus,
  useItemFormProgress,
  type ItemFormProgress,
} from "@/api/workspace/item-form-status";
import { toDateInputValue } from "./expense-item-form";

type ProgressHandler = (progress: ItemFormProgress) => void;

const SAMPLE_TYPES = [
  { value: "new_development", label: "New development sample" },
  { value: "pre_production_confirmation", label: "Pre-production confirmation sample" },
  { value: "lab_test", label: "Lab test sample" },
  { value: "mold_seed", label: "Mold seed sample" },
  { value: "3d_hand_painted", label: "3D hand-painted sample" },
  { value: "other", label: "Other sample" },
] as const;

const DESIGN_WORK_TYPES = [
  { value: "design", label: "Design" },
  { value: "3d", label: "3D printing" },
  { value: "mold", label: "Mold task" },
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

function SaveRow({ disabled, submitting }: { disabled: boolean; submitting: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="flex justify-end">
      <ButtonSaveDemo type="submit" disabled={disabled || submitting}>
        {submitting ? "…" : t("Save")}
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

/** 设计 / 3D / 模种共用一张设计单：只填本环节输出，不重录产品需求字段。 */
export function DesignOrderItemForm({
  taskId,
  projectId,
  workType,
  onProgressChange,
}: {
  taskId?: string;
  projectId?: string;
  workType?: string;
  onProgressChange?: ProgressHandler;
}) {
  const { t } = useTranslation();
  const { data: products, isLoading: productsLoading } = useProjectProducts({ projectId });
  const { data: orders, isLoading, mutate } = useDesignOrders({ projectId, sourceTaskId: taskId });
  const linked = orders?.[0];
  const [values, setValues] = useState({
    projectProductId: "",
    workType: workType ?? "design",
    dueDate: "",
    deliverables: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const progress = useItemFormProgress(
    [values.projectProductId, values.workType, values.dueDate, values.deliverables],
    onProgressChange,
  );

  useEffect(() => {
    if (linked) {
      setValues({
        projectProductId: linked.projectProductId ?? "",
        workType: linked.workType || "design",
        dueDate: toDateInputValue(linked.dueDate),
        deliverables: linked.deliverables ?? "",
      });
      return;
    }
    if (!values.projectProductId && products?.length) {
      setValues((current) => ({ ...current, projectProductId: products[0].id }));
    }
  }, [linked, products]);

  const set = (patch: Partial<typeof values>) => setValues((current) => ({ ...current, ...patch }));
  const valid = !!values.projectProductId && !!values.workType && !!values.dueDate && !!values.deliverables.trim();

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
        workType: values.workType,
        dueDate: toIsoDate(values.dueDate),
        deliverables: values.deliverables.trim(),
        status: complete ? "approved" : "draft",
      };
      if (linked) await updateDesignOrder(linked.id, input);
      else await createDesignOrder(input);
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
          <FieldLabel>{t("Work type")}</FieldLabel>
          <Select value={values.workType} onValueChange={(workType) => set({ workType: workType ?? "" })}>
            <SelectTrigger>
              <SelectValue>{t(labelOf(DESIGN_WORK_TYPES, values.workType) ?? "Work type")}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {DESIGN_WORK_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>{t(type.label)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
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
          <FieldLabel htmlFor="design-deliverables">{t("Deliverables")}</FieldLabel>
          <Textarea
            id="design-deliverables"
            rows={3}
            value={values.deliverables}
            onChange={(event) => set({ deliverables: event.target.value })}
          />
        </Field>
      </FieldGroup>
      <SaveRow disabled={!valid} submitting={submitting} />
    </form>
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
