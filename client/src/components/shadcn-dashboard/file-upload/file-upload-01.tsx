'use client'

import React, { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDropzone } from 'react-dropzone';
import { useDropzonePaste } from '@uploadcn/react';
import Lightbox from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import 'yet-another-react-lightbox/styles.css';
import { motion } from 'motion/react';
import { FileText, Upload, X } from 'lucide-react';

import { cn } from '@/lib/utils';

export type UploadedFileResult = {
  id?: string;
  url: string;
  thumbnailUrl?: string;
  filename?: string;
  name?: string;
  /** 上传时间（ISO），用于在文件记录上显示上传/交稿日期。 */
  uploadedAt?: string;
  /** 文件字节数，上传接口返回；历史记录缺失时用 HEAD 补齐。 */
  size?: number;
};

type DisplayFile = {
  key: string;
  name: string;
  size?: number;
  type?: string;
  lastModified?: number;
  uploadedAt?: number;
  uploaded?: UploadedFileResult;
};

const isImageUrl = (url?: string) =>
  Boolean(url && /\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(url));

const mainVariant = {
  initial: { x: 0, y: 0 },
  animate: { x: 20, y: -20, opacity: 0.9 },
};

const secondaryVariant = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
};

interface FileUploadProps {
  onChange?: (files: File[]) => void;
  /** 上传完成后回调，URL 来自 POST /api/upload。 */
  onUploaded?: (files: UploadedFileResult[]) => void;
  /** 已上传文件（回填用）；显示顺序在本次选择的文件之前。 */
  value?: UploadedFileResult[];
  /** 删除 value[index]。 */
  onRemove?: (index: number) => void;
  accept?: string;
  multiple?: boolean;
  className?: string;
  /** 表单行内密度：缩小标题/说明与留白，不改变默认 block 的独立展示视觉。 */
  compact?: boolean;
  /** 可选：覆盖上传区标题/提示与虚线深浅，不改变默认视觉。 */
  titleKey?: string;
  hintKey?: string;
  shellClassName?: string;
  emptyStateClassName?: string;
  /** 只读回填：允许点击文件预览，但禁止上传、拖拽、粘贴与删除。 */
  readOnly?: boolean;
}

const uploadFile = async (file: File): Promise<UploadedFileResult | null> => {
  const form = new FormData();
  form.append('file', file);
  try {
    const response = await fetch('/api/upload', { method: 'POST', body: form });
    if (!response.ok) throw new Error('Upload failed');
    const json = (await response.json()) as Omit<UploadedFileResult, 'name'>;
    return { ...json, name: json.filename };
  } catch (error) {
    console.error(error);
    return null;
  }
};

