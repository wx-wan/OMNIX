"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ArrowUpRight, Check, CirclePlus, Trash2 } from "lucide-react";

import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { Button } from "@/components/ui/button";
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
import { InputWithAffixes } from "@/components/ui/input-group";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteMultiInput,
} from "@/components/ui/autocomplete";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  loadProductMaster,
  revalidateProductMaster,
  useProductMasters,
  type ProductMasterDetail,
  type ProductMasterRecord,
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
import { useTasks } from "@/api/tasks/use-tasks";
import FileUploadMotion from "@/components/shadcn-dashboard/file-upload/file-upload-01";
import { ProductAutocomplete } from "@/views/apps/products/components/product-autocomplete";
import {
  AUDIENCES,
  AUDIENCE_LABELS,
  CUSTOM_MODES,
  CUSTOM_MODE_LABELS,
  PROCESS_KEYS,
  PROCESS_LABELS,
  REQUIREMENT_CURRENCIES,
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

/** 静态枚举多选：沿用 Autocomplete 的展开/过滤交互，选中项以单行 tag 展示并支持逐个删除。 */
function MultiEnumAutocomplete({
  values,
  onChange,
  options,
  placeholder,
  disabled = false,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  options: EnumOption[];
  placeholder?: string;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const selected = values
    .map((value) => options.find((option) => option.value === value))
    .filter((option): option is EnumOption => Boolean(option));
  const keyword = query.trim().toLowerCase();
  const filtered = keyword
    ? options.filter((option) =>
        [option.value, option.label].some((field) => field.toLowerCase().includes(keyword)),
      )
    : options;

  return (
    <Autocomplete
      multiple
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
      values={selected}
      onValuesChange={(next) => {
        setQuery("");
        onChange(next.map((option) => option.value));
      }}
    >
      <AutocompleteMultiInput
        aria-label={placeholder ?? t("Not set")}
        placeholder={placeholder ?? t("Not set")}
        onFocus={() => setOpen(true)}
      />
      <AutocompleteContent>
        <AutocompleteList>
          {filtered.map((option) => (
            <AutocompleteItem
              key={option.value}
              value={option.value}
              label={option.label}
              className="py-2"
            >
              <span className="truncate text-sm">{option.label}</span>
              {selected.some((item) => item.value === option.value) ? (
                <Check className="ml-auto size-4" />
              ) : null}
            </AutocompleteItem>
          ))}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}

/** 行 key：局域网 HTTP 访问不是安全上下文，crypto.randomUUID 可能不存在。 */
const createRowKey = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `row-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** 多图字段：与文件共用同一列表条目，缩略图可点击查看、可逐张删除。 */
function MultiImageUploadField({
  value,
  onChange,
  labelKey,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  labelKey: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="min-w-0 rounded-xl border border-dashed border-foreground/30 bg-background p-2">
      <FileUploadMotion
        compact
        multiple
        accept="image/*"
        value={value.map((url, index) => ({
          url,
          filename: `${t(labelKey)} ${index + 1}`,
        }))}
        onRemove={(index) => onChange(value.filter((_, i) => i !== index))}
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
  );
}

const CATEGORY_VALUES = ["婴儿玩具", "经典玩具", "益智玩具", "潮玩&盲盒", "婴童用品"] as const;
const CATEGORY_LABELS: Record<(typeof CATEGORY_VALUES)[number], string> = {
  "婴儿玩具": "Baby toys",
  "经典玩具": "Classic toys",
  "益智玩具": "Educational toys",
  "潮玩&盲盒": "Trendy toys & blind boxes",
  "婴童用品": "Baby & child products",
};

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
export const masterToRequirementPatch = (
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

/** 单条产品需求卡片：产品需求梳理表单与价格核算侧弹共用，字段与样式与完整表单逐字一致。 */
export function RequirementLineCard({
  line,
  index,
  products,
  onChange,
  onRemove,
  onApplyMaster,
  onCancelApply,
  removable = true,
  goQuotationHref,
}: {
  line: ProductRequirementLine;
  index: number;
  products: ProductMasterRecord[];
  onChange: (patch: Partial<ProductRequirementLine>) => void;
  onRemove?: () => void;
  onApplyMaster?: (productId: string) => void;
  onCancelApply?: () => void;
  removable?: boolean;
  goQuotationHref?: string;
}) {
  const { t, i18n } = useTranslation();
  const zh = /^(zh|ch)/.test(i18n.language ?? "");

  const categoryOptions: EnumOption[] = CATEGORY_VALUES.map((value) => ({
    value,
    label: t(CATEGORY_LABELS[value]),
  }));
  const materialColorOptions: EnumOption[] = MATERIAL_COLOR_VALUES.map((value) => ({
    value,
    label: t(MATERIAL_COLOR_LABELS[value]),
  }));
  const materialOptions: EnumOption[] = MATERIAL_VALUES.map((value) => ({ value, label: value }));
  const hardnessOptions: EnumOption[] = HARDNESS_VALUES.map((value) => ({ value, label: value }));

  return (
    <Card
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
        {removable || goQuotationHref ? (
          <CardAction>
            <div className="flex items-center gap-1">
              {goQuotationHref ? (
                <Button
                  size="icon"
                  variant="ghost"
                  nativeButton={false}
                  render={<Link to={goQuotationHref} />}
                  className="text-muted-foreground transition-colors hover:bg-blue-500/10 hover:text-blue-500"
                  aria-label={t("Go to quotation")}
                  title={t("Go to quotation")}
                >
                  <ArrowUpRight className="size-4" />
                </Button>
              ) : null}
              {removable ? (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  aria-label={t("Remove product")}
                  title={t("Remove product")}
                  onClick={onRemove}
                >
                  <Trash2 className="size-4" />
                </Button>
              ) : null}
            </div>
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="grid gap-4 lg:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Field>
            <FieldLabel>{t("Demand image")}</FieldLabel>
            <MultiImageUploadField
              labelKey="Demand image"
              value={line.demandImages}
              onChange={(next) => onChange({ demandImages: next })}
            />
          </Field>

          <Field>
            <FieldLabel>{t("Similar product image")}</FieldLabel>
            <MultiImageUploadField
              labelKey="Similar product image"
              value={line.similarImages}
              onChange={(next) => onChange({ similarImages: next })}
            />
          </Field>

          <Field>
            <FieldLabel>{t("Logo image")}</FieldLabel>
            <MultiImageUploadField
              labelKey="Logo image"
              value={line.logoImages}
              onChange={(next) => onChange({ logoImages: next })}
            />
          </Field>

          <Field>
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
                onChange({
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
                onChange({
                  attachments: line.attachments.filter((_, i) => i !== fileIndex),
                })
              }
            />
          </Field>

          <Field>
            <FieldLabel>{t("Remark")}</FieldLabel>
            <Textarea
              className="min-h-20 w-full resize-y"
              placeholder={t("Remark placeholder")}
              value={line.description}
              onChange={(event) => onChange({ description: event.target.value })}
            />
          </Field>
        </div>

        <div className="@container min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field className="col-span-2">
              <FieldLabel className="font-semibold">{t("Requirement name")}</FieldLabel>
              <ProductAutocomplete
                value={line.productId}
                inputValue={line.name}
                products={products}
                placeholder={t("Search products...")}
                onChange={(id) => {
                  if (!id) onCancelApply?.();
                  onChange({ productId: id ?? "" });
                }}
                onInputValueChange={(name) => onChange({ name })}
                onPick={(product) => onApplyMaster?.(product.id)}
              />
            </Field>

            <Field>
              <FieldLabel>{t("Custom mode")}</FieldLabel>
              <EnumAutocomplete
                value={line.customMode}
                onChange={(next) => onChange({ customMode: next })}
                options={CUSTOM_MODES.map((mode) => ({ value: mode, label: t(CUSTOM_MODE_LABELS[mode]) }))}
                placeholder={t("Custom mode placeholder")}
              />
            </Field>

            <Field>
              <FieldLabel>{t("Audience")}</FieldLabel>
              <EnumAutocomplete
                value={line.audience}
                onChange={(next) => onChange({ audience: next })}
                options={AUDIENCES.map((item) => ({ value: item, label: t(AUDIENCE_LABELS[item]) }))}
                placeholder={t("Audience placeholder")}
              />
            </Field>

            <Field>
              <FieldLabel>{t("Category")}</FieldLabel>
              <EnumAutocomplete
                value={line.category ?? ""}
                onChange={(next) => onChange({ category: next })}
                options={categoryOptions}
                placeholder={t("Category placeholder")}
              />
            </Field>

            <Field>
              <FieldLabel className="font-semibold">{t("Process directions")}</FieldLabel>
              <MultiEnumAutocomplete
                values={line.processes}
                options={PROCESS_KEYS.map((key) => ({
                  value: key,
                  label: t(PROCESS_LABELS[key]),
                }))}
                placeholder={t("Process directions placeholder")}
                onChange={(next) => onChange(normalizeProcessFields(line, next))}
              />
            </Field>

            <Field>
              <FieldLabel>{t("Material")}</FieldLabel>
              <EnumAutocomplete
                value={line.material}
                onChange={(next) => onChange({ material: next })}
                options={materialOptions}
                placeholder={t("Material placeholder")}
              />
            </Field>

            <Field>
              <FieldLabel>{t("Material color")}</FieldLabel>
              <EnumAutocomplete
                value={line.materialColor}
                onChange={(next) => onChange({ materialColor: next })}
                options={materialColorOptions}
                placeholder={t("Material color placeholder")}
              />
            </Field>

            <Field>
              <FieldLabel>{t("Hardness requirement")}</FieldLabel>
              <EnumAutocomplete
                value={line.hardness}
                onChange={(next) => onChange({ hardness: next })}
                options={hardnessOptions}
                placeholder={t("Hardness placeholder")}
              />
            </Field>

            <Field>
              <FieldLabel>{t("Weight")}</FieldLabel>
              <InputWithAffixes
                suffix="g"
                value={line.weight}
                onChange={(event) => onChange({ weight: event.target.value })}
                placeholder={t("Weight placeholder")}
              />
            </Field>

            <Field className="col-span-2">
              <div className="grid grid-cols-3 gap-4">
                <div className="min-w-0 space-y-2">
                  <FieldLabel>{t("Length")}</FieldLabel>
                  <InputWithAffixes
                    type="number"
                    suffix="mm"
                    placeholder={t("Millimeter placeholder")}
                    value={line.length}
                    onChange={(event) => onChange({ length: event.target.value })}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <FieldLabel>{t("Width")}</FieldLabel>
                  <InputWithAffixes
                    type="number"
                    suffix="mm"
                    placeholder={t("Millimeter placeholder")}
                    value={line.width}
                    onChange={(event) => onChange({ width: event.target.value })}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <FieldLabel>{t("Height")}</FieldLabel>
                  <InputWithAffixes
                    type="number"
                    suffix="mm"
                    placeholder={t("Millimeter placeholder")}
                    value={line.height}
                    onChange={(event) => onChange({ height: event.target.value })}
                  />
                </div>
              </div>
            </Field>

            <Field>
              <FieldLabel>{t("Thickness")}</FieldLabel>
              <InputWithAffixes
                type="number"
                suffix="mm"
                placeholder={t("Millimeter placeholder")}
                value={line.thickness}
                onChange={(event) => onChange({ thickness: event.target.value })}
              />
            </Field>

            <Field>
              <FieldLabel className="font-semibold">{t("Quantity")}</FieldLabel>
              <Input
                type="number"
                placeholder={t("Quantity placeholder")}
                value={line.quantity}
                onChange={(event) => onChange({ quantity: event.target.value })}
              />
            </Field>

            <Field>
              <FieldLabel className="font-semibold">{t("Delivery date")}</FieldLabel>
              <DatePicker
                id={`delivery-${index}`}
                variant="field"
                className="w-full"
                value={line.deliveryDate || undefined}
                onChange={(value) => onChange({ deliveryDate: value ?? "" })}
                placeholder={t("Delivery date placeholder")}
                zh={zh}
              />
            </Field>

            <Field>
              <FieldLabel className="font-semibold">{t("Target price")}</FieldLabel>
              <InputWithAffixes
                prefix={
                  <Select
                    value={line.priceCurrency}
                    onValueChange={(priceCurrency) =>
                      onChange({ priceCurrency: priceCurrency ?? "CNY" })
                    }
                  >
                    <SelectTrigger aria-label={t("Currency")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="start" className="min-w-24">
                      {REQUIREMENT_CURRENCIES.map((currency) => (
                        <SelectItem key={currency} value={currency}>
                          {currency}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                }
                type="number"
                placeholder={t("Target price placeholder")}
                value={line.price}
                onChange={(event) => onChange({ price: event.target.value })}
              />
            </Field>

            <Field className="col-span-2">
              <FieldLabel>{t("Color number")}</FieldLabel>
              <Textarea
                rows={3}
                value={line.colorNo}
                onChange={(event) => onChange({ colorNo: event.target.value })}
                placeholder={t("Color number placeholder")}
              />
            </Field>

            <Field className="col-span-2">
              <FieldLabel>{t("Packaging method")}</FieldLabel>
              <MultiEnumAutocomplete
                values={line.packagingMethod ? line.packagingMethod.split(",").filter(Boolean) : []}
                options={REQUIREMENT_PACKAGING_METHODS.map((method) => ({
                  value: method,
                  label: t(REQUIREMENT_PACKAGING_LABELS[method]),
                }))}
                placeholder={t("Packaging method placeholder")}
                onChange={(next) => onChange({ packagingMethod: next.join(",") })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field className="col-span-2">
              <FieldLabel>{t("Packaging note")}</FieldLabel>
              <Textarea
                rows={5}
                placeholder={t("Packaging note placeholder")}
                value={line.packagingNote}
                onChange={(event) => onChange({ packagingNote: event.target.value })}
              />
            </Field>

            <Field>
              <FieldLabel>{t("Logo note")}</FieldLabel>
              <Textarea
                rows={3}
                placeholder={t("Logo note placeholder")}
                value={line.logoNote}
                onChange={(event) => onChange({ logoNote: event.target.value })}
              />
            </Field>

            <Field>
              <FieldLabel>{t("Accessories note")}</FieldLabel>
              <Textarea
                rows={3}
                placeholder={t("Accessories note placeholder")}
                value={line.accessoriesNote}
                onChange={(event) => onChange({ accessoriesNote: event.target.value })}
              />
            </Field>

            <Field className="col-span-2">
              <FieldLabel>{t("Quality requirement")}</FieldLabel>
              <Textarea
                rows={3}
                placeholder={t("Quality requirement placeholder")}
                value={line.qualityRequirement}
                onChange={(event) => onChange({ qualityRequirement: event.target.value })}
              />
            </Field>

            <Field className="col-span-2">
              <FieldLabel>{t("Functional requirement")}</FieldLabel>
              <Textarea
                rows={3}
                placeholder={t("Functional requirement placeholder")}
                value={line.functionalRequirement}
                onChange={(event) => onChange({ functionalRequirement: event.target.value })}
              />
            </Field>

            <Field className="col-span-2">
              <FieldLabel>{t("Acceptance criteria")}</FieldLabel>
              <Textarea
                rows={3}
                placeholder={t("Acceptance criteria placeholder")}
                value={line.acceptanceCriteria}
                onChange={(event) => onChange({ acceptanceCriteria: event.target.value })}
              />
            </Field>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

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
  const { t } = useTranslation();
  const [lines, setLines] = useState<ProductRequirementLine[]>([emptyProductLine()]);
  const [submitting, setSubmitting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);
  const masterApplySeq = useRef(0);
  const { data: products } = useProductMasters({ includeArchived: false });
  const { tasks } = useTasks(projectId);
  const progress = useItemFormProgress(requirementProgressValues(lines), onProgressChange);

  const quotationTask = tasks.find((task) => {
    const title = (task.title ?? "").trim().toLowerCase();
    const isPreview =
      task.action === "quotation-preview" || ["发送报价", "send quotation"].includes(title);
    return (
      !isPreview &&
      (task.action === "quotation" || ["价格核算", "price calculation"].includes(title))
    );
  });
  const goQuotationHref = quotationTask ? `/issues/${quotationTask.id}?kind=task` : undefined;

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

  return (
    <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
      {lines.map((line, index) => (
        <RequirementLineCard
          key={line.id ?? line.localKey ?? "init"}
          line={line}
          index={index}
          products={products ?? []}
          onChange={(patch) => patchLine(index, patch)}
          onRemove={() => setLines((prev) => prev.filter((_, i) => i !== index))}
          onApplyMaster={(id) => void applyMasterFields(index, id)}
          onCancelApply={() => {
            masterApplySeq.current += 1;
            setApplying(false);
          }}
          goQuotationHref={goQuotationHref}
        />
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
              { ...emptyProductLine(), localKey: createRowKey() },
            ])
          }
        >
          <CirclePlus /> {t("Add product")}
        </Button>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <ButtonSaveDemo
            loading={submitting}
            disabled={submitting || applying}
            onClick={() => void submit(itemFormIntentFromProgress(progress))}
          >
            {t("Save")}
          </ButtonSaveDemo>
        </div>
      </div>
    </form>
  );
}

export default ProductRequirementForm;
