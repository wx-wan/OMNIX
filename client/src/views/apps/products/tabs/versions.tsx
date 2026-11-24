"use client";

import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { useUsers } from "@/api/auth/use-users";
import { setCurrentSpecVersion } from "@/api/products/product-master";
import { EmptyState, Section, flattenPayload, formatDate } from "../components/shared";
import type { ProductTabProps } from "./types";

export default function VersionsTab({ productId, product, onChanged }: ProductTabProps) {
  const { t } = useTranslation();
  const { users } = useUsers();
  const userName = (id?: string | null) =>
    (id && users.find((user) => user.id === id)?.name) || "—";

  const setCurrent = async (versionId: string) => {
    try {
      await setCurrentSpecVersion(productId, versionId);
      await onChanged();
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  return (
    <div className="text-sm outline-none">
      <Section title={t("Version history")} last>
        {product.specVersions.length ? (
          <div className="divide-y divide-border">
            {product.specVersions.map((version) => {
              const flat = flattenPayload(version.payload);
              const fields = Object.entries(flat).slice(0, 4);
              return (
                <div key={version.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{version.versionNo}</span>
                      {version.isCurrent ? (
                        <Badge className="bg-emerald-500/10 text-emerald-500">
                          {t("Current")}
                        </Badge>
                      ) : (
                        <Badge variant="outline">{version.status}</Badge>
                      )}
                      {version.label ? (
                        <span className="text-xs text-muted-foreground">{version.label}</span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDate(version.createdAt)} · {userName(version.createdById)}
                      {version.changeNote ? ` · ${version.changeNote}` : ""}
                    </p>
                    {fields.length ? (
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {fields.map(([path, value]) => `${path}: ${String(value)}`).join(" · ")}
                      </p>
                    ) : null}
                  </div>
                  {version.isCurrent ? null : (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => void setCurrent(version.id)}
                    >
                      {t("Set current")}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState message={t("No spec versions")} />
        )}
      </Section>
    </div>
  );
}
