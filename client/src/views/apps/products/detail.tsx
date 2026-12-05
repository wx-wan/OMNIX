"use client";

import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Archive,
  Ban,
  Copy,
  MoreHorizontal,
  Package,
  Pencil,
  RotateCcw,
} from "lucide-react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { cn } from "@/lib/utils";
import {
  archiveProduct,
  copyProductMaster,
  revalidateProductMaster,
  setProductActiveStatus,
  useProductMaster,
} from "@/api/products/product-master";
import {
  ACTIVE_STATUS_ICON,
  ACTIVE_STATUS_ICON_TONE,
  ACTIVE_STATUS_LABELS,
  ACTIVE_STATUS_TONE,
  AUDIENCE_LABELS,
  CUSTOM_MODE_LABELS,
  PENDING_TONE,
  PROCESS_LABELS,
  PRODUCT_TABS,
} from "./constants";
import { asStringArray } from "./components/shared";
import ProductFormDialog from "./product-form-dialog";
import BasicInfoTab from "./tabs/basic-info";
import ImagesTab from "./tabs/images";
import SpecsTab from "./tabs/specs";
import ProcessConfigsTab from "./tabs/process-configs";
import PackageTab from "./tabs/package";
import DevelopmentInfoTab from "./tabs/development-info";
import AttachmentsTab from "./tabs/attachments";
import ProjectLinksTab from "./tabs/project-links";
import VersionsTab from "./tabs/versions";
import type { ProductTabProps } from "./tabs/types";

