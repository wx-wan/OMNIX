"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useSWRConfig } from "swr";
import { useTranslation } from "react-i18next";
import {
  CircleAlert,
  ClipboardList,
  Download,
  FileText,
  FolderKanban,
  LayoutGrid,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Plus,
  Unlink,
} from "lucide-react";

import { updateProject, useProjects } from "@/api/projects/use-projects";
import { useTasks } from "@/api/tasks/use-tasks";
import { useIssues } from "@/api/issues/use-issues";
import { customerOps, useCustomer } from "@/api/customers/use-customers";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { ContactInfoTabs } from "@/components/contacts/contact-info-tabs";
import { CustomerSourceIcon } from "@/components/contacts/customer-source-select";
import { CustomerTypeIcon } from "@/components/contacts/customer-type-select";
import { ModuleShell } from "@/components/shared/module-shell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { avatarSrc } from "@/views/apps/shared";
import { customerDate, customerImage, customerWebsiteHref, toCustomerInput } from "./customer-adapter";
import { CompanyAvatar, customerStage, customerStageVariant, useCustomerOwners } from "./customer-shared";
import { CustomerFormDialog } from "./customer-form-dialog";

/** 项目制：概览 + 项目 / 任务 / 问题，不再暴露商机、合同与待办。 */
const TABS = [
  { key: "overview", label: "Customer overview", icon: LayoutGrid },
  { key: "projects", label: "Projects", icon: FolderKanban },
  { key: "tasks", label: "Tasks", icon: ClipboardList },
  { key: "issues", label: "Issues", icon: CircleAlert },
] as const;

type TabKey = (typeof TABS)[number]["key"];
const DONE = new Set(["done", "closed", "completed"]);

const CustomerDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();
  const { mutate } = useSWRConfig();
  const { data: customer, isLoading } = useCustomer(id ?? null);
  const { ownerName } = useCustomerOwners();
  const { projects } = useProjects();
  const { tasks } = useTasks();
  const { issues } = useIssues();

  const [editOpen, setEditOpen] = useState(false);
  const [showAllContacts, setShowAllContacts] = useState(false);
  const [followup, setFollowup] = useState("");
  const [savingFollowup, setSavingFollowup] = useState(false);

  const rawTab = searchParams.get("tab");
  const tab: TabKey = TABS.some((item) => item.key === rawTab) ? (rawTab as TabKey) : "overview";
  const setTab = (key: TabKey) => {
    const next = new URLSearchParams(searchParams);
    if (key === "overview") next.delete("tab");
    else next.set("tab", key);
    setSearchParams(next, { replace: true });
  };

  const contacts = useMemo(() => (customer ? toCustomerInput(customer).contacts : []), [customer]);
  const primary = customer?.contacts?.find((contact) => contact.isPrimary) ?? customer?.contacts?.[0];
  const files = useMemo(() => {
    const seen = new Set<string>();
    return (customer?.contacts ?? []).flatMap((contact) => [
      ...(contact.businessCardFiles ?? []),
      contact.businessCardFront,
      contact.businessCardBack,
    ]).filter((file): file is NonNullable<typeof file> => {
      if (!file?.url || seen.has(file.url)) return false;
      seen.add(file.url);
      return true;
    });
  }, [customer]);

  const linkedProjects = useMemo(
    () => projects.filter((project) => project.customerId === customer?.id),
    [projects, customer?.id],
  );
  const projectIds = useMemo(() => new Set(linkedProjects.map((project) => project.id)), [linkedProjects]);
  const customerTasks = useMemo(
    () => tasks.filter((task) => projectIds.has(task.projectId)),
    [tasks, projectIds],
  );
  const customerIssues = useMemo(
    () => issues.filter((issue) => projectIds.has(issue.projectId)),
    [issues, projectIds],
  );
  const doneTasks = customerTasks.filter((task) => DONE.has(task.status)).length;
  const openIssues = customerIssues.filter((issue) => !DONE.has(issue.status)).length;
  const progress = customerTasks.length ? Math.round((doneTasks / customerTasks.length) * 100) : 0;
  const availableProjects = projects.filter((project) => project.customerId !== customer?.id);
  const projectName = (projectId: string) =>
    projects.find((project) => project.id === projectId)?.name ?? projectId;

  const cooperationDays = customer
    ? Math.max(1, Math.floor((Date.now() - new Date(customer.createdAt).getTime()) / 86400000))
    : 0;

  const refresh = () => mutate((key) => typeof key === "string" && key.startsWith("/api/customers"));

  const publishFollowup = async () => {
    if (!customer || !followup.trim()) return;
    setSavingFollowup(true);
    try {
      const stamp = new Date().toLocaleString();
      const nextRemark = `${customer.remark ? `${customer.remark}\n` : ""}[${stamp}] ${followup.trim()}`;
      await customerOps.update(customer.id, { remark: nextRemark });
      setFollowup("");
      await refresh();
      toast.success(t("Published"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setSavingFollowup(false);
    }
  };

  const setProjectCustomer = async (projectId: string, customerId: string | null) => {
    try {
      await updateProject(projectId, { customerId });
      toast.success(t("Saved successfully"));
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  };

  if (isLoading || !customer) {
    return (
      <ModuleShell>
        <p className="py-10 text-sm text-muted-foreground">{t("Loading")}</p>
      </ModuleShell>
    );
  }

  const status = customerStage(customer);
  const detailRow = (label: string, value: ReactNode) => (
    <div className="flex items-center justify-between gap-3 px-5 py-3">
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="min-w-0 text-sm font-medium">{value}</div>
    </div>
  );
  const counts: Record<TabKey, number> = {
    overview: 0,
    projects: linkedProjects.length,
    tasks: customerTasks.length,
    issues: customerIssues.length,
  };

  return (
    <ModuleShell>
      <div className="space-y-5">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to="/apps/customers" />}>{t("Customers")}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{customer.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <CompanyAvatar name={customer.name} src={customerImage(customer)} className="size-12 rounded-lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold">{customer.name}</h2>
                <Badge variant={customerStageVariant(status)}>{status}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{customer.customerNo}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
                <MoreHorizontal className="me-1 size-4" />{t("More")}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setEditOpen(true)}><Pencil />{t("Edit customer")}</DropdownMenuItem>
                {customer.pool === "public" ? <DropdownMenuItem onClick={() => void customerOps.setPool(customer.id, "private").then(refresh)}>{t("Claim")}</DropdownMenuItem> : null}
                {customer.pool === "private" ? <DropdownMenuItem onClick={() => void customerOps.setPool(customer.id, "public").then(refresh)}>{t("Release")}</DropdownMenuItem> : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => void customerOps.remove(customer.id).then(() => navigate("/apps/customers"))}>{t("Delete")}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="sm" onClick={() => setEditOpen(true)}><Pencil className="me-1 size-4" />{t("Edit customer")}</Button>
          </div>
        </div>

        <div className="flex w-full flex-col gap-6 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <div className="group/tabs flex w-full flex-col gap-4">
              <div className="group/tabs-list flex flex-wrap items-center justify-start gap-1 rounded-xl bg-muted p-1 text-muted-foreground">
                {TABS.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    data-active={tab === key ? "" : undefined}
                    onClick={() => setTab(key)}
                    className={cn(
                      "relative inline-flex h-[calc(100%-1px)] min-w-32 flex-1 basis-32 items-center justify-center gap-1.5 rounded-lg border border-transparent px-2 py-1 text-sm font-medium whitespace-nowrap",
                      tab === key ? "bg-background text-foreground shadow-sm" : "hover:bg-background/50 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    {t(label)}{key === "overview" ? null : ` (${counts[key]})`}
                  </button>
                ))}
              </div>

              <div className="group/content relative w-full overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex-1 text-sm outline-none">
                  {tab === "overview" ? (
                    <>
                      <section className="border-b border-border p-5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold">{t("Basic information")}</h3>
                          <Button variant="ghost" size="sm" onClick={() => setEditOpen(true)}>{t("Edit")}</Button>
                        </div>
                        <div className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
                          {[
                            { label: t("Customer name"), value: customer.name },
                            { label: t("Customer type"), value: (
                              <span className="flex min-w-0 items-center gap-1.5">
                                <CustomerTypeIcon value={customer.customerType} className="size-5" />
                                <span className="truncate">{customer.customerType || "—"}</span>
                              </span>
                            ) },
                            { label: t("Customer source"), value: (
                              <span className="flex min-w-0 items-center gap-1.5">
                                <CustomerSourceIcon value={customer.source} className="size-5" />
                                <span className="truncate">{customer.source || "—"}</span>
                              </span>
                            ) },
                            { label: t("Country or Region"), value: customer.country || "—" },
                            { label: t("Website"), value: customer.website
                              ? <a href={customerWebsiteHref(customer.website)} target="_blank" rel="noreferrer" className="hover:underline">{customer.website}</a>
                              : "—" },
                            { label: t("Owner"), value: ownerName(customer.ownerId) },
                          ].map(({ label, value }) => (
                            <div key={label} className="min-w-0">
                              <p className="text-xs text-muted-foreground">{label}</p>
                              <p className="mt-1.5 break-words text-sm font-medium">{value}</p>
                            </div>
                          ))}
                        </div>
                      </section>

                      <section className="border-b border-border p-5">
                        <h3 className="text-sm font-semibold">{t("Follow-up activities")}</h3>
                        <div className="mt-3 rounded-lg border bg-muted/30 p-3">
                          <Textarea value={followup} onChange={(event) => setFollowup(event.target.value)} placeholder={t("Record communication or mention a teammate")} />
                          <div className="mt-3 flex justify-end">
                            <Button size="sm" disabled={savingFollowup || !followup.trim()} onClick={publishFollowup}>
                              <Paperclip className="me-1 size-4" />{t("Publish follow-up")}
                            </Button>
                          </div>
                        </div>
                        <div className="mt-4 divide-y">
                          {(customer.remark ?? "").split("\n").filter(Boolean).reverse().slice(0, 8).map((line, index) => (
                            <div key={index} className="py-3 text-sm">
                              <p className="whitespace-pre-wrap">{line.replace(/^\[[^\]]+\]\s*/, "")}</p>
                              <p className="mt-1 text-xs text-muted-foreground">{line.match(/^\[([^\]]+)\]/)?.[1] ?? customerDate(customer.updatedAt)}</p>
                            </div>
                          ))}
                          {!customer.remark ? <p className="py-4 text-sm text-muted-foreground">{t("No follow-up records")}</p> : null}
                        </div>
                      </section>

                      <section className="border-b border-border p-5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold">{t("Primary contact")}</h3>
                          <Button variant="ghost" size="sm" onClick={() => setShowAllContacts((value) => !value)}>{t("View all")} {contacts.length}</Button>
                        </div>
                        {primary ? (
                          <div className="mt-4 rounded-lg border p-4">
                            <div className="flex items-center gap-3">
                              <Avatar className="size-10">
                                {primary.avatarUrl ? <AvatarImage src={avatarSrc(primary.avatarUrl)} alt="" /> : null}
                                <AvatarFallback>{(primary.nickname || primary.name || "?").slice(0, 1)}</AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <p className="flex items-center gap-2 text-sm font-medium">{primary.nickname || primary.name}{primary.isPrimary ? <Badge variant="secondary">{t("Main contact short")}</Badge> : null}</p>
                                <p className="truncate text-xs text-muted-foreground">{[primary.jobRank, primary.position].filter(Boolean).join(" · ") || "—"}</p>
                              </div>
                            </div>
                            <div className="mt-4 space-y-2 text-xs">
                              <p className="flex items-center gap-2 text-muted-foreground">{t("Mobile")}<span className="text-foreground">{primary.mobile || primary.phone || "—"}</span></p>
                              <p className="flex items-center gap-2 text-muted-foreground">{t("Email")}<span className="truncate text-foreground">{primary.email || "—"}</span></p>
                            </div>
                          </div>
                        ) : <p className="mt-4 text-sm text-muted-foreground">{t("No contacts")}</p>}
                        {showAllContacts && contacts.length ? <div className="mt-4"><ContactInfoTabs contacts={contacts} mode="readonly" /></div> : null}
                      </section>

                      <section className="p-5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold">{t("Recent files")}</h3>
                          <span className="text-xs text-muted-foreground">{t("View all")} {files.length}</span>
                        </div>
                        <div className="mt-4 space-y-3">
                          {files.slice(0, 5).map((file) => (
                            <div key={file.url} className="flex items-center gap-3 rounded-lg border p-3">
                              <FileText className="size-4 text-muted-foreground" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm">{file.filename || t("Business card")}</p>
                                <p className="text-xs text-muted-foreground">{customerDate(customer.updatedAt)}</p>
                              </div>
                              <a href={file.url} download className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted"><Download className="size-4" /></a>
                            </div>
                          ))}
                          {!files.length ? <p className="text-sm text-muted-foreground">{t("No files")}</p> : null}
                        </div>
                      </section>
                    </>
                  ) : null}

                  {tab === "projects" ? (
                    <section className="p-5">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-semibold">{t("Projects")}</h3>
                        {availableProjects.length ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
                              <Plus className="me-1 size-4" />{t("Link project")}
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto">
                              {availableProjects.map((project) => (
                                <DropdownMenuItem key={project.id} onClick={() => void setProjectCustomer(project.id, customer.id)}>
                                  {project.name}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : (
                          <Button variant="outline" size="sm" disabled title={t("No available projects")}><Plus className="me-1 size-4" />{t("Link project")}</Button>
                        )}
                      </div>
                      <div className="mt-4 divide-y divide-border">
                        {linkedProjects.length ? linkedProjects.map((project) => (
                          <div key={project.id} className="flex items-center gap-3 py-3">
                            <div className="min-w-0 flex-1">
                              <Link to={`/projects/${project.id}`} className="block truncate text-sm font-medium hover:underline">{project.name}</Link>
                              <p className="mt-1 text-xs text-muted-foreground">{project.no || "—"} · {t("Progress")} {project.progress}%</p>
                            </div>
                            <Badge variant="outline">{project.status}</Badge>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              title={t("Unlink")}
                              aria-label={t("Unlink")}
                              onClick={() => void setProjectCustomer(project.id, null)}
                            >
                              <Unlink className="size-4" />
                            </Button>
                          </div>
                        )) : <p className="py-4 text-sm text-muted-foreground">{t("No linked projects")}</p>}
                      </div>
                    </section>
                  ) : null}

                  {tab === "tasks" ? (
                    <section className="p-5">
                      <h3 className="text-sm font-semibold">{t("Tasks")}</h3>
                      <div className="mt-4 divide-y divide-border">
                        {customerTasks.length ? customerTasks.map((task) => (
                          <div key={task.id} className="flex items-center gap-3 py-3">
                            <div className="min-w-0 flex-1">
                              <p className={cn("truncate text-sm font-medium", DONE.has(task.status) && "text-muted-foreground line-through")}>{task.title}</p>
                              <p className="mt-1 text-xs text-muted-foreground">{t("Project")}: {projectName(task.projectId)} · {t("Due date")}: {customerDate(task.dueDate)}</p>
                            </div>
                            <Badge variant={DONE.has(task.status) ? "secondary" : "outline"}>{task.status}</Badge>
                          </div>
                        )) : <p className="py-4 text-sm text-muted-foreground">{t("No tasks")}</p>}
                      </div>
                    </section>
                  ) : null}

                  {tab === "issues" ? (
                    <section className="p-5">
                      <h3 className="text-sm font-semibold">{t("Issues")}</h3>
                      <div className="mt-4 divide-y divide-border">
                        {customerIssues.length ? customerIssues.map((issue) => (
                          <div key={issue.id} className="flex items-center gap-3 py-3">
                            <div className="min-w-0 flex-1">
                              <p className={cn("truncate text-sm font-medium", DONE.has(issue.status) && "text-muted-foreground line-through")}>{issue.title}</p>
                              <p className="mt-1 text-xs text-muted-foreground">{t("Project")}: {projectName(issue.projectId)} · #{issue.number}</p>
                            </div>
                            <Badge variant={DONE.has(issue.status) ? "secondary" : "outline"}>{issue.status}</Badge>
                          </div>
                        )) : <p className="py-4 text-sm text-muted-foreground">{t("No issues")}</p>}
                      </div>
                    </section>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          <div className="w-full shrink-0 lg:w-80">
            <div className="overflow-hidden rounded-xl border border-border bg-card lg:sticky lg:top-20">
              <div className="border-b border-border px-5 py-4">
                <h2 className="text-sm font-medium">{t("Details")}</h2>
              </div>
              <div className="space-y-2 border-b border-border px-5 py-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t("Progress")}</span>
                  <span className="text-sm font-medium text-blue-500">{progress}%</span>
                </div>
                <div className="relative flex h-1.5 w-full items-center overflow-hidden rounded-full bg-blue-500/10">
                  <div className="h-full bg-blue-500 transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
              <div className="divide-y divide-border">
                {detailRow(t("Customer number"), customer.customerNo)}
                {detailRow(t("Status"), <Badge variant={customerStageVariant(status)}>{status}</Badge>)}
                {detailRow(t("Owner"), ownerName(customer.ownerId))}
                {detailRow(t("Cooperation days"), String(cooperationDays))}
                {detailRow(t("Recent follow-up"), customerDate(customer.lastEffectiveFollowupAt))}
                {detailRow(t("Projects"), linkedProjects.length)}
                {detailRow(t("Tasks done"), `${doneTasks}/${customerTasks.length}`)}
                {detailRow(t("Open issues"), openIssues)}
                {detailRow(t("Created at"), customerDate(customer.createdAt))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <CustomerFormDialog open={editOpen} onOpenChange={setEditOpen} editing={customer} onSaved={() => { setEditOpen(false); refresh(); }} />
    </ModuleShell>
  );
};

export default CustomerDetailPage;
