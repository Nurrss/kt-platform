"use client";

import { AppShell } from "@/components/layout/AppShell";
import { RoleGate } from "@/lib/auth";
import { useT } from "@/lib/i18n/provider";

export function StudentShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <RoleGate role="Student">
      <AppShell nav={[{ path: "/student", label: t("nav.myExams") }]}>{children}</AppShell>
    </RoleGate>
  );
}
