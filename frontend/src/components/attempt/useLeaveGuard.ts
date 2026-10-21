"use client";

import { useEffect, useRef } from "react";

/** Сколько окно может быть без фокуса, прежде чем это считается уходом (случайный клик мимо — не уход). */
const BLUR_GRACE_MS = 3000;

/**
 * Следит, не ушёл ли студент со страницы экзамена:
 * - вкладка скрыта (другая вкладка, свернул браузер, ушёл в другое приложение на телефоне) — сразу;
 * - окно браузера без фокуса дольше 3 секунд (переключился в другую программу).
 * Калькулятор и другие окна внутри страницы фокус не забирают — это не уход.
 *
 * Сообщает серверу через fetch с keepalive: запрос дойдёт, даже если вкладку уже свернули.
 */
export function useLeaveGuard(attemptId: string, enabled: boolean, onLeave: () => void) {
  const onLeaveRef = useRef(onLeave);
  useEffect(() => {
    onLeaveRef.current = onLeave;
  }, [onLeave]);

  useEffect(() => {
    if (!enabled) return;
    let blurTimer: ReturnType<typeof setTimeout> | undefined;
    let reported = false;

    const report = (how: "tab" | "window") => {
      if (reported) return;
      reported = true;
      onLeaveRef.current();
      void fetch(`/api/my/attempts/${attemptId}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ how }),
        credentials: "same-origin",
        keepalive: true,
      }).catch(() => {
        // нет сети — сервер узнает при следующем запросе: экран всё равно уже заблокирован
      });
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") report("tab");
    };
    const onBlur = () => {
      clearTimeout(blurTimer);
      blurTimer = setTimeout(() => report("window"), BLUR_GRACE_MS);
    };
    const onFocus = () => clearTimeout(blurTimer);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(blurTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
    };
  }, [attemptId, enabled]);
}
