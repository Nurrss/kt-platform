"use client";

import { Building2, LayoutDashboard, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { RoleGate } from "@/lib/auth";
import { useT } from "@/lib/i18n/provider";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const nav = [
    { path: "/admin", label: t("admin.title"), icon: LayoutDashboard, exact: true },
    { path: "/admin/organizations", label: t("admin.organizations"), icon: Building2 },
    { path: "/admin/users", label: t("admin.users"), icon: Users },
  ];
  return (
    <RoleGate role="Admin">
      <AppShell nav={nav} wide>
        {children}
      </AppShell>
    </RoleGate>
  );
}
