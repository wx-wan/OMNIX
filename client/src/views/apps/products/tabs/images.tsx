"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Eye, Pencil, Star, Trash2 } from "lucide-react";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import {
  bulkAddImages,
  deleteProductImage,
  reorderProductImages,
  setPrimaryProductImage,
  updateProductImage,
} from "@/api/products/product-master";
import { ProductUploader, type UploadedFile } from "../components/uploader";
import { EmptyState, Section } from "../components/shared";
import type { ProductTabProps } from "./types";

export default function ImagesTab({ productId, product, onChanged }: ProductTabProps) {
  const { t } = useTranslation();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; description: string } | null>(null);
  const images = product.images;

  const run = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      await onChanged();
      toast.success(message);
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  const onUploaded = (files: UploadedFile[]) =>
    void run(
      () =>
        bulkAddImages(
          productId,
          files.map((file, index) => ({
            url: file.url,
            fileName: file.filename ?? file.name,
            isPrimary: images.length === 0 && index === 0,
          })),
        ),
      t("Saved successfully"),
    );

  const onDrop = (targetId: string) => {
    if (!draggingId || draggingId === targetId) return;
    const ids = images.map((image) => image.id);
    const from = ids.indexOf(draggingId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(to, 0, ...ids.splice(from, 1));
    setDraggingId(null);
    void run(() => reorderProductImages(productId, ids), t("Saved successfully"));
  };

  return (
    <div className="text-sm outline-none">
      <Section title={t("Upload images")}>
        <ProductUploader onUploaded={onUploaded} />
      </Section>

      <Section title={t("Product images")} last>
        {images.length ? (
          <>
            <div className="flex flex-wrap gap-3">
              {images.map((image, index) => (
                <div
                  key={image.id}
                  draggable
                  onDragStart={() => setDraggingId(image.id)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => onDrop(image.id)}
                  className="group relative size-28 shrink-0 cursor-grab overflow-hidden rounded-lg border border-border bg-muted active:cursor-grabbing"
                >
                  <img
                    src={image.url}
                    alt={image.description ?? image.fileName ?? t("Product image")}
                    onClick={(event) => {
                      event.stopPropagation();
                      setLightboxIndex(index);
                    }}
                    className="size-full cursor-pointer object-cover"
                  />
                  {image.isPrimary ? (
                    <Badge
                      variant="secondary"
                      className="absolute left-1 top-1 h-4 rounded-full px-1.5 text-[10px]"
                    >
                      {t("Primary")}
                    </Badge>
                  ) : null}
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-0.5 bg-foreground/60 p-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t("Preview")}
                      onClick={() => setLightboxIndex(index)}
                      className="text-background hover:bg-background/20 hover:text-background"
                    >
                      <Eye />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t("Set as primary")}
                      onClick={() =>
                        void run(
                          () => setPrimaryProductImage(productId, image.id),
                          t("Saved successfully"),
                        )
                      }
                      className="text-background hover:bg-background/20 hover:text-background"
                    >
                      <Star />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t("Description")}
                      onClick={() =>
                        setEditing({ id: image.id, description: image.description ?? "" })
                      }
                      className="text-background hover:bg-background/20 hover:text-background"
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t("Remove image")}
                      onClick={() =>
                        void run(
                          () => deleteProductImage(productId, image.id),
                          t("Saved successfully"),
                        )
                      }
                      className="text-background hover:bg-background/20 hover:text-background"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{t("Drag to reorder images")}</p>
          </>
        ) : (
          <EmptyState message={t("No product images")} />
        )}
      </Section>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Description")}</DialogTitle>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="image-description">{t("Description")}</FieldLabel>
            <Input
              id="image-description"
              value={editing?.description ?? ""}
              onChange={(event) =>
                setEditing((current) =>
                  current ? { ...current, description: event.target.value } : current,
                )
              }
            />
          </Field>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>{t("Cancel")}</DialogClose>
            <Button
              onClick={() => {
                if (!editing) return;
                void run(
                  () =>
                    updateProductImage(productId, editing.id, {
                      description: editing.description,
                    }),
                  t("Saved successfully"),
                );
                setEditing(null);
              }}
            >
              {t("Save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Lightbox
        open={lightboxIndex !== null}
        index={lightboxIndex ?? 0}
        close={() => setLightboxIndex(null)}
        slides={images.map((image) => ({ src: image.url, alt: image.fileName ?? "" }))}
        plugins={[Zoom]}
        zoom={{ maxZoomPixelRatio: 4 }}
        controller={{ closeOnBackdropClick: true }}
      />
    </div>
  );
}
