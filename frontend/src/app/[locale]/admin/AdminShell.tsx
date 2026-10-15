"use client";

import { AppShell } from "@/components/layout/AppShell";
import { RoleGate } from "@/lib/auth";
import { useT } from "@/lib/i18n/provider";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const nav = [
    { path: "/admin", label: t("admin.title"), exact: true },
    { path: "/admin/organizations", label: t("admin.organizations") },
    { path: "/admin/users", label: t("admin.users") },
  ];
  return (
    <RoleGate role="Admin">
      <AppShell nav={nav} wide>
        {children}
      </AppShell>
    </RoleGate>
  );
}