/** 产品详情：顶部信息区 + 下方 9 个水平 Tab（含「开发信息」）。 */
export default function ProductDetailPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: product, isLoading, mutate } = useProductMaster(id);
  const [editing, setEditing] = useState(false);

  const tab = params.get("tab") ?? PRODUCT_TABS[0].key;
  const setTab = (key: string) => {
    const next = new URLSearchParams(params);
    if (key === PRODUCT_TABS[0].key) next.delete("tab");
    else next.set("tab", key);
    setParams(next, { replace: true });
  };

  const onChanged = async () => {
    await mutate();
  };

  const run = async (fn: () => Promise<unknown>, message = t("Saved successfully")) => {
    try {
      await fn();
      await revalidateProductMaster();
      await onChanged();
      toast.success(message);
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  if (isLoading) return <Loading />;
  if (!product) {
    return (
      <div className="flex min-w-0 flex-1 flex-col gap-6 rounded-xl bg-background p-6">
        <p className="text-sm text-muted-foreground">{t("No products yet")}</p>
      </div>
    );
  }

  const StatusIcon = ACTIVE_STATUS_ICON[product.activeStatus] ?? ACTIVE_STATUS_ICON.draft;
  const primaryImage =
    product.images.find((image) => image.isPrimary)?.url ?? product.image;
  const label = (map: Record<string, string>, key?: string | null) =>
    key ? t(map[key] ?? key) : null;

  const tabProps: ProductTabProps = {
    productId: id,
    product,
    onChanged,
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6 rounded-xl bg-background p-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/apps/products" />}>
              {t("Product library")}
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{product.name || t("Name pending")}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          {primaryImage ? (
            <img
              src={primaryImage}
              alt={product.name ?? t("Product image")}
              className="size-20 shrink-0 rounded-lg border border-border object-cover"
            />
          ) : (
            <div className="flex size-20 shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
              <Package className="size-6 text-muted-foreground" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {product.name || t("Name pending")}
              </h1>
              {product.productNo ? (
                <span className="text-sm font-medium text-blue-500">{product.productNo}</span>
              ) : null}
              {product.namePending ? (
                <Badge className={PENDING_TONE}>{t("Name pending")}</Badge>
              ) : null}
              <Badge
                className={
                  ACTIVE_STATUS_TONE[product.activeStatus] ?? "bg-muted text-muted-foreground"
                }
              >
                {label(ACTIVE_STATUS_LABELS, product.activeStatus)}
              </Badge>
              {product.archived ? (
                <Badge className="bg-amber-500/10 text-amber-500">{t("Archived")}</Badge>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusIcon
                className={cn(
                  "size-4",
                  ACTIVE_STATUS_ICON_TONE[product.activeStatus] ?? "text-muted-foreground",
                )}
              />
              {product.category?.name ? (
                <Badge variant="secondary">{product.category.name}</Badge>
              ) : null}
              {label(CUSTOM_MODE_LABELS, product.customMode) ? (
                <Badge variant="outline">{label(CUSTOM_MODE_LABELS, product.customMode)}</Badge>
              ) : null}
              {asStringArray(product.processes).map((key) => (
                <Badge key={key} variant="outline">
                  {label(PROCESS_LABELS, key)}
                </Badge>
              ))}
              {label(AUDIENCE_LABELS, product.audience) ? (
                <Badge variant="outline">{label(AUDIENCE_LABELS, product.audience)}</Badge>
              ) : null}
            </div>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {product.description || t("No description")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <Pencil />
            {t("Edit product")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              void run(async () => {
                const created = await copyProductMaster(id);
                navigate(`/apps/products/${created.id}`);
              }, t("Product copied"))
            }
          >
            <Copy />
            {t("Copy product")}
          </Button>
          <Button
            size="sm"
            variant={product.activeStatus === "disabled" ? "outline" : "destructive"}
            onClick={() =>
              void run(() =>
                setProductActiveStatus(
                  id,
                  product.activeStatus === "disabled" ? "enabled" : "disabled",
                ),
              )
            }
          >
            <Ban />
            {product.activeStatus === "disabled" ? t("Enable") : t("Disable")}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("More")}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[min(var(--radius-md),12px)] text-muted-foreground outline-none hover:bg-muted hover:text-foreground data-popup-open:bg-muted"
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                onClick={() => void run(() => archiveProduct(id, !product.archived))}
              >
                {product.archived ? <RotateCcw /> : <Archive />}
                {product.archived ? t("Restore") : t("Archive")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="group/tabs flex w-full flex-col gap-4">
        <div className="group/tabs-list flex flex-wrap items-center justify-start gap-1 rounded-xl bg-muted p-1 text-muted-foreground">
          {PRODUCT_TABS.map(({ key, icon: Icon }) => (
            <button
              key={key}
              type="button"
              data-active={tab === key ? "" : undefined}
              onClick={() => setTab(key)}
              className={cn(
                "relative inline-flex h-[calc(100%-1px)] min-w-32 flex-1 basis-32 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-transparent px-2 py-1 text-sm font-medium whitespace-nowrap transition-colors",
                tab === key
                  ? "bg-background text-foreground shadow-sm"
                  : "hover:bg-background/50 hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" />
              {t(key)}
            </button>
          ))}
        </div>

        <div className="group/content relative w-full overflow-hidden rounded-xl border border-border bg-card">
          <div className="mt-0 flex-1 text-sm outline-none">
            {tab === "Basic info" ? <BasicInfoTab {...tabProps} /> : null}
            {tab === "Product images" ? <ImagesTab {...tabProps} /> : null}
            {tab === "Product specs" ? <SpecsTab {...tabProps} /> : null}
            {tab === "Process config" ? <ProcessConfigsTab {...tabProps} /> : null}
            {tab === "Packaging info" ? <PackageTab {...tabProps} /> : null}
            {tab === "Development info" ? <DevelopmentInfoTab {...tabProps} /> : null}
            {tab === "File documents" ? <AttachmentsTab {...tabProps} /> : null}
            {tab === "Linked projects" ? <ProjectLinksTab {...tabProps} /> : null}
            {tab === "Version history" ? <VersionsTab {...tabProps} /> : null}
          </div>
        </div>
      </div>

      <ProductFormDialog
        open={editing}
        onOpenChange={setEditing}
        product={product}
        onChanged={onChanged}
      />
    </div>
  );
}
