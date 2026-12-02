"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CirclePlus, Trash2 } from "lucide-react";

import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@/components/ui/autocomplete";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MultipleSelector } from "@/components/ui/multi-select";
import { Textarea } from "@/components/ui/textarea";
import {
  loadProductMaster,
  revalidateProductMaster,
  useProductMasters,
  type ProductMasterDetail,
} from "@/api/products/product-master";
import {
  emptyProductLine,
  loadTaskProductLines,
  submitProductRequirementForm,
  toProductLine,
  type ProductRequirementLine,
  type RequirementFormIntent,
} from "@/api/products/product-task-form";
import {
  itemFormIntentFromProgress,
  syncItemFormStatus,
  useItemFormProgress,
  type ItemFormProgress,
} from "@/api/workspace/item-form-status";
import { updateProject } from "@/api/projects/use-projects";
import FileUploadMotion from "@/components/shadcn-dashboard/file-upload/file-upload-01";
import { ImageUploadField, type BusinessCardFile } from "@/components/contacts/contact-business-card";
import { ProductAutocomplete } from "@/views/apps/products/components/product-autocomplete";
import {
  AUDIENCES,
  AUDIENCE_LABELS,
  CUSTOM_MODES,
  CUSTOM_MODE_LABELS,
  PROCESS_KEYS,
  PROCESS_LABELS,
  REQUIREMENT_PACKAGING_LABELS,
  REQUIREMENT_PACKAGING_METHODS,
} from "@/views/apps/products/constants";

type EnumOption = { value: string; label: string };

