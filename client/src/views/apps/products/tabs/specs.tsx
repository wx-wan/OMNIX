"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { GitCompareArrows, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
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
import {
  createSpecVersion,
  diffSpecVersions,
  setCurrentSpecVersion,
} from "@/api/products/product-master";
import { EmptyState, Section, flattenPayload, formatDate } from "../components/shared";
import type { ProductTabProps } from "./types";

type DiffChange = { path: string; from: unknown; to: unknown; kind: string };

export default function SpecsTab({ productId, product, onChanged }: ProductTabProps) {
  const { t } = useTranslation();
  const versions = product.specVersions;
  const current = product.currentSpecVersion;
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ label: "", changeNote: "", payload: "{}", setCurrent: false });
  const [fromId, setFromId] = useState(versions[1]?.id ?? "");
  const [toId, setToId] = useState(versions[0]?.id ?? "");
  const [diff, setDiff] = useState<{ from: string; to: string; changes: DiffChange[] } | null>(null);

  const run = async (fn: () => Promise<unknown>, message = t("Saved successfully")) => {
    try {
      await fn();
      await onChanged();
      toast.success(message);
      return true;
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
      return false;
    }
  };

  const submit = async () => {
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(draft.payload || "{}") as Record<string, unknown>;
    } catch {
      toast.error(t("Invalid JSON"));
      return;
    }
    const ok = await run(
      () =>
        createSpecVersion(productId, {
          label: draft.label || undefined,
          changeNote: draft.changeNote || undefined,
          payload,
          setCurrent: draft.setCurrent,
        }),
      t("Version created"),
    );
    if (ok) {
      setCreating(false);
      setDraft({ label: "", changeNote: "", payload: "{}", setCurrent: false });
    }
  };

  const compare = async () => {
    if (!fromId || !toId || fromId === toId) return;
    try {
      const result = (await diffSpecVersions(productId, fromId, toId)) as {
        from: { versionNo: string };
        to: { versionNo: string };
        changes: DiffChange[];
      };
      setDiff({
        from: result.from.versionNo,
        to: result.to.versionNo,
        changes: result.changes,
      });
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  const flat = flattenPayload(current?.payload ?? {});

  return (
    <div className="text-sm outline-none">
      <Section
        title={t("Current spec version")}
        action={
          <Button size="sm" variant="outline" onClick={() => setCreating(true)}>
            <Plus />
            {t("New version")}
          </Button>
        }
      >
        {current ? (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{current.versionNo}</Badge>
              {current.label ? <span className="text-sm">{current.label}</span> : null}
              {current.isCurrent ? (
                <Badge className="bg-emerald-500/10 text-emerald-500">{t("Current")}</Badge>
              ) : null}
              <span className="text-xs text-muted-foreground">{formatDate(current.createdAt)}</span>
            </div>
            <div className="divide-y divide-border">
              {Object.entries(flat).length ? (
                Object.entries(flat).map(([path, value]) => (
                  <div key={path} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-xs text-muted-foreground">{path}</span>
                    <span className="min-w-0 truncate text-sm font-medium">
                      {value == null ? "—" : String(value)}
                    </span>
                  </div>
                ))
              ) : (
                <EmptyState message={t("No spec fields")} />
              )}
            </div>
          </>
        ) : (
          <EmptyState message={t("No spec versions")} />
        )}
      </Section>

      <Section title={t("Spec versions")}>
        {versions.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Version")}</TableHead>
                <TableHead>{t("Label")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead>{t("Created at")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {versions.map((version) => (
                <TableRow key={version.id}>
                  <TableCell className="font-medium">{version.versionNo}</TableCell>
                  <TableCell>{version.label ?? "—"}</TableCell>
                  <TableCell>
                    {version.isCurrent ? (
                      <Badge className="bg-emerald-500/10 text-emerald-500">{t("Current")}</Badge>
                    ) : (
                      <Badge variant="outline">{version.status}</Badge>
                    )}
                  </TableCell>
                  <TableCell>{formatDate(version.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    {version.isCurrent ? null : (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          void run(() => setCurrentSpecVersion(productId, version.id))
                        }
                      >
                        {t("Set current")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState message={t("No spec versions")} />
        )}
      </Section>

      <Section title={t("Version diff")} last>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-40 flex-1">
            <FieldLabel>{t("From")}</FieldLabel>
            <Select value={fromId} onValueChange={(next) => next && setFromId(next)}>
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(selected) => versions.find((v) => v.id === selected)?.versionNo ?? ""}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {versions.map((version) => (
                  <SelectItem key={version.id} value={version.id}>
                    {version.versionNo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-40 flex-1">
            <FieldLabel>{t("To")}</FieldLabel>
            <Select value={toId} onValueChange={(next) => next && setToId(next)}>
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(selected) => versions.find((v) => v.id === selected)?.versionNo ?? ""}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {versions.map((version) => (
                  <SelectItem key={version.id} value={version.id}>
                    {version.versionNo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button size="sm" variant="outline" onClick={() => void compare()}>
            <GitCompareArrows />
            {t("Compare")}
          </Button>
        </div>
        {diff ? (
          <div className="mt-3">
            <p className="mb-2 text-xs text-muted-foreground">
              {diff.from} → {diff.to}
            </p>
            {diff.changes.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Field")}</TableHead>
                    <TableHead>{t("From")}</TableHead>
                    <TableHead>{t("To")}</TableHead>
                    <TableHead>{t("Change")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {diff.changes.map((change) => (
                    <TableRow key={change.path}>
                      <TableCell className="font-medium">{change.path}</TableCell>
                      <TableCell>{change.from == null ? "—" : String(change.from)}</TableCell>
                      <TableCell>{change.to == null ? "—" : String(change.to)}</TableCell>
                      <TableCell>{t(change.kind)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState message={t("No differences")} />
            )}
          </div>
        ) : null}
      </Section>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("New version")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Field>
              <FieldLabel htmlFor="spec-label">{t("Label")}</FieldLabel>
              <Input
                id="spec-label"
                value={draft.label}
                onChange={(event) => setDraft((d) => ({ ...d, label: event.target.value }))}
                placeholder="V2.0"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="spec-payload">{t("Spec payload")}</FieldLabel>
              <Textarea
                id="spec-payload"
                rows={6}
                value={draft.payload}
                onChange={(event) => setDraft((d) => ({ ...d, payload: event.target.value }))}
                placeholder='{"dimensions":{"lengthMm":120}}'
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="spec-note">{t("Change note")}</FieldLabel>
              <Input
                id="spec-note"
                value={draft.changeNote}
                onChange={(event) => setDraft((d) => ({ ...d, changeNote: event.target.value }))}
              />
            </Field>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.setCurrent}
                onChange={(event) =>
                  setDraft((d) => ({ ...d, setCurrent: event.target.checked }))
                }
              />
              {t("Set as current")}
            </label>
          </div>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>{t("Cancel")}</DialogClose>
            <Button onClick={() => void submit()}>{t("Create")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
