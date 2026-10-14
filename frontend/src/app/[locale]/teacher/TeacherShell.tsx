"use client";

import { AppShell } from "@/components/layout/AppShell";
import { RoleGate } from "@/lib/auth";
import { useT } from "@/lib/i18n/provider";

export function TeacherShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const nav = [
    { path: "/teacher/exams", label: t("nav.exams") },
    { path: "/teacher/tests", label: t("nav.tests") },
    { path: "/teacher/questions", label: t("nav.questions") },
    { path: "/teacher/subjects", label: t("nav.subjects") },
    { path: "/teacher/groups", label: t("nav.groups") },
  ];

  return (
    <RoleGate role="Teacher">
      <AppShell nav={nav} wide>
        {children}
      </AppShell>
    </RoleGate>
  );
}