export const FileUploadStruc: React.FC<FileUploadProps> = ({
  onChange,
  onUploaded,
  value = [],
  onRemove,
  accept,
  multiple = false,
  className,
  compact = false,
  titleKey = 'Upload file',
  hintKey = 'Drag or drop files here or click to upload',
  emptyStateClassName,
  readOnly = false,
}) => {
  const { t, i18n } = useTranslation();
  const [files, setFiles] = useState<File[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const inputId = useId();
  const layoutPrefix = useId().replace(/:/g, '');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (newFiles: File[]) => {
    const picked = multiple ? newFiles : newFiles.slice(0, 1);
    if (!picked.length) return;
    setFiles(picked);
    onChange?.(picked);
    if (!onUploaded) return;
    const uploaded: UploadedFileResult[] = [];
    for (const file of picked) {
      const result = await uploadFile(file);
      if (result) uploaded.push(result);
    }
    if (uploaded.length) onUploaded(uploaded);
    setFiles([]);
  };

  const handleClick = () => {
    if (readOnly) return;
    fileInputRef.current?.click();
  };

  const dropzoneAccept = accept
    ? Object.fromEntries(accept.split(',').map((item) => [item.trim(), []]))
    : undefined;

  const { getRootProps, isDragActive } = useDropzone({
    multiple,
    noClick: true,
    accept: dropzoneAccept,
    onDrop: (dropped) => void handleFileChange(dropped),
    onDropRejected: console.error,
  });

  const { handlers: pasteHandlers } = useDropzonePaste({
    onPaste: (files) => void handleFileChange(files),
  });
  const rootProps = readOnly ? {} : { ...getRootProps(), ...pasteHandlers };

  const formatFileSize = (size?: number) => {
    if (size === undefined) return '';
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (timestamp?: number) =>
    timestamp
      ? new Date(timestamp).toLocaleDateString(
          i18n.resolvedLanguage === 'ch' || i18n.language?.startsWith('zh') ? 'zh-CN' : 'en-US',
        )
      : '—';

  const displayFiles: DisplayFile[] = [
    ...value.map((file, index) => ({
      key: `uploaded-${file.url}-${index}`,
      name: file.filename ?? file.name ?? file.url,
      size: file.size,
      uploadedAt: file.uploadedAt ? new Date(file.uploadedAt).getTime() : undefined,
      uploaded: file,
    })),
    ...files.map((file, index) => ({
      key: `local-${file.name}-${file.lastModified}-${index}`,
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified,
    })),
  ];

  return (
    <div className={cn('w-full', className)} {...rootProps}>
      <motion.div
        onClick={readOnly ? undefined : handleClick}
        whileHover="animate"
        className={cn(
          'group/file relative z-0 block w-full overflow-hidden rounded-lg',
          readOnly ? 'cursor-default' : 'cursor-pointer',
          readOnly ? 'p-0' : compact ? 'p-3' : 'p-6',
        )}
      >
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={(event) => {
            void handleFileChange(Array.from(event.target.files || []));
            event.currentTarget.value = '';
          }}
          disabled={readOnly}
          className="hidden"
        />
        <div className="flex flex-col items-center justify-center">
          {readOnly ? null : (
            <>
              <p
                className={cn(
                  'relative z-20 font-medium text-foreground',
                  compact ? 'text-sm' : 'text-xl font-bold',
                )}
              >
                {t(titleKey)}
              </p>
              <p
                className={cn(
                  'relative z-20 font-normal text-muted-foreground text-center',
                  compact ? 'text-xs mt-1 leading-4' : 'text-base mt-2',
                )}
              >
                {t(hintKey)}
              </p>
            </>
          )}
          <div
            className={cn(
              'relative w-full max-w-xl mx-auto',
              readOnly ? 'mt-0' : compact ? 'mt-3' : 'mt-10',
            )}
          >
            {displayFiles.length > 0 ? (
              displayFiles.map((file, idx) => (
                <FileItem
                  key={file.key}
                  layoutId={
                    idx === 0
                      ? `${layoutPrefix}-file-upload`
                      : `${layoutPrefix}-file-upload-${file.key}`
                  }
                  file={file}
                  formatFileSize={formatFileSize}
                  formatDate={formatDate}
                  onRemove={
                    !readOnly && file.uploaded && idx < value.length && onRemove
                      ? () => onRemove(idx)
                      : undefined
                  }
                  onPreview={
                    file.uploaded && idx < value.length && isImageUrl(file.uploaded.url)
                      ? () => setLightboxIndex(idx)
                      : undefined
                  }
                />
              ))
            ) : readOnly ? (
              <p className="py-2 text-center text-xs text-muted-foreground">{t('No files')}</p>
            ) : (
              <EmptyState
                isDragActive={isDragActive}
                layoutId={`${layoutPrefix}-file-upload`}
                compact={compact}
                className={emptyStateClassName}
              />
            )}
          </div>
        </div>
      </motion.div>
      <Lightbox
        open={lightboxIndex !== null && lightboxIndex < value.length}
        close={() => setLightboxIndex(null)}
        index={lightboxIndex ?? 0}
        slides={value.map((file) => ({
          src: file.url,
          alt: file.filename ?? file.name ?? '',
        }))}
        plugins={[Zoom]}
        zoom={{ maxZoomPixelRatio: 4 }}
        controller={{ closeOnBackdropClick: true }}
      />
    </div>
  );
};

// File Item Component
interface FileItemProps {
  file: DisplayFile;
  formatFileSize: (size?: number) => string;
  formatDate: (timestamp?: number) => string;
  layoutId: string;
  onRemove?: () => void;
  onPreview?: () => void;
}
const FileItem: React.FC<FileItemProps> = ({
  file,
  formatFileSize,
  formatDate,
  layoutId,
  onRemove,
  onPreview,
}) => {
  const { t } = useTranslation();
  const [remote, setRemote] = useState<{ size?: number; uploadedAt?: number }>({});
  const url = file.uploaded?.url;
  const size = file.size ?? file.uploaded?.size ?? remote.size;
  const uploadedAt =
    file.uploadedAt ??
    (file.uploaded?.uploadedAt ? new Date(file.uploaded.uploadedAt).getTime() : undefined) ??
    remote.uploadedAt;
  const isImage = isImageUrl(url);
  const canOpen = Boolean(onPreview || url);
  const meta =
    [uploadedAt ? formatDate(uploadedAt) : '', formatFileSize(size)]
      .filter(Boolean)
      .join(' · ') || t('Uploaded');

  // 历史记录只存了 URL：用 HEAD 补齐大小与最后修改时间，避免改数据契约。
  useEffect(() => {
    if (!url || url.startsWith('data:') || url.startsWith('blob:')) return;
    if (size !== undefined && uploadedAt !== undefined) return;
    let alive = true;
    fetch(url, { method: 'HEAD' })
      .then((response) => {
        if (!alive || !response.ok) return;
        const length = Number(response.headers.get('content-length'));
        const lastModified = response.headers.get('last-modified');
        setRemote({
          size: Number.isFinite(length) && length > 0 ? length : undefined,
          uploadedAt: lastModified ? new Date(lastModified).getTime() : undefined,
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url, size, uploadedAt]);

  const openFile = () => {
    if (onPreview) {
      onPreview();
      return;
    }
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <motion.div
      layoutId={layoutId}
      onClick={(event) => {
        event.stopPropagation();
        openFile();
      }}
      className={cn(
        'relative z-40 mt-1 flex w-full items-center gap-2.5 rounded-lg border border-dashed border-border bg-card px-2 py-1 transition-colors',
        canOpen ? 'cursor-pointer hover:border-foreground/40' : 'cursor-default',
      )}
    >
      {isImage ? (
        <img
          src={file.uploaded?.thumbnailUrl ?? file.uploaded?.url}
          alt=""
          className="size-10 shrink-0 rounded-md border border-border object-cover"
        />
      ) : (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-muted/60 text-muted-foreground">
          <FileText className="size-5" />
        </span>
      )}
      <div className={cn('min-w-0 flex-1', onRemove ? 'pr-6' : 'pr-0')}>
        <p className="truncate text-sm font-medium text-foreground mb-0!">{file.name}</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <Upload className="size-3 shrink-0" />
          <span className="truncate">{meta}</span>
        </p>
      </div>
      {onRemove ? (
        <button
          type="button"
          aria-label={t('Remove file')}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          className="absolute right-1 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </motion.div>
  );
};

// Empty State Component
interface EmptyStateProps {
  isDragActive: boolean;
  layoutId: string;
  compact?: boolean;
  className?: string;
}
const EmptyState: React.FC<EmptyStateProps> = ({ isDragActive, layoutId, compact = false, className }) => {
  const { t } = useTranslation();
  return (
  <>
    <motion.div
      layoutId={layoutId}
      variants={mainVariant}
      transition={{
        type: 'spring',
        stiffness: 300,
        damping: 20,
      }}
      className={cn(
        'relative group-hover/file:shadow-xl z-40 bg-card border flex items-center justify-center w-full mx-auto rounded-md shadow-sm transition-shadow',
        compact ? 'h-14 mt-2 max-w-20' : 'h-28 mt-4 max-w-32',
      )}
    >
      {isDragActive ? (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-muted-foreground flex flex-col items-center"
        >
          {t('Drop it')}
          <Upload size={compact ? 18 : 24} className="shrink-0 text-primary" />
        </motion.p>
      ) : (
        <Upload
          size={compact ? 18 : 24}
          className="shrink-0 text-muted-foreground"
        />
      )}
    </motion.div>
    <motion.div
      variants={secondaryVariant}
      className={cn(
        'absolute opacity-0 border border-dashed border-primary/50 inset-0 z-30 bg-primary/5 flex items-center justify-center w-full mx-auto rounded-md',
        compact ? 'h-14 mt-2 max-w-20' : 'h-28 mt-4 max-w-32',
        className,
      )}
    />
  </>
  );
};

const FileUploadMotion: React.FC<FileUploadProps> = (props) => (
  <div
    className={cn(
      'w-full border border-dashed border-muted bg-background rounded-xl',
      props.readOnly && 'border-none',
      props.readOnly
        ? 'flex items-center justify-center p-0'
        : props.compact
          ? 'flex items-center justify-center p-2'
          : 'max-w-4xl mx-auto min-h-96 flex items-center justify-center p-10',
      props.shellClassName,
    )}
  >
    <FileUploadStruc {...props} />
  </div>
);

export default FileUploadMotion;
