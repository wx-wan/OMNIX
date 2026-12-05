"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { httpAdapter, type UploadItem } from "@uploadcn/core";
import { useDropzone, useDropzonePaste, useUpload } from "@uploadcn/react";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import { Eye, FileText, ImagePlus, Loader2, Trash2 } from "lucide-react";

import { DeleteConfirmPopover } from "@/components/shadcn-dashboard/button/button-22";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** 单图文件信息：文件 ID / 原图 / 缩略图 / 原始文件名。 */
export type BusinessCardFile = {
  id: string;
  url: string;
  thumbnailUrl: string;
  filename: string;
};

export type ContactBusinessCardValue = {
  front: BusinessCardFile | null;
  back: BusinessCardFile | null;
};

type Side = keyof ContactBusinessCardValue;

type UploadResult = {
  id: string;
  url: string;
  thumbnailUrl: string;
  filename: string;
};

type Props = {
  value: ContactBusinessCardValue;
  onChange: (value: ContactBusinessCardValue) => void;
  disabled?: boolean;
  className?: string;
};

const ACCEPT = "image/*";
const MAX_SIZE = 20 * 1024 * 1024;

const EMPTY: ContactBusinessCardValue = { front: null, back: null };

const sideLabelKey = (side: Side) =>
  side === "front" ? "Business card front" : "Business card back";

