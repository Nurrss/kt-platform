"use client";

import { ChevronDown, LogOut, Menu, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/ui";
import { useLogout, useMe, type Me } from "@/lib/auth";
import { useHref, useT } from "@/lib/i18n/provider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

/** exact: подсвечивать только на этой странице (а не на всех вложенных, как /admin). */
export type NavItem = { path: string; label: string; icon: LucideIcon; exact?: boolean };

/**
 * Шапка с навигацией + содержимое страницы.
 * На больших экранах (lg+) — ссылки в строку, справа тема, язык и меню пользователя;
 * на телефоне и планшете — кнопка-меню. Высота шапки всегда h-14: от неё отсчитывают
 * «прилипающие» панели (например, на экзамене).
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
      "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
      isActive(item) ? "bg-primary/10 text-primary" : "text-muted hover:bg-surface-muted hover:text-foreground",
    );

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-30 border-b border-border bg-surface/85 backdrop-blur-md">
        <div className={cx("mx-auto flex h-14 items-center gap-6 px-4", wide ? "max-w-6xl" : "max-w-5xl")}>
          <Link href={href(nav[0]?.path ?? "/")} className="shrink-0" aria-label={t("common.appName")}>
            <Logo />
          </Link>

          <nav className="hidden flex-1 gap-1 lg:flex">
            {nav.map((item) => (
              <Link key={item.path} href={href(item.path)} className={linkClass(item)}>
                <item.icon className="size-4" aria-hidden />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <ThemeToggle />
            <LanguageSwitcher />
            {me && <UserMenu me={me} onLogout={() => logout.mutate()} />}
          </div>

          <button
            type="button"
            className="ml-auto flex size-10 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground lg:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-label={t("common.menu")}
          >
            {menuOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-border px-4 pt-2 pb-4 lg:hidden">
            <nav className="flex flex-col gap-1">
              {nav.map((item) => (
                <Link key={item.path} href={href(item.path)} className={linkClass(item)} onClick={() => setMenuOpen(false)}>
                  <item.icon className="size-4" aria-hidden />
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <ThemeToggle />
              <LanguageSwitcher />
            </div>
            {me && (
              <div className="mt-3 flex items-center gap-3 border-t border-border pt-3">
                <Avatar name={me.fullName} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{me.fullName}</div>
                  <div className="truncate text-xs text-muted">{me.email ?? me.login}</div>
                </div>
                <button
                  onClick={() => logout.mutate()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface-muted hover:text-foreground"
                >
                  <LogOut className="size-4" aria-hidden /> {t("common.logout")}
                </button>
              </div>
            )}
          </div>
        )}
      </header>
      <main className={cx("mx-auto px-4 py-6 sm:py-8", wide ? "max-w-6xl" : "max-w-5xl")}>{children}</main>
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
      {initials}
    </span>
  );
}

/** Имя пользователя с выпадающим меню (кто вошёл и «Выйти»). Закрывается по клику вне и по Esc. */
function UserMenu({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const role = me.roles.includes("Admin") ? "admin" : me.roles.includes("Teacher") ? "teacher" : "student";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-lg py-1 pr-2 pl-1 text-sm hover:bg-surface-muted"
      >
        <Avatar name={me.fullName} />
        <span className="max-w-40 truncate font-medium">{me.fullName}</span>
        <ChevronDown className="size-4 text-muted" aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-64 rounded-xl border border-border bg-surface p-1.5 shadow-lg">
          <div className="px-3 py-2">
            <div className="truncate text-sm font-medium">{me.fullName}</div>
            <div className="truncate text-xs text-muted">{me.email ?? me.login}</div>
            <div className="mt-1 text-xs text-muted">{t(`roles.${role}`)}</div>
          </div>
          <div className="my-1 border-t border-border" />
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-surface-muted hover:text-foreground"
          >
            <LogOut className="size-4" aria-hidden /> {t("common.logout")}
          </button>
        </div>
      )}
    </div>
  );
}
