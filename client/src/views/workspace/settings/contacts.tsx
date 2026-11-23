import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Trash2 } from "lucide-react";
import { toast } from "@/components/shadcn-dashboard/sonner/toast";
import { LargeDialog } from "@/components/shadcn-dashboard/dialog/large-dialog";
import ButtonSaveDemo from "@/components/shadcn-dashboard/button/button-10";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useUsers } from "@/api/auth/use-users";
import {
  customerSettingsOps,
  useCustomerJobLogs,
  useCustomerSettings,
} from "@/api/customers/use-customer-settings";
import { SettingsLayout } from "./index";

const ContactsSettings = () => {
  const { t } = useTranslation();
  const { data: settings, mutate: mutateSettings } = useCustomerSettings();
  const { users } = useUsers();
  const { data: jobs, mutate: mutateJobs } = useCustomerJobLogs();
  const [saving, setSaving] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideUserId, setOverrideUserId] = useState("");
  const [overrideLimit, setOverrideLimit] = useState("");

  const overrides = useMemo(() =>
    (settings?.members ?? [])
      .map((row) => row as { userId?: string; privateLimit?: number | null })
      .filter((row) => row.userId && row.privateLimit != null),
    [settings?.members],
  );
  const userMap = useMemo(() => new Map((users ?? []).map((user) => [user.id, user])), [users]);

  const globalValue = settings?.global;
  const [form, setForm] = useState({
    recycleDays: "30", warningDays: "7", privateLimit: "",
    autoRecycleEnabled: true, protectDeal: true, protectSample: true, protectOrder: true,
  });
  const current = {
    ...form,
    ...(globalValue ? {
      recycleDays: String(globalValue.recycleDays ?? ""),
      warningDays: String(globalValue.warningDays ?? ""),
      privateLimit: globalValue.privateLimit == null ? "" : String(globalValue.privateLimit),
      autoRecycleEnabled: globalValue.autoRecycleEnabled,
      protectDeal: globalValue.protectDeal,
      protectSample: globalValue.protectSample,
      protectOrder: globalValue.protectOrder,
    } : {}),
  };

  const run = async (fn: () => Promise<unknown>, success: string) => {
    try {
      await fn();
      toast.success(success);
    } catch (e) {
      toast.error((e as Error).message || t("Operation failed"));
    }
  };

  const save = async () => {
    setSaving(true);
    await run(async () => {
      await customerSettingsOps.updateGlobal({
        recycleDays: current.recycleDays ? Number(current.recycleDays) : null,
        warningDays: current.warningDays ? Number(current.warningDays) : null,
        privateLimit: current.privateLimit ? Number(current.privateLimit) : null,
        autoRecycleEnabled: current.autoRecycleEnabled,
        protectDeal: current.protectDeal,
        protectSample: current.protectSample,
        protectOrder: current.protectOrder,
      });
      await mutateSettings();
    }, t("Saved"));
    setSaving(false);
  };

  const saveOverride = async () => {
    if (!overrideUserId || !overrideLimit) return;
    await run(async () => {
      await customerSettingsOps.updateMember(overrideUserId, { privateLimit: Number(overrideLimit) });
      setOverrideOpen(false);
      setOverrideUserId("");
      setOverrideLimit("");
      await mutateSettings();
    }, t("Saved"));
  };

  const clearOverride = (userId: string) => {
    void run(async () => {
      await customerSettingsOps.updateMember(userId, { privateLimit: null });
      await mutateSettings();
    }, t("Saved"));
  };

  return (
    <SettingsLayout>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("Contact recycle settings")}</CardTitle>
            <CardDescription>{t("Configure private pool recycling and business protection")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field><FieldLabel>{t("Recycle days")}</FieldLabel><Input type="number" value={current.recycleDays} onChange={(e) => setForm((s) => ({ ...s, recycleDays: e.target.value }))} /></Field>
              <Field><FieldLabel>{t("Warning days")}</FieldLabel><Input type="number" value={current.warningDays} onChange={(e) => setForm((s) => ({ ...s, warningDays: e.target.value }))} /></Field>
              <Field><FieldLabel>{t("Default private limit")}</FieldLabel><Input type="number" placeholder={t("Unlimited")} value={current.privateLimit} onChange={(e) => setForm((s) => ({ ...s, privateLimit: e.target.value }))} /></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ["autoRecycleEnabled", "Enable auto recycle"],
                ["protectDeal", "Protect with open deals"],
                ["protectSample", "Protect with active samples"],
                ["protectOrder", "Protect with orders (reserved)"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  {t(label)}
                  <Switch checked={current[key]} onCheckedChange={(value) => setForm((s) => ({ ...s, [key]: value }))} />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonSaveDemo onClick={save} disabled={saving}>{saving ? "…" : t("Save")}</ButtonSaveDemo>
              <Button variant="outline" onClick={() => void run(() => customerSettingsOps.runWarning().then(mutateJobs), t("Warning task completed"))}>{t("Run warning now")}</Button>
              <Button variant="outline" onClick={() => void run(() => customerSettingsOps.runRecycle().then(mutateJobs), t("Recycle task completed"))}>{t("Run recycle now")}</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
            <div>
              <CardTitle>{t("Member private limits")}</CardTitle>
              <CardDescription>{t("Member settings override the global limit")}</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setOverrideOpen(true)}>{t("Add member override")}</Button>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {overrides.length ? (
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">{t("Member")}</th><th className="py-2">{t("Private limit")}</th><th className="w-12" /></tr></thead>
                <tbody>
                  {overrides.map((row) => {
                    const user = userMap.get(row.userId!);
                    return (
                      <tr key={'limit-' + row.userId} className="border-b last:border-0">
                        <td className="py-2"><p className="font-medium">{user?.name ?? row.userId}</p><p className="text-xs text-muted-foreground">{t(user?.position ?? user?.role ?? "")}</p></td>
                        <td className="py-2">
                          <Input type="number" className="w-32" defaultValue={String(row.privateLimit)}
                            onBlur={(e) => void run(async () => {
                              const value = e.target.value;
                              await customerSettingsOps.updateMember(row.userId!, { privateLimit: value ? Number(value) : null });
                              await mutateSettings();
                            }, t("Saved"))} />
                        </td>
                        <td className="py-2 text-end">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t("Remove")}
                            title={t("Remove")}
                            onClick={() => clearOverride(row.userId!)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p className="py-4 text-sm text-muted-foreground">{t("No member overrides")}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{t("Automation logs")}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {(jobs ?? []).length ? (jobs as Array<{ id: string; jobType: string; periodKey: string; status: string; processedCount: number; failedCount: number; message?: string }>).map((job) => (
              <div key={job.id} className="flex items-center justify-between rounded-lg border p-3">
                <span>{t(job.jobType === "warning" ? "Warning task" : "Recycle task")} · {job.periodKey}</span>
                <span className="text-muted-foreground">
                  {t(job.status)} · {t("Processed")} {job.processedCount} · {t("failed")} {job.failedCount} {job.message}
                </span>
              </div>
            )) : <p className="text-muted-foreground">{t("No logs")}</p>}
          </CardContent>
        </Card>
      </div>

      <LargeDialog open={overrideOpen} onOpenChange={setOverrideOpen} title={t("Add member override")}
        footer={<><Button variant="outline" onClick={() => setOverrideOpen(false)}>{t("Cancel")}</Button><ButtonSaveDemo onClick={saveOverride}>{t("Save")}</ButtonSaveDemo></>}>
        <div className="space-y-4">
          <Field>
            <FieldLabel>{t("Select member")}</FieldLabel>
            <Select value={overrideUserId} onValueChange={(value) => setOverrideUserId(value ?? "")}>
              <SelectTrigger><SelectValue placeholder={t("Select member")} /></SelectTrigger>
              <SelectContent>
                {(users ?? [])
                  .filter((user) => !overrides.some((row) => row.userId === user.id))
                  .map((user) => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>{t("Private limit")}</FieldLabel>
            <Input type="number" value={overrideLimit} onChange={(e) => setOverrideLimit(e.target.value)} placeholder={t("Unlimited")} />
          </Field>
        </div>
      </LargeDialog>
    </SettingsLayout>
  );
};

export default ContactsSettings;