function CardSide({
  labelKey,
  aspect,
  file,
  onFile,
  onView,
  onRequestRemove,
  disabled,
}: {
  labelKey: string;
  aspect?: string;
  file: BusinessCardFile | null;
  onFile: (file: BusinessCardFile) => void;
  onView: () => void;
  onRequestRemove: () => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);

  const adapter = useMemo(
    () =>
      httpAdapter<UploadResult>({
        url: "/api/upload",
        withCredentials: true,
        parseResponse: (response) => {
          const data = JSON.parse(response.body) as {
            id?: string;
            url: string;
            thumbnailUrl?: string;
            filename?: string;
          };
          return {
            id: data.id ?? data.url,
            url: data.url,
            thumbnailUrl: data.thumbnailUrl ?? data.url,
            filename: data.filename ?? data.url.split("/").pop() ?? data.url,
          };
        },
      }),
    [],
  );

  const { items, add, retry } = useUpload<UploadResult>({
    adapter,
    accept: ACCEPT,
    maxSize: MAX_SIZE,
    maxFiles: 1,
    autoUpload: true,
    onSuccess: (item: UploadItem<UploadResult>) => {
      if (item.result) onFile(item.result);
    },
  });

  const addFiles = useCallback(
    (files: File[]) => {
      const next = files[0];
      if (next) void add([next]);
    },
    [add],
  );

  const { handlers, isDragging, isDragReject } = useDropzone({
    onDrop: addFiles,
    accept: ACCEPT,
    multiple: false,
    disabled,
  });
  const { handlers: pasteHandlers } = useDropzonePaste({
    onPaste: addFiles,
    enabled: !disabled,
  });

  const active = items.find((item) =>
    ["uploading", "queued", "validating", "processing", "scanning"].includes(item.status),
  );
  const failed = items.find((item) => item.status === "error" || item.status === "rejected");
  const isPdf = file?.url.toLowerCase().endsWith(".pdf") ?? false;

  const openPicker = () => {
    if (!disabled) inputRef.current?.click();
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div
        {...handlers}
        {...pasteHandlers}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={t(labelKey)}
        onClick={openPicker}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openPicker();
          }
        }}
        className={cn(
          "group relative flex w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/20 transition-colors",
          aspect ?? "aspect-[1.586/1]",
          "hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
          isDragging && "border-foreground/40 bg-muted/40",
          isDragReject && "border-destructive",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        {file ? (
          isPdf ? (
            <span
              onClick={(event) => {
                event.stopPropagation();
                onView();
              }}
              className="flex cursor-pointer flex-col items-center gap-1 text-muted-foreground"
            >
              <FileText className="size-8" />
              <span className="max-w-[90%] truncate text-xs">{file.filename}</span>
            </span>
          ) : (
            <img
              src={file.thumbnailUrl || file.url}
              alt={t(labelKey)}
              onClick={(event) => {
                event.stopPropagation();
                onView();
              }}
              className="size-full cursor-pointer object-cover"
            />
          )
        ) : (
          <span className="flex flex-col items-center gap-2 text-muted-foreground">
            <ImagePlus className="size-6" />
            <span className="text-sm">{t(labelKey)}</span>
          </span>
        )}

        {file && !disabled ? (
          <div className="absolute inset-0 bg-foreground/55 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={t("View")}
              title={t("View")}
              onClick={(event) => { event.stopPropagation(); onView(); }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white hover:bg-transparent hover:text-white"
            >
              <Eye className="size-5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={t("Remove")}
              title={t("Remove")}
              onClick={(event) => { event.stopPropagation(); onRequestRemove(); }}
              className="absolute right-2 top-2 rounded-full! bg-neutral-500/90 text-white hover:bg-neutral-500 hover:text-white"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        ) : null}

        {active ? (
          <span className="absolute inset-0 flex items-center justify-center bg-background/70">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </span>
        ) : null}

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          tabIndex={-1}
          disabled={disabled}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => {
            event.stopPropagation();
            addFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </div>

      {failed ? (
        <div className="flex items-center justify-between gap-2 text-xs text-destructive">
          <span className="truncate">{t("Upload failed")}</span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            className="shrink-0"
            onClick={() => void retry(failed.id)}
          >
            {t("Retry")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** 单图字段：点击或拖拽上传，悬停查看大图、移除，点击已有图片可替换。 */
export function ImageUploadField({
  value,
  onChange,
  labelKey,
  aspect,
  className,
  disabled = false,
}: {
  value?: BusinessCardFile | null;
  onChange: (file: BusinessCardFile | null) => void;
  labelKey: string;
  aspect?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [viewing, setViewing] = useState(false);

  return (
    <div className={className}>
      <CardSide
        labelKey={labelKey}
        aspect={aspect}
        file={value ?? null}
        onFile={(file) => onChange(file)}
        onView={() => {
          if (value?.url.toLowerCase().endsWith(".pdf")) {
            window.open(value.url, "_blank", "noopener,noreferrer");
          } else {
            setViewing(true);
          }
        }}
        onRequestRemove={() => onChange(null)}
        disabled={disabled}
      />
      <Lightbox
        open={viewing}
        close={() => setViewing(false)}
        slides={value ? [{ src: value.url, alt: value.filename }] : []}
        plugins={[Zoom]}
        zoom={{ maxZoomPixelRatio: 4 }}
        controller={{ closeOnBackdropClick: true }}
      />
    </div>
  );
}

/** 联系人名片：正反面上传、预览、替换、移除与高清全屏查看。与联系人表单解耦。 */
export function ContactBusinessCard({ value, onChange, disabled = false, className }: Props) {
  const { t } = useTranslation();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [removeSide, setRemoveSide] = useState<Side | null>(null);

  const setSide = useCallback(
    (side: Side, file: BusinessCardFile | null) =>
      onChange({ ...(value ?? EMPTY), [side]: file }),
    [onChange, value],
  );

  const sides: Side[] = ["front", "back"];
  const slides = sides
    .map((side) => value?.[side])
    .filter((item): item is BusinessCardFile => Boolean(item))
    .map((item) => ({ src: item.url, alt: item.filename }));

  return (
    <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", className)}>
      {sides.map((side) => (
        <DeleteConfirmPopover
          key={side}
          open={removeSide === side}
          onOpenChange={(open) => setRemoveSide(open ? side : null)}
          title={t("Remove")}
          description={t("Remove business card?")}
          onConfirm={() => {
            setSide(side, null);
            setRemoveSide(null);
          }}
          triggerClassName="w-full min-w-0"
          align="start"
        >
          <CardSide
            labelKey={sideLabelKey(side)}
            file={value?.[side] ?? null}
            onFile={(file) => setSide(side, file)}
            onView={() => {
              const file = value?.[side];
              if (file?.url.toLowerCase().endsWith(".pdf")) {
                window.open(file.url, "_blank", "noopener,noreferrer");
                return;
              }
              const index = sides.filter((s) => value?.[s]).indexOf(side);
              setLightboxIndex(index < 0 ? 0 : index);
            }}
            onRequestRemove={() => setRemoveSide(side)}
            disabled={disabled}
          />
        </DeleteConfirmPopover>
      ))}

      <Lightbox
        open={lightboxIndex !== null}
        close={() => setLightboxIndex(null)}
        index={lightboxIndex ?? 0}
        slides={slides}
        plugins={[Zoom]}
        zoom={{ maxZoomPixelRatio: 4 }}
        controller={{ closeOnBackdropClick: true }}
      />

    </div>
  );
}

export default ContactBusinessCard;
