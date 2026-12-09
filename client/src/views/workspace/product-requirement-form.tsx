"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ArrowUpRight, Check, CirclePlus, Info, MessageSquare, Trash2 } from "lucide-react";

import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { markAnnotationsRead, useAnnotationReads } from "@/api/tasks/use-tasks";
import { useUsers } from "@/api/auth/use-users";
import { useAuth } from "@/context/AuthContext";
import { avatarSrc } from "@/views/apps/shared";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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

export type EnumOption = { value: string; label: string };

/** 静态枚举选择：聚焦展开、输入过滤，value 存枚举 key，显示走 i18n 标签。 */
export function EnumAutocomplete({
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
  readOnly = false,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  labelKey: string;
  readOnly?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div
      className={
        readOnly
          ? 'min-w-0'
          : 'min-w-0 rounded-xl border border-dashed border-foreground/30 bg-background p-2'
      }
    >
      <FileUploadMotion
        compact
        multiple
        accept="image/*"
        value={value.map((url, index) => ({
          url,
          filename: `${t(labelKey)} ${index + 1}`,
        }))}
        onRemove={readOnly ? undefined : (index) => onChange(value.filter((_, i) => i !== index))}
        onUploaded={
          readOnly
            ? undefined
            : (files) => {
                const urls = files.map((file) => file.url).filter(Boolean);
                if (urls.length) onChange([...value, ...urls]);
              }
        }
        readOnly={readOnly}
        shellClassName="border-none bg-transparent p-0"
        emptyStateClassName="border-foreground/40"
        titleKey="Upload images"
        hintKey="Drop images here or click to upload"
      />
    </div>
  );
}

const annotationPrefix = (label: string) => `${label}：`;

type AnnotationEntry = { time?: string; author?: string; content: string };

const parseAnnotationEntry = (raw: string): AnnotationEntry => {
  let rest = raw;
  let time: string | undefined;
  let author: string | undefined;
  const timeMatch = rest.match(/^\[(.*?)\]\s*/);
  if (timeMatch) {
    time = timeMatch[1];
    rest = rest.slice(timeMatch[0].length);
  }
  const authorMatch = rest.match(/^\((.*?)\)\s*/);
  if (authorMatch) {
    author = authorMatch[1];
    rest = rest.slice(authorMatch[0].length);
  }
  return { time, author, content: rest };
};

const annotationsOf = (note: string, label: string): AnnotationEntry[] =>
  note
    .split("\n")
    .filter((line) => line.startsWith(annotationPrefix(label)))
    .map((line) => parseAnnotationEntry(line.slice(annotationPrefix(label).length)))
    .filter((entry) => entry.content.trim().length > 0);

