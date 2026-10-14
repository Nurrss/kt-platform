import type { Locale } from "./config";
import en from "./messages/en.json";
import kz from "./messages/kz.json";
import ru from "./messages/ru.json";

/** Русский — эталон: в остальных файлах должны быть те же ключи (проверяет TypeScript). */
export type Messages = typeof ru;

const all: Record<Locale, Messages> = { ru, kz, en };

export function getMessages(locale: Locale): Messages {
  return all[locale];
}
