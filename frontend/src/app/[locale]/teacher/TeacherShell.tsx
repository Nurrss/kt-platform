"use client";

import { Building2, ClipboardList, Library, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { RoleGate } from "@/lib/auth";
import { useT } from "@/lib/i18n/provider";

export function TeacherShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  // Экзамены, группы, вопросы и колледж (коллеги). Предметы и тесты создаёт мастер экзамена;
  // их страницы остались (ссылки — из «Моих вопросов»), но в меню не мешают.
  const nav = [
    { path: "/teacher/exams", label: t("nav.exams"), icon: ClipboardList },
    { path: "/teacher/groups", label: t("nav.groups"), icon: Users },
    { path: "/teacher/questions", label: t("nav.questions"), icon: Library },
    { path: "/teacher/college", label: t("nav.college"), icon: Building2 },
  ];

  return (
    <RoleGate role="Teacher">
      <AppShell nav={nav} wide>
        {children}
      </AppShell>
    </RoleGate>
  );
}
