import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { LargeDialog } from "@/components/shadcn-dashboard/dialog/large-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useUsers } from "@/api/auth/use-users";
import { getFetcher } from "@/api/global-fetcher";
import {
  canManageRbac,
  rbacOps,
  useMyAccess,
  useRbacRole,
  useRbacRoles,
  type RbacPermission,
} from "@/api/rbac/use-rbac";
import { SettingsLayout } from "./index";

const PermissionsSettings = () => {
  const { t } = useTranslation();
  const { data: access } = useMyAccess();
  const { data: roles, mutate: mutateRoles } = useRbacRoles();
  const { users } = useUsers();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ code: "", name: "", nameZh: "", description: "", dataScope: "own_public" });
  const [roleForm, setRoleForm] = useState<{
    name: string; nameZh: string; description: string;
    dataScope: "own" | "own_public" | "all"; active: boolean;
  }>({ name: "", nameZh: "", description: "", dataScope: "own_public", active: true });
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const { data: detail, mutate: mutateDetail } = useRbacRole(selectedId);

  useEffect(() => {
    if (!selectedId && roles?.length) setSelectedId(roles[0].id);
  }, [roles, selectedId]);

  useEffect(() => {
    if (!detail) return;
    setRoleForm({
      name: detail.role.name, nameZh: detail.role.nameZh ?? "", description: detail.role.description ?? "",
      dataScope: detail.role.dataScope, active: detail.role.active,
    });
    setSelectedPermissions(detail.permissions.filter((p) => p.granted).map((p) => p.code));
    setSelectedMembers(detail.members.map((m) => m.id));
  }, [detail]);

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, RbacPermission[]>();
    (detail?.permissions ?? []).forEach((p) => {
      const key = `${p.module} / ${p.resource}`;
      groups.set(key, [...(groups.get(key) ?? []), p]);
    });
    return [...groups.entries()];
  }, [detail]);

  const run = async (fn: () => Promise<unknown>, success: string) => {
    try { await fn(); toast.success(success); }
    catch (e) { toast.error((e as Error).message || t("Operation failed")); }
  };

  if (access && !canManageRbac(access)) {
    return <SettingsLayout><Card><CardContent className="py-10 text-center text-sm text-muted-foreground">{t("No permission")}</CardContent></Card></SettingsLayout>;
  }

  const saveRole = () => {
    if (!selectedId) return;
    void run(async () => {
      await rbacOps.updateRole(selectedId, roleForm);
      await Promise.all([mutateRoles(), mutateDetail()]);
    }, t("Saved"));
  };

  const savePermissions = () => {
    if (!selectedId) return;
    void run(async () => {
      await rbacOps.setRolePermissions(selectedId, selectedPermissions);
      await Promise.all([mutateRoles(), mutateDetail()]);
    }, t("Saved"));
  };

  const saveMembers = () => {
    if (!selectedId || !detail) return;
    const previousIds = detail.members.map((m) => m.id);
    const changed = [...new Set([...previousIds, ...selectedMembers])];
    void run(async () => {
      await Promise.all(changed.map(async (userId) => {
        const currentIds = await getFetcher(`/api/rbac/members/${userId}/roles`) as string[];
        const shouldHave = selectedMembers.includes(userId);
        const nextIds = shouldHave
          ? [...new Set([...currentIds, selectedId])]
          : currentIds.filter((id) => id !== selectedId);
        await rbacOps.setMemberRoles(userId, nextIds);
      }));
      await Promise.all([mutateRoles(), mutateDetail()]);
    }, t("Saved"));
  };

  const createRole = () => {
    void run(async () => {
      await rbacOps.createRole(createForm);
      setCreateOpen(false);
      setCreateForm({ code: "", name: "", nameZh: "", description: "", dataScope: "own_public" });
      await mutateRoles();
    }, t("Saved"));
  };

  const togglePermission = (code: string, checked: boolean) =>
    setSelectedPermissions((prev) => checked ? [...new Set([...prev, code])] : prev.filter((c) => c !== code));

  return (
    <SettingsLayout>
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>{t("Roles and resources")}</CardTitle>
              <CardDescription>{t("Permissions are configured on roles, not on individual members")}</CardDescription>
            </div>
            <Button onClick={() => setCreateOpen(true)}>{t("New role")}</Button>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">{t("Role")}</th><th>{t("Code")}</th><th>{t("Type")}</th><th>{t("Members")}</th><th>{t("Permissions")}</th><th>{t("Status")}</th></tr></thead>
              <tbody>
                {(roles ?? []).map((role) => (
                  <tr key={role.id} onClick={() => setSelectedId(role.id)}
                    className={`cursor-pointer border-b last:border-0 ${selectedId === role.id ? "bg-muted/60" : "hover:bg-muted/30"}`}>
                    <td className="py-2 font-medium">{t(role.code)}</td>
                    <td>{role.code}</td>
                    <td>{t(role.type)}</td>
                    <td>{role.members ?? 0}</td>
                    <td>{role.permissions ?? 0}</td>
                    <td><Badge variant={role.active ? "default" : "secondary"}>{t(role.active ? "Enabled" : "Disabled")}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {detail ? (
          <>
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div><CardTitle>{t(detail.role.code)}</CardTitle><CardDescription>{detail.role.description}</CardDescription></div>
                {detail.role.type === "business" ? (
                  <label className="flex items-center gap-2 text-sm">{t("Enabled")}<Switch checked={roleForm.active} onCheckedChange={(v) => setRoleForm((s) => ({ ...s, active: v }))} /></label>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-4">
                <FieldGroup className="grid gap-4 sm:grid-cols-2">
                  <Field><FieldLabel>{t("Name")}</FieldLabel><Input value={roleForm.name} onChange={(e) => setRoleForm((s) => ({ ...s, name: e.target.value }))} /></Field>
                  <Field><FieldLabel>{t("Chinese name")}</FieldLabel><Input value={roleForm.nameZh} onChange={(e) => setRoleForm((s) => ({ ...s, nameZh: e.target.value }))} /></Field>
                  <Field><FieldLabel>{t("Data scope")}</FieldLabel>
                    <Select value={roleForm.dataScope} onValueChange={(v) => setRoleForm((s) => ({ ...s, dataScope: v ?? "own_public" }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="own">{t("Own private only")}</SelectItem><SelectItem value="own_public">{t("Own private and public")}</SelectItem><SelectItem value="all">{t("All customers")}</SelectItem></SelectContent>
                    </Select>
                  </Field>
                </FieldGroup>
                <Field><FieldLabel>{t("Description")}</FieldLabel><Textarea value={roleForm.description} onChange={(e) => setRoleForm((s) => ({ ...s, description: e.target.value }))} /></Field>
                <ButtonSaveDemo onClick={saveRole}>{t("Save role")}</ButtonSaveDemo>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>{t("Permission matrix")}</CardTitle><CardDescription>{t("Select the permissions granted to this role")}</CardDescription></CardHeader>
              <CardContent className="space-y-4">
                {groupedPermissions.map(([group, permissions]) => (
                  <div key={group} className="rounded-lg border">
                    <p className="border-b px-3 py-2 text-sm font-medium">{group}</p>
                    <div className="divide-y">
                      {permissions.map((permission) => (
                        <label key={permission.id} className="flex items-center justify-between gap-4 px-3 py-2 text-sm">
                          <span><span className="font-medium">{t(permission.code)}</span><span className="ms-2 text-xs text-muted-foreground">{permission.code}</span></span>
                          <input type="checkbox" checked={selectedPermissions.includes(permission.code)}
                            onChange={(e) => togglePermission(permission.code, e.target.checked)} />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
                <ButtonSaveDemo onClick={savePermissions}>{t("Save permissions")}</ButtonSaveDemo>
              </CardContent>
            </Card>

            {detail.role.type === "business" ? (
              <Card>
                <CardHeader><CardTitle>{t("Role members")}</CardTitle><CardDescription>{t("Members inherit all permissions from assigned roles")}</CardDescription></CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(users ?? []).filter((u) => u.role === "user").map((user) => (
                      <label key={user.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                        <span>{user.name}</span>
                        <input type="checkbox" checked={selectedMembers.includes(user.id)}
                          onChange={(e) => setSelectedMembers((prev) => e.target.checked ? [...new Set([...prev, user.id])] : prev.filter((id) => id !== user.id))} />
                      </label>
                    ))}
                  </div>
                  <ButtonSaveDemo onClick={saveMembers}>{t("Save members")}</ButtonSaveDemo>
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader><CardTitle>{t("Change history")}</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {detail.changes.length ? detail.changes.map((change) => (
                  <div key={change.id} className="flex justify-between rounded-lg border p-3">
                    <span>{t(change.action)}</span>
                    <span className="text-muted-foreground">{new Date(change.createdAt).toLocaleString()}</span>
                  </div>
                )) : <p className="text-muted-foreground">{t("No logs")}</p>}
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>

      <LargeDialog open={createOpen} onOpenChange={setCreateOpen} title={t("New role")}
        footer={<><Button variant="outline" onClick={() => setCreateOpen(false)}>{t("Cancel")}</Button><Button onClick={createRole}>{t("Create")}</Button></>}>
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field><FieldLabel>{t("Code")}</FieldLabel><Input value={createForm.code} onChange={(e) => setCreateForm((s) => ({ ...s, code: e.target.value }))} /></Field>
          <Field><FieldLabel>{t("Name")}</FieldLabel><Input value={createForm.name} onChange={(e) => setCreateForm((s) => ({ ...s, name: e.target.value }))} /></Field>
          <Field><FieldLabel>{t("Chinese name")}</FieldLabel><Input value={createForm.nameZh} onChange={(e) => setCreateForm((s) => ({ ...s, nameZh: e.target.value }))} /></Field>
          <Field><FieldLabel>{t("Data scope")}</FieldLabel>
            <Select value={createForm.dataScope} onValueChange={(v) => setCreateForm((s) => ({ ...s, dataScope: v ?? "own_public" }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="own">{t("Own private only")}</SelectItem><SelectItem value="own_public">{t("Own private and public")}</SelectItem><SelectItem value="all">{t("All customers")}</SelectItem></SelectContent>
            </Select>
          </Field>
          <Field className="sm:col-span-2"><FieldLabel>{t("Description")}</FieldLabel><Textarea value={createForm.description} onChange={(e) => setCreateForm((s) => ({ ...s, description: e.target.value }))} /></Field>
        </FieldGroup>
      </LargeDialog>
    </SettingsLayout>
  );
};

export default PermissionsSettings;
