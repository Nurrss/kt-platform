import { Suspense } from "react";
import { TeacherShell } from "./TeacherShell";

export default function TeacherLayout({ children }: LayoutProps<"/[locale]/teacher">) {
  // Suspense нужен Next.js 16: страницы кабинета зависят от адреса и данных пользователя,
  // поэтому рендерятся в браузере, а не в общей «оболочке» страницы.
  return (
    <Suspense>
      <TeacherShell>{children}</TeacherShell>
    </Suspense>
  );
}
