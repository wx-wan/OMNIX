import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import Loading from "@/components/shadcn-dashboard/spinner/loading";
import { useAuth } from "@/context/AuthContext";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  History,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { avatarSrc } from "@/views/apps/shared";
import { roleLabel, useUsers, useAuditLogs, type MemberUser } from "@/api/auth/use-users";
import { rbacOps, useAllMemberRoles, useRbacRoles } from "@/api/rbac/use-rbac";
import { presenceStyles } from "@/lib/presence";
import { SettingsLayout, SettingsSelect } from "./index";

// 后端可分配角色值：admin / user / viewer。super_admin 仅 seed 赋值，不接受任何选择，故不在选项内。
const ROLES = ["admin", "user", "viewer"];
// 超级管理员（唯一，默认 admin@omnix.dev）：角色锁定、不可移除，页面只做静态展示。
const SUPER_ADMIN_ROLE = "super_admin";
const isSuperAdmin = (role?: string) => role === SUPER_ADMIN_ROLE;

/** /settings/members — 取证 23-settings-members.*，弹层态 32-members-* */
export default function SettingsMembers() {
  const { t } = useTranslation();
  const { user, presence } = useAuth();
  const isAdmin = user?.role === "admin" || isSuperAdmin(user?.role);
  const [showArchived, setShowArchived] = useState(false);
  const {
    users, isLoading, updateRole, create, update, archive, restore,
  } = useUsers({ includeArchived: showArchived });
  const { data: businessRoles } = useRbacRoles();
  const { data: memberRoles, mutate: mutateMemberRoles } = useAllMemberRoles();
  const roleOptions = (businessRoles ?? []).filter((role) => role.type === "business");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState("user");
  const [inviteForm, setInviteForm] = useState({ name: "", email: "", password: "", department: "", position: "" });
  const [inviteSaving, setInviteSaving] = useState(false);
  const [editingMember, setEditingMember] = useState<MemberUser | null>(null);
  const [editForm, setEditForm] = useState({ name: "", email: "", department: "", position: "", password: "" });
  const [auditOpen, setAuditOpen] = useState(false);
  const { logs: auditLogs } = useAuditLogs();

  const filtered = users.filter(
    (member) =>
      (roleFilter === "all" || member.role === roleFilter) &&
      (member.name.toLowerCase().includes(query.toLowerCase()) ||
        member.email.toLowerCase().includes(query.toLowerCase()))
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    }
  }

  function toggleBusinessRole(userId: string, roleId: string, checked: boolean) {
    const current = memberRoles?.[userId] ?? [];
    const next = checked ? [...new Set([...current, roleId])] : current.filter((id) => id !== roleId);
    void run(async () => {
      await rbacOps.setMemberRoles(userId, next);
      await mutateMemberRoles();
    }, t("Role updated"));
  }

  async function submitInvite(event: React.FormEvent) {
    event.preventDefault();
    if (!inviteForm.name.trim() || !inviteForm.email.trim()) return;
    setInviteSaving(true);
    try {
      await create({
        name: inviteForm.name.trim(),
        email: inviteForm.email.trim(),
        password: inviteForm.password || undefined,
        role: inviteRole,
        department: inviteForm.department || undefined,
        position: inviteForm.position || undefined,
      });
      toast.success(t("Member created"));
      setInviteOpen(false);
      setInviteForm({ name: "", email: "", password: "", department: "", position: "" });
    } catch (error) {
      toast.error((error as Error).message || t("Operation failed"));
    } finally {
      setInviteSaving(false);
    }
  }

  function openEdit(member: MemberUser) {
    setEditingMember(member);
    setEditForm({
      name: member.name, email: member.email,
      department: member.department ?? "", position: member.position ?? "", password: "",
    });
  }

  async function submitEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editingMember) return;
    await run(async () => {
      await update(editingMember.id, {
        name: editForm.name.trim(), email: editForm.email.trim(),
        department: editForm.department, position: editForm.position,
        ...(editForm.password ? { password: editForm.password } : {}),
      });
      setEditingMember(null);
    }, t("Saved successfully"));
  }

  return (
    <SettingsLayout>
      <Card className="w-full gap-0 border border-border py-0 ring-0">
        <CardHeader className="flex flex-wrap items-center justify-between gap-4 p-3.5">
          <div>
            <CardTitle>{t("Team Members")}</CardTitle>
            <CardDescription>
              {t("{{n}} members in this workspace", { n: users.length })}
            </CardDescription>
          </div>
          <CardAction className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="cursor-pointer" onClick={() => setAuditOpen(true)}>
              <History />
              {t("Audit log")}
            </Button>
            <Button size="sm" className="cursor-pointer" onClick={() => setInviteOpen(true)}>
              <Plus />
              {t("Add member")}
            </Button>
          </CardAction>
        </CardHeader>

        <div className="flex flex-wrap items-center justify-between gap-4 border-border p-3.5 border-t">
          <div className="flex flex-wrap items-center gap-2.5">
            <InputGroup className="w-56 dark:border-border dark:bg-background">
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                placeholder={t("Search by name or email")}
                value={query}
                onChange={(event) => { setQuery(event.target.value); setPage(1); }}
              />
            </InputGroup>
            <SettingsSelect
              value={roleFilter}
              onValueChange={(value) => { setRoleFilter(value); setPage(1); }}
              options={["all", "super_admin", "admin", "user", "viewer"]}
              formatOption={(value) => (value === "all" ? t("All roles") : t(roleLabel(value)))}
              className="w-36 cursor-pointer dark:border-border dark:bg-background"
            />
            <Button
              variant={showArchived ? "secondary" : "ghost"}
              size="sm"
              className="cursor-pointer"
              onClick={() => { setShowArchived((value) => !value); setPage(1); }}
            >
              {showArchived ? t("Showing archived") : t("Show archived")}
            </Button>
          </div>
        </div>

        <CardContent className="p-0">
          <Card className="w-full overflow-x-auto rounded-none border-y p-0 ring-0">
            <Table className="w-full">
              <TableHeader>
                <TableRow className="hover:bg-transparent!">
                  <TableHead className="px-3">{t("Member")}</TableHead>
                  <TableHead className="px-3">{t("Role")}</TableHead>
                  <TableHead className="px-3">{t("Business roles")}</TableHead>
                  <TableHead className="px-3">{t("Department")}</TableHead>
                  <TableHead className="px-3">{t("Join date")}</TableHead>
                  <TableHead className="px-3">{t("Status")}</TableHead>
                  {isAdmin && <TableHead className="w-10 px-3" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={isAdmin ? 7 : 6} className="px-3">
                      <Loading className="min-h-24" />
                    </TableCell>
                  </TableRow>
                )}
                {visible.map((member) => {
                  const role = member.role;
                  return (
                    <TableRow key={member.id}>
                      <TableCell className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-9">
                            <AvatarImage
                              src={avatarSrc(member.avatarUrl)}
                              alt={member.name}
                            />
                            <AvatarFallback>{member.name.slice(0, 1)}</AvatarFallback>
                            <AvatarBadge
                              className={presenceStyles[presence[member.id] ?? "offline"].className}
                            >
                              <span className="sr-only">
                                {t(presenceStyles[presence[member.id] ?? "offline"].label)}
                              </span>
                            </AvatarBadge>
                          </Avatar>
                          <div className="min-w-0">
                            <h6 className="truncate text-sm font-medium">{member.name}</h6>
                            <p className="truncate text-xs text-muted-foreground">
                              {member.email}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-3">
                        {isSuperAdmin(role) ? (
                          <span
                            title={t("Super admin role is locked")}
                            className="inline-flex h-8 w-28 cursor-not-allowed items-center justify-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 text-sm font-medium"
                          >
                            <Lock className="size-3.5 text-muted-foreground" />
                            {t(roleLabel(role))}
                          </span>
                        ) : (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="w-28 cursor-pointer justify-between capitalize"
                                />
                              }
                            >
                              <span>{t(roleLabel(role))}</span>
                              <ChevronDown />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                              {ROLES.map((option) => (
                                <DropdownMenuItem
                                  key={option}
                                  onClick={() =>
                                    void run(
                                      () => updateRole(member.id, option),
                                      t("Role updated"),
                                    )
                                  }
                                >
                                  {t(roleLabel(option))}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-sm">
                        {isAdmin ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={<Button variant="outline" size="sm" className="h-8 max-w-40" />}
                            >
                              <span className="truncate">
                                {(() => {
                                  const ids = memberRoles?.[member.id] ?? [];
                                  return ids.length
                                    ? ids.map((id) => t(roleOptions.find((r) => r.id === id)?.code ?? id)).join(", ")
                                    : t("Select roles");
                                })()}
                              </span>
                              <ChevronDown />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                              {roleOptions.map((role) => (
                                <DropdownMenuCheckboxItem
                                  key={role.id}
                                  checked={(memberRoles?.[member.id] ?? []).includes(role.id)}
                                  onCheckedChange={(checked) => toggleBusinessRole(member.id, role.id, checked === true)}
                                >
                                  {t(role.code)}
                                </DropdownMenuCheckboxItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-sm whitespace-nowrap text-muted-foreground">
                        {member.department || "—"}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-sm whitespace-nowrap text-muted-foreground">
                        {new Date(member.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-sm">
                        <span className={member.archived ? "text-destructive" : "text-muted-foreground"}>
                          {member.archived ? t("Archived") : t("Active")}
                        </span>
                      </TableCell>
                      {isAdmin && <TableCell className="px-3 py-3">
                        {isSuperAdmin(role) || member.isSystem ? null : (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Actions for ${member.name}`}
                                />
                              }
                            >
                              <Ellipsis />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {!member.archived ? (
                                <>
                                  <DropdownMenuItem onClick={() => openEdit(member)}>
                                    <Pencil />{t("Edit member")}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => void run(() => archive(member.id), t("Member archived"))}
                                  >
                                    {t("Archive")}
                                  </DropdownMenuItem>
                                </>
                              ) : (
                                <DropdownMenuItem
                                  onClick={() => void run(() => restore(member.id), t("Member restored"))}
                                >
                                  <RotateCcw />{t("Restore")}
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-4 border-none bg-transparent! p-3.5">
          <div className="order-2 flex items-center gap-2 sm:order-1">
            <Label className="font-normal text-muted-foreground">{t("Rows per page")}</Label>
            <SettingsSelect
              value={String(pageSize)}
              onValueChange={(value) => { setPageSize(Number(value)); setPage(1); }}
              options={["8", "16", "32"]}
              className="h-8 w-16 cursor-pointer dark:border-border dark:bg-background"
            />
          </div>
          <div className="order-1 flex items-center gap-4 sm:order-2">
            <div className="text-sm text-muted-foreground">
              {filtered.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}-
              {Math.min(currentPage * pageSize, filtered.length)} of {filtered.length}
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={currentPage <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                aria-label="Previous page"
              >
                <ChevronLeft />
              </Button>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((value) => (
                <Button
                  key={value}
                  variant={value === currentPage ? "secondary" : "ghost"}
                  size="icon-sm"
                  aria-current={value === currentPage ? "page" : undefined}
                  aria-label={`Page ${value}`}
                  onClick={() => setPage(value)}
                >
                  {value}
                </Button>
              ))}
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                aria-label="Next page"
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
        </CardFooter>
      </Card>

      {/* 新增成员：管理员直接建号，真实写入 User 表 */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Add member")}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => void submitInvite(event)}>
            <Field>
              <Label htmlFor="invite-name">{t("Name")}</Label>
              <Input id="invite-name" value={inviteForm.name}
                onChange={(e) => setInviteForm((s) => ({ ...s, name: e.target.value }))}
                placeholder={t("Name")} required />
            </Field>
            <Field>
              <Label htmlFor="invite-email">{t("Email")}</Label>
              <Input id="invite-email" type="email" value={inviteForm.email}
                onChange={(e) => setInviteForm((s) => ({ ...s, email: e.target.value }))}
                placeholder="name@company.com" required />
            </Field>
            <Field>
              <Label htmlFor="invite-password">{t("Initial password")}</Label>
              <Input id="invite-password" type="text" value={inviteForm.password}
                onChange={(e) => setInviteForm((s) => ({ ...s, password: e.target.value }))}
                placeholder="123456" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <Label htmlFor="invite-dept">{t("Department")}</Label>
                <Input id="invite-dept" value={inviteForm.department}
                  onChange={(e) => setInviteForm((s) => ({ ...s, department: e.target.value }))} />
              </Field>
              <Field>
                <Label htmlFor="invite-position">{t("Position")}</Label>
                <Input id="invite-position" value={inviteForm.position}
                  onChange={(e) => setInviteForm((s) => ({ ...s, position: e.target.value }))} />
              </Field>
            </div>
            <Field>
              <Label htmlFor="invite-role">{t("Role")}</Label>
              <SettingsSelect
                id="invite-role"
                value={inviteRole}
                onValueChange={setInviteRole}
                options={ROLES}
                formatOption={(value) => t(roleLabel(value))}
                className="w-full"
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={inviteSaving || !inviteForm.name.trim() || !inviteForm.email.trim()}>
                {inviteSaving ? <Loader2 className="size-4 animate-spin" /> : null}
                {t("Create member")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 编辑成员资料 */}
      <Dialog open={editingMember !== null} onOpenChange={(open) => !open && setEditingMember(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Edit member")}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => void submitEdit(event)}>
            <Field>
              <Label htmlFor="edit-name">{t("Name")}</Label>
              <Input id="edit-name" value={editForm.name}
                onChange={(e) => setEditForm((s) => ({ ...s, name: e.target.value }))} required />
            </Field>
            <Field>
              <Label htmlFor="edit-email">{t("Email")}</Label>
              <Input id="edit-email" type="email" value={editForm.email}
                onChange={(e) => setEditForm((s) => ({ ...s, email: e.target.value }))} required />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <Label htmlFor="edit-dept">{t("Department")}</Label>
                <Input id="edit-dept" value={editForm.department}
                  onChange={(e) => setEditForm((s) => ({ ...s, department: e.target.value }))} />
              </Field>
              <Field>
                <Label htmlFor="edit-position">{t("Position")}</Label>
                <Input id="edit-position" value={editForm.position}
                  onChange={(e) => setEditForm((s) => ({ ...s, position: e.target.value }))} />
              </Field>
            </div>
            <Field>
              <Label htmlFor="edit-password">{t("Reset password")}</Label>
              <Input id="edit-password" type="text" value={editForm.password}
                onChange={(e) => setEditForm((s) => ({ ...s, password: e.target.value }))}
                placeholder={t("Leave blank to keep")} />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingMember(null)}>
                {t("Cancel")}
              </Button>
              <Button type="submit">{t("Save")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 成员操作审计日志 */}
      <Dialog open={auditOpen} onOpenChange={setAuditOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("Audit log")}</DialogTitle>
          </DialogHeader>
          <div className="max-h-96 space-y-2 overflow-y-auto text-sm">
            {auditLogs.length ? auditLogs.map((log) => (
              <div key={log.id} className="flex items-start justify-between gap-3 rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="font-medium">{t(log.action)} · {log.targetName ?? log.targetId ?? "—"}</p>
                  <p className="text-xs text-muted-foreground">{log.actorName}</p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            )) : <p className="py-4 text-muted-foreground">{t("No logs")}</p>}
          </div>
        </DialogContent>
      </Dialog>
    </SettingsLayout>
  );
}
