'use client'

import React, { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDropzone } from 'react-dropzone';
import { motion } from 'motion/react';
import { Upload } from 'lucide-react';

import { cn } from '@/lib/utils';

export type UploadedFileResult = {
  id?: string;
  url: string;
  thumbnailUrl?: string;
  filename?: string;
  name?: string;
};

type DisplayFile = {
  key: string;
  name: string;
  size?: number;
  type?: string;
  lastModified?: number;
  uploaded?: UploadedFileResult;
};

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
}) => {
  const { t, i18n } = useTranslation();
  const [files, setFiles] = useState<File[]>([]);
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

  const formatFileSize = (size?: number) =>
    size === undefined ? '—' : (size / (1024 * 1024)).toFixed(2);

  const formatDate = (timestamp?: number) =>
    timestamp
      ? new Date(timestamp).toLocaleDateString(i18n.language?.startsWith('zh') ? 'zh-CN' : 'en-US')
      : '—';

  const displayFiles: DisplayFile[] = [
    ...value.map((file, index) => ({
      key: `uploaded-${file.url}-${index}`,
      name: file.filename ?? file.name ?? file.url,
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
    <div className={cn('w-full', className)} {...getRootProps()}>
      <motion.div
        onClick={handleClick}
        whileHover="animate"
        className={cn(
          'group/file block w-full relative overflow-hidden rounded-lg cursor-pointer',
          compact ? 'p-3' : 'p-6',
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
          className="hidden"
        />
        <div className="flex flex-col items-center justify-center">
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
          <div className={cn('relative w-full max-w-xl mx-auto', compact ? 'mt-3' : 'mt-10')}>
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
                    file.uploaded && idx < value.length && onRemove
                      ? () => onRemove(idx)
                      : undefined
                  }
                />
              ))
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
}
const FileItem: React.FC<FileItemProps> = ({
  file,
  formatFileSize,
  formatDate,
  layoutId,
  onRemove,
}) => {
  const { t } = useTranslation();
  return (
  <motion.div
    layoutId={layoutId}
    className={cn(
      'relative overflow-hidden z-40 bg-card border flex flex-col items-start justify-start md:h-24 p-4 mt-4 w-full mx-auto rounded-md shadow-sm',
    )}
  >
    <div className="flex justify-between w-full items-center gap-4">
      <div className="flex min-w-0 items-center gap-2">
        {file.uploaded?.url && /\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(file.uploaded.url) ? (
          <img
            src={file.uploaded.thumbnailUrl ?? file.uploaded.url}
            alt=""
            className="size-8 shrink-0 rounded border border-border object-cover"
          />
        ) : null}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          layout
          className="text-sm font-medium text-foreground truncate max-w-xs"
        >
          {file.name}
        </motion.p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          layout
          className="rounded-lg px-2 py-1 w-fit text-xs font-medium bg-muted text-muted-foreground shadow-sm"
        >
          {formatFileSize(file.size)}
          {file.size === undefined ? '' : ' MB'}
        </motion.p>
        {onRemove ? (
          <button
            type="button"
            aria-label={t('Remove file')}
            onClick={(event) => {
              event.stopPropagation();
              onRemove();
            }}
            className="cursor-pointer text-xs text-muted-foreground hover:text-destructive"
          >
            ×
          </button>
        ) : null}
      </div>
    </div>
    <div className="flex text-sm md:flex-row flex-col items-start md:items-center w-full mt-2 justify-between text-muted-foreground">
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        layout
        className="px-3 py-1 rounded-md bg-muted text-xs"
      >
        {file.type ?? t('File')}
      </motion.p>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} layout className="text-sm">
        {file.lastModified
          ? t('Modified {{date}}', { date: formatDate(file.lastModified) })
          : t('Uploaded')}
      </motion.p>
    </div>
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
      props.compact
        ? 'flex items-center justify-center p-2'
        : 'max-w-4xl mx-auto min-h-96 flex items-center justify-center p-10',
      props.shellClassName,
    )}
  >
    <FileUploadStruc {...props} />
  </div>
);

export default FileUploadMotion;
