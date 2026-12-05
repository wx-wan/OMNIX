"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ChevronDown, FileText, Layers3, Package, Plus, Trash2 } from "lucide-react";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import Lightbox, { type ControllerRef } from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import InputNumber, { formatCurrency } from "@/components/ui/input-number";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { useProjectProducts, type ProjectProductLinkRecord } from "@/api/products/product-master";
import {
  autoFillWeightRates,
  calculateQuotation,
  defaultQuotationValues,
  round2,
  type CostModel,
  type QuotationCostLine,
  type QuotationFormValues,
  type QuotationPricingInput,
  type QuotationProcessInput,
  type QuotationSummary,
} from "@/api/quotations/calculation";
import {
  createQuotation,
  findQuotationForTask,
  updateQuotation,
  useQuotations,
} from "@/api/quotations/use-quotations";
import {
  useQuotationLines,
  type QuotationLineInput,
  type QuotationLineRecord,
} from "@/api/quotations/use-quotation-lines";
import { useCostModel } from "@/api/settings/use-cost-model";
import {
  itemFormIntentFromProgress,
  syncItemFormStatus,
  useItemFormProgress,
  type ItemFormProgress,
} from "@/api/workspace/item-form-status";
import { projectProductToRequirementLine } from "@/api/products/product-task-form";

/** 进度计数：0 也是有效赋值，只有非有限数字才视为未填。 */
const filledNumber = (value: number) => (Number.isFinite(value) ? value : "");
const money = formatCurrency;

/** 右侧核价总结可编辑字段（提成/毛利/税率/汇率/数量/最终价）。 */
export type PricingEditor = (patch: Partial<QuotationPricingInput>) => void;

type ExtraGroup = "extraMaterialLines" | "extraAuxiliaryLines" | "extraOtherLines";

/** 报价表单进度：必填/关键控件逐项计数，可选备注不计入。 */
const quotationProgressValues = (values: QuotationFormValues): unknown[] => [
  values.productName,
  values.mode,
  filledNumber(values.weight),
  ...(values.mode === "vinyl"
    ? [values.hardness]
    : [
        values.material,
        values.color,
        values.shore,
        values.machine,
        filledNumber(values.cycleSeconds),
        filledNumber(values.cavities),
        values.workMode,
      ]),
  filledNumber(values.processes.padPrintCount),
  filledNumber(values.processes.oilCoefficient),
  values.processes.difficulty,
  filledNumber(values.pricing.margin),
  filledNumber(values.pricing.taxRate),
  filledNumber(values.pricing.quantity),
];

/** 前端工作台的部件行草稿：完整核算输入 + 单装用量。 */
type ComponentDraft = {
  key: string;
  projectProductId: string;
  componentNo: string;
  values: QuotationFormValues;
  unitQuantity: number;
  images: string[];
};

const nextComponentNo = (index: number) => String.fromCharCode(65 + (index % 26));

const stringList = (raw: unknown): string[] =>
  Array.isArray(raw) ? raw.filter((item): item is string => typeof item === "string" && !!item) : [];

const costLines = (raw: unknown): QuotationCostLine[] =>
  Array.isArray(raw)
    ? raw
        .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
        .map((item) => ({
          id: typeof item.id === "string" ? item.id : Math.random().toString(36).slice(2),
          name: typeof item.name === "string" ? item.name : "",
          quantity: Number(item.quantity) || 0,
          unitPrice: Number(item.unitPrice) || 0,
        }))
    : [];

/** 从产品需求继承字段，生成一个部件的初始核算输入。 */
function buildComponentFromProduct(
  pp: ProjectProductLinkRecord,
  costModel: CostModel,
  customerId: string,
): ComponentDraft {
  const req = (pp.processRequirements ?? {}) as Record<string, unknown>;
  const reqStr = (key: string) => (typeof req[key] === "string" ? (req[key] as string) : "");
  const reqNum = (key: string) => {
    const value = Number(req[key]);
    return Number.isFinite(value) ? value : 0;
  };
  const processKeys = new Set([
    ...(pp.processes?.map((item) => item.processKey) ?? []),
    ...(pp.product?.processes ?? []),
    ...(Array.isArray(req.processes) ? (req.processes as string[]) : []),
  ]);
  const isInjection = processKeys.has("injection");
  const hardnessValue = reqNum("hardness");
  const quantity = pp.demandQuantity ?? reqNum("quantity");
  const contractPrice = pp.targetPrice ?? reqNum("price");

  const base = defaultQuotationValues(costModel);
  const values = autoFillWeightRates(
    {
      ...base,
      productName: pp.customerProductName || pp.product?.name || "",
      mode: isInjection ? "injection" : "vinyl",
      weight: reqNum("weight") || base.weight,
      hardness: isInjection ? base.hardness : hardnessValue >= 50 ? "硬" : "软",
      shore: isInjection && hardnessValue > 0 ? String(hardnessValue) : base.shore,
      material: reqStr("material") || base.material,
      color: reqStr("materialColor") === "transparent" ? "透明" : "实色",
      pricing: {
        ...base.pricing,
        quantity: quantity > 0 ? quantity : base.pricing.quantity,
        contractPrice: contractPrice > 0 ? contractPrice : base.pricing.contractPrice,
      },
      customerId,
    },
    costModel,
  );

  return { key: pp.id, projectProductId: pp.id, componentNo: "A", values, unitQuantity: 1, images: [] };
}

