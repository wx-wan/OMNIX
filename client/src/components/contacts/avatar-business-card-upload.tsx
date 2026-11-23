"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { httpAdapter, type UploadItem } from "@uploadcn/core";
import { useDropzone, useDropzonePaste, useUpload } from "@uploadcn/react";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import { Eye, Loader2, X } from "lucide-react";
import "yet-another-react-lightbox/styles.css";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { BusinessCardFile } from "./contact-business-card";

const ACCEPT = "image/*";
const MAX_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 10;
const ACTIVE_STATUSES = ["uploading", "queued", "validating", "processing", "scanning"];

type Props = {
  value: BusinessCardFile[];
  onChange: (files: BusinessCardFile[]) => void;
  disabled?: boolean;
  className?: string;
};

/** 头像/名片：系统上传接口的图片上传区，支持点击、拖拽、粘贴、预览与删除。 */
export function AvatarBusinessCardUpload({ value, onChange, disabled = false, className }: Props) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const removeRef = useRef<((id: string) => void) | null>(null);
  const filesRef = useRef(value);
  const remainingRef = useRef(Math.max(0, MAX_FILES - value.length));
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    filesRef.current = value;
    remainingRef.current = Math.max(0, MAX_FILES - value.length);
  }, [value]);

  const adapter = useMemo(
    () =>
      httpAdapter<BusinessCardFile>({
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

  const handleSuccess = useCallback(
    (item: UploadItem<BusinessCardFile>) => {
      if (!item.result) return;
      if (filesRef.current.some((file) => file.id === item.result?.id)) return;
      filesRef.current = [...filesRef.current, item.result].slice(0, MAX_FILES);
      remainingRef.current = Math.max(0, MAX_FILES - filesRef.current.length);
      onChange(filesRef.current);
      window.setTimeout(() => removeRef.current?.(item.id), 0);
    },
    [onChange],
  );

  const remaining = Math.max(0, MAX_FILES - value.length);
  const { items, add, retry, remove } = useUpload<BusinessCardFile>({
    adapter,
    accept: ACCEPT,
    maxSize: MAX_SIZE,
    maxFiles: remaining,
    autoUpload: true,
    onSuccess: handleSuccess,
  });
  removeRef.current = remove;

  const addFiles = useCallback(
    (files: File[]) => {
      const next = files.filter((file) => file.type.startsWith("image/")).slice(0, remainingRef.current);
      if (next.length) void add(next);
    },
    [add],
  );

  const { handlers: dropzoneHandlers, isDragging, isDragReject } = useDropzone({
    onDrop: addFiles,
    accept: ACCEPT,
    multiple: true,
    disabled: disabled || remaining === 0,
  });
  const { handlers: pasteHandlers } = useDropzonePaste({
    onPaste: (files) => addFiles(files),
    enabled: !disabled && remaining > 0,
  });

  const active = items.some((item) => ACTIVE_STATUSES.includes(item.status));
  const failed = items.find((item) => item.status === "error" || item.status === "rejected");
  const openPicker = () => {
    if (!disabled && remaining > 0) inputRef.current?.click();
  };
  const removeFile = (id: string) => onChange(value.filter((file) => file.id !== id));

  return (
    <div className={cn("w-full", className)}>
      <div
        {...dropzoneHandlers}
        {...pasteHandlers}
        role="button"
        tabIndex={disabled || remaining === 0 ? -1 : 0}
        aria-label={t("Avatar")}
        onClick={openPicker}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openPicker();
          }
        }}
        className={cn(
          "relative flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-8 text-center transition-colors",
          "hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
          isDragging ? "border-primary bg-primary/5" : "border-border",
          isDragReject && "border-destructive bg-destructive/5",
          (disabled || remaining === 0) && "cursor-not-allowed opacity-50",
        )}
      >
        <p className="text-sm text-foreground">
          {t("Avatar upload hint")}{" "}
          <span className="font-medium text-primary">{t("Click to upload")}</span>
        </p>
        <p className="text-xs text-muted-foreground">{t("Avatar upload limit")}</p>
        {active ? (
          <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-background/70">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </span>
        ) : null}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="hidden"
          tabIndex={-1}
          disabled={disabled || remaining === 0}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => {
            event.stopPropagation();
            addFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </div>

      {failed ? (
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-destructive">
          <span className="truncate">{t("Upload failed")}</span>
          <Button type="button" size="xs" variant="outline" onClick={() => void retry(failed.id)}>
            {t("Retry")}
          </Button>
        </div>
      ) : null}

      {value.length ? (
        <div className="mt-3 flex flex-wrap gap-3">
          {value.map((file, index) => (
            <div key={file.id} className="group relative size-20 shrink-0 overflow-hidden rounded-lg border bg-muted">
              <img
                src={file.thumbnailUrl || file.url}
                alt={file.filename}
                className="size-full object-cover"
              />
              <div className="absolute inset-0 bg-foreground/55 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("View")}
                  title={t("View")}
                  onClick={() => setLightboxIndex(index)}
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
                  disabled={disabled}
                  onClick={() => removeFile(file.id)}
                  className="absolute right-1 top-1 rounded-full! bg-neutral-500/90 text-white hover:bg-neutral-500 hover:text-white"
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <Lightbox
        open={lightboxIndex !== null}
        close={() => setLightboxIndex(null)}
        index={lightboxIndex ?? 0}
        slides={value.map((file) => ({ src: file.url, alt: file.filename }))}
        plugins={[Zoom]}
        zoom={{ maxZoomPixelRatio: 4 }}
        controller={{ closeOnBackdropClick: true }}
      />
    </div>
  );
}

export default AvatarBusinessCardUpload;