/** 静态枚举选择：聚焦展开、输入过滤，value 存枚举 key，显示走 i18n 标签。 */
function EnumAutocomplete({
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: EnumOption[];
  placeholder?: string;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const keyword = query.trim().toLowerCase();
  const filtered = keyword
    ? options.filter((option) =>
        [option.value, option.label].some((field) => field.toLowerCase().includes(keyword)),
      )
    : options;

  return (
    <Autocomplete
      key={value}
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
      defaultInputValue={selected?.label ?? ""}
      onInputValueChange={setQuery}
      onValueChange={(next) => {
        setQuery("");
        onChange(next ?? "");
      }}
    >
      <AutocompleteInput
        placeholder={placeholder ?? t("Not set")}
        showTrigger
        showClear
        onFocus={() => setOpen(true)}
      />
      <AutocompleteContent>
        <AutocompleteList>
          {filtered.map((option) => (
            <AutocompleteItem key={option.value} value={option.value} label={option.label} className="py-2">
              <span className="truncate text-sm">{option.label}</span>
            </AutocompleteItem>
          ))}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}

/** 多图字段：上传区复用文件动效，已上传图片在同一个虚线框内预览，可逐张替换/删除。 */
function MultiImageUploadField({
  value,
  onChange,
  labelKey,
  aspect,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  labelKey: string;
  aspect?: string;
}) {
  const { t } = useTranslation();
  const toFile = (url: string): BusinessCardFile => ({
    id: url,
    url,
    thumbnailUrl: url,
    filename: url.split("/").pop() || t(labelKey),
  });
  return (
    <div className="min-w-0 rounded-xl border border-dashed border-foreground/30 bg-background p-2">
      <div className="space-y-2">
        {value.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {value.map((url, index) => (
              <ImageUploadField
                key={`${url}-${index}`}
                labelKey={labelKey}
                aspect={aspect}
                value={toFile(url)}
                onChange={(file) =>
                  onChange(
                    file
                      ? value.map((item, i) => (i === index ? file.url : item))
                      : value.filter((_, i) => i !== index),
                  )
                }
              />
            ))}
          </div>
        ) : null}
        <FileUploadMotion
          compact
          multiple
          accept="image/*"
          onUploaded={(files) => {
            const urls = files.map((file) => file.url).filter(Boolean);
            if (urls.length) onChange([...value, ...urls]);
          }}
          shellClassName="border-none bg-transparent p-0"
          emptyStateClassName="border-foreground/40"
          titleKey="Upload images"
          hintKey="Drop images here or click to upload"
        />
      </div>
    </div>
  );
}

const MATERIAL_VALUES = ["PP", "TPR", "ABS", "PVC", "PS", "POM"] as const;
const MATERIAL_COLOR_VALUES = ["solid", "transparent"] as const;
const MATERIAL_COLOR_LABELS = { solid: "Solid color", transparent: "Transparent" } as const;
const HARDNESS_VALUES = Array.from({ length: 10 }, (_, index) => String(index * 10));

/** 材质/颜色/硬度为常驻字段，切换工艺方向不清空。 */
const normalizeProcessFields = (
  current: ProductRequirementLine,
  processes: string[],
): Partial<ProductRequirementLine> => {
  const material = (MATERIAL_VALUES as readonly string[]).includes(current.material)
    ? current.material
    : "";
  const materialColor = current.materialColor || "";
  const hardness = (HARDNESS_VALUES as readonly string[]).includes(current.hardness)
    ? current.hardness
    : "";
  return { processes, material, materialColor, hardness };
};

const PACKAGING_ALIASES: Record<string, string> = {
  "opp bag": "opp_bag", "opp": "opp_bag", "opp袋": "opp_bag", "opp 袋": "opp_bag",
  "color box": "color_box", "彩盒": "color_box",
  "blister": "blister", "吸塑": "blister",
  "display box": "display_box", "展示盒": "display_box",
  "bulk": "bulk", "散装": "bulk",
  "other": "other", "其他": "other",
};

const mapPackagingMethod = (value?: string | null) => {
  const raw = value?.trim();
  if (!raw) return { method: "", note: "" };
  const normalized = raw.toLowerCase();
  const method =
    PACKAGING_ALIASES[normalized] ??
    ((REQUIREMENT_PACKAGING_METHODS as readonly string[]).includes(raw)
      ? raw
      : "other");
  return {
    method,
    note: method === "other" ? raw : "",
  };
};

/** 主档详情 → 需求表单字段；不覆盖需求阶段专属字段（数量/单位/目标价/交期）。 */
const masterToRequirementPatch = (
  master: ProductMasterDetail,
  current: ProductRequirementLine,
): Partial<ProductRequirementLine> => {
  const images = master.images?.map((item) => item.url).filter(Boolean) ?? [];
  const primaryImage =
    master.images?.find((item) => item.isPrimary)?.url ??
    images[0] ??
    master.image ??
    "";
  if (!images.length && primaryImage) images.push(primaryImage);
  const packaging = mapPackagingMethod(master.package?.packagingMethod);
  const processes = master.processes?.length ? [...master.processes] : current.processes;
  return {
    name: master.name ?? current.name,
    description: master.description ?? current.description,
    categoryId: master.categoryId ?? current.categoryId,
    category: master.category?.name ?? master.categoryRef?.name ?? current.category,
    customMode: master.customMode ?? current.customMode,
    ...normalizeProcessFields({ ...current, processes }, processes),
    audience: master.audience ?? current.audience,
    packagingMethod: packaging.method || current.packagingMethod,
    packagingNote: packaging.note || current.packagingNote,
    demandImage: primaryImage || current.demandImage,
    demandImages: images.length ? images : current.demandImages,
    attachments: master.attachments?.length
      ? master.attachments.map((file) => ({
          fileType: file.fileType,
          name: file.name,
          url: file.url,
          ...(file.version ? { version: file.version } : {}),
          ...(file.remark ? { remark: file.remark } : {}),
        }))
      : current.attachments,
  };
};

/** 需求表单每个可见控件计一格进度，单位固定不由用户填写故不计入。 */
const requirementProgressValues = (lines: ProductRequirementLine[]): unknown[] =>
  lines.flatMap((line) => [
    line.name,
    line.processes,
    line.material,
    line.materialColor,
    line.hardness,
    line.customMode,
    line.audience,
    line.category,
    line.length,
    line.width,
    line.height,
    line.thickness,
    line.packagingMethod,
    line.packagingNote,
    line.quantity,
    line.price,
    line.deliveryDate,
    line.demandImages,
    line.similarImages,
    line.logoImages,
    line.logoNote,
    line.accessoriesNote,
    line.qualityRequirement,
    line.attachments,
    line.description,
  ]);

/**
 * 产品需求录入（Repeater 卡片式，1:1 复刻 shadcn Form 06 Repeater 结构）。
 * 每条需求一张卡片，字段在卡片内纵向排布，避免横向滚动。
 */
export function ProductRequirementForm({
  taskId,
  projectId,
  onProgressChange,
}: {
  taskId?: string;
  projectId?: string;
  onProgressChange?: (progress: ItemFormProgress) => void;
}) {
  const { t, i18n } = useTranslation();
  const zh = /^(zh|ch)/.test(i18n.language ?? "");
  const [lines, setLines] = useState<ProductRequirementLine[]>([emptyProductLine()]);
  const [submitting, setSubmitting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lostConfirmOpen, setLostConfirmOpen] = useState(false);
  const submittingRef = useRef(false);
  const masterApplySeq = useRef(0);
  const { data: products } = useProductMasters({ includeArchived: false });
  const progress = useItemFormProgress(requirementProgressValues(lines), onProgressChange);

  useEffect(() => {
    if (!taskId) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const rows = await loadTaskProductLines(taskId);
        if (!cancelled) setLines(rows.length ? rows : [emptyProductLine()]);
      } catch {
        // 回填失败时保持空表单，不影响新建。
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [taskId]);

  const patchLine = (index: number, partial: Partial<ProductRequirementLine>) =>
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, ...partial } : line)),
    );

  const applyMasterFields = async (index: number, productId: string) => {
    const seq = ++masterApplySeq.current;
    setApplying(true);
    try {
      const master = await loadProductMaster(productId);
      if (seq !== masterApplySeq.current) return;
      setLines((prev) =>
        prev.map((line, i) =>
          i === index ? { ...line, ...masterToRequirementPatch(master, line) } : line,
        ),
      );
    } catch (error) {
      if (seq === masterApplySeq.current) {
        toast.error((error as Error).message || t("Operation failed"));
      }
    } finally {
      if (seq === masterApplySeq.current) setApplying(false);
    }
  };

  const submit = async (intent: RequirementFormIntent) => {
    if (!taskId) return;
    const closingIntent = intent === "cancelled";
    const submittedLines = closingIntent ? [] : lines;
    // 暂存与完成保留表单数据；取消直接关闭任务并将项目标记为输单。
    if (!closingIntent && lines.some((line) => !line.name.trim())) {
      toast.error(t("Operation failed"), { description: t("Requirement name") });
      return;
    }
    if (intent === "completed") {
      if (lines.some((line) => !line.processes.length)) {
        toast.error(t("Operation failed"), { description: t("Process directions") });
        return;
      }
      if (
        lines.some(
          (line) =>
            !line.quantity.trim() ||
            !line.price.trim() ||
            !line.deliveryDate ||
            !Number.isFinite(Number(line.quantity)) ||
            !Number.isFinite(Number(line.price)),
        )
      ) {
        toast.error(t("Please complete required requirement fields"));
        return;
      }
    }
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await submitProductRequirementForm(submittedLines, taskId, intent);
      setLines(result.items?.length ? result.items.map(toProductLine) : [emptyProductLine()]);
      if (intent === "cancelled" && projectId) {
        await updateProject(projectId, { status: "lost" });
      }
      const successKey =
        intent === "completed"
          ? "Requirement completed"
          : intent === "cancelled"
            ? "Project marked as lost"
            : "Requirement saved as draft";
      toast.success(t(successKey));
      await Promise.all([
        revalidateProductMaster(),
        syncItemFormStatus(taskId, progress, closingIntent ? "closed" : undefined),
      ]);
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loading) return <Loading className="min-h-40" />;

  const label = (map: Record<string, string>, key?: string) =>
    key ? t(map[key] ?? key) : "—";
  const materialColorOptions: EnumOption[] = MATERIAL_COLOR_VALUES.map((value) => ({
    value,
    label: t(MATERIAL_COLOR_LABELS[value]),
  }));
  const materialOptions: EnumOption[] = MATERIAL_VALUES.map((value) => ({
    value,
    label: value,
  }));
  const hardnessOptions: EnumOption[] = HARDNESS_VALUES.map((value) => ({
    value,
    label: value,
  }));

  return (
    <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
      {lines.map((line, index) => (
        <Card
          key={line.id ?? line.localKey ?? "init"}
          className="
            rounded-2xl border border-black/[0.06] bg-card/80 ring-0 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_1px_3px_rgba(0,0,0,0.06)] backdrop-blur-sm
            dark:border-white/10
          "
        >
          <CardHeader className="border-b border-black/[0.06] dark:border-white/10">
            <CardTitle className="tracking-tight">{t("Requirement")} {index + 1}</CardTitle>
            <CardDescription>
              {line.productId
                ? t("Referencing product")
                : t("New requirement")}
            </CardDescription>
            <CardAction>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                aria-label={t("Remove product")}
                title={t("Remove product")}
                onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
              >
                <Trash2 className="size-4" />
              </Button>
            </CardAction>
          </CardHeader>

          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field className="lg:col-start-2 lg:row-start-1">
              <FieldLabel className="font-semibold">{t("Requirement name")}</FieldLabel>
              <ProductAutocomplete
                value={line.productId}
                inputValue={line.name}
                products={products}
                placeholder={t("Search products...")}
                onChange={(id) => {
                  if (!id) {
                    masterApplySeq.current += 1;
                    setApplying(false);
                  }
                  patchLine(index, { productId: id ?? "" });
                }}
                onInputValueChange={(name) => patchLine(index, { name })}
                onPick={(product) => void applyMasterFields(index, product.id)}
              />
            </Field>

            <Field className="lg:col-start-3 lg:row-start-1">
              <FieldLabel className="font-semibold">{t("Process directions")}</FieldLabel>
              <MultipleSelector
                value={line.processes.map((key) => ({
                  value: key,
                  label: t(PROCESS_LABELS[key]),
                }))}
                placeholder={t("Process directions placeholder")}
                emptyIndicator={<p className="text-center text-sm">{t("No process selected")}</p>}
                commandProps={{ label: t("Process directions") }}
                defaultOptions={PROCESS_KEYS.map((key) => ({
                  value: key,
                  label: t(PROCESS_LABELS[key]),
                }))}
                onChange={(next) =>
                  patchLine(
                    index,
                    normalizeProcessFields(line, next.map((option) => option.value)),
                  )
                }
              />
            </Field>

            <Field className="lg:col-start-3 lg:row-start-3">
              <FieldLabel>{t("Material")}</FieldLabel>
              <EnumAutocomplete
                value={line.material}
                onChange={(next) => patchLine(index, { material: next })}
                options={materialOptions}
                placeholder={t("Material placeholder")}
              />
            </Field>

            <Field className="lg:col-start-2 lg:row-start-4">
              <FieldLabel>{t("Material color")}</FieldLabel>
              <EnumAutocomplete
                value={line.materialColor}
                onChange={(next) => patchLine(index, { materialColor: next })}
                options={materialColorOptions}
                placeholder={t("Material color placeholder")}
              />
            </Field>

            <Field className="lg:col-start-3 lg:row-start-4">
              <FieldLabel>{t("Hardness requirement")}</FieldLabel>
              <EnumAutocomplete
                value={line.hardness}
                onChange={(next) => patchLine(index, { hardness: next })}
                options={hardnessOptions}
                placeholder={t("Hardness placeholder")}
              />
            </Field>

            <Field className="sm:col-span-2 lg:col-span-2 lg:col-start-2 lg:row-start-5">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="min-w-0 space-y-2">
                  <FieldLabel>{t("Length")}</FieldLabel>
                  <Input
                    type="number"
                    placeholder={t("Millimeter placeholder")}
                    value={line.length}
                    onChange={(event) => patchLine(index, { length: event.target.value })}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <FieldLabel>{t("Width")}</FieldLabel>
                  <Input
                    type="number"
                    placeholder={t("Millimeter placeholder")}
                    value={line.width}
                    onChange={(event) => patchLine(index, { width: event.target.value })}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <FieldLabel>{t("Height")}</FieldLabel>
                  <Input
                    type="number"
                    placeholder={t("Millimeter placeholder")}
                    value={line.height}
                    onChange={(event) => patchLine(index, { height: event.target.value })}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <FieldLabel>{t("Thickness")}</FieldLabel>
                  <Input
                    type="number"
                    placeholder={t("Millimeter placeholder")}
                    value={line.thickness}
                    onChange={(event) => patchLine(index, { thickness: event.target.value })}
                  />
                </div>
              </div>
            </Field>

            {/* 定制模式 */}
            <Field className="lg:col-start-2 lg:row-start-2">
              <FieldLabel>{t("Custom mode")}</FieldLabel>
              <EnumAutocomplete
                value={line.customMode}
                onChange={(next) => patchLine(index, { customMode: next })}
                options={CUSTOM_MODES.map((mode) => ({ value: mode, label: t(CUSTOM_MODE_LABELS[mode]) }))}
                placeholder={t("Custom mode placeholder")}
              />
            </Field>

            {/* 受众 */}
            <Field className="lg:col-start-3 lg:row-start-2">
              <FieldLabel>{t("Audience")}</FieldLabel>
              <EnumAutocomplete
                value={line.audience}
                onChange={(next) => patchLine(index, { audience: next })}
                options={AUDIENCES.map((item) => ({ value: item, label: t(AUDIENCE_LABELS[item]) }))}
                placeholder={t("Audience placeholder")}
              />
            </Field>

            {/* 品类 */}
            <Field className="lg:col-start-2 lg:row-start-3">
              <FieldLabel>{t("Category")}</FieldLabel>
              <Input
                value={line.category ?? ""}
                onChange={(event) => patchLine(index, { category: event.target.value })}
                placeholder={t("Category placeholder")}
              />
            </Field>

            {/* 包装方式 */}
            <Field className="lg:col-start-3 lg:row-start-8">
              <FieldLabel>{t("Packaging method")}</FieldLabel>
              <Select
                value={line.packagingMethod || "none"}
                onValueChange={(next) =>
                  next && patchLine(index, { packagingMethod: next === "none" ? "" : next })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(selected) => (selected === "none" ? t("Not set") : label(REQUIREMENT_PACKAGING_LABELS, selected as string))}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("Not set")}</SelectItem>
                  {REQUIREMENT_PACKAGING_METHODS.map((item) => (
                    <SelectItem key={item} value={item}>{t(REQUIREMENT_PACKAGING_LABELS[item])}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field className="sm:col-span-2 lg:col-span-2 lg:col-start-2 lg:row-start-9 lg:row-span-2">
              <FieldLabel>{t("Packaging note")}</FieldLabel>
              <Textarea
                rows={5}
                placeholder={t("Packaging note placeholder")}
                value={line.packagingNote}
                onChange={(event) => patchLine(index, { packagingNote: event.target.value })}
              />
            </Field>

            {/* 数量 / 目标单价 / 交期 */}
            <Field className="lg:col-start-2 lg:row-start-7">
              <FieldLabel className="font-semibold">{t("Quantity")}</FieldLabel>
              <Input
                type="number"
                placeholder={t("Quantity placeholder")}
                value={line.quantity}
                onChange={(event) => patchLine(index, { quantity: event.target.value })}
              />
            </Field>

            <Field className="lg:col-start-3 lg:row-start-7">
              <FieldLabel className="font-semibold">{t("Target price")}</FieldLabel>
              <Input
                type="number"
                placeholder={t("Target price placeholder")}
                value={line.price}
                onChange={(event) => patchLine(index, { price: event.target.value })}
              />
            </Field>

            <Field className="lg:col-start-2 lg:row-start-8">
              <FieldLabel className="font-semibold">{t("Delivery date")}</FieldLabel>
              <DatePicker
                id={`delivery-${index}`}
                variant="field"
                className="w-full"
                value={line.deliveryDate || undefined}
                onChange={(value) => patchLine(index, { deliveryDate: value ?? "" })}
                placeholder={t("Delivery date placeholder")}
                zh={zh}
              />
            </Field>

            {/* 需求参考图：多图，上传区复用文件动效，预览可查看/替换/删除 */}
            <Field className="lg:col-start-1 lg:row-start-1 lg:row-span-2">
              <FieldLabel>{t("Demand image")}</FieldLabel>
              <MultiImageUploadField
                aspect="aspect-video"
                labelKey="Demand image"
                value={line.demandImages}
                onChange={(next) => patchLine(index, { demandImages: next })}
              />
            </Field>

            <Field className="lg:col-start-1 lg:row-start-3 lg:row-span-2">
              <FieldLabel>{t("Similar product image")}</FieldLabel>
              <MultiImageUploadField
                aspect="aspect-video"
                labelKey="Similar product image"
                value={line.similarImages}
                onChange={(next) => patchLine(index, { similarImages: next })}
              />
            </Field>

            <Field className="sm:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-7 lg:row-span-2">
              <FieldLabel>{t("Requirement files")}</FieldLabel>
              <FileUploadMotion
                compact
                accept="image/*,application/pdf"
                multiple
                shellClassName="border-foreground/30"
                emptyStateClassName="border-foreground/40"
                value={line.attachments.map((file) => ({
                  url: file.url,
                  filename: file.name || file.url,
                }))}
                onUploaded={(files) =>
                  patchLine(index, {
                    attachments: [
                      ...line.attachments,
                      ...files.map((file) => ({
                        fileType: "other",
                        name: file.filename ?? file.name ?? file.url,
                        url: file.url,
                      })),
                    ],
                  })
                }
                onRemove={(fileIndex) =>
                  patchLine(index, {
                    attachments: line.attachments.filter((_, i) => i !== fileIndex),
                  })
                }
              />
            </Field>

            <Field className="lg:col-start-1 lg:row-start-5 lg:row-span-2">
              <FieldLabel>{t("Logo image")}</FieldLabel>
              <MultiImageUploadField
                aspect="aspect-video"
                labelKey="Logo image"
                value={line.logoImages}
                onChange={(next) => patchLine(index, { logoImages: next })}
              />
            </Field>

            <Field className="sm:col-span-2 lg:col-span-2 lg:col-start-2 lg:row-start-6">
              <FieldLabel>{t("Logo note")}</FieldLabel>
              <Textarea
                rows={3}
                placeholder={t("Logo note placeholder")}
                value={line.logoNote}
                onChange={(event) => patchLine(index, { logoNote: event.target.value })}
              />
            </Field>

            <Field className="sm:col-span-2 lg:col-span-2 lg:col-start-2 lg:row-start-12">
              <FieldLabel>{t("Accessories note")}</FieldLabel>
              <Textarea
                rows={3}
                placeholder={t("Accessories note placeholder")}
                value={line.accessoriesNote}
                onChange={(event) => patchLine(index, { accessoriesNote: event.target.value })}
              />
            </Field>

            <Field className="sm:col-span-2 lg:col-span-2 lg:col-start-2 lg:row-start-11">
              <FieldLabel>{t("Quality requirement")}</FieldLabel>
              <Input
                placeholder={t("Quality requirement placeholder")}
                value={line.qualityRequirement}
                onChange={(event) => patchLine(index, { qualityRequirement: event.target.value })}
              />
            </Field>

            {/* 备注 */}
            <Field className="sm:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-9 lg:row-span-4">
              <FieldLabel>{t("Remark")}</FieldLabel>
              <Textarea
                className="min-h-20 w-full resize-y"
                placeholder={t("Remark placeholder")}
                value={line.description}
                onChange={(event) => patchLine(index, { description: event.target.value })}
              />
            </Field>
          </CardContent>
        </Card>
      ))}

      {!lines.length ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            {t("No products yet")}
          </CardContent>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-full"
          disabled={submitting || applying}
          onClick={() =>
            setLines((prev) => [
              ...prev,
              { ...emptyProductLine(), localKey: crypto.randomUUID() },
            ])
          }
        >
          <CirclePlus /> {t("Add product")}
        </Button>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="destructive"
            disabled={submitting || applying}
            onClick={() => setLostConfirmOpen(true)}
          >
            {t("Lost order")}
          </Button>
          <ButtonSaveDemo
            disabled={submitting || applying}
            onClick={() => void submit(itemFormIntentFromProgress(progress))}
          >
            {submitting ? "…" : t("Save")}
          </ButtonSaveDemo>
        </div>
      </div>

      <Dialog open={lostConfirmOpen} onOpenChange={setLostConfirmOpen}>
        <DialogContent showCloseButton={false} className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading">{t("Confirm lost order")}</DialogTitle>
            <DialogDescription>{t("Lost order description")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="border-t-0 bg-transparent">
            <DialogClose render={<Button variant="ghost" />}>{t("Cancel")}</DialogClose>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setLostConfirmOpen(false);
                void submit("cancelled");
              }}
            >
              {t("Confirm lost order action")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}

export default ProductRequirementForm;
