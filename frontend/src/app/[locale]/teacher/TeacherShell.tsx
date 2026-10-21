"use client";

import { AppShell } from "@/components/layout/AppShell";
import { RoleGate } from "@/lib/auth";
import { useT } from "@/lib/i18n/provider";

export function TeacherShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  // Три раздела: экзамены, группы, вопросы. Предметы и тесты создаёт мастер экзамена;
  // их страницы остались (ссылки — из «Моих вопросов»), но в меню не мешают.
  const nav = [
    { path: "/teacher/exams", label: t("nav.exams") },
    { path: "/teacher/groups", label: t("nav.groups") },
    { path: "/teacher/questions", label: t("nav.questions") },
  ];

  return (
    <RoleGate role="Teacher">
      <AppShell nav={nav} wide>
        {children}
      </AppShell>
    </RoleGate>
  );
}
