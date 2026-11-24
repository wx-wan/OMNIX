"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FileIcon } from "@/views/apps/shared";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import {
  addProductAttachment,
  deleteProductAttachment,
} from "@/api/products/product-master";
import { ATTACHMENT_TYPES, ATTACHMENT_TYPE_LABELS } from "../constants";
import { ProductUploader, type UploadedFile } from "../components/uploader";
import { EmptyState, Section, formatDate } from "../components/shared";
import type { ProductTabProps } from "./types";

export default function AttachmentsTab({
  productId,
  product,
  onChanged,
}: ProductTabProps) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<UploadedFile[]>([]);
  const [fileType, setFileType] = useState<string>("design");
  const [version, setVersion] = useState("");
  const [remark, setRemark] = useState("");

  const save = async () => {
    try {
      for (const file of pending) {
        await addProductAttachment(productId, {
          fileType,
          name: file.filename ?? file.name ?? file.url,
          url: file.url,
          version: version || undefined,
          remark: remark || undefined,
        });
      }
      setPending([]);
      setVersion("");
      setRemark("");
      await onChanged();
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  const remove = async (attachmentId: string) => {
    try {
      await deleteProductAttachment(productId, attachmentId);
      await onChanged();
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  return (
    <div className="text-sm outline-none">
      <Section title={t("Add files")}>
        <ProductUploader
          accept="image/*,application/pdf"
          onUploaded={(files) => setPending(files)}
        />
        {pending.length ? (
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <Field>
              <FieldLabel>{t("File type")}</FieldLabel>
              <Select value={fileType} onValueChange={(next) => next && setFileType(next)}>
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(selected) => t(ATTACHMENT_TYPE_LABELS[selected as string] ?? "Other")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {ATTACHMENT_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(ATTACHMENT_TYPE_LABELS[type])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="att-version">{t("Version")}</FieldLabel>
              <Input
                id="att-version"
                value={version}
                onChange={(event) => setVersion(event.target.value)}
                placeholder="V1"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="att-remark">{t("Remark")}</FieldLabel>
              <Input
                id="att-remark"
                value={remark}
                onChange={(event) => setRemark(event.target.value)}
              />
            </Field>
            <div className="md:col-span-3">
              <Button size="sm" variant="outline" onClick={() => void save()}>
                {t("Add N files", { n: pending.length })}
              </Button>
            </div>
          </div>
        ) : null}
      </Section>

      <Section title={t("Files")} last>
        {product.attachments.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Name")}</TableHead>
                <TableHead>{t("File type")}</TableHead>
                <TableHead>{t("Version")}</TableHead>
                <TableHead>{t("Remark")}</TableHead>
                <TableHead>{t("Created at")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {product.attachments.map((attachment) => (
                <TableRow key={attachment.id}>
                  <TableCell>
                    <a
                      href={attachment.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex cursor-pointer items-center gap-2 hover:underline"
                    >
                      <FileIcon name={attachment.name} />
                      <span className="truncate">{attachment.name}</span>
                    </a>
                  </TableCell>
                  <TableCell>
                    {t(ATTACHMENT_TYPE_LABELS[attachment.fileType] ?? "Other")}
                  </TableCell>
                  <TableCell>{attachment.version ?? "—"}</TableCell>
                  <TableCell className="truncate">{attachment.remark ?? "—"}</TableCell>
                  <TableCell>{formatDate(attachment.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t("Remove file")}
                      onClick={() => void remove(attachment.id)}
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState message={t("No files")} />
        )}
      </Section>
    </div>
  );
}
