export const locales = ["kz", "ru", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ru";

/** Имя cookie, в котором запоминаем выбранный язык. */
export const localeCookie = "kt_locale";

/** Значение атрибута <html lang>. Для казахского ISO-код — "kk", хотя в URL используем привычное "kz". */
export const htmlLang: Record<Locale, string> = { kz: "kk", ru: "ru", en: "en" };

export const localeNames: Record<Locale, string> = { kz: "Қазақша", ru: "Русский", en: "English" };

/** Для форматирования дат: Intl понимает "kk-KZ". */
export const intlLocale: Record<Locale, string> = { kz: "kk-KZ", ru: "ru-RU", en: "en-GB" };

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
