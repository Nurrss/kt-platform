"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";
import { useLogout, useMe } from "@/lib/auth";
import { useHref, useT } from "@/lib/i18n/provider";
import { LanguageSwitcher } from "./LanguageSwitcher";

export type NavItem = { path: string; label: string };

/** Шапка с навигацией + содержимое страницы. */
export function AppShell({ nav, children, wide }: { nav: NavItem[]; children: React.ReactNode; wide?: boolean }) {
  const t = useT();
  const href = useHref();
  const pathname = usePathname();
  const { data: me } = useMe();
  const logout = useLogout();

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-10 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href={href(nav[0]?.path ?? "/")} className="font-semibold text-primary">
            {t("common.appName")}
          </Link>
          <nav className="flex flex-1 flex-wrap gap-1">
            {nav.map((item) => {
              const active = pathname.startsWith(href(item.path));
              return (
                <Link
                  key={item.path}
                  href={href(item.path)}
                  className={cx(
                    "rounded-lg px-3 py-1.5 text-sm",
                    active ? "bg-primary/10 font-medium text-primary" : "text-muted hover:bg-background",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted">{me?.fullName}</span>
            <LanguageSwitcher />
            <button onClick={() => logout.mutate()} className="text-muted hover:text-foreground">
              {t("common.logout")}
            </button>
          </div>
        </div>
      </header>
      <main className={cx("mx-auto px-4 py-8", wide ? "max-w-6xl" : "max-w-5xl")}>{children}</main>
    </div>
  );
}
