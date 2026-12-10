"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, ShieldAlert } from "lucide-react";
import type { RoleKey } from "@prisma/client";
import { updateRolePermissionsAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InfoBanner } from "@/components/ui/page-header";

type RoleItem = {
  key: RoleKey;
  name: string;
  description: string;
  userCount: number;
  permissionKeys: string[];
};

type PermissionGroup = {
  module: string;
  label: string;
  permissions: { key: string; name: string; description: string }[];
};

export function RolesMatrix({
  roles,
  groups,
}: {
  roles: RoleItem[];
  groups: PermissionGroup[];
}) {
  const t = useTranslations("rolesUi");
  const tr = useTranslations("roles");
  const [selectedKey, setSelectedKey] = useState<RoleKey>(roles[0]?.key ?? "ICT_ADMIN");
  const [selectedPerms, setSelectedPerms] = useState<Set<string>>(
    () => new Set(roles[0]?.permissionKeys ?? []),
  );
  const [pending, startTransition] = useTransition();

  const currentRole = roles.find((r) => r.key === selectedKey) ?? roles[0];

  function selectRole(role: RoleItem) {
    setSelectedKey(role.key);
    setSelectedPerms(new Set(role.permissionKeys));
  }

  function togglePerm(key: string) {
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function setGroup(perms: string[], checked: boolean) {
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      for (const p of perms) {
        if (checked) next.add(p);
        else next.delete(p);
      }
      return next;
    });
  }

  function handleSave() {
    const fd = new FormData();
    fd.set("roleKey", selectedKey);
    for (const p of selectedPerms) fd.append("permissions[]", p);
    startTransition(async () => {
      const res = await updateRolePermissionsAction(undefined, fd);
      if (res.ok) toast.success(t("saved"));
      else toast.error(res.message ?? "Could not update role permissions.");
    });
  }

  return (
    <div className="space-y-4">
      <InfoBanner tone="amber" icon={ShieldAlert}>
        {t("warning")}
      </InfoBanner>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="space-y-1.5">
          {roles.map((role) => {
            const active = role.key === selectedKey;
            return (
              <button
                key={role.key}
                type="button"
                onClick={() => selectRole(role)}
                className={`w-full rounded-lg border px-3.5 py-3 text-left transition-colors ${
                  active
                    ? "border-primary bg-accent/60"
                    : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-foreground">{tr(role.key)}</span>
                  <Badge className="border-border bg-surface-muted text-muted">
                    {role.userCount}
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] leading-4 text-muted">{role.description}</p>
                <p className="mt-1.5 font-mono text-[10px] text-primary">
                  {t("permissionCount", { count: active ? selectedPerms.size : role.permissionKeys.length })}
                </p>
              </button>
            );
          })}
        </div>

        {currentRole ? (
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{tr(currentRole.key)}</CardTitle>
                <CardDescription>{currentRole.description}</CardDescription>
              </div>
              <Button type="button" variant="primary" size="sm" disabled={pending} onClick={handleSave}>
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                {t("save")}
              </Button>
            </CardHeader>
            <CardContent className="space-y-5">
              {groups.map((group) => {
                const keys = group.permissions.map((p) => p.key);
                return (
                  <div key={group.module} className="rounded-lg border border-border p-3.5">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <h3 className="text-[12.5px] font-semibold text-foreground">{group.label}</h3>
                      <div className="flex items-center gap-2 text-[11px]">
                        <button type="button" className="text-primary hover:underline" onClick={() => setGroup(keys, true)}>
                          {t("selectAll")}
                        </button>
                        <span className="text-border-strong">·</span>
                        <button type="button" className="text-muted hover:text-foreground" onClick={() => setGroup(keys, false)}>
                          {t("clearGroup")}
                        </button>
                      </div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {group.permissions.map((perm) => (
                        <label key={perm.key} className="flex items-start gap-2 rounded p-1.5 text-xs hover:bg-surface-muted">
                          <input
                            type="checkbox"
                            checked={selectedPerms.has(perm.key)}
                            onChange={() => togglePerm(perm.key)}
                            className="mt-0.5 rounded border-border-strong"
                          />
                          <span>
                            <span className="font-medium text-foreground">{perm.name}</span>
                            <span className="block text-[10.5px] text-muted">{perm.description}</span>
                            <span className="font-mono text-[10px] text-[#98a2b3]">{perm.key}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
