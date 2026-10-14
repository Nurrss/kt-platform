"use client";

import { useT } from "@/lib/i18n/provider";
import { LanguageSwitcher } from "./LanguageSwitcher";

/** Оформление страниц входа и регистрации. */
export function AuthCard({ title, children, footer }: { title: string; children: React.ReactNode; footer: React.ReactNode }) {
  const t = useT();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <div className="text-2xl font-semibold text-primary">{t("common.appName")}</div>
        <div className="mt-1 text-sm text-muted">{t("common.tagline")}</div>
      </div>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <h1 className="mb-5 text-xl font-semibold">{title}</h1>
        {children}
      </div>
      <div className="mt-4 text-sm text-muted">{footer}</div>
      <div className="mt-6">
        <LanguageSwitcher />
      </div>
    </div>
  );
}
