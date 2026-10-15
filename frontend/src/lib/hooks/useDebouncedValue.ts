"use client";

import { useEffect, useState } from "react";

/**
 * Значение, которое обновляется только после паузы в изменениях.
 * Для поиска: запрос уходит, когда пользователь перестал печатать, а не на каждую букву.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