/** 从后端明细行恢复部件草稿（calc 里含完整核算输入快照）。 */
function componentFromServerLine(
  line: QuotationLineRecord,
  costModel: CostModel,
  customerId: string,
): ComponentDraft {
  const base = defaultQuotationValues(costModel);
  const calc = (line.calc ?? {}) as Partial<QuotationFormValues> & Record<string, unknown>;
  const values: QuotationFormValues = {
    ...base,
    ...calc,
    processes: { ...base.processes, ...calc.processes },
    packaging: { ...base.packaging, ...calc.packaging },
    overhead: { ...base.overhead, ...calc.overhead },
    pricing: { ...base.pricing, ...calc.pricing },
    extraMaterialLines: costLines(calc.extraMaterialLines),
    extraAuxiliaryLines: costLines(calc.extraAuxiliaryLines),
    extraOtherLines: costLines(calc.extraOtherLines),
    productName: line.name || (calc.productName as string) || "",
    mode: (line.mode as QuotationFormValues["mode"]) ?? (calc.mode as QuotationFormValues["mode"]) ?? "vinyl",
    weight: line.weight ?? (calc.weight as number) ?? base.weight,
    material: line.material ?? (calc.material as string) ?? base.material,
    color: line.color ?? (calc.color as string) ?? base.color,
    hardness: line.hardness ?? (calc.hardness as string) ?? base.hardness,
    shore: line.shore ?? (calc.shore as string) ?? base.shore,
    customerId,
  };
  return {
    key: line.id,
    projectProductId: line.projectProductId ?? "",
    componentNo: line.componentNo ?? "A",
    values,
    unitQuantity: line.unitQuantity ?? 1,
    images: stringList(calc.componentImages ?? calc.images),
  };
}

/** 需求图片集合（需求参考图 + logo 图 + 需求文件），供首列缩略图堆叠展示。 */
type RequirementImages = {
  demand: string[];
  logo: string[];
  files: { name: string; url: string; fileType?: string }[];
};

/** 缩略图堆叠：需求参考图为主图，logo/文件以计数角标叠加；点击用图片查看器查看全部图片。 */
function ImageStack({ images }: { images: RequirementImages }) {
  const { t } = useTranslation();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const controllerRef = useRef<ControllerRef>(null);
  const primary = images.demand[0] ?? images.logo[0];
  const extra = Math.max(0, images.demand.length - 1) + images.logo.length + images.files.length;
  const isImage = (file: { name: string; url: string; fileType?: string }) =>
    file.fileType?.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(file.name || file.url);
  const slides = [
    ...images.demand.map((url) => ({ src: url })),
    ...images.logo.map((url) => ({ src: url })),
    ...images.files.filter(isImage).map((file) => ({ src: file.url, alt: file.name })),
  ];

  // 图片查看器默认只支持 ←/→ 切换，这里补 ↑/↓ 键上下切换。
  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        controllerRef.current?.prev();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        controllerRef.current?.next();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightboxIndex]);

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-label={t("Product images")}
        title={t("View all")}
        onClick={(event) => {
          event.stopPropagation();
          if (slides.length) setLightboxIndex(0);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.stopPropagation();
            if (slides.length) setLightboxIndex(0);
          }
        }}
        className="relative size-10 shrink-0 cursor-pointer"
      >
        {primary ? (
          <img
            src={primary}
            alt=""
            className="size-10 rounded-md border border-border object-cover"
          />
        ) : (
          <div className="flex size-10 items-center justify-center rounded-md border border-dashed border-border bg-muted/40">
            <FileText className="size-4 text-muted-foreground" />
          </div>
        )}
        {extra > 0 ? (
          <span
            className="absolute -bottom-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-[10px] font-medium leading-none text-background"
            title={`+${extra}`}
          >
            {extra}
          </span>
        ) : null}
      </div>

      <Lightbox
        open={lightboxIndex !== null}
        index={lightboxIndex ?? 0}
        close={() => setLightboxIndex(null)}
        slides={slides}
        plugins={[Zoom]}
        zoom={{ maxZoomPixelRatio: 4 }}
        controller={{ ref: controllerRef, closeOnBackdropClick: true }}
      />
    </>
  );
}

/** 部件行左侧图标即上传入口：点击选图，URL 随明细行 calc 保存。 */
function ComponentImageButton({
  value,
  onChange,
}: {
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const upload = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        const response = await fetch("/api/upload", { method: "POST", body: form });
        if (!response.ok) throw new Error("Upload failed");
        const result = (await response.json()) as { url?: string };
        if (result.url) urls.push(result.url);
      }
      if (urls.length) onChange([...value, ...urls]);
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label={t("Upload images")}
        title={t("Component image")}
        disabled={uploading}
        onClick={(event) => {
          event.stopPropagation();
          inputRef.current?.click();
        }}
        className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-card disabled:opacity-60"
      >
        {value[0] ? (
          <img src={value[0]} alt="" className="size-full object-cover" />
        ) : (
          <Package className="size-4 text-muted-foreground" strokeWidth={1.75} />
        )}
        {value.length > 1 ? (
          <span className="absolute bottom-0 right-0 bg-foreground/80 px-1 text-[10px] font-medium leading-4 text-background">
            {value.length}
          </span>
        ) : null}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          void upload(Array.from(event.target.files ?? []));
          event.currentTarget.value = "";
        }}
      />
    </>
  );
}

type NumberFieldProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  step?: number;
  min?: number;
  max?: number;
  precision?: number;
  thousands?: boolean;
  mode?: "decimal" | "percent";
  trimTrailingZeros?: boolean;
};

function NumberField({
  label,
  value,
  onChange,
  suffix,
  step,
  min,
  max,
  precision = 2,
  thousands,
  mode = "decimal",
  trimTrailingZeros,
}: NumberFieldProps) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <InputNumber
        value={value}
        onValueChange={onChange}
        step={step ?? (precision === 0 ? 1 : 10 ** -precision)}
        min={min}
        max={max}
        suffix={suffix}
        precision={precision}
        thousands={thousands}
        mode={mode}
        trimTrailingZeros={trimTrailingZeros}
      />
    </Field>
  );
}

type SemanticFieldProps = Omit<
  NumberFieldProps,
  "precision" | "thousands" | "mode" | "trimTrailingZeros" | "step"
>;

const MoneyField = (props: SemanticFieldProps) => (
  <NumberField {...props} precision={2} thousands step={0.01} />
);

const IntegerField = (props: SemanticFieldProps) => (
  <NumberField {...props} precision={0} thousands step={1} />
);

type DecimalFieldProps = Omit<
  NumberFieldProps,
  "mode" | "thousands" | "trimTrailingZeros"
> & { precision?: number; step?: number };

const DecimalField = ({ precision = 2, step = 0.01, ...props }: DecimalFieldProps) => (
  <NumberField {...props} precision={precision} step={step} trimTrailingZeros />
);

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select value={value} onValueChange={(next) => onChange(next ?? "")}>
        <SelectTrigger className="h-8">
          <SelectValue>{options.find((option) => option.value === value)?.label ?? value}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** 数值摘要行：标签左、金额右，用于卡片内自动核算的小计与自由行金额。 */
function ResultRow({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 text-sm", className)}>
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

function SubTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("text-[11px] font-medium uppercase tracking-wide text-muted-foreground", className)}>
      {children}
    </div>
  );
}

/** 分栏里自由新增的明细行：名称 + 数量 + 单价 + 金额，可删除。 */
function ExtraLineRow({
  line,
  onPatch,
  onRemove,
}: {
  line: QuotationCostLine;
  onPatch: (patch: Partial<QuotationCostLine>) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2 rounded-lg border border-dashed border-border p-3">
      <div className="flex items-center gap-2">
        <Input
          aria-label={t("Name")}
          value={line.name}
          onChange={(event) => onPatch({ name: event.target.value })}
          placeholder={t("Name")}
          className="h-8 min-w-0 flex-1"
        />
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t("Remove")} onClick={onRemove}>
          <Trash2 className="size-4" />
        </Button>
      </div>
      <IntegerField label={t("Quantity")} value={line.quantity} onChange={(quantity) => onPatch({ quantity })} />
      <MoneyField label={t("Unit price")} value={line.unitPrice} onChange={(unitPrice) => onPatch({ unitPrice })} />
      <ResultRow label={t("Amount")} value={money(line.quantity * line.unitPrice)} />
    </div>
  );
}

/** 右侧「产品核价总结」的输入与推导结果（按当前需求聚合，成本基准口径）。 */
function requirementSummary(lines: ComponentDraft[], costModel: CostModel): QuotationSummary {
  const pricing = lines[0]?.values.pricing ?? defaultQuotationValues(costModel).pricing;
  let totalCost = 0;
  for (const line of lines) {
    totalCost = round2(totalCost + calculateQuotation(line.values, costModel).totalCost * line.unitQuantity);
  }
  const margin = pricing.margin;
  const exTaxPrice = round2(totalCost * (1 + margin));
  const taxIncludedPrice = round2(exTaxPrice * (1 + pricing.taxRate));
  const usdMinPrice = round2(pricing.usdMinRate > 0 ? taxIncludedPrice / pricing.usdMinRate : 0);
  const usdMaxPrice = round2(pricing.usdMaxRate > 0 ? taxIncludedPrice / pricing.usdMaxRate : 0);
  const salesAmount = round2(pricing.contractPrice * pricing.quantity);
  const orderGrossProfit = round2((pricing.contractPrice - totalCost) * pricing.quantity);
  return {
    totalCost,
    margin,
    taxRate: pricing.taxRate,
    usdMinRate: pricing.usdMinRate,
    usdMaxRate: pricing.usdMaxRate,
    quantity: pricing.quantity,
    contractPrice: pricing.contractPrice,
    commissionRate: pricing.commissionRate,
    grossProfit: round2(totalCost * margin),
    exTaxPrice,
    taxIncludedPrice,
    usdMinPrice,
    usdMaxPrice,
    salesAmount,
    orderGrossProfit,
    commission: round2(orderGrossProfit * pricing.commissionRate),
  };
}

