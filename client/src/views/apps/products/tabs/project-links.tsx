"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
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
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { useProjects } from "@/api/projects/use-projects";
import { createProjectProduct, removeProjectProduct } from "@/api/products/product-master";
import { EmptyState, Section, formatDate } from "../components/shared";
import type { ProductTabProps } from "./types";

const EMPTY_FORM = {
  projectId: "",
  customerProductName: "",
  customerProductNo: "",
  demandQuantity: "",
  targetPrice: "",
  deliveryDate: "",
  specVersionId: "",
};

export default function ProjectLinksTab({
  productId,
  product,
  onChanged,
}: ProductTabProps) {
  const { t, i18n } = useTranslation();
  const zh = Boolean(i18n.language?.startsWith("zh"));
  const { projects } = useProjects();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const links = product.projectProducts;

  const set = (key: keyof typeof EMPTY_FORM, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? id;
  const versionNo = (id?: string | null) =>
    product.specVersions.find((v) => v.id === id)?.versionNo ?? "—";

  const submit = async () => {
    if (!form.projectId) return;
    const payload: Record<string, unknown> = {
      projectId: form.projectId,
      productId,
      customerProductName: form.customerProductName || undefined,
      customerProductNo: form.customerProductNo || undefined,
      specVersionId: form.specVersionId || undefined,
      deliveryDate: form.deliveryDate || undefined,
    };
    if (form.demandQuantity) payload.demandQuantity = Number(form.demandQuantity);
    if (form.targetPrice) payload.targetPrice = Number(form.targetPrice);
    try {
      await createProjectProduct(payload);
      setOpen(false);
      setForm(EMPTY_FORM);
      await onChanged();
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  const remove = async (linkId: string) => {
    try {
      await removeProjectProduct(linkId);
      await onChanged();
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  return (
    <div className="text-sm outline-none">
      <Section
        title={t("Linked projects")}
        action={
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <Plus />
            {t("Link project")}
          </Button>
        }
        last
      >
        {links.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Project")}</TableHead>
                <TableHead>{t("Customer product name")}</TableHead>
                <TableHead>{t("Customer product no.")}</TableHead>
                <TableHead>{t("Demand quantity")}</TableHead>
                <TableHead>{t("Target price")}</TableHead>
                <TableHead>{t("Delivery date")}</TableHead>
                <TableHead>{t("Spec version")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {links.map((link) => (
                <TableRow key={link.id}>
                  <TableCell className="font-medium">{projectName(link.projectId)}</TableCell>
                  <TableCell>{link.customerProductName ?? "—"}</TableCell>
                  <TableCell>{link.customerProductNo ?? "—"}</TableCell>
                  <TableCell>{link.demandQuantity ?? "—"}</TableCell>
                  <TableCell>{link.targetPrice ?? "—"}</TableCell>
                  <TableCell>{formatDate(link.deliveryDate)}</TableCell>
                  <TableCell>{versionNo(link.specVersionId)}</TableCell>
                  <TableCell><Badge variant="outline">{link.status}</Badge></TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t("Unlink project")}
                      onClick={() => void remove(link.id)}
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState message={t("No linked projects")} />
        )}
      </Section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Link project")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 md:grid-cols-2">
            <Field>
              <FieldLabel>{t("Project")}</FieldLabel>
              <Select value={form.projectId} onValueChange={(next) => next && set("projectId", next)}>
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(selected) => projectName(String(selected ?? ""))}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>{t("Spec version")}</FieldLabel>
              <Select
                value={form.specVersionId || "none"}
                onValueChange={(next) => next && set("specVersionId", next === "none" ? "" : next)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(selected) =>
                      product.specVersions.find((v) => v.id === selected)?.versionNo ?? t("Not set")
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("Not set")}</SelectItem>
                  {product.specVersions.map((version) => (
                    <SelectItem key={version.id} value={version.id}>
                      {version.versionNo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="link-name">{t("Customer product name")}</FieldLabel>
              <Input
                id="link-name"
                value={form.customerProductName}
                onChange={(event) => set("customerProductName", event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="link-no">{t("Customer product no.")}</FieldLabel>
              <Input
                id="link-no"
                value={form.customerProductNo}
                onChange={(event) => set("customerProductNo", event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="link-qty">{t("Demand quantity")}</FieldLabel>
              <Input
                id="link-qty"
                type="number"
                value={form.demandQuantity}
                onChange={(event) => set("demandQuantity", event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="link-price">{t("Target price")}</FieldLabel>
              <Input
                id="link-price"
                type="number"
                value={form.targetPrice}
                onChange={(event) => set("targetPrice", event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel>{t("Delivery date")}</FieldLabel>
              <DatePicker
                value={form.deliveryDate || undefined}
                onChange={(value) => set("deliveryDate", value ?? "")}
                placeholder={t("Select a date")}
                zh={zh}
              />
            </Field>
          </div>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>{t("Cancel")}</DialogClose>
            <Button onClick={() => void submit()} disabled={!form.projectId}>
              {t("Create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
