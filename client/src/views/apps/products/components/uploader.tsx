"use client";

import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDropzonePaste } from "@uploadcn/react";
import { UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

export type UploadedFile = {
  id?: string;
  url: string;
  thumbnailUrl?: string;
  filename?: string;
  name?: string;
};

/**
 * 复用现有 POST /api/upload（字段名 file，单文件 20MB，图片/PDF）。
 * 不新增 npm 依赖；批量上传由调用方决定写入图片表还是附件表。
 */
export function ProductUploader({
  accept = "image/*",
  multiple = true,
  onUploaded,
  className,
  compact = false,
}: {
  accept?: string;
  multiple?: boolean;
  onUploaded: (files: UploadedFile[]) => void;
  className?: string;
  /** 表格内紧凑模式：只渲染一个小图标按钮，用于行内上传。 */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const upload = async (list: FileList | File[] | null) => {
    if (!list?.length) return;
    setUploading(true);
    try {
      const out: UploadedFile[] = [];
      const picked = multiple ? Array.from(list) : Array.from(list).slice(0, 1);
      for (const file of picked) {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: form });
        if (!res.ok) throw new Error("Upload failed");
        const json = (await res.json()) as {
          id?: string; url: string; thumbnailUrl?: string; filename?: string;
        };
        out.push({
          id: json.id,
          url: json.url,
          thumbnailUrl: json.thumbnailUrl,
          filename: json.filename ?? file.name,
          name: file.name,
        });
      }
      onUploaded(out);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const { handlers: pasteHandlers } = useDropzonePaste({
    onPaste: (files) => void upload(files),
    enabled: !uploading,
  });

  if (compact) {
    return (
      <label
        {...pasteHandlers}
        title={t("Click to upload")}
        className={cn(
          "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground transition-colors hover:border-ring hover:bg-muted/40 hover:text-foreground",
          uploading && "pointer-events-none opacity-60",
          className,
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(event) => void upload(event.target.files)}
        />
        <UploadCloud className="size-4" />
      </label>
    );
  }

  return (
    <label
      {...pasteHandlers}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-6 py-8 text-center transition-colors hover:bg-muted/40",
        uploading && "pointer-events-none opacity-60",
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(event) => void upload(event.target.files)}
      />
      <UploadCloud className="size-5 text-muted-foreground" />
      <span className="text-sm font-medium">{t("Click to upload")}</span>
      <span className="text-xs text-muted-foreground">{t("Upload product files")}</span>
    </label>
  );
}