/**
 * 事项详情「价格核算」：form03 分栏布局。
 * 顶部按产品需求分 Tab；每个需求下分三栏——①原料+工序成本 ②辅料成本 ③其他成本，每栏可自由新增明细行；
 * 右侧核价总结（放在事项概况下方）通过 onSummaryChange / pricingEditorRef 上抛给事项详情。
 */
export function QuotationItemForm({
  taskId,
  projectId,
  customerId,
  onProgressChange,
  onSummaryChange,
  onImagesChange,
  pricingEditorRef,
}: {
  taskId?: string;
  projectId?: string;
  customerId?: string | null;
  onProgressChange?: (progress: ItemFormProgress) => void;
  onSummaryChange?: (summary: QuotationSummary | null) => void;
  onImagesChange?: (images: string[]) => void;
  pricingEditorRef?: RefObject<PricingEditor | null>;
}) {
  const { t } = useTranslation();
  const { quotations, mutate } = useQuotations();
  const { data: productLinks, isLoading } = useProjectProducts({ projectId: projectId ?? "" });
  const { costModel } = useCostModel();
  const [lines, setLines] = useState<ComponentDraft[]>([]);
  const [focusedProductId, setFocusedProductId] = useState<string>("");
  const [openRequirements, setOpenRequirements] = useState<string[]>([]);
  const [openComponents, setOpenComponents] = useState<string[]>([]);
  const [openCosts, setOpenCosts] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const initializedRef = useRef(false);

  const linked = findQuotationForTask(quotations, taskId, projectId);
  const { data: serverLines } = useQuotationLines(linked?.id ?? null);

  const progress = useItemFormProgress(
    lines.flatMap((line) => quotationProgressValues(line.values)),
    onProgressChange,
  );

  const projectName = productLinks?.[0]?.project?.name ?? productLinks?.[0]?.project?.no ?? "";

  // 每个需求的首列图片集合（需求参考图 + logo 图 + 需求文件）。
  const ppImages = useMemo(() => {
    const map = new Map<string, RequirementImages>();
    for (const pp of productLinks ?? []) {
      const req = projectProductToRequirementLine(pp);
      map.set(pp.id, {
        demand: req.demandImages,
        logo: req.logoImages,
        files: req.attachments.map((file) => ({ name: file.name, url: file.url, fileType: file.fileType })),
      });
    }
    return map;
  }, [productLinks]);

  // 首次初始化：优先回填已保存的明细行，否则从产品需求生成初始部件。
  useEffect(() => {
    if (initializedRef.current || isLoading || !productLinks) return;
    if (linked && serverLines === undefined) return; // 等待明细行加载
    initializedRef.current = true;
    const customerIdValue = customerId ?? "";
    if (serverLines?.length) {
      const restored = serverLines.map((line) => componentFromServerLine(line, costModel, customerIdValue));
      setLines(restored);
      setOpenRequirements(restored.map((line) => line.projectProductId).filter(Boolean));
      setOpenComponents(restored.map((line) => line.key));
      setFocusedProductId(restored[0]?.projectProductId ?? "");
    } else {
      const initial = productLinks.map((pp) => buildComponentFromProduct(pp, costModel, customerIdValue));
      setLines(initial);
      setOpenRequirements(productLinks.map((pp) => pp.id));
      setOpenComponents(initial.map((line) => line.key));
      setFocusedProductId(productLinks[0]?.id ?? "");
    }
  }, [productLinks, isLoading, serverLines, linked, costModel, customerId]);

  // 上抛右侧核价总结数据。
  useEffect(() => {
    if (!onSummaryChange) return;
    const ppLines = lines.filter((line) => line.projectProductId === focusedProductId);
    onSummaryChange(ppLines.length ? requirementSummary(ppLines, costModel) : null);
  }, [lines, focusedProductId, costModel, onSummaryChange]);

  // 右侧产品汇总展示当前需求的需求参考图。
  useEffect(() => {
    if (!onImagesChange) return;
    onImagesChange(ppImages.get(focusedProductId)?.demand ?? []);
  }, [focusedProductId, ppImages, onImagesChange]);

  // 暴露定价编辑入口（右侧核价总结调用）。
  useEffect(() => {
    if (!pricingEditorRef) return;
    pricingEditorRef.current = (patch) => {
      setLines((prev) =>
        prev.map((line) =>
          line.projectProductId === focusedProductId
            ? { ...line, values: { ...line.values, pricing: { ...line.values.pricing, ...patch } } }
            : line,
        ),
      );
    };
  }, [pricingEditorRef, focusedProductId]);

  const summary = useMemo(() => {
    const byProduct = new Map<string, number>();
    let totalCost = 0;
    for (const line of lines) {
      const calc = calculateQuotation(line.values, costModel);
      totalCost = round2(totalCost + calc.totalCost * line.unitQuantity);
      byProduct.set(
        line.projectProductId,
        round2((byProduct.get(line.projectProductId) ?? 0) + calc.exTaxPrice * line.unitQuantity),
      );
    }
    let totalPrice = 0;
    for (const [ppId, subtotal] of byProduct) {
      const pp = productLinks?.find((item) => item.id === ppId);
      totalPrice = round2(totalPrice + subtotal * (pp?.demandQuantity ?? 1));
    }
    return { totalCost, totalPrice };
  }, [lines, costModel, productLinks]);

  const patchField = (key: string, field: keyof QuotationFormValues, value: string | number | null) => {
    setLines((prev) =>
      prev.map((line) =>
        line.key === key ? { ...line, values: { ...line.values, [field]: value ?? "" } } : line,
      ),
    );
  };

  const patchWeight = (key: string, weight: number) => {
    setLines((prev) =>
      prev.map((line) =>
        line.key === key ? { ...line, values: autoFillWeightRates({ ...line.values, weight }, costModel) } : line,
      ),
    );
  };

  const patchProcess = (key: string, field: keyof QuotationProcessInput, value: string | number | null) => {
    setLines((prev) =>
      prev.map((line) =>
        line.key === key
          ? { ...line, values: { ...line.values, processes: { ...line.values.processes, [field]: value ?? "" } } }
          : line,
      ),
    );
  };

  const patchPackaging = (key: string, field: keyof QuotationFormValues["packaging"], value: number) => {
    setLines((prev) =>
      prev.map((line) =>
        line.key === key
          ? { ...line, values: { ...line.values, packaging: { ...line.values.packaging, [field]: value } } }
          : line,
      ),
    );
  };

  const patchOverhead = (key: string, field: keyof QuotationFormValues["overhead"], value: number) => {
    setLines((prev) =>
      prev.map((line) =>
        line.key === key
          ? { ...line, values: { ...line.values, overhead: { ...line.values.overhead, [field]: value } } }
          : line,
      ),
    );
  };

  const patchExtraLine = (key: string, group: ExtraGroup, lineId: string, patch: Partial<QuotationCostLine>) => {
    setLines((prev) =>
      prev.map((line) =>
        line.key === key
          ? {
              ...line,
              values: {
                ...line.values,
                [group]: line.values[group].map((item) => (item.id === lineId ? { ...item, ...patch } : item)),
              },
            }
          : line,
      ),
    );
  };

  const removeExtraLine = (key: string, group: ExtraGroup, lineId: string) => {
    setLines((prev) =>
      prev.map((line) =>
        line.key === key
          ? {
              ...line,
              values: { ...line.values, [group]: line.values[group].filter((item) => item.id !== lineId) },
            }
          : line,
      ),
    );
  };

  const addLine = (pp: ProjectProductLinkRecord) => {
    const existing = lines.filter((line) => line.projectProductId === pp.id).length;
    const base = buildComponentFromProduct(pp, costModel, customerId ?? "");
    const componentNo = nextComponentNo(existing);
    const name = base.values.productName || t("Component");
    const nextLine = {
      ...base,
      key: `${pp.id}-${componentNo}-${Date.now()}`,
      componentNo,
      values: { ...base.values, productName: existing > 0 ? `${name}-${componentNo}` : name },
    };
    setLines((prev) => {
      const lastIndex = prev.reduce(
        (found, line, index) => (line.projectProductId === pp.id ? index : found),
        -1,
      );
      if (lastIndex < 0) return [...prev, nextLine];
      return [...prev.slice(0, lastIndex + 1), nextLine, ...prev.slice(lastIndex + 1)];
    });
  };

  const removeLine = (key: string) => {
    setLines((prev) => prev.filter((line) => line.key !== key));
  };

  const patchImages = (key: string, images: string[]) => {
    setLines((prev) => prev.map((line) => (line.key === key ? { ...line, images } : line)));
  };

  const submit = async () => {
    if (submittingRef.current) return;
    if (!lines.length || lines.some((line) => !line.values.productName.trim())) {
      toast.error(t("Operation failed"), { description: t("Product name") });
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const lineInputs: QuotationLineInput[] = lines.map((line, index) => {
        const next = autoFillWeightRates({ ...line.values, productName: line.values.productName.trim() }, costModel);
        const calculated = calculateQuotation(next, costModel);
        return {
          projectProductId: line.projectProductId,
          position: index,
          componentNo: line.componentNo,
          name: next.productName,
          mode: next.mode,
          material: next.material,
          color: next.color,
          hardness: next.hardness,
          shore: next.shore,
          weight: next.weight,
          process: next.processes,
          unitQuantity: line.unitQuantity,
          unitCost: calculated.totalCost,
          unitPrice: calculated.exTaxPrice,
          calc: { ...next, ...calculated, componentImages: line.images },
          note: next.notes,
        };
      });
      const payload = {
        customerId: customerId ?? null,
        projectId: projectId ?? null,
        calculation: { sourceTaskId: taskId, projectId: projectId ?? null },
        lines: lineInputs,
        amount: summary.totalPrice,
        notes: lines[0]?.values.productName.trim() ?? "",
      };
      if (linked) await updateQuotation(linked.id, payload);
      else await createQuotation(payload);
      await Promise.all([
        syncItemFormStatus(
          taskId,
          progress,
          itemFormIntentFromProgress(progress) === "completed" ? "done" : "in_progress",
        ),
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

  if (isLoading) return <Loading className="min-h-40" />;

  const modeOptions = [
    { value: "vinyl", label: t("Vinyl") },
    { value: "injection", label: t("Injection") },
  ];
  const hardnessOptions = [
    { value: "软", label: t("Soft") },
    { value: "硬", label: t("Hard") },
  ];
  const materialOptions = ["PP", "ABS", "PS", "POM", "TPR", "PVC"].map((value) => ({ value, label: value }));
  const colorOptions = [
    { value: "实色", label: t("Solid") },
    { value: "透明", label: t("Transparent") },
  ];
  const shoreOptions = ["0", "10", "20", "30", "35", "40", "50", "60", "70", "80", "90"].map((value) => ({
    value,
    label: `${value}°`,
  }));
  const difficultyOptions = [
    { value: "big_order", label: t("Big order") },
    { value: "simple", label: t("Simple") },
    { value: "complex", label: t("Complex") },
    { value: "super_complex", label: t("Super complex") },
  ];
  const machineOptions = ["330T", "260T", "230T", "160T", "120T"].map((value) => ({ value, label: value }));
  const workModeOptions = [
    { value: "auto", label: t("Automatic") },
    { value: "semi", label: t("Semi-automatic") },
  ];

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {projectName ? (
        <p className="text-sm text-muted-foreground">
          {t("Project")}: {projectName}
        </p>
      ) : null}

      <Accordion multiple value={openRequirements} onValueChange={(value) => setOpenRequirements(value as string[])} className="w-full -space-y-1">
        {(productLinks ?? []).map((pp) => {
          const ppLines = lines.filter((line) => line.projectProductId === pp.id);
          const images = ppImages.get(pp.id) ?? { demand: [], logo: [], files: [] };
          const ppCost = ppLines.reduce(
            (sum, line) => sum + calculateQuotation(line.values, costModel).totalCost * line.unitQuantity,
            0,
          );
          return (
            <AccordionItem
              key={pp.id}
              value={pp.id}
              className="overflow-hidden border bg-card first:rounded-t-lg last:rounded-b-lg last:border-b"
            >
              <div className="relative">
                <AccordionTrigger
                  aria-label={t("Toggle requirement")}
                  className="absolute inset-0 z-0 h-full w-full hover:no-underline! [&>svg]:hidden!"
                  onClick={() => setFocusedProductId(pp.id)}
                />
                <div className="pointer-events-none relative z-10 flex w-full items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="pointer-events-auto">
                      <ImageStack images={images} />
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      {pp.sourceTaskId || pp.sourceIssueId ? (
                        <Link
                          to={`/issues/${pp.sourceTaskId ?? pp.sourceIssueId}?kind=${pp.sourceTaskId ? "task" : "issue"}`}
                          className="pointer-events-auto truncate text-left font-medium no-underline! hover:underline!"
                          title={t("Back to product requirement")}
                        >
                          {pp.customerProductName || pp.product?.name || "—"}
                        </Link>
                      ) : (
                        <span className="truncate text-left font-medium">
                          {pp.customerProductName || pp.product?.name || "—"}
                        </span>
                      )}
                      <span className="text-xs font-normal text-muted-foreground">
                        {t("Quantity")}: {pp.demandQuantity ?? "—"}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-semibold tabular-nums">{money(ppCost)}</span>
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                        openRequirements.includes(pp.id) && "rotate-180",
                      )}
                    />
                  </div>
                </div>
              </div>
              <AccordionContent className="p-0">
                <Accordion
                  multiple
                  value={openComponents}
                  onValueChange={(value) => setOpenComponents(value as string[])}
                  className="w-full -space-y-1"
                >
                  {ppLines.map((line) => {
                    const isVinyl = line.values.mode === "vinyl";
                    const calc = calculateQuotation(line.values, costModel);
                    return (
                      <AccordionItem key={line.key} value={line.key} className="overflow-hidden border-t bg-muted/40 last:border-b">
                        <div className="relative flex w-full items-center">
                          <AccordionTrigger
                            aria-label={`${line.values.productName || t("Component")} ${t("Cost")}`}
                            className="absolute inset-0 z-0 h-full w-full hover:no-underline! [&>svg]:hidden!"
                          />
                          <div
                            className={cn(
                              "pointer-events-none relative z-10 flex w-full min-w-0 items-center justify-between gap-3 ps-8 py-3 text-sm",
                              ppLines.length > 1 ? "pe-14" : "pe-4",
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="pointer-events-auto">
                                <ComponentImageButton
                                  value={line.images}
                                  onChange={(images) => patchImages(line.key, images)}
                                />
                              </div>
                              <span className="truncate text-left font-medium">
                                {line.values.productName || t("Component")} {t("Cost")}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-medium tabular-nums">{money(calc.totalCost * line.unitQuantity)}</span>
                              <ChevronDown
                                className={cn(
                                  "size-4 text-muted-foreground transition-transform duration-200",
                                  openComponents.includes(line.key) && "rotate-180",
                                )}
                              />
                            </div>
                          </div>
                          {ppLines.length > 1 ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={t("Remove")}
                              className="absolute right-3 top-1/2 z-20 -translate-y-1/2 hover:text-destructive"
                              onClick={() => removeLine(line.key)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          ) : null}
                        </div>
                        <AccordionContent className="p-0">
                          <Accordion
                            multiple
                            value={openCosts}
                            onValueChange={(value) => setOpenCosts(value as string[])}
                            className="w-full -space-y-1"
                          >
                            <AccordionItem value={`${line.key}-material`} className="overflow-hidden border-t bg-card">
                              <AccordionTrigger className="group ps-12 pe-4 py-2.5 text-sm hover:no-underline! last:[&>svg]:hidden!">
                                <div className="flex w-full items-center justify-between gap-3">
                                  <span className="flex items-center gap-2"><Layers3 className="size-4 text-muted-foreground" />{t("Materials and process costs")}</span>
                                  <span className="flex items-center gap-2 font-medium tabular-nums">{money(calc.materialTotal + calc.processTotal)}<ChevronDown className="size-4 text-muted-foreground transition-transform duration-200 group-aria-expanded:rotate-180" /></span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="p-0">
                                <div className="grid grid-cols-1 gap-4 ps-12 pe-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
                        <SubTitle className="col-span-full">{t("Material total")}</SubTitle>
                        <SelectField
                          label={t("Process mode")}
                          value={line.values.mode}
                          onChange={(value) => patchField(line.key, "mode", value)}
                          options={modeOptions}
                        />
                        <DecimalField
                          label={t("Weight")}
                          value={line.values.weight}
                          onChange={(weight) => patchWeight(line.key, weight)}
                          suffix="g"
                        />
                        {isVinyl ? (
                          <SelectField
                            label={t("Hardness")}
                            value={line.values.hardness}
                            onChange={(value) => patchField(line.key, "hardness", value)}
                            options={hardnessOptions}
                          />
                        ) : (
                          <>
                            <SelectField
                              label={t("Material")}
                              value={line.values.material}
                              onChange={(value) => patchField(line.key, "material", value)}
                              options={materialOptions}
                            />
                            <SelectField
                              label={t("Color")}
                              value={line.values.color}
                              onChange={(value) => patchField(line.key, "color", value)}
                              options={colorOptions}
                            />
                            <SelectField
                              label={t("Shore")}
                              value={line.values.shore}
                              onChange={(value) => patchField(line.key, "shore", value)}
                              options={shoreOptions}
                            />
                          </>
                        )}
                        {!isVinyl ? (
                          <>
                            <SelectField
                              label={t("Machine")}
                              value={line.values.machine}
                              onChange={(value) => patchField(line.key, "machine", value)}
                              options={machineOptions}
                            />
                            <IntegerField
                              label={t("Cycle")}
                              value={line.values.cycleSeconds}
                              onChange={(value) => patchField(line.key, "cycleSeconds", value)}
                              suffix="s"
                            />
                            <IntegerField
                              label={t("Cavities")}
                              value={line.values.cavities}
                              onChange={(value) => patchField(line.key, "cavities", value)}
                            />
                            <SelectField
                              label={t("Production mode")}
                              value={line.values.workMode}
                              onChange={(value) => patchField(line.key, "workMode", value)}
                              options={workModeOptions}
                            />
                          </>
                        ) : null}
                        <ResultRow className="col-span-full" label={t("Material total")} value={money(calc.materialTotal)} />

                        <SubTitle className="col-span-full mt-2">{t("Process costs")}</SubTitle>
                        {isVinyl ? (
                          <>
                            <IntegerField
                              label={t("Pull count")}
                              value={line.values.processes.pullCount}
                              onChange={(value) => patchProcess(line.key, "pullCount", value)}
                            />
                            <IntegerField
                              label={t("Trim count")}
                              value={line.values.processes.trimCount}
                              onChange={(value) => patchProcess(line.key, "trimCount", value)}
                            />
                          </>
                        ) : null}
                        <IntegerField
                          label={t("Edge mold count")}
                          value={line.values.processes.edgeMoldCount}
                          onChange={(value) => patchProcess(line.key, "edgeMoldCount", value)}
                        />
                        <IntegerField
                          label={t("Clip mold count")}
                          value={line.values.processes.clipMoldCount}
                          onChange={(value) => patchProcess(line.key, "clipMoldCount", value)}
                        />
                        <IntegerField
                          label={t("Scatter count")}
                          value={line.values.processes.scatterCount}
                          onChange={(value) => patchProcess(line.key, "scatterCount", value)}
                        />
                        <IntegerField
                          label={t("Pad print count")}
                          value={line.values.processes.padPrintCount}
                          onChange={(value) => patchProcess(line.key, "padPrintCount", value)}
                        />
                        <DecimalField
                          label={t("UV area")}
                          value={line.values.processes.uvArea}
                          onChange={(value) => patchProcess(line.key, "uvArea", value)}
                          precision={4}
                          step={0.0001}
                        />
                        <IntegerField
                          label={t("Assembly count")}
                          value={line.values.processes.assembleCount}
                          onChange={(value) => patchProcess(line.key, "assembleCount", value)}
                        />
                        <SelectField
                          label={t("Difficulty")}
                          value={line.values.processes.difficulty}
                          onChange={(value) => patchProcess(line.key, "difficulty", value)}
                          options={difficultyOptions}
                        />
                        <ResultRow className="col-span-full" label={t("Process total")} value={money(calc.processTotal)} />

                        {line.values.extraMaterialLines.map((item) => (
                          <ExtraLineRow
                            key={item.id}
                            line={item}
                            onPatch={(patch) => patchExtraLine(line.key, "extraMaterialLines", item.id, patch)}
                            onRemove={() => removeExtraLine(line.key, "extraMaterialLines", item.id)}
                          />
                        ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>

                            <AccordionItem value={`${line.key}-auxiliary`} className="overflow-hidden border-t bg-card">
                              <AccordionTrigger className="group ps-12 pe-4 py-2.5 text-sm hover:no-underline! last:[&>svg]:hidden!">
                                <div className="flex w-full items-center justify-between gap-3">
                                  <span className="flex items-center gap-2"><Layers3 className="size-4 text-muted-foreground" />{t("Auxiliary costs")}</span>
                                  <span className="flex items-center gap-2 font-medium tabular-nums">{money(calc.packagingTotal)}<ChevronDown className="size-4 text-muted-foreground transition-transform duration-200 group-aria-expanded:rotate-180" /></span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="p-0">
                                <div className="grid grid-cols-1 gap-4 ps-12 pe-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
                        <MoneyField
                          label={t("Hang tag")}
                          value={line.values.packaging.card}
                          onChange={(value) => patchPackaging(line.key, "card", value)}
                        />
                        <MoneyField
                          label={t("Blister")}
                          value={line.values.packaging.blister}
                          onChange={(value) => patchPackaging(line.key, "blister", value)}
                        />
                        <MoneyField
                          label={t("Color box")}
                          value={line.values.packaging.colorBox}
                          onChange={(value) => patchPackaging(line.key, "colorBox", value)}
                        />
                        <MoneyField
                          label={t("Bag")}
                          value={line.values.packaging.bag}
                          onChange={(value) => patchPackaging(line.key, "bag", value)}
                        />
                        <MoneyField
                          label={t("Packing labor")}
                          value={line.values.packaging.labor}
                          onChange={(value) => patchPackaging(line.key, "labor", value)}
                        />
                        <MoneyField
                          label={t("Carton")}
                          value={line.values.packaging.carton}
                          onChange={(value) => patchPackaging(line.key, "carton", value)}
                        />
                        <MoneyField
                          label={t("Other")}
                          value={line.values.packaging.other}
                          onChange={(value) => patchPackaging(line.key, "other", value)}
                        />
                        <ResultRow className="col-span-full" label={t("Packaging total")} value={money(calc.packagingTotal)} />

                        {line.values.extraAuxiliaryLines.map((item) => (
                          <ExtraLineRow
                            key={item.id}
                            line={item}
                            onPatch={(patch) => patchExtraLine(line.key, "extraAuxiliaryLines", item.id, patch)}
                            onRemove={() => removeExtraLine(line.key, "extraAuxiliaryLines", item.id)}
                          />
                        ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>

                            <AccordionItem value={`${line.key}-other`} className="overflow-hidden border-t bg-card">
                              <AccordionTrigger className="group ps-12 pe-4 py-2.5 text-sm hover:no-underline! last:[&>svg]:hidden!">
                                <div className="flex w-full items-center justify-between gap-3">
                                  <span className="flex items-center gap-2"><Layers3 className="size-4 text-muted-foreground" />{t("Other costs")}</span>
                                  <span className="flex items-center gap-2 font-medium tabular-nums">{money(calc.transport + calc.management + calc.wastage + calc.otherOverhead)}<ChevronDown className="size-4 text-muted-foreground transition-transform duration-200 group-aria-expanded:rotate-180" /></span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="p-0">
                                <div className="grid grid-cols-1 gap-4 ps-12 pe-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
                        <MoneyField
                          label={t("Transport")}
                          value={line.values.overhead.transport}
                          onChange={(value) => patchOverhead(line.key, "transport", value)}
                        />
                        <MoneyField
                          label={t("Other overhead")}
                          value={line.values.overhead.other}
                          onChange={(value) => patchOverhead(line.key, "other", value)}
                        />
                        <ResultRow
                          className="col-span-full"
                          label={t("Other costs")}
                          value={money(calc.transport + calc.management + calc.wastage + calc.otherOverhead)}
                        />

                        {line.values.extraOtherLines.map((item) => (
                          <ExtraLineRow
                            key={item.id}
                            line={item}
                            onPatch={(patch) => patchExtraLine(line.key, "extraOtherLines", item.id, patch)}
                            onRemove={() => removeExtraLine(line.key, "extraOtherLines", item.id)}
                          />
                        ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}

                  <div className="border-t border-border ps-8 pe-4 py-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => addLine(pp)}>
                      <Plus className="size-4" />{t("Add component")}
                    </Button>
                  </div>
                </Accordion>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>

      <div className="flex justify-end">
        <ButtonSaveDemo type="submit" disabled={submitting}>
          {submitting ? "…" : t("Save")}
        </ButtonSaveDemo>
      </div>
    </form>
  );
}

export default QuotationItemForm;
