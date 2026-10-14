import { Suspense } from "react";
import { StudentShell } from "./StudentShell";

export default function StudentLayout({ children }: LayoutProps<"/[locale]/student">) {
  // Suspense нужен Next.js 16: страницы кабинета зависят от адреса и данных пользователя,
  // поэтому рендерятся в браузере, а не в общей «оболочке» страницы.
  return (
    <Suspense>
      <StudentShell>{children}</StudentShell>
    </Suspense>
  );
}
