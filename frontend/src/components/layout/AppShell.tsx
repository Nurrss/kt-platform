"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cx } from "@/components/ui";
import { useLogout, useMe } from "@/lib/auth";
import { useHref, useT } from "@/lib/i18n/provider";
import { LanguageSwitcher } from "./LanguageSwitcher";

/** exact: подсвечивать только на этой странице (а не на всех вложенных, как /admin). */
export type NavItem = { path: string; label: string; exact?: boolean };

/**
 * Шапка с навигацией + содержимое страницы.
 * На больших экранах (lg+) — ссылки в строку; на телефоне и планшете — кнопка-меню.
 * Высота шапки всегда h-14: от неё отсчитывают «прилипающие» панели (например, на экзамене).
 */
export function AppShell({ nav, children, wide }: { nav: NavItem[]; children: React.ReactNode; wide?: boolean }) {
  const t = useT();
  const href = useHref();
  const pathname = usePathname();
  const { data: me } = useMe();
  const logout = useLogout();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (item: NavItem) => (item.exact ? pathname === href(item.path) : pathname.startsWith(href(item.path)));
  const linkClass = (item: NavItem) =>
    cx(
      "rounded-lg px-3 py-2 text-sm",
      isActive(item) ? "bg-primary/10 font-medium text-primary" : "text-muted hover:bg-background",
    );

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link href={href(nav[0]?.path ?? "/")} className="shrink-0 font-semibold text-primary">
            {t("common.appName")}
          </Link>

          <nav className="hidden flex-1 gap-1 lg:flex">
            {nav.map((item) => (
              <Link key={item.path} href={href(item.path)} className={linkClass(item)}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="hidden items-center gap-3 text-sm lg:flex">
            <span className="max-w-48 truncate text-muted">{me?.fullName}</span>
            <LanguageSwitcher />
            <button onClick={() => logout.mutate()} className="text-muted hover:text-foreground">
              {t("common.logout")}
            </button>
          </div>

          <button
            type="button"
            className="ml-auto flex size-10 items-center justify-center rounded-lg hover:bg-background lg:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-label="Menu"
          >
            <span className="text-xl leading-none">{menuOpen ? "✕" : "☰"}</span>
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-border px-4 pb-4 pt-2 lg:hidden">
            <nav className="flex flex-col gap-1">
              {nav.map((item) => (
                <Link key={item.path} href={href(item.path)} className={linkClass(item)} onClick={() => setMenuOpen(false)}>
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
              <span className="truncate text-muted">{me?.fullName}</span>
              <div className="flex items-center gap-3">
                <LanguageSwitcher />
                <button onClick={() => logout.mutate()} className="text-muted hover:text-foreground">
                  {t("common.logout")}
                </button>
              </div>
            </div>
          </div>
        )}
      </header>
      <main className={cx("mx-auto px-4 py-6 sm:py-8", wide ? "max-w-6xl" : "max-w-5xl")}>{children}</main>
    </div>
  );
}
