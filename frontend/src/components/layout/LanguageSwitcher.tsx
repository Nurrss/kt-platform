"use client";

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
    <select
      aria-label="Language"
      value={locale}
      onChange={(e) => change(e.target.value as Locale)}
      className="rounded-lg border border-border bg-surface px-2 py-1 text-sm"
    >
      {locales.map((l) => (
        <option key={l} value={l}>
          {localeNames[l]}
        </option>
      ))}
    </select>
  );
}
