import { Suspense } from "react";
import { AdminShell } from "./AdminShell";

export default function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  // Suspense нужен Next.js 16: страницы зависят от адреса и данных пользователя.
  return (
    <Suspense>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