const annotationTime = () =>
  new Date().toLocaleString(undefined, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

/** 新批注按当前时间追加为独立条目（带作者），既有条目保持不变。 */
const withAnnotation = (note: string, label: string, value: string, author?: string) => {
  const next = value.trim();
  if (!next) return note;
  const line = `${annotationPrefix(label)}[${annotationTime()}](${author ?? ""}) ${next}`;
  return note ? `${note}\n${line}` : line;
};

/** 把批注时间字符串（MM/DD HH:mm）解析为 epoch ms；无法解析返回 null。 */
const annotationTimeMs = (time?: string): number | null => {
  if (!time) return null;
  const match = time.trim().match(/^(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const [, month, day, hour, minute] = match;
  const ms = new Date(
    new Date().getFullYear(),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
  ).getTime();
  return Number.isNaN(ms) ? null : ms;
};

type AnnotationReadsValue = {
  /** 每个字段标签 → 最后已读时间戳（epoch ms）；< 1e12 视为旧版「已读条数」。 */
  reads: Record<string, number>;
  markRead: (label: string) => void;
};

const AnnotationReadsContext = createContext<AnnotationReadsValue | null>(null);

/** 提供当前用户对某任务批注的已读条数；未包 Provider 时所有批注按已读处理。 */
export function AnnotationReadsProvider({
  taskId,
  children,
}: {
  taskId?: string;
  children: ReactNode;
}) {
  const { reads, mutate } = useAnnotationReads(taskId);
  const markRead = useCallback(
    (label: string) => {
      if (!taskId) return;
      const now = Date.now();
      void mutate({ reads: { ...reads, [label]: now } }, { revalidate: false });
      void markAnnotationsRead(taskId, { [label]: now }).catch(() => {});
    },
    [taskId, mutate, reads],
  );
  return (
    <AnnotationReadsContext.Provider value={{ reads, markRead }}>
      {children}
    </AnnotationReadsContext.Provider>
  );
}

/** 批注作者头像：按姓名匹配成员头像，缺失时回退姓名首字。 */
function AnnotationAvatar({ author }: { author?: string }) {
  const { users } = useUsers();
  const matched = author ? users.find((u) => u.name === author) : null;
  const initials = (author ?? "?").trim().slice(0, 2) || "?";
  return (
    <Avatar className="h-9 w-9 shrink-0">
      {matched?.avatarUrl ? (
        <AvatarImage src={avatarSrc(matched.avatarUrl)} alt={author ?? ""} />
      ) : null}
      <AvatarFallback className="text-xs">{initials}</AvatarFallback>
    </Avatar>
  );
}

export function ReadOnlyField({
  label,
  annotationLabel,
  value,
  revisionNote = "",
  onRevisionNoteChange,
  className,
  labelClassName,
}: {
  label: ReactNode;
  annotationLabel: string;
  value: ReactNode;
  revisionNote?: string;
  onRevisionNoteChange?: (value: string) => void;
  className?: string;
  labelClassName?: string;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState("");
  // commit 走 ref 同步读取并立即清空：快速连按 Enter / 按键重复时，第二次调用
  // 读到的已是空值，不会因 render 闭包里的旧 draft 而重复提交。
  const draftRef = useRef("");
  const entries = annotationsOf(revisionNote, annotationLabel);
  const hasAnnotation = entries.length > 0;
  const canAnnotate = typeof onRevisionNoteChange === "function";
  const annotationReads = useContext(AnnotationReadsContext);
  // 已读口径：字段级「最后已读时间戳」，晚于该时间且带可解析时间的条目为未读；
  // 旧版 KV 存「已读条数」(< 1e12)：已读数 ≤ 条目数时按条数截断；
  // 已读数 > 条目数说明计数指向的条目已丢失（草稿未保存/remark 被覆盖），指针失效，
  // 全部按未读处理，保证新加批注立即显示未读；
  // 未接 Provider 时全部按已读处理；无时间或时间不可解析的历史条目按已读。
  const readValue = annotationReads
    ? annotationReads.reads[annotationLabel] ?? 0
    : Infinity;
  const legacyReadCount = readValue <= entries.length ? readValue : 0;
  // 批注时间字符串只精确到分钟，markRead 的时刻含秒；同分钟内「已读后再加批注」
  // 无法靠字符串时间区分，因此本会话内新加的条目记录精确 epoch 参与比较。
  const addedAtMsRef = useRef<number[]>([]);
  const isEntryUnread = (entry: AnnotationEntry, index: number) => {
    if (!annotationReads) return false;
    if (readValue < 1e12) return index >= legacyReadCount;
    const ms = annotationTimeMs(entry.time);
    const localMs = addedAtMsRef.current[index];
    return (
      (ms != null && ms > readValue) ||
      (localMs != null && localMs > readValue)
    );
  };
  const unreadCount = entries.filter(isEntryUnread).length;

  const handleOpenChange = (open: boolean) => {
    if (!canAnnotate) return;
    if (open) {
      draftRef.current = "";
      setDraft("");
    }
    setEditorOpen(open);
  };

  const commitDraft = () => {
    const next = draftRef.current.trim();
    if (!next) return;
    draftRef.current = "";
    setDraft("");
    addedAtMsRef.current[entries.length] = Date.now();
    onRevisionNoteChange?.(
      withAnnotation(revisionNote, annotationLabel, next, user?.name),
    );
  };

  const renderEntry = (entry: AnnotationEntry, unread: boolean, key: string) => (
    <div
      key={key}
      className={cn("flex gap-3 px-3 py-2", unread && "bg-muted dark:bg-muted/30")}
    >
      <AnnotationAvatar author={entry.author} />
      <div className="min-w-0 flex-1">
        {entry.author ? (
          <p className="text-sm font-semibold text-foreground">{entry.author}</p>
        ) : null}
        <p className="text-sm leading-snug break-words text-muted-foreground">
          {entry.content}
        </p>
        {entry.time ? (
          <p className="mt-1 text-xs text-muted-foreground">{entry.time}</p>
        ) : null}
      </div>
      {unread ? <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" /> : null}
    </div>
  );

  return (
    <Field className={cn("group/readonly", className)}>
      <div className="flex min-w-0 items-center gap-1">
        <FieldLabel className={labelClassName}>{label}</FieldLabel>
        {canAnnotate ? (
          <Popover open={editorOpen} onOpenChange={handleOpenChange}>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("Add annotation")}
                  title={t("Add annotation")}
                  className={cn(
                    "relative shrink-0 overflow-visible transition-opacity focus-visible:opacity-100",
                    "text-muted-foreground hover:text-foreground",
                    hasAnnotation
                      ? "opacity-100"
                      : editorOpen ? "opacity-100" : "opacity-0 group-hover/readonly:opacity-100",
                  )}
                />
              }
            >
              <MessageSquare className="size-3" />
              {unreadCount > 0 ? (
                <span className="absolute -top-1.5 -right-1.5 inline-flex h-3.5 min-w-4 items-center justify-center rounded-full bg-orange-500 px-1 text-[9px] font-semibold leading-none tabular-nums text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-0">
              <div className="flex items-center justify-between border-b px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{t("Annotations")}</span>
                  {unreadCount > 0 ? (
                    <Badge variant="secondary" className="px-1.5 py-0 text-xs">
                      {t("{{count}} new", { count: unreadCount })}
                    </Badge>
                  ) : null}
                </div>
                {unreadCount > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => annotationReads?.markRead(annotationLabel)}
                    className="h-auto px-1 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {t("Mark all read")}
                  </Button>
                ) : null}
              </div>
              {hasAnnotation ? (
                <div className="border-b px-3 py-2">
                  <Tabs defaultValue="all" className="flex-col gap-0">
                    <TabsList className="h-8 w-full">
                      <TabsTrigger value="all" className="flex-1 text-xs">
                        {t("All")}
                      </TabsTrigger>
                      <TabsTrigger value="unread" className="flex-1 text-xs">
                        {t("Unread")}
                        {unreadCount > 0 ? (
                          <span className="text-xs">({unreadCount})</span>
                        ) : null}
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="all" className="mt-0">
                      <div className="max-h-48 overflow-y-auto">
                        <div className="divide-y">
                          {[...entries].reverse().map((entry, index) =>
                            renderEntry(
                              entry,
                              isEntryUnread(entry, entries.length - 1 - index),
                              `${entry.time ?? "none"}-${index}`,
                            ),
                          )}
                        </div>
                      </div>
                    </TabsContent>
                    <TabsContent value="unread" className="mt-0">
                      {(() => {
                        const unreadEntries = entries.filter(isEntryUnread);
                        return unreadEntries.length ? (
                          <div className="max-h-48 overflow-y-auto">
                            <div className="divide-y">
                              {[...unreadEntries].reverse().map((entry, index) =>
                                renderEntry(entry, true, `${entry.time ?? "none"}-${index}`),
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="flex h-32 flex-col items-center justify-center gap-2">
                            <MessageSquare className="size-8 text-muted-foreground/40" />
                            <p className="text-sm text-muted-foreground">
                              {t("All caught up")}
                            </p>
                          </div>
                        );
                      })()}
                    </TabsContent>
                  </Tabs>
                </div>
              ) : null}
              <div className="p-2">
                <Textarea
                  autoFocus
                  rows={2}
                  value={draft}
                  placeholder={t("Revision note placeholder")}
                  onChange={(event) => {
                    draftRef.current = event.target.value;
                    setDraft(event.target.value);
                  }}
                  onKeyDown={(event) => {
                    // 输入法组字期间的 Enter 是「确认候选词」，不是提交。
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      commitDraft();
                    }
                  }}
                />
              </div>
            </PopoverContent>
          </Popover>
        ) : null}
      </div>
      <div className="min-h-8 min-w-0 whitespace-pre-wrap break-words text-sm text-foreground">
        {value || t("Not set")}
      </div>
    </Field>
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

export const REQUIREMENT_MATERIAL_OPTIONS: EnumOption[] = MATERIAL_VALUES.map((value) => ({
  value,
  label: value,
}));
export const REQUIREMENT_HARDNESS_OPTIONS: EnumOption[] = HARDNESS_VALUES.map((value) => ({
  value,
  label: value,
}));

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
    line.packagingImages,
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
  hideHeader = false,
  bare = false,
  readOnly = false,
  revisionNote = "",
  onRevisionNoteChange,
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
  hideHeader?: boolean;
  bare?: boolean;
  readOnly?: boolean;
  revisionNote?: string;
  onRevisionNoteChange?: (value: string) => void;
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

  const labelFor = (options: EnumOption[], current: string) =>
    options.find((option) => option.value === current)?.label ?? t("Not set");
  const labelListFor = (options: EnumOption[], current: string[]) =>
    current
      .map((value) => options.find((option) => option.value === value)?.label)
      .filter((label): label is string => Boolean(label))
      .join("、") || t("Not set");
  const withSuffix = (value: string, suffix: string) =>
    value ? `${value} ${suffix}` : t("Not set");
  const renderField = ({
    label,
    labelNode,
    labelClassName,
    className,
    control,
    value,
  }: {
    label: string;
    labelNode?: ReactNode;
    labelClassName?: string;
    className?: string;
    control: ReactNode;
    value: ReactNode;
  }) =>
    readOnly ? (
      <ReadOnlyField
        label={label}
        annotationLabel={label}
        value={value}
        revisionNote={revisionNote}
        onRevisionNoteChange={onRevisionNoteChange}
        className={className}
        labelClassName={labelClassName}
      />
    ) : (
      <Field className={className}>
        <FieldLabel className={labelClassName}>{labelNode ?? label}</FieldLabel>
        {control}
      </Field>
    );

  const demandImageField = (
    <MultiImageUploadField
      labelKey="Demand image"
      value={line.demandImages}
      onChange={(next) => onChange({ demandImages: next })}
      readOnly={readOnly}
    />
  );
  const similarImageField = (
    <MultiImageUploadField
      labelKey="Similar product image"
      value={line.similarImages}
      onChange={(next) => onChange({ similarImages: next })}
      readOnly={readOnly}
    />
  );
  const packagingImageField = (
    <MultiImageUploadField
      labelKey="Packaging image"
      value={line.packagingImages}
      onChange={(next) => onChange({ packagingImages: next })}
      readOnly={readOnly}
    />
  );
  const logoImageField = (
    <MultiImageUploadField
      labelKey="Logo image"
      value={line.logoImages}
      onChange={(next) => onChange({ logoImages: next })}
      readOnly={readOnly}
    />
  );
  const requirementFilesField = (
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
      onUploaded={
        readOnly
          ? undefined
          : (files) =>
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
      onRemove={
        readOnly
          ? undefined
          : (fileIndex) =>
              onChange({ attachments: line.attachments.filter((_, i) => i !== fileIndex) })
      }
      readOnly={readOnly}
    />
  );

  const Container = bare ? "div" : Card;
  const containerClassName = bare
    ? "min-w-0 py-4"
    : "rounded-2xl border border-black/[0.06] bg-card/80 ring-0 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_1px_3px_rgba(0,0,0,0.06)] backdrop-blur-sm dark:border-white/10";

  return (
    <Container className={containerClassName}>
      {!hideHeader ? (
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
      ) : null}

      <CardContent
        className={`grid gap-4 lg:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] ${bare ? "px-5!" : ""}`}
      >
        <div className="flex min-w-0 flex-col gap-4">
          {renderField({
            label: t("Demand image"),
            labelNode: (
              <span className="inline-flex items-center gap-1">
                {t("Demand image")}
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger
                      type="button"
                      aria-label={t("Demand image hint")}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Info className="size-3.5" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-60 whitespace-pre-line">
                      {t("Demand image hint")}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </span>
            ),
            control: demandImageField,
            value: demandImageField,
          })}

          {renderField({
            label: t("Similar product image"),
            control: similarImageField,
            value: similarImageField,
          })}

          {renderField({
            label: t("Packaging image"),
            control: packagingImageField,
            value: packagingImageField,
          })}

          {renderField({
            label: t("Logo image"),
            control: logoImageField,
            value: logoImageField,
          })}

          {renderField({
            label: t("Requirement files"),
            control: requirementFilesField,
            value: requirementFilesField,
          })}
        </div>

        <div className="@container min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {renderField({
              label: t("Requirement name"),
              labelClassName: "font-semibold",
              className: "col-span-2",
              control: (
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
              ),
              value: line.name || t("Not set"),
            })}

            {renderField({
              label: t("Custom mode"),
              control: (
                <EnumAutocomplete
                  value={line.customMode}
                  onChange={(next) => onChange({ customMode: next })}
                  options={CUSTOM_MODES.map((mode) => ({ value: mode, label: t(CUSTOM_MODE_LABELS[mode]) }))}
                  placeholder={t("Custom mode placeholder")}
                />
              ),
              value: labelFor(
                CUSTOM_MODES.map((mode) => ({ value: mode, label: t(CUSTOM_MODE_LABELS[mode]) })),
                line.customMode,
              ),
            })}

            {renderField({
              label: t("Audience"),
              control: (
                <EnumAutocomplete
                  value={line.audience}
                  onChange={(next) => onChange({ audience: next })}
                  options={AUDIENCES.map((item) => ({ value: item, label: t(AUDIENCE_LABELS[item]) }))}
                  placeholder={t("Audience placeholder")}
                />
              ),
              value: labelFor(
                AUDIENCES.map((item) => ({ value: item, label: t(AUDIENCE_LABELS[item]) })),
                line.audience,
              ),
            })}

            {renderField({
              label: t("Category"),
              control: (
                <EnumAutocomplete
                  value={line.category ?? ""}
                  onChange={(next) => onChange({ category: next })}
                  options={categoryOptions}
                  placeholder={t("Category placeholder")}
                />
              ),
              value: labelFor(categoryOptions, line.category ?? ""),
            })}

            {renderField({
              label: t("Process directions"),
              labelClassName: "font-semibold",
              control: (
                <MultiEnumAutocomplete
                  values={line.processes}
                  options={PROCESS_KEYS.map((key) => ({
                    value: key,
                    label: t(PROCESS_LABELS[key]),
                  }))}
                  placeholder={t("Process directions placeholder")}
                  onChange={(next) => onChange(normalizeProcessFields(line, next))}
                />
              ),
              value: labelListFor(
                PROCESS_KEYS.map((key) => ({ value: key, label: t(PROCESS_LABELS[key]) })),
                line.processes,
              ),
            })}

            {renderField({
              label: t("Material"),
              control: (
                <EnumAutocomplete
                  value={line.material}
                  onChange={(next) => onChange({ material: next })}
                  options={REQUIREMENT_MATERIAL_OPTIONS}
                  placeholder={t("Material placeholder")}
                />
              ),
              value: labelFor(REQUIREMENT_MATERIAL_OPTIONS, line.material),
            })}

            {renderField({
              label: t("Material color"),
              control: (
                <EnumAutocomplete
                  value={line.materialColor}
                  onChange={(next) => onChange({ materialColor: next })}
                  options={materialColorOptions}
                  placeholder={t("Material color placeholder")}
                />
              ),
              value: labelFor(materialColorOptions, line.materialColor),
            })}

            {renderField({
              label: t("Hardness requirement"),
              control: (
                <EnumAutocomplete
                  value={line.hardness}
                  onChange={(next) => onChange({ hardness: next })}
                  options={REQUIREMENT_HARDNESS_OPTIONS}
                  placeholder={t("Hardness placeholder")}
                />
              ),
              value: labelFor(REQUIREMENT_HARDNESS_OPTIONS, line.hardness),
            })}

            {renderField({
              label: t("Weight"),
              control: (
                <InputWithAffixes
                  suffix="g"
                  value={line.weight}
                  onChange={(event) => onChange({ weight: event.target.value })}
                  placeholder={t("Weight placeholder")}
                />
              ),
              value: withSuffix(line.weight, "g"),
            })}

            {readOnly ? (
              <ReadOnlyField
                label={t("Size")}
                annotationLabel={t("Length")}
                className="col-span-2"
                revisionNote={revisionNote}
                onRevisionNoteChange={onRevisionNoteChange}
                value={[
                  `${t("Length")} ${withSuffix(line.length, "mm")}`,
                  `${t("Width")} ${withSuffix(line.width, "mm")}`,
                  `${t("Height")} ${withSuffix(line.height, "mm")}`,
                ].join(" · ")}
              />
            ) : (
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
            )}

            {renderField({
              label: t("Thickness"),
              control: (
                <InputWithAffixes
                  type="number"
                  suffix="mm"
                  placeholder={t("Millimeter placeholder")}
                  value={line.thickness}
                  onChange={(event) => onChange({ thickness: event.target.value })}
                />
              ),
              value: withSuffix(line.thickness, "mm"),
            })}

            {renderField({
              label: t("Quantity"),
              labelClassName: "font-semibold",
              control: (
                <Input
                  type="number"
                  placeholder={t("Quantity placeholder")}
                  value={line.quantity}
                  onChange={(event) => onChange({ quantity: event.target.value })}
                />
              ),
              value: line.quantity || t("Not set"),
            })}

            {renderField({
              label: t("Delivery date"),
              labelClassName: "font-semibold",
              control: (
                <DatePicker
                  id={`delivery-${index}`}
                  variant="field"
                  className="w-full"
                  value={line.deliveryDate || undefined}
                  onChange={(value) => onChange({ deliveryDate: value ?? "" })}
                  placeholder={t("Delivery date placeholder")}
                  zh={zh}
                />
              ),
              value: line.deliveryDate || t("Not set"),
            })}

            {renderField({
              label: t("Target price"),
              labelClassName: "font-semibold",
              control: (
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
              ),
              value: line.price ? `${line.priceCurrency} ${line.price}` : t("Not set"),
            })}

            {renderField({
              label: t("Color number"),
              className: "col-span-2",
              control: (
                <Textarea
                  rows={3}
                  value={line.colorNo}
                  onChange={(event) => onChange({ colorNo: event.target.value })}
                  placeholder={t("Color number placeholder")}
                />
              ),
              value: line.colorNo,
            })}

            {renderField({
              label: t("Packaging method"),
              className: "col-span-2",
              control: (
                <MultiEnumAutocomplete
                  values={line.packagingMethod ? line.packagingMethod.split(",").filter(Boolean) : []}
                  options={REQUIREMENT_PACKAGING_METHODS.map((method) => ({
                    value: method,
                    label: t(REQUIREMENT_PACKAGING_LABELS[method]),
                  }))}
                  placeholder={t("Packaging method placeholder")}
                  onChange={(next) => onChange({ packagingMethod: next.join(",") })}
                />
              ),
              value: labelListFor(
                REQUIREMENT_PACKAGING_METHODS.map((method) => ({
                  value: method,
                  label: t(REQUIREMENT_PACKAGING_LABELS[method]),
                })),
                line.packagingMethod ? line.packagingMethod.split(",").filter(Boolean) : [],
              ),
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {renderField({
              label: t("Packaging note"),
              className: "col-span-2",
              control: (
                <Textarea
                  rows={5}
                  placeholder={t("Packaging note placeholder")}
                  value={line.packagingNote}
                  onChange={(event) => onChange({ packagingNote: event.target.value })}
                />
              ),
              value: line.packagingNote,
            })}

            {renderField({
              label: t("Logo note"),
              control: (
                <Textarea
                  rows={3}
                  placeholder={t("Logo note placeholder")}
                  value={line.logoNote}
                  onChange={(event) => onChange({ logoNote: event.target.value })}
                />
              ),
              value: line.logoNote,
            })}

            {renderField({
              label: t("Accessories note"),
              control: (
                <Textarea
                  rows={3}
                  placeholder={t("Accessories note placeholder")}
                  value={line.accessoriesNote}
                  onChange={(event) => onChange({ accessoriesNote: event.target.value })}
                />
              ),
              value: line.accessoriesNote,
            })}

            {renderField({
              label: t("Quality requirement"),
              className: "col-span-2",
              control: (
                <Textarea
                  rows={3}
                  placeholder={t("Quality requirement placeholder")}
                  value={line.qualityRequirement}
                  onChange={(event) => onChange({ qualityRequirement: event.target.value })}
                />
              ),
              value: line.qualityRequirement,
            })}

            {renderField({
              label: t("Functional requirement"),
              className: "col-span-2",
              control: (
                <Textarea
                  rows={3}
                  placeholder={t("Functional requirement placeholder")}
                  value={line.functionalRequirement}
                  onChange={(event) => onChange({ functionalRequirement: event.target.value })}
                />
              ),
              value: line.functionalRequirement,
            })}

            {renderField({
              label: t("Acceptance criteria"),
              className: "col-span-2",
              control: (
                <Textarea
                  rows={3}
                  placeholder={t("Acceptance criteria placeholder")}
                  value={line.acceptanceCriteria}
                  onChange={(event) => onChange({ acceptanceCriteria: event.target.value })}
                />
              ),
              value: line.acceptanceCriteria,
            })}

            {renderField({
              label: t("Remark"),
              className: "col-span-2",
              control: (
                <Textarea
                  className="min-h-20 w-full resize-y"
                  placeholder={t("Remark placeholder")}
                  value={line.description}
                  onChange={(event) => onChange({ description: event.target.value })}
                />
              ),
              value: line.description,
            })}
          </div>
        </div>
      </CardContent>
    </Container>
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
    <AnnotationReadsProvider taskId={taskId}>
    <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
      {lines.map((line, index) => {
        const lineKey = line.id ?? line.localKey ?? String(index);
        const removeLine = () => setLines((prev) => prev.filter((_, i) => i !== index));
        return (
          <Accordion key={lineKey} multiple defaultValue={[lineKey]} className="w-full">
            <AccordionItem value={lineKey} className="overflow-hidden rounded-xl border bg-card">
              <AccordionTrigger
                className="min-w-0 px-5! py-3! text-sm hover:no-underline!"
                toggleLabel={t("Expand")}
                actions={
                  goQuotationHref || removeLine ? (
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
                      {removeLine ? (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          aria-label={t("Remove product")}
                          title={t("Remove product")}
                          onClick={removeLine}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      ) : null}
                    </div>
                  ) : undefined
                }
              >
                <span className="flex min-w-0 flex-col items-start gap-0.5">
                  <span className="truncate">
                    {line.name?.trim() || `${t("Requirement")} ${index + 1}`}
                  </span>
                  <span className="truncate text-xs font-normal text-muted-foreground">
                    {line.productId ? t("Referencing product") : t("New requirement")}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="p-0">
                <RequirementLineCard
                  line={line}
                  index={index}
                  products={products ?? []}
                  onChange={(patch) => patchLine(index, patch)}
                  onApplyMaster={(id) => void applyMasterFields(index, id)}
                  onCancelApply={() => {
                    masterApplySeq.current += 1;
                    setApplying(false);
                  }}
                  hideHeader
                  bare
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        );
      })}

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
    </AnnotationReadsProvider>
  );
}

export default ProductRequirementForm;
