"use client";

import { ChevronDown, Languages } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { localeCookie, localeNames, locales, type Locale } from "@/lib/i18n/config";
import { useLocale } from "@/lib/i18n/provider";

/** Меняет язык: заменяет первую часть адреса (/ru/... → /kz/...) и запоминает выбор в cookie. */
export function LanguageSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  function change(next: Locale) {
    document.cookie = `${localeCookie}=${next}; path=/; max-age=31536000; samesite=lax`;
    const rest = pathname.split("/").slice(2).join("/");
    // window.location.search — чтобы не потерять параметры вроде ?testId=...
    router.push(`/${next}${rest ? `/${rest}` : ""}${window.location.search}`);
  }

  return (
    <div className="relative inline-flex items-center text-muted hover:text-foreground">
      <Languages className="pointer-events-none absolute left-2 size-4" aria-hidden />
      <select
        aria-label="Language"
        value={locale}
        onChange={(e) => change(e.target.value as Locale)}
        className="h-8 cursor-pointer appearance-none rounded-lg border border-border bg-surface-muted pr-7 pl-8 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        {locales.map((l) => (
          <option key={l} value={l}>
            {localeNames[l]}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-3.5" aria-hidden />
    </div>
  );
}
