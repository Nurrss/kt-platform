"use client";

import { createContext, useCallback, useContext } from "react";
import { intlLocale, type Locale } from "./config";
import type { Messages } from "./messages";

type Vars = Record<string, string | number>;

const I18nContext = createContext<{ locale: Locale; messages: Messages } | null>(null);

export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: React.ReactNode;
}) {
  return <I18nContext.Provider value={{ locale, messages }}>{children}</I18nContext.Provider>;
}

function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useT() должен вызываться внутри <I18nProvider>");
  return ctx;
}

export function useLocale(): Locale {
  return useI18n().locale;
}

/**
 * Возвращает функцию перевода: t("questions.title") или t("common.total", { n: 5 }).
 * Если ключа нет — возвращает сам ключ, чтобы ошибку было видно на экране.
 */
export function useT() {
  const { messages } = useI18n();
  return useCallback(
    (key: string, vars?: Vars) => {
      const value = key.split(".").reduce<unknown>(
        (node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined),
        messages,
      );
      if (typeof value !== "string") return key;
      return vars ? value.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? `{${name}}`)) : value;
    },
    [messages],
  );
}

/** Префикс языка для ссылок: href("/teacher/exams") → "/kz/teacher/exams". */
export function useHref() {
  const locale = useLocale();
  return useCallback((path: string) => `/${locale}${path}`, [locale]);
}

/**
 * Форматирование дат по языку интерфейса.
 * Для казахского у браузеров нет нормального «среднего» формата (Chrome показывает «2026 M10 15»),
 * поэтому используем числовой формат, принятый в Казахстане: 15.10.2026, 14:30.
 */
export function useFormatDate() {
  const locale = useLocale();
  return useCallback(
    (iso: string | Date, withTime = true) => {
      const time = withTime ? ({ hour: "2-digit", minute: "2-digit" } as const) : {};
      const format =
        locale === "kz"
          ? new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", ...time })
          : new Intl.DateTimeFormat(intlLocale[locale], { dateStyle: "medium", ...(withTime ? { timeStyle: "short" } : {}) });
      return format.format(new Date(iso));
    },
    [locale],
  );
}
