"use client";

import { BarChart3, GraduationCap, Library, ShieldCheck, TimerReset } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Оформление страниц входа и регистрации: на большом экране слева — о платформе,
 * справа — форма; на телефоне — только форма.
 */
export function AuthCard({ title, children, footer }: { title: string; children: React.ReactNode; footer: React.ReactNode }) {
  const t = useT();
  const features = [
    { icon: Library, text: t("auth.feature1") },
    { icon: TimerReset, text: t("auth.feature2") },
    { icon: BarChart3, text: t("auth.feature3") },
    { icon: ShieldCheck, text: t("auth.feature4") },
  ];

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      {/* Цвета фиксированы (не из темы): синяя панель одинаково контрастна в светлой и тёмной теме. */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-[#2563eb] via-[#1d4ed8] to-[#1e3a8a] p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-black/10 blur-2xl" />
        <div className="relative flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/15">
            <GraduationCap className="size-6" aria-hidden />
          </span>
          <span className="text-xl font-semibold">{t("common.appName")}</span>
        </div>
        <div className="relative mt-auto max-w-md">
          <h2 className="text-3xl leading-tight font-semibold">{t("auth.heroTitle")}</h2>
          <p className="mt-3 text-white/80">{t("auth.heroText")}</p>
          <ul className="mt-8 space-y-4">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="pt-1 text-sm text-white/90">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative mt-12 text-xs text-white/60">{t("common.tagline")}</div>
      </aside>

      <main className="flex flex-col px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between gap-3">
          <span className="lg:invisible">
            <Logo />
          </span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <div className="mt-6">{children}</div>
            <div className="mt-6 text-center text-sm text-muted">{footer}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
